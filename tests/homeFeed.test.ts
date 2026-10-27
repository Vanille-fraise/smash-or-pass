import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, afterEach, test } from 'node:test';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';
import dictionary from '../src/dictionaries/en.json';
import { FEED_VIEWER_CHANGED_STATUS, FEED_VIEWER_PARAM, PUBLIC_LISTS_PAGE_SIZE } from '../src/lib/listPagination';
import { listPreview } from './fixtures/deck';
import { withModuleStubs } from './helpers/moduleStubs';

const loadModule = createRequire(__filename);
const { JSDOM } = loadModule('jsdom') as { JSDOM: new (html: string) => { window: Window & typeof globalThis } };
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
const { createRoot } = loadModule('react-dom/client') as typeof import('react-dom/client');
const INITIAL_SEED = 'server-shuffle';
const DEBOUNCE_SETTLE_MS = 600;
const initialLists = Array.from({ length: PUBLIC_LISTS_PAGE_SIZE }, (_, index) => listPreview(index));
const pending: { url: string; signal?: AbortSignal; resolve: (response: Response) => void }[] = [];
let viewer: { uid: string } | null = null;
let intersect: (() => void) | undefined;
const noop = () => {};

Object.assign(globalThis, {
    ResizeObserver: class { observe() {} disconnect() {} },
    IntersectionObserver: class {
        constructor(callback: IntersectionObserverCallback) { intersect = () => callback([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver); }
        observe() {} disconnect() { intersect = undefined; }
    },
});

const HomeClient = withModuleStubs(request => {
    if (request.endsWith('.module.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
    if (request.endsWith('/context/AuthContext')) return { useAuth: () => ({ user: viewer, sessionResolved: true, loading: true }) };
    if (request.endsWith('/context/LanguageContext')) return { useLanguage: () => ({ dictionary, lang: 'en' }) };
    if (request.endsWith('/lib/analytics/tracker')) return { trackEvent: noop };
    if (request.endsWith('/lib/authFetch')) return {
        optionalAuthFetch: (url: string, options: RequestInit) => new Promise<Response>(resolve => pending.push({ url, signal: options.signal ?? undefined, resolve })),
    };
    if (request === 'next/link' || request.endsWith('/components/PlayListLink')) return { __esModule: true, default: ({ href, children }: { href: string; children: React.ReactNode }) => React.createElement('a', { href }, children) };
    if (request.endsWith('/components/UserAvatar') || request.endsWith('/components/ListThumbnail')) return { __esModule: true, default: () => null };
}, () => (loadModule('../src/app/[lang]/home/HomeClient') as typeof import('../src/app/[lang]/home/HomeClient')).default);

let root: Root | undefined;
async function render(initialViewerId: string | null = null) {
    if (!root) {
        const container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    }
    await act(async () => root!.render(React.createElement(HomeClient, { initialLists, initialSeed: INITIAL_SEED, initialViewerId })));
}

async function search(value: string) {
    const input = document.querySelector('input')!;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => { setter.call(input, value); input.dispatchEvent(new window.Event('input', { bubbles: true })); });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, DEBOUNCE_SETTLE_MS)); });
}

afterEach(async () => {
    if (root) await act(async () => root!.unmount());
    root = undefined;
    pending.length = 0;
    viewer = null;
    intersect = undefined;
    document.body.innerHTML = '';
});
after(() => { dom.window.close(); delete (globalThis as { window?: Window }).window; delete (globalThis as { document?: Document }).document; });

test('public server batch never reloads when a guest session or profile appears', async () => {
    await render();
    assert.equal(document.querySelectorAll('a[href*="/smash-list/"]').length, PUBLIC_LISTS_PAGE_SIZE);
    assert.equal(pending.length, 0);
    viewer = { uid: 'returning-player' };
    await render();
    assert.equal(pending.length, 0);
    assert.equal(document.querySelectorAll('a[href*="/smash-list/"]').length, PUBLIC_LISTS_PAGE_SIZE);
    // Replacing a profile object for the same identity must not restart the feed.
    viewer = { uid: 'returning-player' };
    await render();
    assert.equal(pending.length, 0);
    await act(async () => intersect!());
    const next = new URL(pending[0].url, 'http://localhost');
    assert.equal(next.searchParams.get('seed'), INITIAL_SEED);
    assert.equal(next.searchParams.get('offset'), String(PUBLIC_LISTS_PAGE_SIZE));
    assert.equal(next.searchParams.get(FEED_VIEWER_PARAM), '');
    await act(async () => pending[0].resolve(Response.json([initialLists[0], listPreview(PUBLIC_LISTS_PAGE_SIZE)])));
    assert.equal(document.querySelectorAll('a[href*="/smash-list/"]').length, PUBLIC_LISTS_PAGE_SIZE + 1);
});

test('personalized server batch is adopted without a fetch and pins pagination to its viewer', async () => {
    const viewerId = 'returning-player';
    await render(viewerId);
    viewer = { uid: viewerId };
    await render(viewerId);
    assert.equal(pending.length, 0);
    assert.equal(document.querySelectorAll('a[href*="/smash-list/"]').length, PUBLIC_LISTS_PAGE_SIZE);
    await act(async () => intersect!());
    const next = new URL(pending[0].url, 'http://localhost');
    assert.equal(next.searchParams.get(FEED_VIEWER_PARAM), viewerId);
    assert.equal(next.searchParams.get('seed'), INITIAL_SEED);
    assert.equal(next.searchParams.get('offset'), String(PUBLIC_LISTS_PAGE_SIZE));
    await act(async () => pending[0].resolve(Response.json([listPreview(99)])));
    assert.equal(document.querySelectorAll('a[href*="/smash-list/"]').length, PUBLIC_LISTS_PAGE_SIZE + 1);
});

test('an account switch cannot append a different viewer ordering or retry indefinitely', async () => {
    await render('original-player');
    viewer = { uid: 'another-player' };
    await render('original-player');
    assert.equal(pending.length, 0);
    await act(async () => intersect!());
    await act(async () => pending[0].resolve(Response.json({ error: 'feed_viewer_changed' }, { status: FEED_VIEWER_CHANGED_STATUS })));
    assert.equal(intersect, undefined);
    assert.equal(document.querySelectorAll('a[href*="/smash-list/"]').length, PUBLIC_LISTS_PAGE_SIZE);
});

test('a new search supersedes an in-flight append and ignores its late response', async () => {
    await render();
    await act(async () => intersect!());
    assert.equal(new URL(pending[0].url, 'http://localhost').searchParams.get('offset'), String(PUBLIC_LISTS_PAGE_SIZE));
    await search('new query');
    assert.equal(pending.length, 2);
    assert.equal(pending[0].signal?.aborted, true);
    await act(async () => pending[0].resolve(Response.json([listPreview(90)])));
    assert.equal(document.body.textContent?.includes('Public deck 90'), false);
    await act(async () => pending[1].resolve(Response.json([listPreview(99)])));
    assert.equal(document.querySelectorAll('a[href*="/smash-list/"]').length, 1);
    assert.ok(document.body.textContent?.includes('Public deck 99'));
});

test('a slow previous search cannot overwrite the latest search', async () => {
    await render();
    await search('older');
    await search('newer');
    assert.equal(pending.length, 2);
    await act(async () => pending[1].resolve(Response.json([listPreview(99)])));
    await act(async () => pending[0].resolve(Response.json([listPreview(90)])));
    assert.ok(document.body.textContent?.includes('Public deck 99'));
    assert.equal(document.body.textContent?.includes('Public deck 90'), false);
});
