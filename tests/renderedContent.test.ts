import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { load } from 'cheerio';
import dictionary from '../src/dictionaries/en.json';
import { i18n } from '../src/i18n-config';
import { deckCanonicalUrl } from '../src/lib/seo';
import { PUBLIC_LISTS_PAGE_SIZE } from '../src/lib/listPagination';
import { deckList, deckPayload, listPreview, TEST_CARD, TEST_DECK_ID } from './fixtures/deck';
import { withModuleStubs } from './helpers/moduleStubs';
import { LEGAL_DOCUMENT_IDS, legalPath } from '../src/lib/legal';

const noop = () => {};
const previews = Array.from({ length: PUBLIC_LISTS_PAGE_SIZE }, (_, index) => listPreview(index));
let list = deckList();
const loadModule = createRequire(__filename);

const modules = withModuleStubs(request => {
    if (request === 'server-only') return {};
    if (request.endsWith('/lib/serverSession')) return { getServerViewerId: async () => null };
    if (request.endsWith('.module.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
    if (request.endsWith('/context/AuthContext')) return { useAuth: () => ({ user: null, sessionResolved: false, loading: true }) };
    if (request.endsWith('/context/LanguageContext')) return { useLanguage: () => ({ dictionary, lang: 'en' }) };
    if (request.endsWith('/context/LoaderContext')) return { useLoader: () => ({ beginNavigation: noop }), useLoaderGate: () => ({ showContent: false }) };
    if (request.endsWith('/hooks/useAmbientBackground')) return { useAmbientBackground: () => noop };
    if (request.endsWith('/firebase')) return { auth: { currentUser: null } };
    if (request === 'next/navigation') return { useRouter: () => ({ push: noop }), notFound: () => { throw new Error('not found'); } };
    if (request.endsWith('/lib/publicDeck')) return { loadDeckPage: async () => ({ list, initialDeck: list.privacy === 'public' && list.verified === 'verified' ? deckPayload() : undefined }) };
    if (request.endsWith('/lib/smashLists')) return { getRandomPublicListPreviews: async () => previews, getIndexableListEntries: async () => [{ id: TEST_DECK_ID, updatedAt: new Date(list.updatedAt) }] };
}, () => ({
    home: loadModule('../src/app/[lang]/home/page') as typeof import('../src/app/[lang]/home/page'),
    deck: loadModule('../src/app/[lang]/smash-list/[uuid]/page') as typeof import('../src/app/[lang]/smash-list/[uuid]/page'),
    sitemap: loadModule('../src/app/sitemap') as typeof import('../src/app/sitemap'),
    playDeck: loadModule('../src/components/Deck') as typeof import('../src/components/Deck'),
}));

test('homepage renders its real first grid batch outside noscript before hydration', async () => {
    const $ = load(renderToStaticMarkup(await modules.home.default()));
    $('script,noscript').remove();
    assert.equal($('a[href*="/smash-list/"]').length, PUBLIC_LISTS_PAGE_SIZE);
    for (const preview of previews) assert.ok($('body').text().includes(preview.name));
    for (const document of LEGAL_DOCUMENT_IDS) assert.equal($(`a[href="${legalPath(document)}"]`).length, 1);
});

test('deck renders real card markup and images while retaining the loading reveal', async () => {
    const $ = load(renderToStaticMarkup(await modules.deck.default({ params: Promise.resolve({ lang: 'fr', uuid: TEST_DECK_ID }) })));
    $('script,noscript').remove();
    assert.ok($('body').text().includes(TEST_CARD.name));
    assert.ok($(`img[src="${TEST_CARD.imageURL}"]`).length > 0);
    assert.equal($('button[aria-label="Like"]').is('[disabled]'), true);
    assert.ok($('[style*="visibility:hidden"]').length > 0);
    assert.equal($('[data-deck-startup-settled]').length, 0);
});

test('deck title renders before hydration, prefers the verified name, and has one h1', async () => {
    const original = list;
    list = deckList({ name: 'Original name', verifiedName: 'League of smash skins' });
    try {
        const $ = load(renderToStaticMarkup(await modules.deck.default({ params: Promise.resolve({ lang: 'en', uuid: TEST_DECK_ID }) })));
        assert.equal($('h1').length, 1);
        assert.equal($('noscript h1').length, 0);
        assert.equal($('h1').attr('aria-label'), list.verifiedName);
        assert.equal($('h1').attr('title'), list.verifiedName);
        assert.equal($('h1').text(), list.verifiedName);
        assert.equal($('h1 img').attr('src'), '/brand/smash-cards.svg');
    } finally {
        list = original;
    }
});

for (const initialListId of [undefined, TEST_DECK_ID, 'different-deck']) {
    test(`bootstrap cards require the selected list to match when supplied: ${initialListId}`, () => {
        const $ = load(renderToStaticMarkup(createElement(modules.playDeck.default, { initialListId, initialDeck: deckPayload(), title: 'Preview smash' })));
        assert.equal($(`img[src="${TEST_CARD.imageURL}"]`).length > 0, initialListId !== 'different-deck');
        assert.equal($('h1').attr('aria-label'), 'Preview smash');
    });
}

for (const lang of i18n.locales) {
    test(`${lang}: deck metadata, structured data and sitemap agree; home stays localized`, async () => {
        list = deckList();
        const params = Promise.resolve({ lang, uuid: TEST_DECK_ID });
        const metadata = await modules.deck.generateMetadata({ params });
        assert.equal(metadata.alternates?.canonical, deckCanonicalUrl(TEST_DECK_ID));
        assert.equal((metadata.openGraph as { url: string }).url, deckCanonicalUrl(TEST_DECK_ID));
        const $ = load(renderToStaticMarkup(await modules.deck.default({ params })));
        const schemas = $('script[type="application/ld+json"]').toArray().map(element => JSON.parse($(element).text()));
        for (const schema of schemas.filter(value => value.url)) assert.equal(schema.url, deckCanonicalUrl(TEST_DECK_ID));
        assert.ok(schemas.every(schema => !schema.inLanguage));
        const sitemap = await modules.sitemap.default();
        assert.ok(sitemap.some(entry => entry.url === deckCanonicalUrl(TEST_DECK_ID)));
        const homeMetadata = await modules.home.generateMetadata({ params: Promise.resolve({ lang }) });
        assert.equal(new URL(String(homeMetadata.alternates?.canonical)).pathname, `/${lang}/home`);
        assert.equal(Object.keys(metadata.alternates?.languages ?? {}).length, i18n.locales.length + 1);
    });
}

for (const privacy of ['private', 'unlisted'] as const) {
    test(`${privacy} decks retain noindex and contain no public bootstrap card markup`, async () => {
        list = deckList({ privacy });
        const params = Promise.resolve({ lang: 'en', uuid: TEST_DECK_ID });
        assert.deepEqual((await modules.deck.generateMetadata({ params })).robots, { index: false, follow: false });
        const $ = load(renderToStaticMarkup(await modules.deck.default({ params })));
        $('script,noscript').remove();
        assert.equal($('body').text().includes(TEST_CARD.name), false);
    });
}
