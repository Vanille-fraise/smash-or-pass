import { randomUUID } from 'node:crypto';
import { and, asc, eq, exists, inArray, isNotNull, isNull, lt, lte, notExists, or, sql } from 'drizzle-orm';
import { db } from '../index';
import { deckTitleAssets, deckTitleJobs as jobs, deckTitleRevocations, lists } from '../schema';
import { BRANDING_LIMITS, TITLE_BRANDING_VERSION } from '../../lib/brand/discovery/config';
import type { ApprovedAsset, DiscoveryResult } from '../../lib/brand/discovery/types';

const displayTitle = sql<string>`case when ${lists.privacy} = 'public'
    then coalesce(nullif(${lists.verifiedName}, ''), ${lists.name}) else ${lists.name} end`;
const currentInput = sql<string>`encode(sha256(convert_to(${TITLE_BRANDING_VERSION} || ${displayTitle}, 'UTF8')), 'hex')`;

const shared = inArray(lists.privacy, ['public', 'unlisted']);
const requested = and(shared, isNotNull(lists.titleBrandingRequestId));
const currentJob = and(eq(jobs.listId, lists.id), eq(jobs.inputHash, currentInput));
const unlocked = or(isNull(jobs.leaseUntil), lte(jobs.leaseUntil, sql`now()`));

export async function loadBrandingRequest(listId: string) {
    const [row] = await db.select({ title: displayTitle, requestId: lists.titleBrandingRequestId })
        .from(lists).where(and(eq(lists.id, listId), requested));
    return row?.requestId ? { title: row.title, requestId: row.requestId } : null;
}

export async function isBrandingRequestCurrent(listId: string, hash: string, requestId: string) {
    const [row] = await db.select({ id: lists.id }).from(lists)
        .where(and(eq(lists.id, listId), requested, eq(lists.titleBrandingRequestId, requestId), eq(currentInput, hash)));
    return Boolean(row);
}

function requestStillCurrent(listId: string, inputHash: string, requestId: string) {
    return exists(db.select({ id: lists.id }).from(lists)
        .where(and(eq(lists.id, listId), requested, eq(lists.titleBrandingRequestId, requestId), eq(currentInput, inputHash))));
}

export async function claimBrandingJob(listId: string, hash: string, requestId: string) {
    // The guarded insert also covers a deck deleted between loading and claiming.
    await db.execute(sql`insert into ${jobs} (list_id, input_hash)
        select ${lists.id}, ${hash} from ${lists}
        where ${lists.id} = ${listId} and ${requested}
          and ${lists.titleBrandingRequestId} = ${requestId} and ${currentInput} = ${hash}
        on conflict (list_id, input_hash) do nothing`);
    const token = randomUUID();
    const [row] = await db.update(jobs).set({
        leaseToken: token,
        leaseUntil: new Date(Date.now() + BRANDING_LIMITS.leaseMs),
        attempts: sql`${jobs.attempts} + 1`,
    }).where(and(eq(jobs.listId, listId), eq(jobs.inputHash, hash), eq(jobs.status, 'pending'),
        unlocked, lt(jobs.attempts, BRANDING_LIMITS.attempts), lte(jobs.nextAttemptAt, sql`now()`),
        requestStillCurrent(listId, hash, requestId)))
        .returning({ attempts: jobs.attempts });
    return row ? { token, attempts: row.attempts } : null;
}

export async function saveBrandingAsset(asset: ApprovedAsset) {
    await db.insert(deckTitleAssets).values({
        id: asset.id, commonsPageId: asset.provenance.pageId, provenance: asset.provenance, payload: asset.payload,
    }).onConflictDoNothing();
}

export async function brandingSourceRevoked(pageId: number) {
    return (await db.select({ id: deckTitleRevocations.commonsPageId }).from(deckTitleRevocations)
        .where(eq(deckTitleRevocations.commonsPageId, pageId)).limit(1)).length > 0;
}

export async function completeBrandingJob(listId: string, hash: string, requestId: string, token: string, result: DiscoveryResult | null) {
    const [row] = await db.update(jobs).set({
        status: result ? 'ready' : 'no_match', topic: result?.topic ?? null,
        fontId: result?.font?.id ?? null, wordmarkId: result?.wordmark?.id ?? null,
        leaseToken: null, leaseUntil: null, lastError: null,
    }).where(and(eq(jobs.listId, listId), eq(jobs.inputHash, hash), eq(jobs.leaseToken, token),
        requestStillCurrent(listId, hash, requestId))).returning({ id: jobs.listId });
    return Boolean(row);
}

export async function releaseBrandingJob(listId: string, hash: string, token: string, attempts: number, failure?: { code: string; retryMs: number }) {
    await db.update(jobs).set({
        leaseToken: null, leaseUntil: null,
        status: failure && attempts >= BRANDING_LIMITS.attempts ? 'failed' : 'pending',
        lastError: failure?.code ?? null,
        ...(failure ? { nextAttemptAt: new Date(Date.now() + Math.max(failure.retryMs, BRANDING_LIMITS.retryMs * attempts)) }
            : { attempts: sql`greatest(0, ${jobs.attempts} - 1)` }),
    }).where(and(eq(jobs.listId, listId), eq(jobs.inputHash, hash), eq(jobs.leaseToken, token)));
}

export async function dueBrandingRequests() {
    await db.update(jobs).set({ status: 'failed', lastError: 'interrupted', leaseUntil: null, leaseToken: null })
        .where(and(eq(jobs.status, 'pending'), unlocked, sql`${jobs.attempts} >= ${BRANDING_LIMITS.attempts}`));
    return db.select({ id: lists.id }).from(lists).leftJoin(jobs, currentJob)
        .where(and(requested, or(isNull(jobs.listId), and(eq(jobs.status, 'pending'), unlocked,
            lt(jobs.attempts, BRANDING_LIMITS.attempts), lte(jobs.nextAttemptAt, sql`now()`)))))
        .orderBy(sql`${jobs.nextAttemptAt} asc nulls first`, asc(lists.id)).limit(BRANDING_LIMITS.scanBatch);
}

const allowedSource = notExists(db.select({ id: deckTitleRevocations.commonsPageId }).from(deckTitleRevocations)
    .where(eq(deckTitleRevocations.commonsPageId, deckTitleAssets.commonsPageId)));

export async function readBrandingResult(listId: string, hash: string) {
    return db.select({
        topic: jobs.topic, id: deckTitleAssets.id,
        kind: sql<string>`${deckTitleAssets.payload}->>'kind'`,
        src: sql<string | null>`${deckTitleAssets.payload}->>'src'`,
        width: sql<string | null>`${deckTitleAssets.payload}->>'width'`,
        height: sql<string | null>`${deckTitleAssets.payload}->>'height'`,
        format: sql<string | null>`${deckTitleAssets.payload}->>'format'`,
        weight: sql<string | null>`${deckTitleAssets.payload}->>'weight'`,
    }).from(lists).innerJoin(jobs, currentJob)
        .innerJoin(deckTitleAssets, or(eq(deckTitleAssets.id, jobs.wordmarkId), eq(deckTitleAssets.id, jobs.fontId)))
        .where(and(eq(lists.id, listId), requested, eq(jobs.inputHash, hash), eq(jobs.status, 'ready'), allowedSource));
}

export async function readActiveBrandingFont(id: string) {
    const [row] = await db.select({ payload: deckTitleAssets.payload }).from(deckTitleAssets)
        .where(and(eq(deckTitleAssets.id, id), allowedSource, exists(
            db.select({ id: jobs.listId }).from(lists).innerJoin(jobs, currentJob)
                .where(and(requested, eq(jobs.fontId, id), eq(jobs.status, 'ready')))
        )));
    return row?.payload.kind === 'font' ? row.payload : null;
}

export async function revokeBrandingSource(pageId: number) {
    await db.insert(deckTitleRevocations).values({ commonsPageId: pageId }).onConflictDoNothing();
}
