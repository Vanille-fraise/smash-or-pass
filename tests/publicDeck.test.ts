import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import type { PublicSmashList } from '../src/lib/smashLists';
import { deckList, TEST_CARD, TEST_DECK_ID } from './fixtures/deck';
import { withModuleStubs } from './helpers/moduleStubs';

let metadata: PublicSmashList | null = deckList();
let playableList: PublicSmashList | null = deckList();
let cardQueries = 0;
let databaseFailure = false;
const loadModule = createRequire(__filename);

const { loadDeckPage } = withModuleStubs(request => request === './smashLists' ? {
    getList: async () => {
        if (databaseFailure) throw new Error('database unavailable');
        return metadata;
    },
    getListWithVerifiedCards: async () => {
        cardQueries++;
        return playableList ? { list: playableList, items: [TEST_CARD] } : null;
    },
} : undefined, () => loadModule('../src/lib/publicDeck') as typeof import('../src/lib/publicDeck'));

test('public bootstrap contains only display data from the verified-card query', async () => {
    metadata = playableList = deckList();
    cardQueries = 0;
    const result = await loadDeckPage(TEST_DECK_ID);
    assert.equal(cardQueries, 1);
    assert.equal(result.initialDeck?.items[0].name, TEST_CARD.name);
    assert.equal(result.initialDeck?.totalCards, 1);
    assert.equal(result.initialDeck?.alreadySeen, 0);
    assert.equal('creatorId' in result.initialDeck!.items[0], false);
    assert.equal('createdAt' in result.initialDeck!.items[0], false);
});

for (const [privacy, verified] of [
    ['private', 'verified'], ['unlisted', 'verified'], ['public', 'not_checked'],
    ['public', 'under_verification'], ['public', 'being_enhanced'],
] as const) {
    test(`${privacy}/${verified} never fetches or serializes bootstrap cards`, async () => {
        metadata = deckList({ privacy, verified });
        cardQueries = 0;
        assert.equal((await loadDeckPage(TEST_DECK_ID)).initialDeck, undefined);
        assert.equal(cardQueries, 0);
    });
}

test('privacy/moderation changes between queries cannot expose a bootstrap', async () => {
    metadata = deckList();
    playableList = deckList({ privacy: 'private' });
    const result = await loadDeckPage(TEST_DECK_ID);
    assert.equal(result.initialDeck, undefined);
    assert.equal(result.list?.privacy, 'private');
});

test('missing/deleted decks remain missing, while database failures propagate', async () => {
    metadata = null;
    assert.equal((await loadDeckPage(TEST_DECK_ID)).list, null);
    metadata = deckList();
    playableList = null;
    assert.equal((await loadDeckPage(TEST_DECK_ID)).list, null);
    databaseFailure = true;
    await assert.rejects(loadDeckPage(TEST_DECK_ID), /database unavailable/);
    databaseFailure = false;
});
