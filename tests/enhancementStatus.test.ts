import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { NextRequest } from 'next/server';
import { withModuleStubs } from './helpers/moduleStubs';

let authenticated = true;
let actor = 'owner';
let pending = true;
let recovered = 0;
let reads = 0;
let status = 'being_enhanced';
const { GET } = withModuleStubs(request => {
    if (request.endsWith('/lib/auth')) return {
        verifyAuth: async () => ({ authenticated, userId: actor }),
        unauthorizedResponse: () => new Response('', { status: 401 }),
    };
    if (request.endsWith('/db/repositories/lists')) return {
        getListById: async () => { reads++; return { creatorId: 'owner', verified: status, cards: [] }; },
        updateListVerified: async () => { status = 'verified'; return true; },
    };
    if (request.endsWith('/lib/deckPublishing')) return { hasPendingCardImages: () => pending };
    if (request.endsWith('/lib/cardImagePipeline')) return { recoverCardImages: async () => { recovered++; pending = false; } };
}, () => createRequire(__filename)('../src/app/api/moderation/list-status/route') as typeof import('../src/app/api/moderation/list-status/route'));
const poll = () => GET(new NextRequest('https://example.test/api/moderation/list-status?listId=deck'));

test('only an owner can recover a job; successful recovery is reloaded and promotes the deck', async () => {
    authenticated = false;
    assert.equal((await poll()).status, 401);
    assert.equal(reads, 0);
    authenticated = true;
    actor = 'other';
    assert.equal((await poll()).status, 403);
    assert.equal(recovered, 0);
    actor = 'owner';
    const before = reads;
    assert.deepEqual(await (await poll()).json(), { status: 'verified' });
    assert.equal(reads - before, 2);
    assert.equal(recovered, 1);
    await poll();
    assert.equal(recovered, 1);
});
