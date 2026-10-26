import { and, eq, gt, gte, isNull, lt, ne, or } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { db } from '@/db';
import {
    deckResearchEvidence,
    deckResearchReports,
    deckResearchState,
    lists,
} from '@/db/schema';
import {
    DAY_MS,
    initialSourceStatuses,
    normalizeSourceStatuses,
    RESEARCH_LIMITS,
    RESEARCH_STATE_ID,
} from '@/lib/research/config';
import { buildResearchReport } from '@/lib/research/report';
import {
    RESEARCH_WINDOWS,
    type ResearchCheckpoint,
    type ResearchEvidence,
    type ResearchReport,
    type ResearchSource,
    type ResearchWindow,
    type SourceStatuses,
} from '@/lib/research/types';

export class ResearchBusyError extends Error {
    constructor() {
        super('A research batch is already running. Try again shortly.');
    }
}

export async function acquireResearchLease() {
    const now = new Date();
    await db
        .insert(deckResearchState)
        .values({
            id: RESEARCH_STATE_ID,
            checkpoint: { gsc: null, autocomplete: 0 },
            sources: initialSourceStatuses(),
        })
        .onConflictDoNothing();
    const token = randomUUID();
    const [state] = await db
        .update(deckResearchState)
        .set({
            leaseToken: token,
            leaseUntil: new Date(now.getTime() + RESEARCH_LIMITS.lockMs),
        })
        .where(
            and(
                eq(deckResearchState.id, RESEARCH_STATE_ID),
                or(
                    isNull(deckResearchState.leaseUntil),
                    lt(deckResearchState.leaseUntil, now),
                ),
            ),
        )
        .returning();
    if (!state) throw new ResearchBusyError();
    return {
        token,
        checkpoint: {
            ...state.checkpoint,
            gsc: state.checkpoint.gsc ?? null,
            autocomplete: state.checkpoint.autocomplete ?? 0,
        },
        sources: normalizeSourceStatuses(state.sources),
    };
}

export async function saveResearchState(
    token: string,
    checkpoint: ResearchCheckpoint,
    sources: SourceStatuses,
) {
    await db
        .update(deckResearchState)
        .set({ checkpoint, sources })
        .where(
            and(
                eq(deckResearchState.id, RESEARCH_STATE_ID),
                eq(deckResearchState.leaseToken, token),
            ),
        );
}
export async function releaseResearchLease(token: string) {
    await db
        .update(deckResearchState)
        .set({ leaseToken: null, leaseUntil: null })
        .where(
            and(
                eq(deckResearchState.id, RESEARCH_STATE_ID),
                eq(deckResearchState.leaseToken, token),
            ),
        );
}
export async function saveEvidenceBucket(
    id: string,
    source: ResearchSource,
    rows: ResearchEvidence[],
    scope = id,
    page = 0,
) {
    await db
        .insert(deckResearchEvidence)
        .values({ id, source, scope, page, rows })
        .onConflictDoUpdate({
            target: deckResearchEvidence.id,
            set: { rows, collectedAt: new Date() },
        });
}
export async function completeEvidencePages(scope: string, lastPage: number) {
    await db
        .delete(deckResearchEvidence)
        .where(
            and(
                eq(deckResearchEvidence.scope, scope),
                gt(deckResearchEvidence.page, lastPage),
            ),
        );
}
export async function bucketFreshAt(id: string): Promise<Date | null> {
    const [row] = await db
        .select({ collectedAt: deckResearchEvidence.collectedAt })
        .from(deckResearchEvidence)
        .where(eq(deckResearchEvidence.id, id));
    return row?.collectedAt ?? null;
}
export async function loadEvidenceBucket(
    id: string,
): Promise<ResearchEvidence[]> {
    const [bucket] = await db
        .select({ rows: deckResearchEvidence.rows })
        .from(deckResearchEvidence)
        .where(eq(deckResearchEvidence.id, id));
    return bucket?.rows ?? [];
}
export async function loadResearchEvidence(): Promise<ResearchEvidence[]> {
    const cutoff = new Date(Date.now() - RESEARCH_LIMITS.historyDays * DAY_MS);
    const buckets = await db
        .select({ rows: deckResearchEvidence.rows })
        .from(deckResearchEvidence)
        .where(
            or(
                eq(deckResearchEvidence.source, 'google-ads'),
                gte(deckResearchEvidence.collectedAt, cutoff),
            ),
        );
    return buckets.flatMap((bucket) => bucket.rows);
}
export async function publishResearchReports(sources: SourceStatuses) {
    const cutoff = new Date(Date.now() - RESEARCH_LIMITS.historyDays * DAY_MS);
    const [evidence, decks] = await Promise.all([
        loadResearchEvidence(),
        db
            .select({ id: lists.id, name: lists.name })
            .from(lists)
            .where(eq(lists.privacy, 'public')),
    ]);
    for (const window of RESEARCH_WINDOWS) {
        const report = buildResearchReport(evidence, decks, window, sources);
        await db
            .insert(deckResearchReports)
            .values({ window, report })
            .onConflictDoUpdate({
                target: deckResearchReports.window,
                set: { report },
            });
    }
    await db
        .delete(deckResearchEvidence)
        .where(
            and(
                ne(deckResearchEvidence.source, 'google-ads'),
                lt(deckResearchEvidence.collectedAt, cutoff),
            ),
        );
}
export async function getResearchReport(
    window: ResearchWindow,
): Promise<ResearchReport> {
    const [[snapshot], [state]] = await Promise.all([
        db
            .select()
            .from(deckResearchReports)
            .where(eq(deckResearchReports.window, window)),
        db
            .select()
            .from(deckResearchState)
            .where(eq(deckResearchState.id, RESEARCH_STATE_ID)),
    ]);
    return {
        ...(snapshot?.report ?? {
            generatedAt: null,
            window,
            opportunities: [],
        }),
        sources: normalizeSourceStatuses(
            state?.sources ?? snapshot?.report.sources,
        ),
        running: !!state?.leaseUntil && state.leaseUntil.getTime() > Date.now(),
    };
}
