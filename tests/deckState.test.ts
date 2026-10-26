import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, afterEach, test } from 'node:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import type { DeckPayload } from '../src/lib/deckData';
import { deckPayload, TEST_CARD } from './fixtures/deck';
import { withModuleStubs } from './helpers/moduleStubs';

const loadModule = createRequire(__filename);
const { JSDOM } = loadModule('jsdom') as { JSDOM: new (html: string) => { window: Window & typeof globalThis } };
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });

type PendingResponse = { resolve: (response: Response) => void; reject: (error: Error) => void; signal?: AbortSignal };
const pending: PendingResponse[] = [];
const testUser = { getIdToken: async () => 'test-token' };
const auth: { currentUser: typeof testUser | null } = { currentUser: testUser };
const { useDeck } = withModuleStubs(request => {
    if (request.endsWith('/lib/firebase')) return { auth };
    if (request.endsWith('/lib/authFetch')) return {
        optionalAuthFetch: (_url: string, options: RequestInit) => new Promise<Response>((resolve, reject) => pending.push({ resolve, reject, signal: options.signal ?? undefined })),
    };
}, () => loadModule('../src/hooks/useDeck') as typeof import('../src/hooks/useDeck'));

let root: Root | undefined;
let state: ReturnType<typeof useDeck>;
function Harness({ initial }: { initial?: DeckPayload }) {
    const deck = useDeck(initial);
    React.useEffect(() => { state = deck; });
    return React.createElement('p', { 'data-reconciled': String(deck.isReconciled) }, deck.topCard?.name, ` (${deck.stats.totalSwiped}/${deck.stats.total})`);
}

async function mount(initial = deckPayload()) {
    const container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => root!.render(React.createElement(Harness, { initial })));
}

afterEach(async () => {
    if (root) await act(async () => root!.unmount());
    root = undefined;
    pending.length = 0;
    auth.currentUser = testUser;
    document.body.innerHTML = '';
});
after(() => { delete (globalThis as { window?: Window }).window; delete (globalThis as { document?: Document }).document; });

test('bootstrap card content renders on the server before effects or network requests', () => {
    const html = renderToStaticMarkup(React.createElement(Harness, { initial: deckPayload() }));
    assert.ok(html.includes(TEST_CARD.name));
    assert.ok(html.includes('data-reconciled="false"'));
    assert.equal(pending.length, 0);
});

test('seeded cards cannot be swiped until returning-player progress is reconciled', async () => {
    await mount();
    await act(async () => state.swipeRight());
    assert.equal(state.topCard?.id, TEST_CARD.id);
    let loading!: Promise<void>;
    await act(async () => { loading = state.loadFromList('test-deck'); });
    const remaining = { ...TEST_CARD, id: 'remaining-card', name: 'Remaining card' };
    await act(async () => { pending[0].resolve(Response.json(deckPayload({ items: [remaining], totalCards: 5, alreadySeen: 4 }))); await loading; });
    assert.equal(state.isReconciled, true);
    assert.equal(state.topCard?.id, remaining.id);
    assert.equal(state.stats.totalSwiped, 4);
    // A profile-only re-render cannot replace the reconciled deck with its seed.
    await act(async () => root!.render(React.createElement(Harness, { initial: deckPayload() })));
    assert.equal(state.topCard?.id, remaining.id);
    assert.equal(state.stats.totalSwiped, 4);
});

test('late responses from another deck cannot replace the current deck', async () => {
    await mount();
    let first!: Promise<void>;
    let second!: Promise<void>;
    await act(async () => { first = state.loadFromList('old'); second = state.loadFromList('new'); });
    assert.equal(pending[0].signal?.aborted, true);
    await act(async () => { pending[1].resolve(Response.json(deckPayload({ id: 'new' }))); await second; });
    await act(async () => { pending[0].resolve(Response.json(deckPayload({ id: 'old' }))); await first; });
    assert.equal(state.activeList, 'new');
});

for (const status of [401, 403, 404]) {
    test(`authoritative ${status} clears bootstrap content`, async () => {
        await mount();
        let loading!: Promise<void>;
        await act(async () => { loading = state.loadFromList('test-deck'); });
        await act(async () => { pending[0].resolve(Response.json({}, { status })); await loading; });
        assert.equal(state.topCard, null);
        assert.equal(state.activeList, null);
        assert.equal(state.isReconciled, false);
    });
}

test('transport failure keeps readable seed content without enabling votes', async () => {
    await mount();
    let loading!: Promise<void>;
    await act(async () => { loading = state.loadFromList('test-deck'); });
    await act(async () => { pending[0].reject(new Error('offline')); await loading; });
    assert.equal(state.topCard?.id, TEST_CARD.id);
    assert.equal(state.isReconciled, false);
    await act(async () => state.swipeLeft());
    assert.equal(state.topCard?.id, TEST_CARD.id);
});

test('unmount aborts pending deck loading', async () => {
    await mount();
    await act(async () => { void state.loadFromList('test-deck'); });
    const request = pending[0];
    await act(async () => root!.unmount());
    root = undefined;
    assert.equal(request.signal?.aborted, true);
});
