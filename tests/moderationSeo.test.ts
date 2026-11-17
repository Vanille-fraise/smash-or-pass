import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { NextRequest } from 'next/server';
import * as nextServer from 'next/server';
import { withModuleStubs } from './helpers/moduleStubs';
import type { ModerationResult } from '../src/lib/glm';
import type { DbCard, DbList } from '../src/db/repositories/lists';
import type { ListUpdates, updateListMetadata } from '../src/lib/smashLists';
import { isCronAuthorized } from '../src/lib/cron';
import { MODAL_CLAIM_TIMEOUT_MS } from '../src/lib/cardImageModal';

const card = { id: 'card', listId: 'deck', creatorId: 'owner', name: 'Card', imageURL: 'card.webp', verified: 'not_checked' } as DbCard;
const otherCard = { ...card, id: 'other', imageURL: 'other.webp' };
const owner = { username: 'owner' } as DbList['creator'];
function fixture(privacy: DbList['privacy'] = 'private'): DbList {
    return {
        id: 'deck', creatorId: 'owner', creator: owner, name: 'Deck', verifiedName: null, thumbnail: null,
        verifiedThumbnail: null, privacy, verified: 'not_checked', updatedAt: new Date(), cards: [{ ...card }],
    } as DbList;
}

let deck = fixture();
let actor = 'owner';
let authenticated = true;
let seo = 0;
let penalties = 0;
let checks: string[] = [];
let log: string[] = [];
let enhanced: string[] = [];
let tasks: Array<() => Promise<unknown>> = [];
let check: (image: string) => Promise<ModerationResult> = async () => ({ appropriate: true });

const load = createRequire(__filename);
const { PUT } = withModuleStubs(request => {
    if (request === 'next/server') return { ...nextServer, after: (task: () => Promise<unknown>) => { tasks.push(task); } };
    if (request.endsWith('/lib/auth')) return { verifyAuth: async () => ({ authenticated, userId: actor }), unauthorizedResponse: () => new Response('', { status: 401 }) };
    if (request === './glm') return { checkCardContent: async (url: string) => { checks.push(url); return check(url); } };
    if (request.endsWith('/db/repositories/lists')) return {
        getListById: async () => structuredClone(deck),
        updateCardVerified: async (id: string, image: string) => {
            const matching = deck.cards.find(item => item.id === id && item.imageURL === image);
            if (matching) matching.verified = 'verified';
            return Boolean(matching);
        },
        removeRejectedCard: async ({ id }: DbCard, entry: { imageURL: string }) => {
            const count = deck.cards.length;
            deck.cards = deck.cards.filter(item => item.id !== id);
            if (deck.cards.length === count) return false;
            log.push(entry.imageURL);
            return true;
        },
        updateListVerified: async (_id: string, status: DbList['verified'], expected: DbList['verified']) => {
            if (deck.verified !== expected) return false;
            deck.verified = status;
            return true;
        },
    };
    if (request.endsWith('/lib/smashLists')) return {
        updateListMetadata: async (_id: string, body: ListUpdates, publication: Parameters<typeof updateListMetadata>[2]) => {
            if (publication && (publication.expected.privacy !== deck.privacy ||
                publication.expected.updatedAt.getTime() !== deck.updatedAt.getTime())) return null;
            deck = {
                ...deck, privacy: body.privacy ?? deck.privacy, name: body.name ?? deck.name,
                thumbnail: body.thumbnail === undefined ? deck.thumbnail : body.thumbnail,
                verified: publication?.verified ?? deck.verified,
                verifiedName: publication?.verifiedName ?? deck.verifiedName,
            };
            return { ...deck, cards: deck.cards.map(item => item.id) };
        },
    };
    if (request.endsWith('/db/repositories/users')) return { incrementInappropriateAttempts: async () => { penalties++; } };
    if (request.endsWith('/db/repositories/analytics')) return { logEventServer: async () => {} };
    if (request.endsWith('/lib/deckSeo/service')) return { prepareDeckSeo: async () => { seo++; } };
    if (request === './cardImagePipeline') return { processCards: async (items: DbCard[]) => { enhanced.push(...items.map(item => item.id)); } };
    if (request.endsWith('/db/schema')) return { moderationLog: {} };
    if (request.endsWith('/db')) return { db: { insert: () => ({ values: async (entry: { imageURL: string }) => { log.push(entry.imageURL); } }) } };
}, () => load('../src/app/api/smash-lists/[list]/route') as typeof import('../src/app/api/smash-lists/[list]/route'));

function reset(privacy?: DbList['privacy']) {
    deck = fixture(privacy);
    actor = 'owner';
    authenticated = true;
    seo = penalties = 0;
    checks = [];
    log = [];
    enhanced = [];
    tasks = [];
    check = async () => ({ appropriate: true });
}

test('abandoned enhancement without an image claim cannot keep a deck pending forever', () => {
    reset('unlisted');
    const { hasPendingCardImages } = load('../src/lib/deckPublishing') as typeof import('../src/lib/deckPublishing');
    assert.equal(hasPendingCardImages(deck), true);
    deck.updatedAt = new Date(Date.now() - MODAL_CLAIM_TIMEOUT_MS);
    assert.equal(hasPendingCardImages(deck), false);
});

function changeVisibility(privacy: DbList['privacy']) {
    return PUT(new NextRequest('https://example.test/api/smash-lists/deck', {
        method: 'PUT',
        body: JSON.stringify({ privacy }),
    }), { params: Promise.resolve({ list: deck.id }) });
}

test('authentication and ownership precede public image checks', async () => {
    reset();
    authenticated = false;
    assert.equal((await changeVisibility('public')).status, 401);
    authenticated = true; actor = 'other';
    assert.equal((await changeVisibility('public')).status, 403);
    assert.deepEqual(checks, []);
});

test('unlisted saves immediately and enhances in the background without GLM or SEO', async () => {
    reset();
    const result = await (await changeVisibility('unlisted')).json();
    assert.equal(result.privacy, 'unlisted');
    assert.equal(result.verified, 'being_enhanced');
    assert.equal(deck.cards[0].verified, 'not_checked');
    assert.deepEqual(checks, []);
    assert.deepEqual(enhanced, []);
    await Promise.all(tasks.map(task => task()));
    assert.deepEqual(enhanced, [card.id]);
    assert.equal(deck.verified, 'verified');
    assert.equal(seo, 0);
});

test('title branding is scheduled after a qualifying share or rename only', async () => {
    const previousFlag = process.env.DECK_TITLE_BRANDING_ENABLED;
    process.env.DECK_TITLE_BRANDING_ENABLED = '1';
    const rename = (name: string) => PUT(new NextRequest('https://example.test/api/smash-lists/deck', {
        method: 'PUT', body: JSON.stringify({ name }),
    }), { params: Promise.resolve({ list: deck.id }) });
    try {
        reset();
        assert.equal((await rename('Private draft')).status, 200);
        assert.equal(tasks.length, 0);
        assert.equal((await changeVisibility('unlisted')).status, 200);
        assert.equal(tasks.length, 2);
        assert.deepEqual(enhanced, []);
        assert.deepEqual(checks, []);

        tasks = [];
        assert.equal((await changeVisibility('unlisted')).status, 200);
        assert.equal(tasks.length, 0);
        assert.equal((await rename('Shared deck title')).status, 200);
        assert.equal(tasks.length, 1);
        assert.equal((await changeVisibility('private')).status, 200);
        assert.equal(tasks.length, 1);
    } finally {
        if (previousFlag === undefined) delete process.env.DECK_TITLE_BRANDING_ENABLED;
        else process.env.DECK_TITLE_BRANDING_ENABLED = previousFlag;
    }
});

test('public publication removes explicitly blocked images and reuses running enhancement', async () => {
    reset('unlisted');
    deck.verified = 'being_enhanced';
    deck.thumbnail = card.imageURL;
    deck.cards.push({ ...otherCard });
    check = async image => ({ appropriate: image !== card.imageURL });
    const result = await (await changeVisibility('public')).json();
    assert.equal(result.privacy, 'public');
    assert.equal(result.verified, 'being_enhanced');
    assert.equal(result.cardsRemoved, true);
    assert.equal(result.thumbnailRemoved, true);
    assert.equal(result.thumbnail, null);
    assert.deepEqual(result.cards, [otherCard.id]);
    assert.deepEqual(checks, [card.imageURL, otherCard.imageURL]);
    assert.equal(deck.cards[0].verified, 'verified');
    assert.equal(seo, 1);
    await Promise.all(tasks.map(task => task()));
    assert.deepEqual(log, [card.imageURL, card.imageURL]);
    assert.equal(penalties, 2);
    assert.equal(seo, 1);
    assert.deepEqual(enhanced, []);
});

test('provider outages leave the deck unlisted with its images available for retry', async () => {
    reset('unlisted');
    check = async () => ({ appropriate: true, error: true });
    assert.equal((await changeVisibility('public')).status, 503);
    assert.equal(deck.privacy, 'unlisted');
    assert.equal(deck.cards.length, 1);
    assert.equal(deck.cards[0].verified, 'not_checked');
    assert.deepEqual(log, []);
    assert.deepEqual(tasks, []);
});

test('a rejected last card keeps the deck out of public discovery', async () => {
    reset('unlisted');
    check = async () => ({ appropriate: false });
    const response = await changeVisibility('public');
    assert.equal(response.status, 409);
    assert.equal((await response.json()).cardsRemoved, true);
    assert.equal(deck.privacy, 'unlisted');
    assert.equal(deck.cards.length, 0);
    assert.deepEqual(log, [card.imageURL]);
});

test('a concurrent image edit prevents publication until it is checked', async () => {
    reset('unlisted');
    check = async () => {
        deck.cards[0].imageURL = 'replacement.webp';
        return { appropriate: true };
    };
    assert.equal((await changeVisibility('public')).status, 503);
    assert.equal(deck.privacy, 'unlisted');
    assert.equal(deck.cards[0].verified, 'not_checked');
});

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
