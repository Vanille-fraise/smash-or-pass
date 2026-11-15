import { getListByIdWithVerifiedCards } from '../../db/repositories/lists';
import * as repository from '../../db/repositories/deckSeo';
import { generateDeckDescriptions, generateImageDescription } from './generator';
import { processSeoJob, type SeoWorkerDependencies } from './worker';
import { DECK_SEO_LIMITS } from './config';
import { getResearchReport } from '../../db/repositories/research';
import { RESEARCH_LIMITS } from '../research/config';
import { seoResearchQueries } from './research';

async function generateWithResearch(...args: Parameters<SeoWorkerDependencies['generate']>) {
    let queries: string[] = [];
    try { queries = seoResearchQueries(await getResearchReport(RESEARCH_LIMITS.historyDays)); }
    catch { console.warn('[deck-seo] Research unavailable; generating from approved deck content.'); }
    return generateDeckDescriptions(...args, queries);
}

export const seoWorkerDependencies: SeoWorkerDependencies = {
    clock: Date.now,
    load: async id => {
        const deck = await getListByIdWithVerifiedCards(id);
        if (!deck || deck.privacy !== 'public' || !['verified', 'being_enhanced'].includes(deck.verified)) return null;
        return deck;
    },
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
        results[id] = await processSeoJob(id, seoWorkerDependencies, deadline, options.retry ?? false);
        if (results[id] === 'failed') {
            console.warn('[deck-seo] Description generation failed for deck', id);
            break;
        }
    }
    return results;
}

export async function prepareDeckSeo(listId: string) {
    try { await runDeckSeoBatch({ ids: [listId] }); }
    catch (error) { console.error('[deck-seo] Background generation failed; recovery will retry.', error); }
}
