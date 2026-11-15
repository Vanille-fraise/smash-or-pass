import { BRANDING_LIMITS } from './config';
import { DiscoveryFailure, eligibleDiscoveryTitle, titleFingerprint } from './state';
import type { ApprovedAsset, DiscoveryResult } from './types';
import type { PreparedAsset } from './media';

export interface BrandingWorkerDeps {
    load(listId: string): Promise<{ title: string; requestId: string } | null>;
    claim(listId: string, hash: string, requestId: string): Promise<{ token: string; attempts: number } | null>;
    current(listId: string, hash: string, requestId: string): Promise<boolean>;
    revoked(pageId: number): Promise<boolean>;
    discover(title: string, signal: AbortSignal, isCurrent: () => Promise<boolean>, isRevoked: (id: number) => Promise<boolean>):
        Promise<{ topic: string; wordmark?: PreparedAsset; font?: PreparedAsset } | null>;
    store(asset: PreparedAsset, signal: AbortSignal): Promise<ApprovedAsset>;
    save(asset: ApprovedAsset): Promise<void>;
    complete(listId: string, hash: string, requestId: string, token: string, result: DiscoveryResult | null): Promise<boolean>;
    release(listId: string, hash: string, token: string, attempts: number, failure?: DiscoveryFailure): Promise<void>;
}

export async function processBrandingJob(listId: string, deps: BrandingWorkerDeps, signal = AbortSignal.timeout(BRANDING_LIMITS.jobMs)) {
    if (signal.aborted) return 'deferred';
    const input = await deps.load(listId);
    if (!input) return 'skipped';
    const { title, requestId } = input;
    const hash = titleFingerprint(title);
    const claim = await deps.claim(listId, hash, requestId);
    if (!claim) return 'unchanged';
    const { token, attempts } = claim;
    const isCurrent = () => deps.current(listId, hash, requestId);
    let completed = false;
    let failure: DiscoveryFailure | undefined;
    try {
        if (!await isCurrent()) return 'stale';
        const discovered = eligibleDiscoveryTitle(title) ? await deps.discover(title, signal, isCurrent, deps.revoked) : null;
        if (!await isCurrent()) return 'stale';
        let result: DiscoveryResult | null = null;
        if (discovered) {
            const prepare = async (asset?: PreparedAsset) => {
                if (!asset || await deps.revoked(asset.file.source.pageId)) return undefined;
                signal.throwIfAborted();
                const saved = await deps.store(asset, signal);
                await deps.save(saved);
                return saved;
            };
            const [wordmark, font] = await Promise.allSettled([prepare(discovered.wordmark), prepare(discovered.font)]);
            const resultWordmark = wordmark.status === 'fulfilled' ? wordmark.value : undefined;
            const resultFont = font.status === 'fulfilled' ? font.value : undefined;
            if (resultWordmark || resultFont) result = { topic: discovered.topic, wordmark: resultWordmark, font: resultFont };
            else if (wordmark.status === 'rejected') throw wordmark.reason;
            else if (font.status === 'rejected') throw font.reason;
        }
        completed = await deps.complete(listId, hash, requestId, token, result);
        return completed ? result ? 'ready' : 'no_match' : 'stale';
    } catch (error) {
        failure = error instanceof DiscoveryFailure ? error : new DiscoveryFailure(signal.aborted ? 'timeout' : 'worker_error');
        return attempts >= BRANDING_LIMITS.attempts ? 'failed' : 'retry';
    } finally {
        if (!completed) await deps.release(listId, hash, token, attempts, failure);
    }
}
