import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { i18n } from '../src/i18n-config';
import { deckList, deckPayload, TEST_CARD, TEST_DECK_ID } from './fixtures/deck';
import { withModuleStubs } from './helpers/moduleStubs';

const descriptions = { en: 'English deck description.', fr: 'Description française du deck.', es: 'Descripción española del deck.', pt: 'Descrição portuguesa do deck.' };
let list = deckList({ description: 'Creator introduction', seoDescriptions: descriptions });
const requireModule = createRequire(__filename);
const page = withModuleStubs(request => {
    if (request.endsWith('/lib/publicDeck')) return {
        loadDeckPage: async () => ({
            list,
            initialDeck: list.privacy === 'public' && list.verified === 'verified'
                ? deckPayload({ items: list.cards.length ? [{ ...TEST_CARD, name: 'Elementalist Lux' }] : [] })
                : undefined,
        }),
    };
    if (request.endsWith('/components/Deck')) return { __esModule: true, default: () => createElement('div', {}, 'Playable cards') };
}, () => requireModule('../src/app/[lang]/smash-list/[uuid]/page') as typeof import('../src/app/[lang]/smash-list/[uuid]/page'));

for (const language of i18n.locales) {
    test(`${language}: metadata, structured data and the server-rendered summary use the same description`, async () => {
        list = deckList({ description: 'Creator introduction', seoDescriptions: descriptions });
        const params = Promise.resolve({ lang: language, uuid: TEST_DECK_ID });
        const metadata = await page.generateMetadata({ params });
        assert.equal(metadata.description, descriptions[language]);
        assert.equal((metadata.openGraph as { description: string }).description, descriptions[language]);
        assert.equal((metadata.twitter as { description: string }).description, descriptions[language]);
        assert.equal(metadata.title, list.name);
        const $ = load(renderToStaticMarkup(await page.default({ params })));
        const game = $('script[type="application/ld+json"]').toArray().map(e => JSON.parse($(e).text())).find(s => Array.isArray(s['@type']));
        assert.equal(game.description, descriptions[language]);
        assert.equal($('main > p[data-deck-summary]').text(), descriptions[language]);
        list = deckList({ description: 'Creator introduction' });
        assert.equal((await page.generateMetadata({ params })).description, 'Creator introduction');
        const fallback = load(renderToStaticMarkup(await page.default({ params })));
        assert.equal(fallback('main > p[data-deck-summary]').text(), 'Creator introduction');
    });
}

test('a public deck can be indexed with a card-based fallback while generation is pending', async () => {
    list = deckList({ description: '   ' });
    const params = Promise.resolve({ lang: 'es', uuid: TEST_DECK_ID });
    const metadata = await page.generateMetadata({ params });
    assert.equal(metadata.robots, undefined);
    assert.match(metadata.description ?? '', /^Juega a Smash or Pass.*Elementalist Lux/);
    const $ = load(renderToStaticMarkup(await page.default({ params })));
    const game = $('script[type="application/ld+json"]').toArray().map(e => JSON.parse($(e).text()))
        .find(schema => Array.isArray(schema['@type']));
    assert.equal(game.description, metadata.description);
    assert.equal($('main > p[data-deck-summary]').text(), metadata.description);
});

test('decks without approved public content are noindex and omit card examples', async () => {
    const params = Promise.resolve({ lang: 'en', uuid: TEST_DECK_ID });
    const excluded: Array<Parameters<typeof deckList>[0]> = [
        { cards: [] }, { privacy: 'private' }, { privacy: 'unlisted' }, { verified: 'not_checked' },
    ];
    for (const overrides of excluded) {
        list = deckList(overrides);
        const metadata = await page.generateMetadata({ params });
        assert.deepEqual(metadata.robots, { index: false, follow: false });
        assert.doesNotMatch(metadata.description ?? '', /Elementalist Lux/);
        const $ = load(renderToStaticMarkup(await page.default({ params })));
        assert.equal($('[data-deck-summary]').length, 0);
    }
});
