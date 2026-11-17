import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { imageJobExpired, modalHttpTransport, MODAL_BATCH_TIMEOUT_MS, MODAL_CLAIM_TIMEOUT_MS } from '../src/lib/cardImageModal';
import { completeImageResults, recoverImageJob } from '../src/lib/cardImageRecovery';

const originalFetch = globalThis.fetch;
const originalUrl = process.env.CARD_IMAGE_MODAL_URL;
const originalSecret = process.env.CARD_IMAGE_MODAL_SECRET;
const CALL_ID = 'fc-recovery';
const CARD_ID = 'card';
const BASE_URL = 'https://modal.example.test';
const claim = (age = 0, callId: string | null = CALL_ID) => ({ id: CARD_ID, callId, updatedAt: new Date(Date.now() - age) });
function respond(response: Response) {
    process.env.CARD_IMAGE_MODAL_URL = BASE_URL;
    process.env.CARD_IMAGE_MODAL_SECRET = 'test-secret';
    globalThis.fetch = async () => response.clone();
}
afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.CARD_IMAGE_MODAL_URL;
    else process.env.CARD_IMAGE_MODAL_URL = originalUrl;
    if (originalSecret === undefined) delete process.env.CARD_IMAGE_MODAL_SECRET;
    else process.env.CARD_IMAGE_MODAL_SECRET = originalSecret;
});

test('the accepted handle is saved before any result wait', async () => {
    respond(Response.json({ call_id: CALL_ID }));
    const requests: string[] = [];
    globalThis.fetch = async url => { requests.push(String(url)); return Response.json({ call_id: CALL_ID }); };
    let saved: string | undefined;
    await assert.rejects(modalHttpTransport([], async callId => {
        saved = callId;
        throw new Error('caller ended after saving');
    }), /caller ended/);
    assert.equal(saved, CALL_ID);
    assert.deepEqual(requests, [`${BASE_URL}/accept`]);
});

test('a later request recovers a finished job without submitting new GPU work', async () => {
    const result = { id: CARD_ID, ok: true, foregroundUrl: 'https://assets.example.test/fg.png' };
    respond(Response.json({ results: [result], pipelineVersion: 'modal-fixture' }));
    globalThis.fetch = async (url, options) => {
        assert.equal(String(url), `${BASE_URL}/result/${CALL_ID}`);
        assert.equal((options?.headers as Record<string, string>).Authorization, 'Bearer test-secret');
        return Response.json({ results: [result], pipelineVersion: 'modal-fixture' });
    };
    assert.deepEqual(await recoverImageJob([claim()]), { results: [result], pipelineVersion: 'modal-fixture' });
});

test('omitted image results fail explicitly and foreign IDs are ignored', () => {
    const results = completeImageResults([CARD_ID, 'missing'], [{ id: CARD_ID, ok: true }, { id: 'foreign', ok: true }]);
    assert.deepEqual(results.map(result => result.id), [CARD_ID, 'missing']);
    assert.equal(results[0].ok, true);
    assert.equal(results[1].ok, false);
});

for (const response of [new Response('', { status: 202 }), new Response('', { status: 503 })]) {
    test(`HTTP ${response.status} preserves fresh jobs but expires abandoned jobs`, async () => {
        respond(response);
        assert.deepEqual((await recoverImageJob([claim()])).results, []);
        assert.equal((await recoverImageJob([claim(MODAL_BATCH_TIMEOUT_MS)])).results[0].ok, false);
    });
}

for (const response of [
    Response.json({ status: 'error', error: 'worker stopped' }),
    new Response('', { status: 404 }),
    Response.json({}),
    Response.json(null),
    Response.json({ results: [null] }),
]) {
    test(`terminal Modal response (${response.status}, ${response.headers.get('content-type')}) releases every image`, async () => {
        respond(response);
        const result = await recoverImageJob([claim(), { ...claim(), id: 'second' }]);
        assert.equal(result.results.length, 2);
        assert.ok(result.results.every(row => !row.ok && row.error));
    });
}

test('an interrupted setup expires without requiring Modal configuration', async () => {
    delete process.env.CARD_IMAGE_MODAL_URL;
    globalThis.fetch = async () => { throw new Error('unexpected network request'); };
    assert.deepEqual((await recoverImageJob([claim(0, null)])).results, []);
    assert.equal((await recoverImageJob([claim(MODAL_CLAIM_TIMEOUT_MS, null)])).results[0].ok, false);
});

test('transient connection errors preserve the job until its deadline', async () => {
    respond(Response.json({}));
    globalThis.fetch = async () => { throw new TypeError('network unavailable'); };
    assert.deepEqual((await recoverImageJob([claim()])).results, []);
    assert.equal((await recoverImageJob([claim(MODAL_BATCH_TIMEOUT_MS)])).results[0].ok, false);
});

test('accepted and unaccepted claims have independent expiry budgets', () => {
    const date = new Date(0);
    assert.equal(imageJobExpired(date, null, MODAL_CLAIM_TIMEOUT_MS), true);
    assert.equal(imageJobExpired(date, CALL_ID, MODAL_CLAIM_TIMEOUT_MS), false);
    assert.equal(imageJobExpired(date, CALL_ID, MODAL_BATCH_TIMEOUT_MS), true);
});
