import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { ServerSessionSync, withServerSession } from '../src/lib/serverSessionClient';
import { SERVER_SESSION_PATH } from '../src/lib/sessionConfig';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
const user = (token: string) => ({ getIdToken: async () => token });

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(done => { resolve = done; });
    return { promise, resolve };
}

test('restoration, token renewal and logout synchronize without duplicate exchanges', async () => {
    const requests: RequestInit[] = [];
    globalThis.fetch = async (url, options) => {
        assert.equal(url, SERVER_SESSION_PATH);
        requests.push(options!);
        return Response.json({ ok: true });
    };
    const sync = new ServerSessionSync();
    await sync.sync(user('first-token'));
    await sync.sync(user('first-token'));
    await sync.sync(user('renewed-token'));
    await sync.sync(null);
    await sync.sync(null);
    assert.equal(requests.length, 3);
    assert.deepEqual(requests.map(request => request.method), ['POST', 'POST', 'DELETE']);
    assert.deepEqual(requests.map(request => new Headers(request.headers).get('authorization')), ['Bearer first-token', 'Bearer renewed-token', null]);
    assert.ok(requests.every(request => request.credentials === 'same-origin' && request.cache === 'no-store'));
});

test('a slow previous account cannot overwrite logout or the next account cookie', async () => {
    const firstResponse = deferred<Response>();
    const started = deferred<void>();
    const headers: (string | null)[] = [];
    globalThis.fetch = async (_url, options) => {
        headers.push(new Headers(options?.headers).get('authorization'));
        if (headers.length === 1) {
            started.resolve();
            return firstResponse.promise;
        }
        return Response.json({ ok: true });
    };
    const sync = new ServerSessionSync();
    const oldAccount = sync.sync(user('old-account'));
    await started.promise;
    const logout = sync.sync(null);
    const newAccount = sync.sync(user('new-account'));
    assert.deepEqual(headers, ['Bearer old-account']);
    firstResponse.resolve(Response.json({ ok: true }));
    await Promise.all([oldAccount, logout, newAccount]);
    assert.deepEqual(headers, ['Bearer old-account', 'Bearer new-account']);
    await sync.sync(null);
    assert.equal(headers.at(-1), null);
});

test('an old token read is discarded before it can send a cookie write', async () => {
    const token = deferred<string>();
    const started = deferred<void>();
    const methods: string[] = [];
    globalThis.fetch = async (_url, options) => {
        methods.push(options!.method!);
        return Response.json({ ok: true });
    };
    const sync = new ServerSessionSync();
    const old = sync.sync({ getIdToken: () => { started.resolve(); return token.promise; } });
    await started.promise;
    const logout = sync.sync(null);
    token.resolve('stale-token');
    await Promise.all([old, logout]);
    assert.deepEqual(methods, ['DELETE']);
});

test('a failed exchange can retry and never blocks a later logout', async () => {
    let calls = 0;
    globalThis.fetch = async () => new Response(null, { status: ++calls === 1 ? 503 : 200 });
    const sync = new ServerSessionSync();
    await assert.rejects(sync.sync(user('same-token')), /503/);
    await sync.sync(user('same-token'));
    await sync.sync(null);
    assert.equal(calls, 3);
});

test('explicit sign-in waits for its server cookie before navigation can continue', async () => {
    const response = deferred<Response>();
    const started = deferred<void>();
    globalThis.fetch = async () => { started.resolve(); return response.promise; };
    let finished = false;
    const credential = { user: user('explicit-login'), extra: 'preserved' };
    const login = withServerSession(Promise.resolve(credential)).then(value => { finished = true; return value; });
    await started.promise;
    assert.equal(finished, false);
    response.resolve(Response.json({ ok: true }));
    assert.equal(await login, credential);
});
