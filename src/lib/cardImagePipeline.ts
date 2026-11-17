/**
 * Shared card-image pipeline driver.
 *
 * This is the single TypeScript entry point that turns raw card images into
 * parallax assets. It is used by BOTH:
 *   - the local backfill/update script (scripts/backfill-card-images.ts), and
 *   - the live `after()` hook in the moderation check-list route.
 *
 * All heavy image work (Lucida matting, Depth-Anything-3, scalar precompute)
 * runs on the Modal serverless GPU (scripts/image-pipeline/modal/modal_app.py).
 * This module never processes pixels itself; it only:
 *   1. presigns short-lived R2 PUT URLs so Modal can upload the cutout + depth
 *      PNGs without ever holding R2 credentials or DB access,
 *   2. submits the batch to the Modal CPU web front (`POST /accept`), which
 *      spawns the L4 GPU worker and returns a call id, then polls
 *      `GET /result/{call_id}` until the batch finishes -- short requests that
 *      never hit Modal's 150s web-function HTTP timeout (one warm GPU, one cold
 *      start),
 *   3. persists the returned scalars into `card_images` (Neon) via Drizzle and
 *      links each card through `cards.cardImageId`.
 *
 * The flow is idempotent and resumable: cards whose `card_images` row is
 * already `ready` are skipped unless `force` is set, and every card sent to
 * Modal is claimed as `processing` first so an interrupted run can be picked up
 * again (the backfill script stale-resets old `processing` rows).
 *
 * Env (`.env.local`):
 *   CARD_IMAGE_MODAL_URL     base URL of the deployed Modal web endpoint
 *   CARD_IMAGE_MODAL_SECRET  bearer secret shared with the Modal function
 *   (R2 + DATABASE_URL are already required by ./r2 and ../db)
 */

import { and, eq, inArray, isNull, sql } from 'drizzle-orm';

import { db } from '../db/index';
import { cardImages, cards } from '../db/schema';
import { mapLimit } from './concurrency';
import { getPresignedUploadUrl } from './r2';
import { generateUuid } from './uuid';
import { modalHttpTransport } from './cardImageModal';
import { completeImageResults, recoverImageJob } from './cardImageRecovery';

/** Keep in sync with PIPELINE_VERSION in scripts/image-pipeline/modal/modal_app.py. */
export const CARD_IMAGE_PIPELINE_VERSION = 'modal-1.2.1';

/**
 * Presigned PUT lifetime. Must outlast the WHOLE list: every URL is presigned up
 * front (one transport call now), then the L4 cold start (~165s GPU scheduling +
 * model load) plus processing every image, because Modal uploads each PNG to R2
 * as it processes that item. 6h covers a multi-hour list at the measured
 * ~0.42s/img with generous headroom (R2 allows up to 7 days).
 */
const PRESIGNED_UPLOAD_EXPIRES_SECONDS = 21600;

/** Placeholder kind used while a row is claimed but Modal has not reported yet. */
const CLAIM_PLACEHOLDER_KIND = 'scene';

/**
 * Cap on concurrent DB statements. The driver is neon-http, so every statement
 * is its own HTTP request and an uncapped chunk-sized `Promise.all` (500 cards =
 * 500 sockets at once) exhausts the pool: measured on a 500-query fan-out, 63
 * rejected with `Error connecting to database: TypeError: fetch failed`, versus
 * 0 at a cap of 8 -- which is also ~7x faster than one statement at a time.
 * Same cap the recap image fetcher uses for the same dropped-connection reason.
 */
const DB_WRITE_CONCURRENCY = 8;

export type CardImageKind = 'transparent' | 'cutout' | 'scene';

/** Color scalars exactly as computed by Modal (mirrors the frontend ImageStats). */
export type CardImageColorStats = {
    hist: number[]; // 256-bin sRGB-encoded luminance histogram
    total: number;
    chanSum: [number, number, number]; // per-channel linear-light sums
    logLumSum: number;
};

export type ProcessCardInput = {
    id: string;
    imageURL: string;
    /**
     * Set only by the manual-verification restore, where the `cards` row does
     * NOT exist yet: insert it as `verified` once this card's assets are `ready`
     * (see the persistence step). Normal callers (check-list, backfill) omit it
     * because their card rows already exist and only need `cardImageId` linked.
     */
    card?: {
        listId: string;
        creatorId: string;
        name: string;
        description: string | null;
        position: number;
    };
};

export type ProcessCardsOptions = {
    /** Reprocess cards whose row is already `ready`. */
    force?: boolean;
    /** Optional progress callback fired once per card after persistence. */
    onResult?: (outcome: ProcessCardOutcome) => void;
    /**
     * Compute backend for the presigned batch. Defaults to the Modal L4 web
     * endpoint; the local transition backfill injects a subprocess transport
     * that runs the identical compute on the Mac. R2 presigning and DB
     * persistence are shared by every transport, so outputs stay identical.
     */
    transport?: PipelineTransport;
};

export type ProcessCardOutcome = {
    id: string;
    ok: boolean;
    kind?: CardImageKind;
    error?: string;
};

export type ProcessCardsResult = {
    /** Cards passed in. */
    total: number;
    /** Cards actually sent to Modal. */
    processed: number;
    /** Cards skipped (already ready, or no source image). */
    skipped: number;
    ready: number;
    failed: number;
    outcomes: ProcessCardOutcome[];
};

/** Shape of one item in the Modal `/result` job payload. */
export type ModalResultItem = {
    id: string;
    ok: boolean;
    kind?: CardImageKind;
    foregroundUrl?: string | null;
    depthUrl?: string | null;
    colorStats?: CardImageColorStats | null;
    depthMin?: number;
    depthRange?: number;
    edgeJump?: number | null;
    width?: number;
    height?: number;
    error?: string;
};

export type ModalProcessResponse = {
    results: ModalResultItem[];
    pipelineVersion?: string;
    truncated?: boolean;
};

/** One presigned work item handed to a transport (Modal HTTP or local runner). */
export type PipelineItem = {
    id: string;
    sourceUrl: string;
    foregroundPutUrl: string;
    foregroundPublicUrl: string;
    depthPutUrl: string;
    depthPublicUrl: string;
};

/**
 * Submits presigned items to a compute backend and returns the result payload.
 * The default is `modalHttpTransport` (Modal L4); the local transition backfill
 * injects a transport that spawns scripts/image-pipeline/local_runner.py so the
 * SAME presign + persist path runs Modal's compute on the Mac instead.
 */
export type PipelineTransport = (
    items: PipelineItem[],
    onAccepted?: (callId: string) => Promise<void>
) => Promise<ModalProcessResponse>;

type ImageClaim = {
    id: string;
    imageId: string;
    sourceUrl: string;
    callId: string | null;
    updatedAt: Date;
};

async function persistImageResult(claim: ImageClaim, result: ModalResultItem, version = CARD_IMAGE_PIPELINE_VERSION) {
    const values = result.ok ? {
        foregroundUrl: result.foregroundUrl ?? null,
        depthUrl: result.depthUrl ?? null,
        kind: result.kind ?? CLAIM_PLACEHOLDER_KIND,
        width: result.width ?? null,
        height: result.height ?? null,
        colorStats: result.colorStats ?? null,
        depthMin: result.depthMin ?? 0,
        depthRange: result.depthRange ?? 1,
        edgeJump: result.edgeJump ?? null,
        status: 'ready',
        error: null,
        pipelineVersion: version,
    } : { status: 'failed', error: result.error ?? 'unknown error' };
    const saved = await db.update(cardImages).set({ ...values, pipelineCallId: null, updatedAt: new Date() })
        .where(and(
            eq(cardImages.id, claim.imageId),
            inArray(cardImages.status, ['queued', 'processing']),
            eq(cardImages.originalUrl, claim.sourceUrl),
            // PostgreSQL defaults retain microseconds; JavaScript dates retain milliseconds.
            eq(sql`date_trunc('milliseconds', ${cardImages.updatedAt})`, claim.updatedAt.toISOString()),
            claim.callId ? eq(cardImages.pipelineCallId, claim.callId) : isNull(cardImages.pipelineCallId),
        )).returning({ id: cardImages.id });
    return saved.length > 0;
}

/** Recover accepted jobs without starting another GPU run. Writes are guarded
 * by the original claim, so concurrent polls and later edits cannot overwrite it. */
export async function recoverCardImages(inputCards: ProcessCardInput[]) {
    if (!inputCards.length) return;
    const claims = await db.select({
        id: cards.id, imageId: cardImages.id, sourceUrl: cards.imageURL,
        callId: cardImages.pipelineCallId, updatedAt: cardImages.updatedAt,
    }).from(cards).innerJoin(cardImages, eq(cards.cardImageId, cardImages.id))
        .where(and(inArray(cards.id, inputCards.map(card => card.id)),
            inArray(cardImages.status, ['queued', 'processing']), eq(cardImages.originalUrl, cards.imageURL)));
    const jobs = new Map<string | null, ImageClaim[]>();
    for (const claim of claims) {
        const rows = jobs.get(claim.callId);
        if (rows) rows.push(claim);
        else jobs.set(claim.callId, [claim]);
    }
    // Each job already writes its rows with bounded concurrency.
    for (const rows of jobs.values()) {
        const finished = await recoverImageJob(rows);
        const byId = new Map(rows.map(claim => [claim.id, claim]));
        await mapLimit(finished.results, DB_WRITE_CONCURRENCY, async result => {
            await persistImageResult(byId.get(result.id)!, result, finished.pipelineVersion);
        });
    }
}

/**
 * Runs the card-image pipeline for a batch of cards and persists the results.
 *
 * The compute backend is pluggable via `opts.transport` (default: the Modal L4
 * web endpoint above); the local transition backfill injects a subprocess
 * transport that runs the identical compute on the Mac. R2 presigning and DB
 * persistence below are shared by every transport, so outputs are identical.
 *
 * Safe to call repeatedly: already-`ready` cards are skipped unless `force`.
 * Individual card failures are recorded (`status='failed'`) and never throw, so
 * one bad image cannot break a list verification or a backfill chunk.
 */
export async function processCards(
    inputCards: ProcessCardInput[],
    opts: ProcessCardsOptions = {}
): Promise<ProcessCardsResult> {
    const { force = false, onResult, transport = modalHttpTransport } = opts;

    if (inputCards.length === 0) {
        return { total: 0, processed: 0, skipped: 0, ready: 0, failed: 0, outcomes: [] };
    }

    // 1. Load the current pipeline state for these cards (one round-trip).
    const ids = inputCards.map((card) => card.id);
    const stateRows = await db
        .select({
            cardId: cards.id,
            cardImageId: cards.cardImageId,
            status: cardImages.status,
            originalUrl: cardImages.originalUrl,
        })
        .from(cards)
        .leftJoin(cardImages, eq(cards.cardImageId, cardImages.id))
        .where(inArray(cards.id, ids));

    const stateByCardId = new Map(stateRows.map((row) => [row.cardId, row]));

    // Inputs keyed by card id so the persistence step can insert a deferred
    // card row (manual-verification restore) alongside its ready assets.
    const inputByCardId = new Map(inputCards.map((card) => [card.id, card]));

    // 2. Decide what actually needs work.
    const toProcess: ProcessCardInput[] = [];
    let skipped = 0;
    for (const card of inputCards) {
        if (!card.imageURL) {
            skipped += 1;
            continue;
        }
        const state = stateByCardId.get(card.id);
        if (!force && state?.status === 'ready' && state.originalUrl === card.imageURL) {
            skipped += 1;
            continue;
        }
        toProcess.push(card);
    }

    if (toProcess.length === 0) {
        return {
            total: inputCards.length,
            processed: 0,
            skipped,
            ready: 0,
            failed: 0,
            outcomes: [],
        };
    }

    // 3. Claim every card with a `processing` row so the run is resumable, and
    //    resolve the card_images id we will write results into.
    const imageIdByCardId = new Map<string, string>();
    const newRows: { card: ProcessCardInput; imageId: string }[] = [];
    const existingImages: { card: ProcessCardInput; imageId: string }[] = [];

    for (const card of toProcess) {
        const state = stateByCardId.get(card.id);
        if (state?.cardImageId) {
            imageIdByCardId.set(card.id, state.cardImageId);
            existingImages.push({ card, imageId: state.cardImageId });
        } else {
            const imageId = generateUuid();
            imageIdByCardId.set(card.id, imageId);
            newRows.push({ card, imageId });
        }
    }

    const now = new Date();

    if (newRows.length > 0) {
        await db.insert(cardImages).values(
            newRows.map(({ card, imageId }) => ({
                id: imageId,
                originalUrl: card.imageURL,
                kind: CLAIM_PLACEHOLDER_KIND,
                status: 'processing',
                depthMin: 0,
                depthRange: 1,
                pipelineVersion: CARD_IMAGE_PIPELINE_VERSION,
                createdAt: now,
                updatedAt: now,
            }))
        );
        // Link each card to its freshly created row, capped rather than fired as
        // one Promise.all for the whole chunk (see DB_WRITE_CONCURRENCY).
        await mapLimit(newRows, DB_WRITE_CONCURRENCY, async ({ card, imageId }) => {
            await db.update(cards).set({ cardImageId: imageId }).where(eq(cards.id, card.id));
        });
    }

    await mapLimit(existingImages, DB_WRITE_CONCURRENCY, async ({ card, imageId }) => {
        await db.update(cardImages).set({ originalUrl: card.imageURL, status: 'processing',
            pipelineCallId: null, error: null, updatedAt: now }).where(eq(cardImages.id, imageId));
    });

    // 4-6. Presign R2 PUT URLs for the WHOLE list, hand it to the compute
    //      transport in ONE call, and persist the results. The server owns
    //      chunking now (run_list slices into SERVER_CHUNK chunks and feeds the
    //      single warm GPU back-to-back), so the client sends the entire list at
    //      once and polls one job to completion -- no client-side sub-batching,
    //      no per-100 cold start / model reload.
    const outcomes: ProcessCardOutcome[] = [];
    let ready = 0;
    let failed = 0;

    // Presign R2 PUT URLs (foreground + depth) for every card up front. These
    // must stay valid for the whole (possibly multi-hour) list, hence the 6h
    // PRESIGNED_UPLOAD_EXPIRES_SECONDS.
    const items: PipelineItem[] = await Promise.all(
        toProcess.map(async (card) => {
            const fgKey = `card-images/${card.id}/fg.png`;
            const depthKey = `card-images/${card.id}/depth.png`;
            const [fg, depth] = await Promise.all([
                getPresignedUploadUrl(fgKey, 'image/png', PRESIGNED_UPLOAD_EXPIRES_SECONDS),
                getPresignedUploadUrl(depthKey, 'image/png', PRESIGNED_UPLOAD_EXPIRES_SECONDS),
            ]);
            return {
                id: card.id,
                sourceUrl: card.imageURL,
                foregroundPutUrl: fg.uploadUrl,
                foregroundPublicUrl: fg.publicUrl,
                depthPutUrl: depth.uploadUrl,
                depthPublicUrl: depth.publicUrl,
            };
        })
    );

    // Hand the presigned list to the compute transport. The default runs it on
    // the Modal L4 (accept + poll); the local backfill injects a subprocess
    // transport that runs the identical compute on the Mac. Either backend
    // returns the same { results, truncated } shape, so the persistence below is
    // shared and outputs are identical.
    let modalResults: ModalResultItem[] = [];
    let transportFailed = false;
    let acceptedCallId: string | null = null;
    const claimFor = (id: string): ImageClaim => ({ id, imageId: imageIdByCardId.get(id)!,
        sourceUrl: inputByCardId.get(id)!.imageURL, callId: acceptedCallId, updatedAt: now });
    try {
        const finished = await transport(items, async callId => {
            await db.update(cardImages).set({ pipelineCallId: callId }).where(and(
                inArray(cardImages.id, [...imageIdByCardId.values()]),
                eq(cardImages.status, 'processing'), eq(cardImages.updatedAt, now),
            ));
            acceptedCallId = callId;
        });
        if (finished.truncated) {
            console.warn('[card-image-pipeline] list was TRUNCATED by the cost watchdog (partial results)');
        }
        modalResults = completeImageResults(toProcess.map(card => card.id), finished.results ?? []);
    } catch (error) {
        // Total transport failure: mark the WHOLE list's rows failed so the
        // backfill script retries later instead of leaving them stuck in
        // `processing`. Per-LIST resumability is the trade-off for one
        // continuous warm job; a mid-list failure re-runs the whole list.
        transportFailed = true;
        const message = error instanceof Error ? error.message : String(error);
        await mapLimit(toProcess, DB_WRITE_CONCURRENCY, card =>
            persistImageResult(claimFor(card.id), { id: card.id, ok: false, error: message }));
        toProcess.forEach((card) => {
            outcomes.push({ id: card.id, ok: false, error: message });
        });
        failed += toProcess.length;
    }

    if (!transportFailed) {
        // Persist each result (ready / failed) for the whole list, capped for the
        // same reason as the link step above.
        await mapLimit(modalResults, DB_WRITE_CONCURRENCY, async (result) => {
            const imageId = imageIdByCardId.get(result.id);
            if (!imageId) return; // Modal echoed an id we did not send; ignore.

            if (!await persistImageResult(claimFor(result.id), result)) return;
            if (result.ok) {
                // Deferred insert (manual-verification restore): the card row
                // is created only now that its assets are ready, so a card
                // never appears in a list before it is fully processed.
                // Idempotent against a card recreated meanwhile (re-publish).
                const deferred = inputByCardId.get(result.id)?.card;
                if (deferred) {
                    await db
                        .insert(cards)
                        .values({
                            id: result.id,
                            listId: deferred.listId,
                            creatorId: deferred.creatorId,
                            name: deferred.name,
                            description: deferred.description,
                            imageURL: inputByCardId.get(result.id)?.imageURL ?? '',
                            cardImageId: imageId,
                            position: deferred.position,
                            verified: 'verified',
                        })
                        .onConflictDoNothing();
                }
                ready += 1;
                outcomes.push({ id: result.id, ok: true, kind: result.kind });
            } else {
                failed += 1;
                outcomes.push({ id: result.id, ok: false, error: result.error });
            }
        });
    }

    if (onResult) outcomes.forEach(onResult);

    return {
        total: inputCards.length,
        processed: toProcess.length,
        skipped,
        ready,
        failed,
        outcomes,
    };
}
