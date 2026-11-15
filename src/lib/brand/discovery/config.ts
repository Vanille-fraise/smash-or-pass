export const TITLE_BRANDING_VERSION = 'commons-v1:';
export const BRANDING_LIMITS = {
    titleChars: 200,
    topicChars: 100,
    searchCandidates: 5,
    shortlistPerKind: 3,
    scanBatch: 6,
    cronConcurrency: 2,
    attempts: 3,
    leaseMs: 90_000,
    retryMs: 15 * 60_000,
    jobMs: 45_000,
    glmMs: 12_000,
    wikimediaMs: 5_000,
    fontWorkerMs: 15_000,
    jsonBytes: 512 * 1024,
    imageBytes: 2 * 1024 * 1024,
    imagePixels: 4_000_000,
    previewWidth: 600,
    fontBytes: 512 * 1024,
} as const;

export function titleBrandingEnabled() {
    return process.env.DECK_TITLE_BRANDING_ENABLED === '1';
}

export const sha256Id = /^[0-9a-f]{64}$/;
