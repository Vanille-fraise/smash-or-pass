import assert from 'node:assert/strict';
import { test } from 'node:test';
import { i18n } from '../src/i18n-config';
import { moderate, parseImageDescription } from '../src/lib/glm';
import prompts from '../src/lib/deckSeo/prompts.json';
import { captionFingerprint, deckSeoFingerprint } from '../src/lib/deckSeo/content';
import { parseSeoDescriptions, selectSeoDescription } from '../src/lib/deckSeo/description';
import { processSeoJob, type SeoSource, type SeoWorkerDependencies } from '../src/lib/deckSeo/worker';
import { runIndependentTasks } from '../src/lib/deckSeo/background';

const descriptions = { en: 'Play this selection of League of Legends champions in Smash or Pass.',
    fr: 'Jouez au Smash or Pass avec cette sélection de champions de League of Legends.',
    es: 'Juega a Smash or Pass con esta selección de campeones de League of Legends.',
    pt: 'Jogue Smash or Pass com esta seleção de campeões de League of Legends.' };
const card = { id: 'card', name: 'Ahri', imageURL: 'https://example.test/ahri.webp' };
const source = (): SeoSource => ({ id: 'deck', name: 'My favorites', cards: [{ ...card }] });

function fixture() {
    let deck: SeoSource | null = source();
    let clock = 0;
    let captionCalls = 0;
    let generated = 0;
    let saved = 0;
    const finishes: Array<{ error?: string; interrupted?: boolean }> = [];
    const deps: SeoWorkerDependencies = {
        clock: () => clock,
        load: async () => deck && structuredClone(deck),
        prepare: async () => {}, acquire: async () => ({ token: 'lease' }),
        finish: async (_id, _hash, _token, error, interrupted) => { finishes.push({ error, interrupted }); },
        caption: async () => { captionCalls++; return 'A fantasy fox character with long hair.'; },
        saveCaption: async (item, caption) => {
            const current = deck?.cards.find(c => c.id === item.id && c.imageURL === item.imageURL);
            if (!current) return false;
            current.imageDescription = caption;
            current.captionFingerprint = captionFingerprint(item.imageURL);
            return true;
        },
        generate: async (_deck, cards) => { generated++; assert.ok(cards.every(c => c.imageDescription)); return descriptions; },
        save: async () => { saved++; },
    };
    return { deps, finishes, get deck() { return deck; }, set deck(value) { deck = value; },
        get captions() { return captionCalls; }, get generated() { return generated; }, get saved() { return saved; },
        set clock(value: number) { clock = value; } };
}

test('captions do not change or become required for a valid moderation verdict', async () => {
    const original = globalThis.fetch;
    try {
        for (const caption of [undefined, null, 42, '', 'x'.repeat(401), 'A fantasy character.']) {
            globalThis.fetch = async (_url, options) => {
                const body = JSON.parse(String(options?.body));
                assert.equal(body.model, 'glm-5.3-flash');
                return Response.json({ choices: [{ message: { content: JSON.stringify({ violation: 'no', image_description: caption }) } }] });
            };
            const verdict = await moderate([{ type: 'text', text: prompts.moderation }]);
            assert.equal(verdict.appropriate, true);
            assert.equal(verdict.error, undefined);
            assert.equal(verdict.imageDescription, caption === 'A fantasy character.' ? caption : undefined);
        }
    } finally { globalThis.fetch = original; }
});

test('invalid verdicts and provider failures are retryable, while explicit violations remain blocked', async () => {
    const original = globalThis.fetch;
    try {
        for (const content of ['not json', '{}', '{"violation":"perhaps"}', '{"violation":""}']) {
            globalThis.fetch = async () => Response.json({ choices: [{ message: { content } }] });
            assert.equal((await moderate([])).error, true);
        }
        globalThis.fetch = async () => Response.json({ choices: [{ message: { content: '{"violation":"yes","reason":"Explicit violation"}' } }] });
        assert.deepEqual(await moderate([]), { appropriate: false, reason: 'Explicit violation' });
        for (const status of [401, 429, 500]) {
            globalThis.fetch = async () => new Response('{}', { status });
            assert.equal((await moderate([])).error, true);
        }
        globalThis.fetch = async () => Response.json({ error: { code: '1301' } }, { status: 400 });
        assert.equal((await moderate([])).appropriate, false);
    } finally { globalThis.fetch = original; }
});

test('fingerprints ignore incidental fields and order but detect topic, roster and image edits', () => {
    const deck = source();
    const hash = deckSeoFingerprint(deck, deck.cards);
    assert.equal(hash, deckSeoFingerprint({ ...deck, updatedAt: 'tomorrow' } as SeoSource, deck.cards));
    assert.notEqual(hash, deckSeoFingerprint({ ...deck, name: 'Other topic' }, deck.cards));
    assert.notEqual(hash, deckSeoFingerprint(deck, []));
    assert.notEqual(hash, deckSeoFingerprint(deck, [{ ...card, imageURL: 'new.webp' }]));
    const roster = [...deck.cards, { ...card, id: 'second' }];
    assert.equal(deckSeoFingerprint(deck, roster), deckSeoFingerprint(deck, [...roster].reverse()));
});

test('all locale outputs are validated and selection preserves the existing fallback', () => {
    assert.deepEqual(parseSeoDescriptions(descriptions), descriptions);
    for (const locale of i18n.locales) {
        assert.equal(selectSeoDescription({ seoDescriptions: descriptions }, locale, 'fallback'), descriptions[locale]);
        assert.throws(() => parseSeoDescriptions({ ...descriptions, [locale]: '' }));
        assert.throws(() => parseSeoDescriptions({ ...descriptions, [locale]: 'x'.repeat(201) }));
    }
    assert.equal(selectSeoDescription({}, 'fr', 'authored'), 'authored');
    assert.equal(parseImageDescription('  A\n character. '), 'A character.');
});

test('worker checkpoints captions, reuses them and generates once for the complete approved roster', async () => {
    const f = fixture();
    f.deck!.cards.push({ ...card, id: 'second' });
    const caption = f.deps.caption;
    f.deps.caption = async item => { const text = await caption(item); f.clock = 20_000; return text; };
    assert.equal(await processSeoJob('deck', f.deps, 45_000), 'pending');
    assert.ok(f.deck!.cards.every(c => c.captionFingerprint));
    f.clock = 0;
    assert.equal(await processSeoJob('deck', f.deps, 45_000), 'ready');
    assert.equal(f.generated, 1);
    assert.equal(f.saved, 1);
    assert.equal(f.finishes[0].interrupted, true);
});

test('stale, removed and changed-image results cannot replace current metadata', async () => {
    for (const change of ['delete', 'rename', 'image']) {
        const f = fixture();
        f.deps.generate = async () => {
            if (change === 'delete') f.deck = null;
            else if (change === 'rename') f.deck!.name = 'Changed';
            else f.deck!.cards[0].imageURL = 'other.webp';
            return descriptions;
        };
        assert.equal(await processSeoJob('deck', f.deps, 45_000), 'stale');
        assert.equal(f.saved, 0);
    }
});

test('large rosters keep caption concurrency bounded and include every approved card', async () => {
    const f = fixture();
    f.deck!.cards = Array.from({ length: 120 }, (_, index) => ({ ...card, id: `card-${index}` }));
    let active = 0;
    let peak = 0;
    let described = 0;
    f.deps.caption = async () => {
        active++; peak = Math.max(peak, active);
        await Promise.resolve();
        active--; described++;
        return 'A fantasy character.';
    };
    f.deps.generate = async (_deck, cards) => {
        assert.equal(cards.length, 120);
        assert.ok(cards.every(item => item.imageDescription));
        return descriptions;
    };
    assert.equal(await processSeoJob('deck', f.deps, 45_000), 'ready');
    assert.equal(described, 120);
    assert.equal(peak, 2);
});

test('failures, busy leases and already current metadata avoid duplicate generation', async () => {
    const f = fixture();
    f.deps.caption = async () => { throw new Error('quota'); };
    assert.equal(await processSeoJob('deck', f.deps, 45_000), 'failed');
    assert.equal(f.finishes[0].error, 'quota');
    assert.equal(f.generated, 0);
    f.deps.acquire = async () => null;
    assert.equal(await processSeoJob('deck', f.deps, 45_000), 'busy');
    f.deck!.seoFingerprint = deckSeoFingerprint(f.deck!, f.deck!.cards);
    f.deck!.seoDescriptions = descriptions;
    assert.equal(await processSeoJob('deck', f.deps, 45_000), 'cached');
});

test('Modal starts first and completes while SEO is still pending or failing', async () => {
    const events: string[] = [];
    let finishSeo!: () => void;
    const seo = new Promise<void>(resolve => { finishSeo = resolve; });
    const run = runIndependentTasks(async () => { events.push('modal started'); await Promise.resolve(); events.push('modal finished'); },
        async () => { events.push('seo started'); await seo; throw new Error('SEO failed'); });
    await Promise.resolve(); await Promise.resolve();
    assert.deepEqual(events, ['modal started', 'seo started', 'modal finished']);
    finishSeo();
    const results = await run;
    assert.equal(results[0].status, 'fulfilled');
    assert.equal(results[1].status, 'rejected');
});
