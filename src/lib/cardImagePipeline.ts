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
 *   2. calls the Modal `/process` web endpoint as ONE batch (one warm GPU, one
 *      cold start),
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

import { eq, inArray } from 'drizzle-orm';

import { db } from '../db/index';
import { cardImages, cards } from '../db/schema';
import { getPresignedUploadUrl } from './r2';
import { generateUuid } from './uuid';

/** Keep in sync with PIPELINE_VERSION in scripts/image-pipeline/modal/modal_app.py. */
export const CARD_IMAGE_PIPELINE_VERSION = 'modal-1.0.0';

/** Presigned PUT lifetime: long enough to survive a Modal cold start + batch. */
const PRESIGNED_UPLOAD_EXPIRES_SECONDS = 900;

/**
 * Last-resort client hang guard (NOT a cost guard). It must exceed the L4
 * scheduling wait + the Modal function `timeout` (300s) + batch processing, so
 * it never aborts a request that is merely waiting for capacity or still
 * legitimately working. Actual billing is bounded server-side by the watchdog +
 * `timeout` + `max_containers=1`; a client abort does NOT cancel Modal
 * provisioning, so this stays deliberately generous.
 */
const MODAL_REQUEST_TIMEOUT_MS = 900_000;

/**
 * Modal's web edge replies to a cold-start request with `303 See Other` (Node
 * may surface it as an opaque redirect, status 0) pointing back at the SAME url,
 * expecting the client to re-request until the GPU container is ready. Following
 * that redirect would downgrade our POST to a GET (per the Fetch spec) and hang
 * POST-only `/process`, so we set `redirect: 'manual'` and re-POST ourselves
 * within these bounds.
 */
const MODAL_COLD_START_RETRY_DELAY_MS = 3_000; // polite wait between re-POSTs (Modal's own retry loop is tighter)
const MODAL_COLD_START_MAX_ATTEMPTS = 200; // backstop; the MODAL_REQUEST_TIMEOUT_MS signal is the real bound

/** Placeholder kind used while a row is claimed but Modal has not reported yet. */
const CLAIM_PLACEHOLDER_KIND = 'scene';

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
};

export type ProcessCardsOptions = {
    /** Reprocess cards whose row is already `ready`. */
    force?: boolean;
    /** Optional progress callback fired once per card after persistence. */
    onResult?: (outcome: ProcessCardOutcome) => void;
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

/** Shape of one item in the Modal `/process` response. */
type ModalResultItem = {
    id: string;
    ok: boolean;
    kind?: CardImageKind;
    foregroundUrl?: string | null;
    depthUrl?: string | null;
    colorStats?: CardImageColorStats | null;
    depthMin?: number;
    depthRange?: number;
    width?: number;
    height?: number;
    error?: string;
};

type ModalProcessResponse = {
    results: ModalResultItem[];
    pipelineVersion?: string;
};

function readModalConfig(): { url: string; secret: string } {
    const url = process.env.CARD_IMAGE_MODAL_URL;
    const secret = process.env.CARD_IMAGE_MODAL_SECRET;
    if (!url || !secret) {
        throw new Error(
            'Card image pipeline is not configured: set CARD_IMAGE_MODAL_URL and CARD_IMAGE_MODAL_SECRET.'
        );
    }
    return { url: url.replace(/\/+$/, ''), secret };
}

/**
 * Runs the Modal image pipeline for a batch of cards and persists the results.
 *
 * Safe to call repeatedly: already-`ready` cards are skipped unless `force`.
 * Individual card failures are recorded (`status='failed'`) and never throw, so
 * one bad image cannot break a list verification or a backfill chunk.
 */
export async function processCards(
    inputCards: ProcessCardInput[],
    opts: ProcessCardsOptions = {}
): Promise<ProcessCardsResult> {
    const { force = false, onResult } = opts;

    if (inputCards.length === 0) {
        return { total: 0, processed: 0, skipped: 0, ready: 0, failed: 0, outcomes: [] };
    }

    const { url, secret } = readModalConfig();

    // 1. Load the current pipeline state for these cards (one round-trip).
    const ids = inputCards.map((card) => card.id);
    const stateRows = await db
        .select({
            cardId: cards.id,
            cardImageId: cards.cardImageId,
            status: cardImages.status,
        })
        .from(cards)
        .leftJoin(cardImages, eq(cards.cardImageId, cardImages.id))
        .where(inArray(cards.id, ids));

    const stateByCardId = new Map(stateRows.map((row) => [row.cardId, row]));

    // 2. Decide what actually needs work.
    const toProcess: ProcessCardInput[] = [];
    let skipped = 0;
    for (const card of inputCards) {
        if (!card.imageURL) {
            skipped += 1;
            continue;
        }
        const state = stateByCardId.get(card.id);
        if (!force && state?.status === 'ready') {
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
    const existingImageIds: string[] = [];

    for (const card of toProcess) {
        const state = stateByCardId.get(card.id);
        if (state?.cardImageId) {
            imageIdByCardId.set(card.id, state.cardImageId);
            existingImageIds.push(state.cardImageId);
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
        // Link each card to its freshly created row.
        await Promise.all(
            newRows.map(({ card, imageId }) =>
                db.update(cards).set({ cardImageId: imageId }).where(eq(cards.id, card.id))
            )
        );
    }

    if (existingImageIds.length > 0) {
        await db
            .update(cardImages)
            .set({ status: 'processing', error: null, updatedAt: now })
            .where(inArray(cardImages.id, existingImageIds));
    }

    // 4. Presign R2 PUT URLs (foreground + depth) for every claimed card.
    const items = await Promise.all(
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

    // 5. Call Modal once for the whole batch.
    //
    // Modal's web edge answers a cold-start request with `303 See Other` (Node
    // may surface it as an opaque redirect, status 0) pointing back at the SAME
    // url, expecting the client to re-request until the GPU container is ready.
    // Letting fetch follow it would downgrade our POST to a GET and hang
    // POST-only `/process` forever (observed: idle container billing, no batch
    // ever routed). So we disable auto-redirect and re-POST the same body
    // ourselves, bounded by attempt count + one overall AbortSignal. A client
    // abort never cancels Modal provisioning, so the server-side watchdog +
    // `timeout` + `max_containers=1` remain the real cost guard.
    let modalResults: ModalResultItem[];
    try {
        const coldStartSignal = AbortSignal.timeout(MODAL_REQUEST_TIMEOUT_MS);
        const requestBody = JSON.stringify({ items });
        const isColdStartRedirect = (r: Response): boolean =>
            r.status === 0 || (r.status >= 300 && r.status < 400);

        let response: Response | undefined;
        const startedAt = Date.now();
        for (let attempt = 1; attempt <= MODAL_COLD_START_MAX_ATTEMPTS; attempt += 1) {
            response = await fetch(`${url}/process`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${secret}`,
                },
                body: requestBody,
                redirect: 'manual', // never let a 303 downgrade POST -> GET
                signal: coldStartSignal,
            });

            if (!isColdStartRedirect(response)) break;

            const elapsedS = Math.round((Date.now() - startedAt) / 1000);
            if (attempt === 1 || attempt % 5 === 0) {
                console.warn(
                    `[card-image-pipeline] Modal cold start (HTTP ${response.status}); re-POST #${attempt}, ${elapsedS}s elapsed`
                );
            }
            await new Promise((resolve) => setTimeout(resolve, MODAL_COLD_START_RETRY_DELAY_MS));
        }

        if (!response || isColdStartRedirect(response)) {
            throw new Error(
                `Modal /process never became ready (still redirecting after ${MODAL_COLD_START_MAX_ATTEMPTS} attempts)`
            );
        }

        if (!response.ok) {
            const text = await response.text().catch(() => '');
            throw new Error(`Modal /process responded ${response.status}: ${text.slice(0, 300)}`);
        }

        const payload = (await response.json()) as ModalProcessResponse;
        modalResults = Array.isArray(payload.results) ? payload.results : [];
    } catch (error) {
        // Total request failure: mark every claimed row failed so the backfill
        // script retries later instead of leaving rows stuck in `processing`.
        const message = error instanceof Error ? error.message : String(error);
        await markAllFailed(imageIdByCardId, message);
        const outcomes = toProcess.map<ProcessCardOutcome>((card) => ({
            id: card.id,
            ok: false,
            error: message,
        }));
        if (onResult) outcomes.forEach(onResult);
        return {
            total: inputCards.length,
            processed: toProcess.length,
            skipped,
            ready: 0,
            failed: outcomes.length,
            outcomes,
        };
    }

    // 6. Persist each result (ready / failed) and build the outcome list.
    const outcomes: ProcessCardOutcome[] = [];
    let ready = 0;
    let failed = 0;

    await Promise.all(
        modalResults.map(async (result) => {
            const imageId = imageIdByCardId.get(result.id);
            if (!imageId) return; // Modal echoed an id we did not send; ignore.

            if (result.ok) {
                await db
                    .update(cardImages)
                    .set({
                        foregroundUrl: result.foregroundUrl ?? null,
                        depthUrl: result.depthUrl ?? null,
                        kind: (result.kind ?? CLAIM_PLACEHOLDER_KIND) as CardImageKind,
                        width: result.width ?? null,
                        height: result.height ?? null,
                        colorStats: (result.colorStats ?? null) as CardImageColorStats | null,
                        depthMin: result.depthMin ?? 0,
                        depthRange: result.depthRange ?? 1,
                        status: 'ready',
                        error: null,
                        pipelineVersion: CARD_IMAGE_PIPELINE_VERSION,
                        updatedAt: new Date(),
                    })
                    .where(eq(cardImages.id, imageId));
                ready += 1;
                outcomes.push({ id: result.id, ok: true, kind: result.kind });
            } else {
                await db
                    .update(cardImages)
                    .set({
                        status: 'failed',
                        error: result.error ?? 'unknown error',
                        updatedAt: new Date(),
                    })
                    .where(eq(cardImages.id, imageId));
                failed += 1;
                outcomes.push({ id: result.id, ok: false, error: result.error });
            }
        })
    );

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

async function markAllFailed(
    imageIdByCardId: Map<string, string>,
    message: string
): Promise<void> {
    const imageIds = [...imageIdByCardId.values()];
    if (imageIds.length === 0) return;
    await db
        .update(cardImages)
        .set({ status: 'failed', error: message, updatedAt: new Date() })
        .where(inArray(cardImages.id, imageIds));
}
