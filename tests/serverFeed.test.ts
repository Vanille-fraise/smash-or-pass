import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { beforeEach, test } from 'node:test';
import { NextRequest } from 'next/server';
import { FEED_VIEWER_CHANGED_STATUS, FEED_VIEWER_PARAM, PUBLIC_LISTS_PAGE_SIZE } from '../src/lib/listPagination';
import { withModuleStubs } from './helpers/moduleStubs';
import { listPreview } from './fixtures/deck';

const loadModule = createRequire(__filename);
let serverViewer: string | null = null;
let bearerViewer: string | null = null;
let authCalls = 0;
const queries: unknown[][] = [];
const modules = withModuleStubs(request => {
    if (request === 'server-only') return {};
    if (request.endsWith('/lib/serverSession')) return { getServerViewerId: async () => serverViewer };
    if (request.endsWith('/HomeClient')) return { __esModule: true, default: () => null };
    if (request.endsWith('/lib/smashLists')) return {
        PUBLIC_LIST_PREVIEW_LIMIT: PUBLIC_LISTS_PAGE_SIZE,
        getRandomPublicListPreviews: async (...args: unknown[]) => {
            queries.push(args);
            return [listPreview(args[3] ? 1 : 0)];
        },
    };
    if (request.endsWith('/lib/auth')) return {
        verifyAuth: async () => { authCalls++; return bearerViewer ? { authenticated: true, userId: bearerViewer } : { authenticated: false }; },
    };
    if (request.endsWith('/db/repositories/analytics')) return { logEventServer: async () => {} };
}, () => ({
    page: loadModule('../src/app/[lang]/home/page') as typeof import('../src/app/[lang]/home/page'),
    api: loadModule('../src/app/api/smash-lists/route') as typeof import('../src/app/api/smash-lists/route'),
}));

beforeEach(() => { serverViewer = bearerViewer = null; authCalls = 0; queries.length = 0; });

test('home is request-rendered and selects a verified viewer before creating client props', async () => {
    assert.equal(modules.page.dynamic, 'force-dynamic');
    serverViewer = 'returning-player';
    const page = await modules.page.default();
    assert.equal(queries[0][0], PUBLIC_LISTS_PAGE_SIZE);
    assert.equal(queries[0][1], 0);
    assert.equal(queries[0][2], page.props.initialSeed);
    assert.equal(queries[0][3], serverViewer);
    assert.equal(page.props.initialViewerId, serverViewer);
    assert.equal(page.props.initialLists[0].name, listPreview(1).name);
});

test('two requests never reuse another viewer or put personalized data in the public batch', async () => {
    serverViewer = 'first-player';
    const personalized = await modules.page.default();
    serverViewer = null;
    const anonymous = await modules.page.default();
    assert.equal(queries[1][3], undefined);
    assert.equal(anonymous.props.initialViewerId, null);
    assert.equal(anonymous.props.initialLists[0].name, listPreview(0).name);
    assert.notEqual(personalized.props.initialSeed, anonymous.props.initialSeed);
});

async function feed(viewer: string | null) {
    const params = new URLSearchParams({ scope: 'random-public', seed: 'same-seed', offset: String(PUBLIC_LISTS_PAGE_SIZE) });
    if (viewer !== null) params.set(FEED_VIEWER_PARAM, viewer);
    return modules.api.GET(new NextRequest(`https://smashmaker.test/api/smash-lists?${params}`));
}

test('a public server batch keeps public pagination after Firebase creates a guest', async () => {
    bearerViewer = 'new-guest';
    const response = await feed('');
    assert.equal(response.status, 200);
    assert.equal(authCalls, 0);
    assert.deepEqual(queries[0], [PUBLIC_LISTS_PAGE_SIZE, PUBLIC_LISTS_PAGE_SIZE, 'same-seed', undefined]);
});

test('personalized pagination uses only the authenticated matching viewer', async () => {
    bearerViewer = 'returning-player';
    assert.equal((await feed(bearerViewer)).status, 200);
    assert.equal(queries[0][3], bearerViewer);
    assert.equal((await feed('someone-else')).status, FEED_VIEWER_CHANGED_STATUS);
    bearerViewer = null;
    assert.equal((await feed('returning-player')).status, FEED_VIEWER_CHANGED_STATUS);
    assert.equal(queries.length, 1);
});

test('existing API callers without a viewer pin retain optional bearer personalization', async () => {
    bearerViewer = 'existing-client';
    const response = await feed(null);
    assert.equal(response.status, 200);
    assert.equal(queries[0][3], bearerViewer);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
});
