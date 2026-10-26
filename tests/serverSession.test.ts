import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { beforeEach, test } from 'node:test';
import { NextRequest } from 'next/server';
import { SERVER_SESSION_COOKIE, SERVER_SESSION_DURATION_MS } from '../src/lib/sessionConfig';
import { withModuleStubs } from './helpers/moduleStubs';

const loadModule = createRequire(__filename);
const ORIGIN = 'https://smashmaker.test';
const TOKEN = 'verified-firebase-id-token';
const COOKIE = 'signed-firebase-session-cookie';
let cookie: string | undefined;
let configured = true;
let invalid = false;
let unavailable = false;
const verifications: [string, boolean][] = [];
const creations: [string, number][] = [];
const sessions: [string, boolean][] = [];
const admin = {
    verifyIdToken: async (token: string, revoked: boolean) => {
        verifications.push([token, revoked]);
        if (invalid) throw new Error('revoked token');
        return { uid: 'player', firebase: { sign_in_provider: 'anonymous' } };
    },
    createSessionCookie: async (token: string, { expiresIn }: { expiresIn: number }) => {
        creations.push([token, expiresIn]);
        if (unavailable) throw new Error('unavailable');
        return COOKIE;
    },
    verifySessionCookie: async (value: string, revoked: boolean) => {
        sessions.push([value, revoked]);
        if (invalid) throw new Error('expired or revoked cookie');
        return { uid: 'player' };
    },
};
const modules = withModuleStubs(request => {
    if (request === 'server-only') return {};
    if (request === 'next/headers') return { cookies: async () => ({ get: () => cookie ? { value: cookie } : undefined }) };
    if (request.endsWith('/firebaseAdmin')) return { getFirebaseAdmin: () => ({ auth: configured ? admin : undefined }) };
}, () => ({
    route: loadModule('../src/app/api/auth/session/route') as typeof import('../src/app/api/auth/session/route'),
    server: loadModule('../src/lib/serverSession') as typeof import('../src/lib/serverSession'),
}));

function request(method: string, origin: string | null = ORIGIN, token: string | null = TOKEN) {
    const headers = new Headers();
    if (origin) headers.set('origin', origin);
    if (token) headers.set('authorization', `Bearer ${token}`);
    return new NextRequest(`${ORIGIN}/api/auth/session`, { method, headers });
}

beforeEach(() => {
    cookie = undefined;
    configured = true;
    invalid = false;
    unavailable = false;
    verifications.length = creations.length = sessions.length = 0;
});

test('session exchange verifies revocation and creates an HTTP-only host cookie without exposing tokens', async () => {
    const response = await modules.route.POST(request('POST'));
    assert.equal(response.status, 200);
    assert.deepEqual(verifications, [[TOKEN, true]]);
    assert.deepEqual(creations, [[TOKEN, SERVER_SESSION_DURATION_MS]]);
    const setCookie = response.headers.get('set-cookie')!;
    assert.ok(setCookie.includes(`${SERVER_SESSION_COOKIE}=${COOKIE}`));
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=lax/i);
    assert.match(setCookie, /Path=\//i);
    assert.doesNotMatch(setCookie, /Domain=/i);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('x-robots-tag'), 'noindex');
});

for (const method of ['POST', 'DELETE'] as const) {
    for (const origin of [null, 'https://attacker.test']) {
        test(`${method} rejects ${origin ?? 'missing'} Origin before touching credentials or cookies`, async () => {
            const response = await modules.route[method](request(method, origin));
            assert.equal(response.status, 403);
            assert.equal(response.headers.get('set-cookie'), null);
            assert.equal(verifications.length, 0);
        });
    }
}

test('logout clears the same host cookie without revoking other Firebase devices', async () => {
    const response = await modules.route.DELETE(request('DELETE', ORIGIN, null));
    assert.equal(response.status, 200);
    assert.match(response.headers.get('set-cookie')!, /Max-Age=0/i);
    assert.equal(verifications.length, 0);
});

test('missing, invalid and revoked bearer tokens cannot mint sessions', async () => {
    assert.equal((await modules.route.POST(request('POST', ORIGIN, null))).status, 401);
    invalid = true;
    assert.equal((await modules.route.POST(request('POST'))).status, 401);
    assert.equal(creations.length, 0);
});

test('missing configuration and session service failures do not set cookies', async () => {
    configured = false;
    assert.equal((await modules.route.POST(request('POST'))).status, 401);
    configured = true;
    unavailable = true;
    const response = await modules.route.POST(request('POST'));
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('set-cookie'), null);
});

test('server selects only the verified session identity, checking revocation', async () => {
    assert.equal(await modules.server.getServerViewerId(), null);
    assert.equal(sessions.length, 0);
    cookie = COOKIE;
    assert.equal(await modules.server.getServerViewerId(), 'player');
    assert.deepEqual(sessions, [[COOKIE, true]]);
    invalid = true;
    assert.equal(await modules.server.getServerViewerId(), null);
    configured = false;
    assert.equal(await modules.server.getServerViewerId(), null);
});
