import { createHash } from 'node:crypto';
import { TOPIC_TITLE_CATALOG } from '../topicCatalog';
import { wordMatches } from '../deckTitle';
import { BRANDING_LIMITS, TITLE_BRANDING_VERSION } from './config';

export const titleFingerprint = (title: string) => createHash('sha256')
    .update(TITLE_BRANDING_VERSION + title).digest('hex');

export function eligibleDiscoveryTitle(title: string) {
    return Boolean(title.trim()) && title.length <= BRANDING_LIMITS.titleChars &&
        !TOPIC_TITLE_CATALOG.some(entry => wordMatches(title, entry.name).length);
}

export function titleDiscoveryRequested(
    before: { name: string; verifiedName?: string | null; privacy: string },
    after: { name: string; verifiedName?: string | null; privacy: string },
) {
    const shownTitle = (deck: typeof before) => deck.privacy === 'public' ? deck.verifiedName || deck.name : deck.name;
    return after.privacy !== 'private' &&
        (before.privacy === 'private' || shownTitle(before) !== shownTitle(after));
}

export class DiscoveryFailure extends Error {
    constructor(readonly code: string, readonly retryMs = 0) {
        super(code);
    }
}

export function requestSignal(jobSignal: AbortSignal, timeoutMs: number) {
    return AbortSignal.any([jobSignal, AbortSignal.timeout(timeoutMs)]);
}
