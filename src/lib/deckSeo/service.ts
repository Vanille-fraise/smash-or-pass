import { getListByIdWithVerifiedCards } from '../../db/repositories/lists';
import * as repository from '../../db/repositories/deckSeo';
import { generateDeckDescriptions, generateImageDescription } from './generator';
import { processSeoJob, type SeoWorkerDependencies } from './worker';
import { DECK_SEO_LIMITS } from './config';

export const seoWorkerDependencies: SeoWorkerDependencies = {
    clock: Date.now,
    load: async id => {
        const deck = await getListByIdWithVerifiedCards(id);
        if (!deck || !['verified', 'being_enhanced'].includes(deck.verified)) return null;
        return deck;
    },
    prepare: repository.prepareSeoJob,
    acquire: repository.acquireSeoJob,
    finish: repository.finishSeoJob,
    caption: card => generateImageDescription(card.imageURL),
    saveCaption: repository.saveImageDescription,
    generate: generateDeckDescriptions,
    save: repository.saveDeckDescriptions,
};

export async function runDeckSeoBatch(options: { ids?: string[]; retry?: boolean } = {}) {
    const deadline = Date.now() + DECK_SEO_LIMITS.batchMs;
    const results: Record<string, string> = {};
    const ids = options.ids ?? await repository.seoCandidateIds();
    for (const id of ids) {
        if (Date.now() + DECK_SEO_LIMITS.requestMs >= deadline) break;
        results[id] = await processSeoJob(id, seoWorkerDependencies, deadline, options.retry ?? false);
        if (results[id] === 'failed') break;
    }
    return results;
}

export async function prepareDeckSeo(listId: string) {
    try { await runDeckSeoBatch({ ids: [listId] }); }
    catch (error) { console.error('[deck-seo] Background generation failed; recovery will retry.', error); }
}
