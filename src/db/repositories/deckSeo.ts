import { randomUUID } from 'node:crypto';
import { and, asc, eq, isNull, lt, lte, or, sql } from 'drizzle-orm';
import { db } from '../index';
import { cards, deckSeoJobs, lists } from '../schema';
import { CAPTION_VERSION, DECK_SEO_LIMITS, DECK_SEO_VERSION } from '../../lib/deckSeo/config';
import { captionFingerprint } from '../../lib/deckSeo/content';
import type { DeckSeoDescriptions } from '../../lib/deckSeo/types';

export async function prepareSeoJob(listId: string, inputHash: string, retry = false) {
    const changed = sql`${deckSeoJobs.inputHash} is distinct from ${inputHash} or ${retry}`;
    await db.insert(deckSeoJobs).values({ listId, inputHash }).onConflictDoUpdate({
        target: deckSeoJobs.listId,
        set: { inputHash, pending: sql`case when ${changed} then true else ${deckSeoJobs.pending} end`,
            attempts: sql`case when ${changed} then 0 else ${deckSeoJobs.attempts} end`,
            nextAttemptAt: sql`case when ${changed} then now() else ${deckSeoJobs.nextAttemptAt} end`,
            updatedAt: new Date() },
    });
}

export async function acquireSeoJob(listId: string, inputHash: string) {
    const now = new Date();
    const token = randomUUID();
    const [row] = await db.update(deckSeoJobs).set({ leaseToken: token, leaseUntil: new Date(now.getTime() + DECK_SEO_LIMITS.leaseMs) })
        .where(and(eq(deckSeoJobs.listId, listId), eq(deckSeoJobs.inputHash, inputHash), eq(deckSeoJobs.pending, true),
            lt(deckSeoJobs.attempts, DECK_SEO_LIMITS.maxAttempts), lte(deckSeoJobs.nextAttemptAt, sql`now()`),
            or(isNull(deckSeoJobs.leaseUntil), lt(deckSeoJobs.leaseUntil, now)))).returning();
    return row ? { token, attempts: row.attempts } : null;
}

export async function finishSeoJob(listId: string, inputHash: string, token: string, error?: string, interrupted = false) {
    await db.update(deckSeoJobs).set({ leaseToken: null, leaseUntil: null, updatedAt: new Date(),
        pending: error ? sql`${deckSeoJobs.attempts} + 1 < ${DECK_SEO_LIMITS.maxAttempts}` : interrupted,
        attempts: error ? sql`${deckSeoJobs.attempts} + 1` : 0,
        lastError: error ?? null,
        nextAttemptAt: new Date(Date.now() + (error ? DECK_SEO_LIMITS.retryMs : 0)),
    }).where(and(eq(deckSeoJobs.listId, listId), eq(deckSeoJobs.leaseToken, token), eq(deckSeoJobs.inputHash, inputHash)));
    // An edit can replace the requested hash while this run holds the lease.
    await db.update(deckSeoJobs).set({ leaseToken: null, leaseUntil: null })
        .where(and(eq(deckSeoJobs.listId, listId), eq(deckSeoJobs.leaseToken, token)));
}

export async function saveImageDescription(card: { id: string; imageURL: string }, description: string) {
    const rows = await db.update(cards).set({ imageDescription: description,
        captionFingerprint: captionFingerprint(card.imageURL), captionVersion: CAPTION_VERSION })
        .where(and(eq(cards.id, card.id), eq(cards.imageURL, card.imageURL), eq(cards.verified, 'verified')))
        .returning({ id: cards.id });
    return rows.length > 0;
}

export async function saveDeckDescriptions(listId: string, fingerprint: string, descriptions: DeckSeoDescriptions) {
    await db.update(lists).set({ seoDescriptions: descriptions, seoFingerprint: fingerprint,
        seoVersion: DECK_SEO_VERSION, seoGeneratedAt: new Date(), updatedAt: new Date() }).where(eq(lists.id, listId));
}

export async function seoCandidateIds() {
    const rows = await db.select({ id: lists.id }).from(lists).leftJoin(deckSeoJobs, eq(deckSeoJobs.listId, lists.id))
        .where(and(eq(lists.privacy, 'public'), eq(lists.verified, 'verified'),
            sql`exists (select 1 from ${cards} where ${cards.listId} = ${lists.id} and ${cards.verified} = 'verified')`))
        .orderBy(sql`${deckSeoJobs.updatedAt} asc nulls first`, asc(lists.id));
    return rows.map(row => row.id);
}
