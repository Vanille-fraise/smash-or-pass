import type { ModalProcessResponse, ModalResultItem } from './cardImagePipeline';
import { imageJobExpired, ModalJobError, MODAL_RECOVERY_TIMEOUT_MS, readModalResult } from './cardImageModal';

export function completeImageResults(ids: string[], results: ModalResultItem[]): ModalResultItem[] {
    const byId = new Map(results.map(result => [result.id, result]));
    return ids.map(id => byId.get(id) ?? { id, ok: false, error: 'Modal returned no result for this image' });
}

/** Claims belong to one accepted job, or to setup interrupted before acceptance. */
export async function recoverImageJob(claims: { id: string; callId: string | null; updatedAt: Date }[]): Promise<ModalProcessResponse> {
    if (!claims.length) return { results: [] };
    const callId = claims[0].callId;
    let failure: string | undefined;
    if (callId) {
        try {
            const finished = await readModalResult(callId, MODAL_RECOVERY_TIMEOUT_MS);
            if (finished) return { ...finished, results: completeImageResults(claims.map(row => row.id), finished.results) };
        } catch (error) {
            if (error instanceof ModalJobError) failure = error.message;
            else console.warn(`[card-image-pipeline] recovery ${callId}:`, error);
        }
    }
    return {
        results: claims.filter(claim => failure || imageJobExpired(claim.updatedAt, callId))
            .map(claim => ({ id: claim.id, ok: false, error: failure ?? 'Image enhancement was interrupted or expired' })),
    };
}
