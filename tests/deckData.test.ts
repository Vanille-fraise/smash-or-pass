import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NextRequest } from 'next/server';
import { normalizeDeckData } from '../src/lib/deckData';
import { LatestRequest } from '../src/lib/latestRequest';
import { contentLastModified, deckCanonicalUrl } from '../src/lib/seo';
import { proxy } from '../src/proxy';
import { i18n } from '../src/i18n-config';
import { deckPayload, TEST_CARD } from './fixtures/deck';

test('bootstrap and API normalization preserve partial progress and image scalars', () => {
    const input = deckPayload({
        items: [{ ...TEST_CARD, foregroundUrl: '/foreground.png', depthUrl: '/depth.png', kind: 'transparent', depthMin: 0, depthRange: 0.5 }],
        totalCards: 8, alreadySeen: 7, version: 3, colors: ['#ffffff'],
    });
    const result = normalizeDeckData(input);
    assert.equal(result.alreadySeen, 7);
    assert.equal(result.totalCards, 8);
    assert.equal(result.cards[0].imageSrc, '/foreground.png');
    assert.equal(result.cards[0].depthSrc, '/depth.png');
    assert.equal(result.cards[0].kind, 'cutout');
    assert.equal(result.cards[0].depthMin, 0);
    assert.equal(result.version, 3);
    assert.deepEqual(result.colors, input.colors);
});

test('replay resets prior progress only when all playable cards return', () => {
    assert.equal(normalizeDeckData(deckPayload({ totalCards: 1, alreadySeen: 1 })).alreadySeen, 0);
    assert.equal(normalizeDeckData(deckPayload({ totalCards: 2, alreadySeen: 2 })).alreadySeen, 2);
});

test('empty and flat-image payloads keep real zero counts and safe defaults', () => {
    assert.equal(normalizeDeckData(deckPayload()).cards[0].imageSrc, TEST_CARD.imageURL);
    assert.equal(normalizeDeckData(deckPayload({ totalCards: 0, items: [] })).totalCards, 0);
    assert.deepEqual(normalizeDeckData().cards, []);
    assert.equal(normalizeDeckData().listId, null);
});

test('superseding and unmounting invalidate responses even when a transport ignores abort', () => {
    const requests = new LatestRequest();
    const first = requests.start();
    const second = requests.start();
    assert.equal(first.signal.aborted, true);
    assert.equal(requests.isCurrent(first), false);
    assert.equal(requests.isCurrent(second), true);
    requests.cancel();
    assert.equal(requests.isCurrent(second), false);
});

test('deck identity uses the configured English URL', () => {
    assert.equal(new URL(deckCanonicalUrl('deck-id')).pathname, `/${i18n.defaultLocale}/smash-list/deck-id`);
});

test('lastmod reflects significant template changes, keeps newer content, and is stable', context => {
    const old = new Date('2020-01-01T00:00:00Z');
    const newer = new Date('2030-01-01T00:00:00Z');
    assert.ok(contentLastModified(old) > old);
    assert.equal(contentLastModified(newer).getTime(), newer.getTime());
    const revision = contentLastModified().getTime();
    context.mock.timers.enable({ apis: ['Date'], now: newer });
    assert.equal(contentLastModified().getTime(), revision);
});

for (const locale of i18n.locales) {
    test(`${locale}: root negotiates directly to home and aliases preserve queries`, () => {
        const root = proxy(new NextRequest('https://smashmaker.cards/?source=test', { headers: { 'accept-language': locale } }));
        assert.equal(root?.status, 307);
        assert.equal(root?.headers.get('location'), `https://smashmaker.cards/${locale}/home?source=test`);
        const alias = proxy(new NextRequest(`https://smashmaker.cards/${locale}?source=test`));
        assert.equal(alias?.status, 308);
        assert.equal(alias?.headers.get('location'), `https://smashmaker.cards/${locale}/home?source=test`);
        assert.equal(proxy(new NextRequest(`https://smashmaker.cards/${locale}/home`)), undefined);
    });
}

test('missing browser language defaults to English and legacy Spanish stays permanent', () => {
    assert.equal(proxy(new NextRequest('https://smashmaker.cards/'))?.headers.get('location'), 'https://smashmaker.cards/en/home');
    const legacy = proxy(new NextRequest('https://smashmaker.cards/sp/home?q=test'));
    assert.equal(legacy?.status, 301);
    assert.equal(legacy?.headers.get('location'), 'https://smashmaker.cards/es/home?q=test');
});
