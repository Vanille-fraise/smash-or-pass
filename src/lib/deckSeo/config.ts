import prompts from './prompts.json';
import { GLM_REQUEST_TIMEOUT_MS } from '../glmConfig';

export const DECK_SEO_VERSION = 'deck-seo-v3';
export const CAPTION_VERSION = prompts.version;
export const DECK_SEO_LIMITS = {
    batchMs: 45_000,
    requestMs: GLM_REQUEST_TIMEOUT_MS,
    captionBudgetMs: 10_000,
    concurrency: 2,
    leaseMs: 120_000,
    retryMs: 60_000,
    maxAttempts: 3,
    maxDescriptionLength: 200,
} as const;
