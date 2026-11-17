import type { ModalProcessResponse, PipelineTransport } from './cardImagePipeline';

const MODAL_HTTP_TIMEOUT_MS = 160_000;
const MODAL_POLL_INTERVAL_MS = 5_000;
export const MODAL_RECOVERY_TIMEOUT_MS = 10_000;
export const MODAL_BATCH_TIMEOUT_MS = 21_600_000; // matches run_list's six-hour ceiling
export const MODAL_CLAIM_TIMEOUT_MS = 10 * 60_000; // no accepted handle: caller died during setup
const ERROR_PREVIEW_LENGTH = 300;

export class ModalJobError extends Error {}

function readModalConfig() {
    const url = process.env.CARD_IMAGE_MODAL_URL;
    const secret = process.env.CARD_IMAGE_MODAL_SECRET;
    if (!url || !secret) {
        throw new Error('Card image pipeline is not configured: set CARD_IMAGE_MODAL_URL and CARD_IMAGE_MODAL_SECRET.');
    }
    return { url: url.replace(/\/+$/, ''), secret };
}

export function imageJobExpired(updatedAt: Date, callId: string | null, now = Date.now()) {
    const lifetime = callId ? MODAL_BATCH_TIMEOUT_MS : MODAL_CLAIM_TIMEOUT_MS;
    return now - updatedAt.getTime() >= lifetime;
}

/** One short peek, also usable after the original serverless request has ended. */
export async function readModalResult(callId: string, timeoutMs = MODAL_HTTP_TIMEOUT_MS): Promise<ModalProcessResponse | null> {
    const { url, secret } = readModalConfig();
    const response = await fetch(`${url}/result/${encodeURIComponent(callId)}`, {
        headers: { Authorization: `Bearer ${secret}` },
        signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status === 202 || response.status >= 500) return null;
    if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new ModalJobError(`Modal /result responded ${response.status}: ${text.slice(0, ERROR_PREVIEW_LENGTH)}`);
    }
    const body = await response.json() as (ModalProcessResponse & { status?: string; error?: string }) | null;
    if (!body || typeof body !== 'object') throw new ModalJobError(`Modal job ${callId} returned an invalid payload`);
    if (body.status === 'error') throw new ModalJobError(`Modal job ${callId} failed: ${body.error ?? 'unknown error'}`);
    if (!Array.isArray(body.results) || body.results.some(result =>
        !result || typeof result.id !== 'string' || typeof result.ok !== 'boolean')) {
        throw new ModalJobError(`Modal job ${callId} returned invalid results`);
    }
    return body;
}

export const modalHttpTransport: PipelineTransport = async (items, onAccepted) => {
    const { url, secret } = readModalConfig();
    const response = await fetch(`${url}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
        body: JSON.stringify({ items }),
        signal: AbortSignal.timeout(MODAL_HTTP_TIMEOUT_MS),
    });
    if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new ModalJobError(`Modal /accept responded ${response.status}: ${text.slice(0, ERROR_PREVIEW_LENGTH)}`);
    }
    const { call_id: callId } = await response.json() as { call_id?: string };
    if (typeof callId !== 'string' || !callId) throw new ModalJobError('Modal /accept did not return a call_id');
    // Save the handle before waiting; a later status request can finish this job.
    await onAccepted?.(callId);
    console.warn(`[card-image-pipeline] Modal job accepted: ${callId} (n=${items.length}); polling /result`);
    const deadline = Date.now() + MODAL_BATCH_TIMEOUT_MS;
    while (Date.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, MODAL_POLL_INTERVAL_MS));
        try {
            const result = await readModalResult(callId);
            if (result) return result;
        } catch (error) {
            if (error instanceof ModalJobError) throw error;
            // A transient connection failure must not lose the durable job.
        }
    }
    throw new ModalJobError(`Modal job ${callId} did not finish within ${MODAL_BATCH_TIMEOUT_MS / 1000}s`);
};
