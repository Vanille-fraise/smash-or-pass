import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import dictionary from '../src/dictionaries/en.json';
import type { CardProps } from '../src/components/Card';
import { withModuleStubs } from './helpers/moduleStubs';
import { TEST_CARD, TEST_DECK_ID } from './fixtures/deck';

const loadModule = createRequire(__filename);
const noop = () => {};
let user: { uid: string } | null = { uid: 'player' };
let profileLoading = false;
let isReconciled = true;
let isLoading = false;

const Deck = withModuleStubs(request => {
    if (request.endsWith('.module.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
    if (request.endsWith('/context/AuthContext')) return { useAuth: () => ({ user, profileLoading, loading: profileLoading, sessionResolved: true }) };
    if (request.endsWith('/context/LanguageContext')) return { useLanguage: () => ({ dictionary, lang: 'en' }) };
    if (request.endsWith('/context/LoaderContext')) return { useLoader: () => ({ beginNavigation: noop }), useLoaderGate: () => ({ showContent: true }) };
    if (request.endsWith('/hooks/useAmbientBackground')) return { useAmbientBackground: () => noop };
    if (request === 'next/navigation') return { useRouter: () => ({ push: noop }) };
    if (request.endsWith('/lib/analytics/tracker')) return { trackEvent: noop };
    if (request === './AuthModal') return { __esModule: true, default: () => null };
    if (request === './Card') return { __esModule: true, default: (props: CardProps) => React.createElement('article', { 'aria-disabled': props.disabled }, props.name) };
    if (request.endsWith('/hooks/useDeck')) return {
        useDeck: () => ({
            topCard: TEST_CARD, nextCard: null, preloadCards: [], activeList: TEST_DECK_ID,
            listColors: [], listThumbnail: null, liked: [], disliked: [], isLoading, isReconciled, hasAttemptedLoad: true,
            stats: { totalSwiped: 0, total: 1, liked: 0, disliked: 0 },
            swipe: noop, loadFromList: noop, waitForPendingVotes: noop,
        }),
    };
}, () => (loadModule('../src/components/Deck') as typeof import('../src/components/Deck')).default);

for (const scenario of [
    { name: 'anonymous content reader', identified: false, profileLoading: false, isReconciled: true, isLoading: false, canVote: false },
    { name: 'guest profile still being created', identified: true, profileLoading: true, isReconciled: true, isLoading: false, canVote: false },
    { name: 'returning progress still unresolved', identified: true, profileLoading: false, isReconciled: false, isLoading: false, canVote: false },
    { name: 'viewer data refreshing', identified: true, profileLoading: false, isReconciled: true, isLoading: true, canVote: false },
    { name: 'ready identified player', identified: true, profileLoading: false, isReconciled: true, isLoading: false, canVote: true },
]) {
    test(`${scenario.name}: readable content and correct voting readiness`, () => {
        user = scenario.identified ? { uid: 'player' } : null;
        profileLoading = scenario.profileLoading;
        isReconciled = scenario.isReconciled;
        isLoading = scenario.isLoading;
        const $ = load(renderToStaticMarkup(React.createElement(Deck, { initialListId: TEST_DECK_ID })));
        assert.ok($('article').text().includes(TEST_CARD.name));
        assert.equal($('button[aria-label="Like"]').is('[disabled]'), !scenario.canVote);
        assert.equal($('button[aria-label="Dislike"]').is('[disabled]'), !scenario.canVote);
        assert.equal($('article').attr('aria-disabled'), String(!scenario.canVote));
    });
}
