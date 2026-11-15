import * as repository from '../../db/repositories/deckSeo';
import { generateDeckDescriptions, generateImageDescription } from './generator';
import { processSeoJob, type SeoWorkerDependencies } from './worker';
import { DECK_SEO_LIMITS } from './config';
import { getResearchReport } from '../../db/repositories/research';
import { RESEARCH_LIMITS } from '../research/config';
import { seoResearchQueries } from './research';

const generateWithResearch: SeoWorkerDependencies['generate'] = async (deck, cards, signal) => {
    let queries: string[] = [];
    try { queries = seoResearchQueries(await getResearchReport(RESEARCH_LIMITS.historyDays)); }
    catch { console.warn('[deck-seo] Research unavailable; generating from approved deck content.'); }
    return generateDeckDescriptions(deck, cards, queries, signal);
};

export const seoWorkerDependencies: SeoWorkerDependencies = {
    clock: Date.now,
    load: repository.getDeckSeoSource,
    prepare: repository.prepareSeoJob,
    acquire: repository.acquireSeoJob,
    finish: repository.finishSeoJob,
    caption: (card, signal) => generateImageDescription(card.imageURL, signal),
    saveCaption: repository.saveImageDescription,
    generate: generateWithResearch,
    save: repository.saveDeckDescriptions,
};

export async function runDeckSeoBatch(options: { ids?: string[]; retry?: boolean } = {}) {
    const deadline = Date.now() + DECK_SEO_LIMITS.batchMs;
    const results: Record<string, string> = {};
    const ids = options.ids ?? await repository.seoCandidateIds();
    for (const id of ids) {
        if (Date.now() + DECK_SEO_LIMITS.requestMs >= deadline) break;
        results[id] = await processSeoJob(id, seoWorkerDependencies, deadline, { retry: options.retry });
        if (results[id] === 'failed') {
            console.warn('[deck-seo] Description generation failed for deck', id);
            break;
        }
    }
    return results;
}

export async function prepareDeckSeo(listId: string) {
    try {
        const result = await processSeoJob(listId, seoWorkerDependencies, Date.now() + DECK_SEO_LIMITS.publishBudgetMs, {
            captions: false,
            requestMs: DECK_SEO_LIMITS.publishRequestMs,
        });
        if (result === 'failed') console.warn('[deck-seo] Description generation failed for deck', listId);
    } catch (error) {
        console.error('[deck-seo] Could not refresh the description for deck', listId, error);
    }
}
