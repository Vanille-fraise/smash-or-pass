/**
 * Debounced restore of manually verified (censored) cards.
 *
 * When an admin manually verifies a censored card in the dashboard, the card is
 * NOT re-inserted immediately. Instead the `moderation_log` entry is claimed
 * (`manuallyVerified = true`, `verifiedAt = now`) and a debounced batch is
 * scheduled: every new verification resets a VERIFY_DEBOUNCE_MS timer so a burst
 * of approvals becomes ONE Modal run (one GPU container) instead of one per card.
 *
 * When the timer fires, every still-pending entry is pushed through the shared
 * `processCards()` driver in a single call, and each card row is inserted by the
 * pipeline ONLY once its parallax assets are `ready` -- so a card never appears
 * in a list before it has been properly processed.
 *
 * The debounce is DB-timestamp-driven (not an in-memory setTimeout) because the
 * app is serverless: the wait happens inside the verify route's `after()` hook,
 * and the newest pending `verifiedAt` is the single source of truth for who owns
 * the batch. This keeps working across cold instances and concurrent requests.
 */

import { and, desc, eq, inArray, isNotNull } from 'drizzle-orm';

import { db } from '../db/index';
import { lists, moderationLog } from '../db/schema';
import { getAllCardsForList, getCardById } from '../db/repositories/lists';
import { processCards, type ProcessCardInput } from './cardImagePipeline';

/** Manual verifications are debounced by this window; each new verify resets it. */
export const VERIFY_DEBOUNCE_MS = 180_000;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** moderation_log rows awaiting a debounced restore. */
const pendingCondition = and(
    eq(moderationLog.manuallyVerified, true),
    isNotNull(moderationLog.verifiedAt)
);

/** Newest pending `verifiedAt`, or null when nothing is waiting. */
async function latestPendingVerifiedAt(): Promise<Date | null> {
    const [row] = await db
        .select({ verifiedAt: moderationLog.verifiedAt })
        .from(moderationLog)
        .where(pendingCondition)
        .orderBy(desc(moderationLog.verifiedAt))
        .limit(1);
    return row?.verifiedAt ?? null;
}

/**
 * Debounced trigger scheduled from the verify route's `after()` hook. Sleeps
 * until the newest pending verification is VERIFY_DEBOUNCE_MS old, then -- only
 * if no newer verify took over the timer -- runs one batch. Every verify call
 * re-schedules this, so the effective timer resets on each manual verification.
 */
export async function scheduleManualVerificationBatch(): Promise<void> {
    const scheduledFor = await latestPendingVerifiedAt();
    if (!scheduledFor) return;

    const waitMs = scheduledFor.getTime() + VERIFY_DEBOUNCE_MS - Date.now();
    if (waitMs > 0) await sleep(waitMs);

    // If a newer verification landed while we slept, its own trigger owns the
    // batch; bail so we never process a partial set nor double-run the batch.
    const newest = await latestPendingVerifiedAt();
    if (!newest || newest.getTime() !== scheduledFor.getTime()) return;

    await runManualVerificationBatch();
}

/**
 * Runs the image pipeline for every pending manual verification in ONE Modal
 * call (across lists), inserting each card only when its assets are ready.
 * Exported for the debounced trigger above; kept separate so the batch logic is
 * testable independently of the timing.
 */
export async function runManualVerificationBatch(): Promise<void> {
    const pending = await db.select().from(moderationLog).where(pendingCondition);
    if (pending.length === 0) return;

    const inputs: ProcessCardInput[] = [];
    const handledIds: string[] = [];
    // Append-at-end position per list, advanced as we queue cards for that list.
    const nextPositionByList = new Map<string, number>();

    for (const entry of pending) {
        handledIds.push(entry.id);

        // A restore needs the full snapshot and a live parent list.
        if (!entry.cardId || !entry.listId || !entry.cardName || !entry.imageURL) {
            continue;
        }

        const [list, existingCard] = await Promise.all([
            db.select({ id: lists.id }).from(lists).where(eq(lists.id, entry.listId)).limit(1),
            getCardById(entry.cardId),
        ]);

        // Parent list gone, or the card already came back (re-publish): nothing
        // to restore. verifiedAt is cleared below so it stops rescheduling.
        if (list.length === 0 || existingCard) {
            continue;
        }

        let position = nextPositionByList.get(entry.listId);
        if (position === undefined) {
            const listCards = await getAllCardsForList(entry.listId);
            position = listCards.reduce((max, c) => Math.max(max, c.position), -1) + 1;
        }
        nextPositionByList.set(entry.listId, position + 1);

        inputs.push({
            id: entry.cardId,
            imageURL: entry.imageURL,
            card: {
                listId: entry.listId,
                creatorId: entry.creatorId,
                name: entry.cardName,
                description: entry.cardDescription,
                position,
            },
        });
    }

    // One Modal run for the whole batch: one /accept, one GPU container. The
    // pipeline inserts each card row only when its assets reach `ready`.
    if (inputs.length > 0) {
        try {
            const result = await processCards(inputs);
            const failed = result.outcomes.filter((outcome) => !outcome.ok);
            if (failed.length > 0) {
                // Failed cards are NOT inserted; their card_images row stays
                // `failed`. Logged for diagnosis (the card row does not exist so
                // the backfill script cannot re-pick it up automatically).
                console.error('[manual-verify] cards failed to process (not restored):', failed);
            }
        } catch (error) {
            console.error('[manual-verify] batch pipeline failed:', error);
        }
    }

    // Terminal: clear verifiedAt on every handled entry (success or failure) so
    // it stops rescheduling. The audit flag `manuallyVerified` stays true.
    await db
        .update(moderationLog)
        .set({ verifiedAt: null })
        .where(inArray(moderationLog.id, handledIds));
}
