import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { NextRequest } from 'next/server';
import * as nextServer from 'next/server';
import { withModuleStubs } from './helpers/moduleStubs';
import type { ModerationResult } from '../src/lib/glm';
import { isCronAuthorized } from '../src/lib/cron';

let authenticated = true;
let actor = 'owner';
let verdict: ModerationResult = { appropriate: true, imageDescription: 'A fantasy character.' };
let checks = 0;
let deleted = 0;
let penalties = 0;
let verified = 0;
let caption: unknown;
let tasks: Array<() => Promise<unknown>> = [];
const card = { id: 'card', listId: 'deck', creatorId: 'owner', name: 'Ahri', imageURL: 'image.webp', verified: 'verified' };
const deck = { id: 'deck', creatorId: 'owner', name: 'Champions', verifiedName: 'Champions', verified: 'verified', thumbnail: null };
const load = createRequire(__filename);
const routes = withModuleStubs(request => {
    if (request === 'next/server') return { ...nextServer, after: (task: () => Promise<unknown>) => { tasks.push(task); } };
    if (request.endsWith('/lib/auth')) return { verifyAuth: async () => ({ authenticated, userId: actor }), unauthorizedResponse: () => new Response('', { status: 401 }) };
    if (request.endsWith('/lib/glm')) return { checkCardContent: async () => { checks++; return verdict; }, checkListMetadata: async () => ({ appropriate: true }) };
    if (request.endsWith('/db/repositories/lists')) return {
        getCardById: async () => card, getListById: async () => deck,
        getCardsForModeration: async () => [card], getAllCardsForList: async () => [card],
        getFirstVerifiedCard: async () => card, updateListVerifiedMetadata: async () => {}, updateListVerified: async () => {},
        updateCardVerified: async (_id: string, _status: string, value: unknown) => { verified++; caption = value; return true; },
        deleteCard: async () => { deleted++; return true; },
    };
    if (request.endsWith('/db/repositories/users')) return { getUserById: async () => ({ username: 'owner' }), incrementInappropriateAttempts: async () => { penalties++; } };
    if (request.endsWith('/lib/deckSeo/service')) return { prepareDeckSeo: async () => {} };
    if (request.endsWith('/lib/cardImagePipeline')) return { processCards: async () => {} };
    if (request.endsWith('/db/schema')) return { moderationLog: {} };
    if (request.endsWith('/db')) return { db: { insert: () => ({ values: async () => {} }) } };
}, () => ({
    card: load('../src/app/api/moderation/check-card/route') as typeof import('../src/app/api/moderation/check-card/route'),
    list: load('../src/app/api/moderation/check-list/route') as typeof import('../src/app/api/moderation/check-list/route'),
}));

function reset() { authenticated = true; actor = 'owner'; checks = deleted = penalties = verified = 0; tasks = []; caption = undefined; }
const request = () => new NextRequest('https://example.test/api/moderation', { method: 'POST', body: JSON.stringify({ cardId: 'card', listId: 'deck' }) });

for (const [name, route] of Object.entries(routes)) {
    test(`${name}: authentication and ownership precede GLM requests`, async () => {
        reset(); authenticated = false;
        assert.equal((await route.POST(request())).status, 401);
        authenticated = true; actor = 'other';
        assert.equal((await route.POST(request())).status, 403);
        assert.equal(checks, 0);
    });
    test(`${name}: provider errors cannot approve, delete or penalize a card`, async () => {
        reset(); verdict = { appropriate: true, error: true };
        await route.POST(request());
        assert.equal(deleted + penalties + verified, 0);
        assert.equal(tasks.length, 0);
    });
    test(`${name}: accepted captions are saved with approval and background work is scheduled`, async () => {
        reset(); verdict = { appropriate: true, imageDescription: 'A fantasy character.' };
        assert.equal((await route.POST(request())).status, 200);
        assert.equal(verified, 1);
        assert.deepEqual(caption, { imageURL: card.imageURL, description: verdict.imageDescription });
        assert.equal(tasks.length, 1);
        await tasks[0]();
    });
    test(`${name}: explicit rejection retains the existing deletion and logging behavior`, async () => {
        reset(); verdict = { appropriate: false, reason: 'Explicit prohibited content' };
        await route.POST(request());
        assert.equal(deleted, 1);
        assert.equal(penalties, 1);
        assert.equal(verified, 0);
    });
}

test('cron authorization fails closed for missing, incorrect and different-length secrets', () => {
    const previous = process.env.CRON_SECRET;
    try {
        delete process.env.CRON_SECRET;
        assert.equal(isCronAuthorized(new Request('https://example.test')), false);
        process.env.CRON_SECRET = 'test-secret';
        for (const value of ['', 'Bearer wrong', 'Bearer wrong-length-secret'])
            assert.equal(isCronAuthorized(new Request('https://example.test', { headers: { authorization: value } })), false);
        assert.equal(isCronAuthorized(new Request('https://example.test', { headers: { authorization: 'Bearer test-secret' } })), true);
    } finally { if (previous === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = previous; }
});
