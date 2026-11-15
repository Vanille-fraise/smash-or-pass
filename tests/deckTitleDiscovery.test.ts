import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { commonsDownloadUrl, downloadCommonsFile, parseCommonsFile } from '../src/lib/brand/discovery/commons';
import { approvedCandidate, exactNamedTopic, discoverBranding } from '../src/lib/brand/discovery/discover';
import { prepareWordmark } from '../src/lib/brand/discovery/media';
import { titleDiscoveryRequested, DiscoveryFailure, titleFingerprint } from '../src/lib/brand/discovery/state';
import { processBrandingJob, type BrandingWorkerDeps } from '../src/lib/brand/discovery/worker';
import type { ApprovedAsset } from '../src/lib/brand/discovery/types';

const TITLE = 'Public Domain Day favourites';
const TOPIC = 'Public Domain Day';
const FILE_ID = 141973455;
const FILE_SHA = '517419e3fd0d1bcd26bc0ce374f8b1a29ee9eefe';
const PATH = '/wikipedia/commons/thumb/7/75/Logo_PDD_2026.svg/960px-Logo_PDD_2026.svg.png';
const IMAGE = {
    mime: 'image/svg+xml', sha1: FILE_SHA, thumbmime: 'image/png', thumbwidth: 600, thumbheight: 450,
    thumburl: `https://thumb.wikimedia.org${PATH}?utm_source=commons.wikimedia.org&utm_campaign=imageinfo`,
    url: 'https://upload.wikimedia.org/wikipedia/commons/7/75/Logo_PDD_2026.svg?utm_source=commons.wikimedia.org',
    extmetadata: {
        LicenseShortName: { value: 'Public domain', source: 'commons-desc-page' }, UsageTerms: { value: 'Public domain' },
        Copyrighted: { value: 'False' }, Restrictions: { value: '' }, Artist: { value: '<b>Example Credit</b>' },
    },
};
const PAGE = {
    pageid: FILE_ID, ns: 6, title: 'File:Logo PDD 2026.svg', imagerepository: 'local',
    revisions: [{ revid: 1700000000 }], templates: [{ title: 'Template:PD-textlogo' }],
    categories: [{ title: 'Category:Public Domain Day' }], imageinfo: [IMAGE],
};
const FILE = parseCommonsFile(PAGE, 'wordmark')!;
const LEASE = { token: 'lease', attempts: 1 };

test('only a first share or change to the actual displayed shared title requests discovery', () => {
    const privateDeck = { name: TITLE, privacy: 'private' };
    const sharedDeck = { name: TITLE, privacy: 'unlisted' };
    assert.equal(titleDiscoveryRequested(privateDeck, privateDeck), false);
    assert.equal(titleDiscoveryRequested(privateDeck, sharedDeck), true);
    assert.equal(titleDiscoveryRequested(sharedDeck, { ...sharedDeck, privacy: 'public' }), false);
    assert.equal(titleDiscoveryRequested(sharedDeck, { ...sharedDeck, name: 'New title' }), true);
    assert.equal(titleDiscoveryRequested(sharedDeck, privateDeck), false);
    const publicDeck = { privacy: 'public', name: 'Draft title', verifiedName: TITLE };
    assert.equal(titleDiscoveryRequested(publicDeck, { ...publicDeck, name: 'Edited draft' }), false);
    assert.equal(titleDiscoveryRequested(publicDeck, { ...publicDeck, privacy: 'unlisted' }), true);
});

test('Commons metadata verifies the rendition, rights and source, even with current thumbnail URLs', () => {
    assert.equal(FILE.download.href, `https://upload.wikimedia.org${PATH}`);
    assert.equal(FILE.source.credit, 'Example Credit');
    assert.equal(FILE.source.license, 'public-domain');
    assert.equal(parseCommonsFile({ ...PAGE, imagerepository: 'shared' }, 'wordmark'), null);
    assert.equal(parseCommonsFile({ ...PAGE, templates: [] }, 'wordmark'), null);
    assert.equal(parseCommonsFile({ ...PAGE, templates: [...PAGE.templates, { title: 'Template:Trademarked' }] }, 'wordmark'), null);
    assert.equal(parseCommonsFile({ ...PAGE, categories: [{ title: 'Category:Deletion requests' }] }, 'wordmark'), null);
    assert.equal(parseCommonsFile({ ...PAGE, imageinfo: [{ ...IMAGE, badfile: true }] }, 'wordmark'), null);
    assert.equal(parseCommonsFile({ ...PAGE, imageinfo: [{ ...IMAGE, thumburl: 'https://external.test' + PATH }] }, 'wordmark'), null);
    assert.equal(parseCommonsFile({ ...PAGE, imageinfo: [{ ...IMAGE, thumburl: 'https://upload.wikimedia.org' + PATH.replace('7/75', 'a/ab') }] }, 'wordmark'), null);
    assert.equal(parseCommonsFile({ ...PAGE, imageinfo: [{ ...IMAGE, extmetadata: { ...IMAGE.extmetadata, Restrictions: { value: 'trademarked' } } }] }, 'wordmark'), null);
    assert.equal(parseCommonsFile(PAGE, 'font'), null);
    for (const host of ['https://upload.wikimedia.org.attacker.test', 'https://upload.wikimedia.org@attacker.test',
        'http://upload.wikimedia.org', 'https://upload.wikimedia.org:444', 'https://thumb.wikimedia.org']) {
        assert.equal(commonsDownloadUrl(host + PATH), null);
    }
    assert.equal(commonsDownloadUrl('https://upload.wikimedia.org/wikipedia/en/a/ab/File.png'), null);
});

test('GLM output cannot change download sources, invent a topic, or bypass relevance and suitability', () => {
    const candidates = [{ file: FILE, kind: 'wordmark' as const }];
    assert.equal(exactNamedTopic(TITLE, 'public domain day'), TOPIC);
    assert.equal(exactNamedTopic(TITLE, 'Domain Days'), null);
    assert.equal(exactNamedTopic('Public Domain Days', TOPIC), null);
    assert.equal(approvedCandidate(candidates, 'wordmark', { id: FILE_ID + 1, relevant: true, safe: true }), undefined);
    assert.equal(approvedCandidate(candidates, 'wordmark', { id: FILE_ID, relevant: true, safe: false }), undefined);
    assert.equal(approvedCandidate(candidates, 'font', { id: FILE_ID, relevant: true, safe: true }), undefined);
});

test('downloads refuse redirects and raster validation rejects disguised SVG and oversize images', async t => {
    t.mock.method(globalThis, 'fetch', async (url: URL, request: RequestInit) => {
        assert.equal(url.hostname, 'upload.wikimedia.org');
        assert.equal(request.redirect, 'error');
        return new Response(null, { status: 302, headers: { Location: 'https://external.test' } });
    });
    await assert.rejects(downloadCommonsFile(FILE, new AbortController().signal), { code: 'commons_download' });
    assert.equal(await prepareWordmark(FILE, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), null);
    const tooLarge = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: 'white' } }).png().toBuffer();
    assert.equal(await prepareWordmark(FILE, tooLarge), null);
});

test('the real discovery flow supplies only screened candidate IDs and canonical Commons pixels to GLM', async t => {
    const raster = await sharp({ create: { width: 90, height: 40, channels: 3, background: 'white' } }).png().toBuffer();
    let glmRequests = 0;
    let downloads = 0;
    t.mock.method(globalThis, 'fetch', async (input: string | URL, init: RequestInit) => {
        const url = new URL(input);
        if (url.host === 'api.z.ai') {
            const body = JSON.parse(String(init.body));
            assert.equal(body.model, 'glm-5.3-flash');
            if (++glmRequests === 1) {
                assert.deepEqual(JSON.parse(body.messages[1].content[0].text), { title: TITLE });
            } else {
                const content = body.messages[1].content;
                assert.equal(JSON.parse(content[1].text).id, FILE_ID);
                assert.match(content[2].image_url.url, /^data:image\/png;base64,/);
            }
            return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(glmRequests === 1
                ? { topic: TOPIC } : { wordmark: { id: FILE_ID, relevant: true, safe: true }, font: null }) } }] });
        }
        if (url.host === 'commons.wikimedia.org') {
            if (url.searchParams.get('list') === 'search') {
                return Response.json({ query: { search: url.searchParams.get('srsearch')?.includes('filetype:') ? [] : [{ pageid: FILE_ID }] } });
            }
            return Response.json({ continue: { iistart: '2023-12-10T10:30:24Z', continue: '||' }, query: { pages: [PAGE] } });
        }
        assert.equal(url.href, FILE.download.href);
        downloads += 1;
        return new Response(Uint8Array.from(raster), { headers: { 'Content-Type': 'image/png' } });
    });
    const result = await discoverBranding(TITLE, new AbortController().signal, async () => true, async () => false);
    assert.equal(result?.topic, TOPIC);
    assert.equal(result?.wordmark?.file.source.revisionId, PAGE.revisions[0].revid);
    assert.equal(glmRequests, 2);
    assert.equal(downloads, 1);
});

test('Commons throttling carries Retry-After into the worker retry policy', async t => {
    t.mock.method(globalThis, 'fetch', async () => new Response(null, {
        status: 429, headers: { 'Retry-After': '7200' },
    }));
    await assert.rejects(downloadCommonsFile(FILE, new AbortController().signal), error =>
        error instanceof DiscoveryFailure && error.code === 'commons_download' && error.retryMs === 7_200_000);
});

function worker(overrides: Partial<BrandingWorkerDeps> = {}): BrandingWorkerDeps {
    return {
        load: async () => ({ title: TITLE, requestId: 'request-id' }),
        claim: async () => LEASE,
        current: async () => true,
        revoked: async () => false,
        discover: async () => null,
        store: async () => { throw new Error('unexpected upload'); },
        save: async () => {},
        complete: async () => true,
        release: async () => {},
        ...overrides,
    };
}

test('private, leased, curated and expired jobs do not call external discovery', async () => {
    const never = async () => { throw new Error('should not discover'); };
    assert.equal(await processBrandingJob('deck', worker({ load: async () => null, discover: never })), 'skipped');
    assert.equal(await processBrandingJob('deck', worker({ claim: async () => null, discover: never })), 'unchanged');
    assert.equal(await processBrandingJob('deck', worker({ load: async () => ({ title: 'Fire Emblem', requestId: 'a' }), discover: never })), 'no_match');
    assert.equal(await processBrandingJob('deck', worker({ discover: never }), AbortSignal.abort()), 'deferred');
});

test('a rename or privacy change during discovery cannot publish a stale result', async () => {
    let valid = true;
    let released = false;
    const result = await processBrandingJob('deck', worker({
        current: async () => valid,
        discover: async () => { valid = false; return { topic: TOPIC }; },
        complete: async () => { throw new Error('stale completion'); },
        release: async (id, hash, token, _attempts, failure) => {
            assert.deepEqual([id, hash, token, failure], ['deck', titleFingerprint(TITLE), LEASE.token, undefined]);
            released = true;
        },
    }));
    assert.equal(result, 'stale');
    assert.equal(released, true);
});

test('a ready result is saved before attaching and a transient failure uses bounded retries', async () => {
    const processed = await prepareWordmark(FILE, await sharp({ create: { width: 90, height: 40, channels: 3, background: 'white' } }).png().toBuffer());
    assert.ok(processed);
    const asset: ApprovedAsset = {
        id: 'asset',
        provenance: { ...FILE.source, outputSha256: 'test', validation: 'accepted', verifiedAt: '2026-11-15' },
        payload: { kind: 'wordmark', src: '/fixture.png', width: 90, height: 40 },
    };
    const stages: string[] = [];
    assert.equal(await processBrandingJob('deck', worker({
        discover: async () => ({ topic: TOPIC, wordmark: processed }),
        store: async () => asset,
        save: async () => { stages.push('saved'); },
        complete: async (_id, _hash, _request, _token, result) => {
            assert.equal(result?.wordmark, asset);
            stages.push('attached');
            return true;
        },
    })), 'ready');
    assert.deepEqual(stages, ['saved', 'attached']);
    for (const attempts of [1, 3]) {
        assert.equal(await processBrandingJob('deck', worker({
            claim: async () => ({ ...LEASE, attempts }),
            discover: async () => { throw new DiscoveryFailure('throttled', 900_000); },
            release: async (_id, _hash, _token, count, failure) => {
                assert.equal(count, attempts);
                assert.equal(failure?.retryMs, 900_000);
            },
        })), attempts === 3 ? 'failed' : 'retry');
    }
});
