import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { seoResearchQueries } from '../src/lib/deckSeo/research';
import { generateDeckDescriptions } from '../src/lib/deckSeo/generator';
import type { DeckOpportunity } from '../src/lib/research/types';
import { withModuleStubs } from './helpers/moduleStubs';

const descriptions = { en: 'Play this selection of League of Legends champions in Smash or Pass.',
    fr: 'Jouez au Smash or Pass avec ces champions de League of Legends.',
    es: 'Juega a Smash or Pass con estos campeones de League of Legends.',
    pt: 'Jogue Smash or Pass com estes campeões de League of Legends.' };
const deck = { id: 'fixture', name: 'My favorites' };
const cards = [{ id: 'ahri', name: 'Ahri', imageURL: 'fixture', imageDescription: 'A fantasy fox character.' }];
const opportunity = (primaryKeyword: string, keywords: string[] = [], intent = 'deck') => ({ primaryKeyword, keywords, intent }) as DeckOpportunity;

test('research candidates preserve complete observed intent, deduplicate wording and exclude non-deck searches', () => {
    const queries = seoResearchQueries({ opportunities: [
        opportunity('smash or pass league of legends', [
            'smash or pass LEAGUE OF LEGENDS', 'smash or pass league of legends skins', 'smash or pass arcane',
            'smash or pass meaning', 'smash or pass youtube', 'smash or pass',
        ]),
        opportunity('smash or pass pokemon', [], 'informational'),
        opportunity('pego ou passo personagens'),
    ] });
    assert.deepEqual(queries, ['smash or pass arcane', 'smash or pass league of legends', 'smash or pass league of legends skins']);
    assert.deepEqual(seoResearchQueries({ opportunities: [] }), []);
});

test('one generation call receives original query strings as data and keeps the four-language response contract', async () => {
    const originalFetch = globalThis.fetch;
    let requests = 0;
    try {
        globalThis.fetch = async (_url, options) => {
            requests++;
            const request = JSON.parse(String(options?.body));
            assert.equal(request.messages[0].role, 'system');
            const data = JSON.parse(request.messages[1].content[0].text);
            assert.deepEqual(data.researchSearchQueries, ['smash or pass league of legends skins']);
            assert.equal(data.cardCount, 1);
            assert.equal(data.cards[0].name, 'Ahri');
            assert.equal('volume' in data, false);
            assert.equal('sources' in data, false);
            return Response.json({ choices: [{ message: { content: JSON.stringify(descriptions) } }] });
        };
        assert.deepEqual(await generateDeckDescriptions(deck, cards, ['smash or pass league of legends skins']), descriptions);
        assert.equal(requests, 1);
    } finally { globalThis.fetch = originalFetch; }
});

let reportUnavailable = false;
let suppliedQueries: string[] = [];
const requireModule = createRequire(__filename);
const service = withModuleStubs(request => {
    if (request.endsWith('/db/repositories/lists')) return {};
    if (request.endsWith('/db/repositories/deckSeo')) return {};
    if (request.endsWith('/db/repositories/research')) return { getResearchReport: async (window: number) => {
        assert.equal(window, 90);
        if (reportUnavailable) throw new Error('Research unavailable');
        return { opportunities: [opportunity('smash or pass league of legends')] };
    } };
    if (request === './generator') return { generateDeckDescriptions: async (_deck: unknown, _cards: unknown, queries: string[]) => {
        suppliedQueries = queries;
        return descriptions;
    } };
}, () => requireModule('../src/lib/deckSeo/service') as typeof import('../src/lib/deckSeo/service'));

test('generation uses the stored research snapshot and remains available if optional research fails', async () => {
    assert.deepEqual(await service.seoWorkerDependencies.generate(deck, cards), descriptions);
    assert.deepEqual(suppliedQueries, ['smash or pass league of legends']);
    reportUnavailable = true;
    assert.deepEqual(await service.seoWorkerDependencies.generate(deck, cards), descriptions);
    assert.deepEqual(suppliedQueries, []);
});
