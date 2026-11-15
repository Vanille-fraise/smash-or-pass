import * as repository from '../../../db/repositories/deckTitleBranding';
import { mapLimit } from '../../concurrency';
import { discoverBranding } from './discover';
import { storePreparedAsset } from './media';
import { BRANDING_LIMITS, titleBrandingEnabled } from './config';
import { processBrandingJob, type BrandingWorkerDeps } from './worker';

const dependencies: BrandingWorkerDeps = {
    load: repository.loadBrandingRequest,
    claim: repository.claimBrandingJob,
    current: repository.isBrandingRequestCurrent,
    revoked: repository.brandingSourceRevoked,
    discover: discoverBranding,
    store: storePreparedAsset,
    save: repository.saveBrandingAsset,
    complete: repository.completeBrandingJob,
    release: repository.releaseBrandingJob,
};

export async function runDeckTitleBranding(listId: string, signal?: AbortSignal) {
    if (!titleBrandingEnabled()) return 'disabled';
    try { return await processBrandingJob(listId, dependencies, signal); }
    catch {
        console.error('[deck-title-branding] Worker failed to read or save job state.');
        return 'error';
    }
}

export async function recoverDeckTitleBranding() {
    if (!titleBrandingEnabled()) return { disabled: 1 };
    const signal = AbortSignal.timeout(BRANDING_LIMITS.jobMs);
    const due = await repository.dueBrandingRequests();
    const counts: Record<string, number> = {};
    await mapLimit(due, BRANDING_LIMITS.cronConcurrency, async ({ id }) => {
        const result = await runDeckTitleBranding(id, signal);
        counts[result] = (counts[result] ?? 0) + 1;
    });
    return counts;
}
