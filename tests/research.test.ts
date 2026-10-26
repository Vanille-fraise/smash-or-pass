import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    collectResearchBatch,
    type CollectionDependencies,
} from '../src/lib/research/collector';
import {
    DAY_MS,
    initialSourceStatuses,
    RESEARCH_LIMITS,
} from '../src/lib/research/config';
import {
    importSettings,
    parseKeywordExport,
    parseVolume,
} from '../src/lib/research/import';
import {
    buildResearchReport,
    filterResearchOpportunities,
    queryTopic,
} from '../src/lib/research/report';
import { parseSearchConsoleRows } from '../src/lib/research/sources';
import type { ResearchEvidence } from '../src/lib/research/types';

const NOW = new Date('2026-10-26T12:00:00Z');
const SETTINGS = {
    language: 'fr' as const,
    geography: 'Worldwide',
    startDate: '2025-10-01',
    endDate: '2026-09-30',
};
function evidence(overrides: Partial<ResearchEvidence> = {}): ResearchEvidence {
    return {
        query: 'smash or pass pokemon',
        source: 'autocomplete',
        language: 'en',
        geography: 'Unspecified',
        startDate: '2026-10-23',
        endDate: '2026-10-23',
        collectedAt: NOW.toISOString(),
        ...overrides,
    };
}
function report(rows: ResearchEvidence[]) {
    return buildResearchReport(
        rows,
        [{ id: 'pokemon-deck', name: 'Pokémon' }],
        28,
        initialSourceStatuses(),
        NOW,
    );
}

test('multilingual variants cluster conservatively and separate non-deck intent', () => {
    for (const query of [
        'smash or pass pokemon',
        'pokémon smash or pas',
        'smash ou passe Pokémon personnages',
        'smash o pass pokemon personajes',
        'pego ou passo pokemon personagens',
    ]) {
        assert.deepEqual(queryTopic(query), {
            topic: 'Pokémon',
            intent: 'deck',
        });
    }
    assert.equal(
        queryTopic('smash or pass significado').intent,
        'informational',
    );
    assert.equal(
        queryTopic('smash or pass traduction').intent,
        'informational',
    );
    assert.equal(
        queryTopic('how to smash in smash bros').intent,
        'informational',
    );
    assert.equal(queryTopic('smash or pass en ligne').intent, 'general');
    assert.equal(
        queryTopic('smash or pass fnaf').topic,
        "Five Nights at Freddy's",
    );
});

test('query totals exclude landing-page overlap and language contexts never multiply metrics', () => {
    const base = evidence({
        source: 'search-console',
        language: 'shared',
        clicks: 4,
        impressions: 20,
        position: 6,
    });
    const row = report([
        base,
        base,
        {
            ...base,
            page: 'https://smashmaker.cards/en/smash-list/pokemon-deck',
        },
        evidence({ language: 'fr' }),
        evidence({ language: 'pt' }),
    ]).opportunities[0];
    assert.equal(row.impressions, 20);
    assert.equal(row.clicks, 4);
    assert.equal(row.ctr, 0.2);
    assert.equal(row.position, 6);
    assert.deepEqual(row.matches, [{ id: 'pokemon-deck', name: 'Pokémon' }]);
    assert.deepEqual(new Set(row.languages), new Set(['shared', 'fr', 'pt']));
    assert.equal(row.group, 'observed');
});

test('distinct raw Google queries keep their metrics when normalized into one topic', () => {
    const base = evidence({
        source: 'search-console',
        language: 'shared',
        impressions: 20,
        clicks: 2,
        position: 4,
    });
    const row = report([
        base,
        { ...base, query: 'smash-or-pass pokemon', impressions: 30, clicks: 3 },
    ]).opportunities[0];
    assert.equal(row.impressions, 50);
    assert.equal(row.clicks, 5);
    assert.equal(row.evidence.length, 2);
});

test('unknown metrics stay unknown; zero is retained and close variants are never summed', () => {
    assert.equal(report([evidence()]).opportunities[0].impressions, null);
    const rows = [
        evidence({
            source: 'keyword-planner',
            volume: { min: 0, max: 0, monthly: {} },
        }),
        evidence({
            source: 'keyword-planner',
            query: 'pokemon smash or pass',
            volume: { min: 10, max: 100, monthly: {} },
        }),
    ];
    const row = report(rows).opportunities[0];
    assert.deepEqual(row.volume, { min: 10, max: 100, monthly: {} });
    assert.equal(row.group, 'volume');
    assert.equal(row.impressions, null);
    assert.equal(report([rows[0]]).opportunities[0].volume?.min, 0);
});

test('reports use observation windows and weight average positions by impressions', () => {
    const row = report([
        evidence({
            source: 'search-console',
            language: 'shared',
            impressions: 10,
            clicks: 1,
            position: 2,
        }),
        evidence({
            source: 'search-console',
            language: 'shared',
            startDate: '2026-10-24',
            endDate: '2026-10-24',
            impressions: 30,
            clicks: 3,
            position: 6,
        }),
        evidence({
            source: 'search-console',
            startDate: '2020-01-01',
            endDate: '2020-01-01',
            impressions: 100,
        }),
    ]).opportunities[0];
    assert.equal(row.impressions, 40);
    assert.equal(row.position, 5);
    assert.equal(row.briefs.length, 4);
});

test('CSV imports accept Google preambles, quoted thousands, ranges, missing metrics and history', () => {
    const csv =
        'Keyword report\nOctober 2026\nKeyword,Avg. monthly searches,Searches: Jan 2026,Searches: Feb 2026\n"smash or pass pokemon","1,000",100,200\nsmash or pass anime,1K – 10K,20,\nsmash or pass fnaf,--,,\n';
    const rows = parseKeywordExport(Buffer.from(csv), SETTINGS, NOW);
    assert.equal(rows.length, 3);
    assert.deepEqual(rows[0].volume, {
        min: 1000,
        max: 1000,
        monthly: { '2026-01': 100, '2026-02': 200 },
    });
    assert.deepEqual(rows[1].volume, {
        min: 1000,
        max: 10000,
        monthly: { '2026-01': 20, '2026-02': null },
    });
    assert.equal(rows[2].volume, null);
    assert.equal(rows[0].geography, 'Worldwide');
    assert.equal(rows[0].language, 'fr');
});

test('UTF-16 TSV and localized numeric exports preserve their actual targeting', () => {
    const tsv =
        '\uFEFFKeyword\tAvg. monthly searches\nsmash or pass pokemon\t1.000\n';
    const rows = parseKeywordExport(
        Buffer.from(tsv, 'utf16le'),
        { ...SETTINGS, geography: 'France' },
        NOW,
    );
    assert.equal(rows[0].volume?.min, 1000);
    assert.equal(rows[0].geography, 'France');
    assert.deepEqual(parseVolume('0'), { min: 0, max: 0, monthly: {} });
    assert.deepEqual(parseVolume('<10'), { min: 0, max: 9, monthly: {} });
    assert.deepEqual(parseVolume('1,5K'), {
        min: 1500,
        max: 1500,
        monthly: {},
    });
});

test('invalid imports reject missing targeting, impossible dates, malformed ranges and excessive rows', () => {
    assert.throws(() => importSettings({ ...SETTINGS, geography: '' }));
    assert.throws(() =>
        importSettings({ ...SETTINGS, startDate: '2026-02-30' }),
    );
    assert.throws(() =>
        importSettings({ ...SETTINGS, startDate: '2027-01-01' }),
    );
    assert.throws(() => parseVolume('100–10'));
    assert.throws(() =>
        parseKeywordExport(
            Buffer.from(
                'Keyword,Avg. monthly searches\nsmash or pass pokemon,garbage',
            ),
            SETTINGS,
        ),
    );
    assert.throws(() =>
        parseKeywordExport(
            Buffer.from('Keyword,Other\nsmash or pass pokemon,10'),
            SETTINGS,
        ),
    );
    assert.throws(() =>
        parseKeywordExport(
            Buffer.from(
                `Keyword,Avg. monthly searches\n${'smash or pass pokemon,10\n'.repeat(RESEARCH_LIMITS.importRows + 1)}`,
            ),
            SETTINGS,
        ),
    );
});

test('Search Console validates payloads and keeps language unknown', () => {
    const rows = parseSearchConsoleRows(
        {
            rows: [
                {
                    keys: ['smash or pass pokemon'],
                    clicks: 0,
                    impressions: 10,
                    position: 4,
                },
            ],
        },
        '2026-10-23',
        'queries',
        NOW,
    );
    assert.equal(rows[0].language, 'shared');
    assert.equal(rows[0].clicks, 0);
    assert.equal(rows[0].geography, 'Worldwide');
    assert.deepEqual(parseSearchConsoleRows({}, '2026-10-23', 'queries'), []);
    assert.throws(() =>
        parseSearchConsoleRows(
            { rows: [{ keys: ['bad'], clicks: -1 }] },
            '2026-10-23',
            'queries',
        ),
    );
});

test('history survives an unavailable average and primary keywords match the displayed measurement', () => {
    const rows = parseKeywordExport(
        Buffer.from(
            'Keyword,Avg. monthly searches,Searches: Jan 2026\nsmash or pass pokemon,--,20',
        ),
        SETTINGS,
        NOW,
    );
    assert.equal(rows[0].volume, null);
    assert.equal(rows[0].monthlyHistory?.['2026-01'], 20);
    const result = report([
        evidence({
            query: 'pokemon smash or pass',
            source: 'keyword-planner',
            volume: { min: 1000, max: 1000, monthly: {} },
            endDate: '2026-09-30',
        }),
        evidence({
            query: 'smash or pass pokémon',
            source: 'keyword-planner',
            volume: { min: 10, max: 100, monthly: {} },
            endDate: '2026-10-25',
        }),
    ]).opportunities[0];
    assert.equal(result.primaryKeyword, 'smash or pass pokémon');
    assert.equal(result.volume?.min, 10);
});

test('shared report filters preserve unknown-language attribution and match normalized wording', () => {
    const rows = report([
        evidence(),
        evidence({
            source: 'search-console',
            language: 'shared',
            impressions: 5,
            clicks: 1,
            position: 1,
        }),
    ]).opportunities;
    assert.equal(
        filterResearchOpportunities(rows, {
            language: 'shared',
            source: 'search-console',
            kind: 'existing',
            query: 'SMASH-OR-PASS',
            includeOtherIntent: false,
        }).length,
        1,
    );
    assert.equal(
        filterResearchOpportunities(rows, { language: 'pt' }).length,
        0,
    );
});

function collectionHarness(overrides: Partial<CollectionDependencies> = {}) {
    let clock = NOW.getTime();
    const calls: string[] = [];
    const deps: CollectionDependencies = {
        configured: false,
        clock: () => clock,
        sleep: async (ms) => {
            clock += ms;
        },
        autocomplete: async (language, seed) => {
            calls.push(`${language}:${seed}`);
            return [evidence({ language, seed })];
        },
        searchConsole: async () => [],
        freshAt: async () => null,
        saveBucket: async () => {},
        completePages: async () => {},
        saveState: async () => {},
        ...overrides,
    };
    return {
        deps,
        calls,
        advance: (ms: number) => {
            clock += ms;
        },
    };
}

test('batches bound and pace autocomplete, rotate all languages and checkpoint progress', async () => {
    const harness = collectionHarness();
    const state = {
        checkpoint: { gsc: null, autocomplete: 0 },
        sources: initialSourceStatuses(),
    };
    await collectResearchBatch(state, harness.deps);
    assert.equal(harness.calls.length, RESEARCH_LIMITS.autocompleteRequests);
    assert.deepEqual(
        harness.calls.slice(0, 4).map((call) => call.split(':')[0]),
        ['en', 'es', 'fr', 'pt'],
    );
    assert.equal(state.checkpoint.autocomplete, harness.calls.length);
    assert.equal(state.sources['search-console'].state, 'unconfigured');
    assert.equal(state.sources.autocomplete.state, 'ready');
});

test('failed collection preserves prior successes and continues other seeds', async () => {
    const harness = collectionHarness({
        autocomplete: async () => {
            throw new Error('HTTP 429');
        },
    });
    const sources = initialSourceStatuses();
    sources.autocomplete.lastSuccess = '2026-10-25T12:00:00Z';
    await collectResearchBatch(
        { checkpoint: { gsc: null, autocomplete: 0 }, sources },
        harness.deps,
    );
    assert.equal(sources.autocomplete.lastSuccess, '2026-10-25T12:00:00Z');
    assert.equal(sources.autocomplete.state, 'error');
    assert.match(sources.autocomplete.message, /429/);
});

test('Search Console resumes backfill and restarts the recent-date refresh after completion', async () => {
    const days: string[] = [];
    const harness = collectionHarness({
        configured: true,
        searchConsole: async (day, stage) => {
            days.push(`${day}:${stage}`);
            harness.advance(RESEARCH_LIMITS.gscBatchMs);
            return [];
        },
        freshAt: async () => NOW,
    });
    const state = await collectResearchBatch(
        {
            checkpoint: { gsc: null, autocomplete: 0 },
            sources: initialSourceStatuses(),
        },
        harness.deps,
    );
    assert.equal(days[0], '2026-07-26:queries');
    assert.equal(state.checkpoint.gsc?.stage, 'pages');
    const next = collectionHarness({
        configured: true,
        searchConsole: async (day, stage) => {
            days.push(`${day}:${stage}`);
            next.advance(RESEARCH_LIMITS.gscBatchMs);
            return [];
        },
        freshAt: async () => NOW,
    });
    await collectResearchBatch(state, next.deps);
    assert.equal(days[1], '2026-07-26:pages');
    state.checkpoint.gsc = {
        day: '2026-10-24',
        endDay: '2026-10-23',
        stage: 'queries',
        offset: 0,
        backfilled: false,
    };
    const refresh = collectionHarness({
        configured: true,
        searchConsole: async (day, stage) => {
            days.push(`${day}:${stage}`);
            refresh.advance(RESEARCH_LIMITS.gscBatchMs);
            return [];
        },
        freshAt: async () => new Date(NOW.getTime() + DAY_MS),
    });
    await collectResearchBatch(state, refresh.deps);
    assert.equal(days[2], '2026-10-17:queries');
});

test('Search Console paginates both aggregation types and preserves truncation warnings', async () => {
    const offsets: number[] = [];
    const fullPage = Array.from({ length: RESEARCH_LIMITS.gscPageSize }, () =>
        evidence(),
    );
    const harness = collectionHarness({
        configured: true,
        searchConsole: async (_day, _stage, offset) => {
            offsets.push(offset);
            return fullPage;
        },
        freshAt: async () => NOW,
    });
    const state = await collectResearchBatch(
        {
            checkpoint: {
                gsc: {
                    day: '2026-10-23',
                    endDay: '2026-10-23',
                    stage: 'queries',
                    offset: 0,
                    backfilled: true,
                },
                autocomplete: 0,
            },
            sources: initialSourceStatuses(),
        },
        harness.deps,
    );
    assert.deepEqual(offsets, [
        0,
        RESEARCH_LIMITS.gscPageSize,
        0,
        RESEARCH_LIMITS.gscPageSize,
    ]);
    assert.equal(state.sources['search-console'].state, 'partial');
    assert.match(state.sources['search-console'].message, /daily row limit/);
});
