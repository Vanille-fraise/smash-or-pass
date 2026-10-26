import assert from 'node:assert/strict';
import { test } from 'node:test';
import { i18n, type Locale } from '../src/i18n-config';
import {
    collectGoogleAdsBatch,
    googleAdsCandidates,
    googleAdsDueQueries,
    mergeGoogleAdsRows,
    type GoogleAdsDependencies,
} from '../src/lib/research/adsCollector';
import {
    collectResearchBatch,
    type CollectionDependencies,
    type CollectionState,
} from '../src/lib/research/collector';
import {
    GOOGLE_ADS_SCOPE,
    initialSourceStatuses,
    normalizeSourceStatuses,
    RESEARCH_LIMITS,
    SEARCH_CONSOLE_SCOPE,
} from '../src/lib/research/config';
import {
    GoogleAdsApiError,
    GoogleAdsClient,
    googleAdsConfiguration,
    parseGoogleAdsPage,
} from '../src/lib/research/googleAds';
import { buildResearchReport } from '../src/lib/research/report';
import { googleServiceClient } from '../src/lib/research/transport';
import type { ResearchEvidence } from '../src/lib/research/types';

const NOW = new Date('2026-10-27T12:00:00Z');
const ISO_DAY = NOW.toISOString().slice(0, 10);
function row(overrides: Partial<ResearchEvidence> = {}): ResearchEvidence {
    return {
        query: 'smash or pass pokemon',
        source: 'google-ads',
        language: 'en',
        geography: 'Worldwide',
        startDate: '2025-10-01',
        endDate: '2026-09-30',
        collectedAt: NOW.toISOString(),
        volume: { min: 1200, max: 1200, monthly: { '2026-09': 1200 } },
        ...overrides,
    };
}
function state(): CollectionState {
    return {
        checkpoint: { gsc: null, autocomplete: 0 },
        sources: initialSourceStatuses(),
    };
}

test('Ads configuration reuses service-account credentials and validates advertiser/manager IDs', () => {
    const credentials = {
        SEARCH_CONSOLE_CLIENT_EMAIL: 'qa@example.test',
        SEARCH_CONSOLE_PRIVATE_KEY: 'fixture',
    };
    assert.match(
        googleAdsConfiguration(credentials).error!,
        /GOOGLE_ADS_CUSTOMER_ID/,
    );
    assert.ok(
        googleAdsConfiguration({
            ...credentials,
            GOOGLE_ADS_CUSTOMER_ID: 'bad',
        }).error,
    );
    assert.ok(
        googleAdsConfiguration({
            ...credentials,
            GOOGLE_ADS_CUSTOMER_ID: '1234567890',
            GOOGLE_ADS_LOGIN_CUSTOMER_ID: '123',
        }).error,
    );
    assert.deepEqual(
        googleAdsConfiguration({
            ...credentials,
            GOOGLE_ADS_CUSTOMER_ID: '123-456-7890',
            GOOGLE_ADS_LOGIN_CUSTOMER_ID: '098-765-4321',
        }),
        {
            error: null,
            config: { customerId: '1234567890', loginCustomerId: '0987654321' },
        },
    );
});

test('Google JWT clients isolate Ads and Search Console scopes while reusing each scoped client', () => {
    const ads = googleServiceClient(GOOGLE_ADS_SCOPE);
    const consoleClient = googleServiceClient(SEARCH_CONSOLE_SCOPE);
    assert.notEqual(ads, consoleClient);
    assert.deepEqual(ads.scopes, [GOOGLE_ADS_SCOPE]);
    assert.deepEqual(consoleClient.scopes, [SEARCH_CONSOLE_SCOPE]);
    assert.equal(googleServiceClient(GOOGLE_ADS_SCOPE), ads);
});

test('Ads requests use worldwide Google Search targeting, locale constants, pagination and no website seed', async () => {
    const calls: { url: string; options: RequestInit }[] = [];
    const fetcher: typeof fetch = async (url, options) => {
        calls.push({ url: String(url), options: options! });
        return Response.json({ results: [] });
    };
    const client = new GoogleAdsClient(
        { customerId: '1234567890', loginCustomerId: '0987654321' },
        async () => new Headers({ Authorization: 'Bearer qa' }),
        fetcher,
    );
    await client.ideas('fr', 'next-page');
    await client.historical('pt', ['smash or pass pokemon']);
    const ideas = JSON.parse(calls[0].options.body as string);
    assert.match(
        calls[0].url,
        /v26\/customers\/1234567890:generateKeywordIdeas$/,
    );
    assert.equal(ideas.language, 'languageConstants/1002');
    assert.equal(ideas.pageToken, 'next-page');
    assert.equal(ideas.pageSize, RESEARCH_LIMITS.adsPageSize);
    assert.equal(ideas.keywordPlanNetwork, 'GOOGLE_SEARCH');
    assert.deepEqual(ideas.geoTargetConstants, []);
    assert.ok(ideas.keywordSeed.keywords.includes('smash ou passe'));
    assert.equal(ideas.urlSeed, undefined);
    assert.equal(ideas.keywordAndUrlSeed, undefined);
    assert.equal(
        new Headers(calls[0].options.headers).get('authorization'),
        'Bearer qa',
    );
    assert.equal(
        new Headers(calls[0].options.headers).get('login-customer-id'),
        '0987654321',
    );
    assert.equal(
        new Headers(calls[0].options.headers).get('developer-token'),
        null,
    );
    assert.equal(
        JSON.parse(calls[1].options.body as string).language,
        'languageConstants/1014',
    );
    assert.deepEqual(JSON.parse(calls[1].options.body as string).keywords, [
        'smash or pass pokemon',
    ]);
    assert.equal(calls[0].options.cache, 'no-store');
    await assert.rejects(client.historical('en', []));
});

test('Ads response parsing retains canonical groups, zeroes, nulls and actual returned measurement dates', () => {
    const payload = {
        results: [
            {
                text: 'smash or pass pokemon',
                closeVariants: ['pokemon smash or pass'],
                keywordMetrics: {
                    avgMonthlySearches: '0',
                    monthlySearchVolumes: [
                        {
                            year: '2026',
                            month: 'SEPTEMBER',
                            monthlySearches: '0',
                        },
                        { year: '2026', month: 'AUGUST' },
                    ],
                },
            },
            { text: 'smash or pass anime' },
        ],
    };
    const parsed = parseGoogleAdsPage(
        payload,
        'en',
        'generateKeywordHistoricalMetrics',
        NOW,
    );
    assert.deepEqual(parsed.rows[0].volume, {
        min: 0,
        max: 0,
        monthly: { '2026-09': 0, '2026-08': null },
    });
    assert.equal(parsed.rows[0].startDate, '2026-08-01');
    assert.equal(parsed.rows[0].endDate, '2026-09-30');
    assert.deepEqual(parsed.rows[0].closeVariants, ['pokemon smash or pass']);
    assert.equal(parsed.rows[1].volume, null);
    assert.equal(parsed.rows[1].startDate, '');
    assert.equal(parsed.rows[1].endDate, '');
    assert.deepEqual(
        parseGoogleAdsPage({}, 'en', 'generateKeywordIdeas', NOW).rows,
        [],
    );
    assert.throws(() =>
        parseGoogleAdsPage(
            {
                results: [
                    {
                        text: 'bad',
                        keywordMetrics: {
                            avgMonthlySearches: '9007199254740993',
                        },
                    },
                ],
            },
            'en',
            'generateKeywordHistoricalMetrics',
        ),
    );
    assert.throws(() =>
        parseGoogleAdsPage(
            {
                results: [
                    {
                        text: 'bad',
                        keywordMetrics: { avgMonthlySearches: '-1' },
                    },
                ],
            },
            'en',
            'generateKeywordHistoricalMetrics',
        ),
    );
    assert.throws(() =>
        parseGoogleAdsPage(
            { results: 'invalid' },
            'en',
            'generateKeywordIdeas',
        ),
    );
});

test('provider access/quota errors become actionable messages without exposing response payloads', async () => {
    for (const [status, code, expected] of [
        [403, 'PERMISSION_DENIED', /Basic API access/],
        [429, 'RESOURCE_EXHAUSTED', /quota/],
        [403, 'SERVICE_DISABLED', /Enable Google Ads API/],
    ] as const) {
        const client = new GoogleAdsClient(
            { customerId: '1234567890' },
            async () => new Headers(),
            async () =>
                Response.json(
                    {
                        error: {
                            status: code,
                            message: 'do not expose provider payload',
                        },
                    },
                    { status },
                ),
        );
        await assert.rejects(
            client.ideas('en'),
            (error) =>
                error instanceof GoogleAdsApiError &&
                expected.test(error.message) &&
                !error.message.includes('provider payload'),
        );
    }
});

test('successful canonical refresh replaces overlapping variants, while omitted metrics are never zero-filled', () => {
    const fresh = row({
        query: 'pokemon smash or pass',
        closeVariants: ['smash or pass pokemon'],
        volume: null,
    });
    const merged = mergeGoogleAdsRows(
        [row()],
        [fresh],
        ['smash or pass pokemon'],
    );
    assert.equal(merged.length, 1);
    assert.equal(merged[0].volume, null);
    assert.deepEqual(
        mergeGoogleAdsRows([row()], [], ['smash or pass pokemon']),
        [],
    );
});

test('monthly cache covers variants; unavailable/new-month data retries at most once per day', () => {
    const cached = row({ closeVariants: ['pokemon smash or pass'] });
    assert.deepEqual(
        googleAdsDueQueries(['pokemon smash or pass'], 'en', [cached], {}, NOW),
        [],
    );
    assert.deepEqual(
        googleAdsDueQueries(
            [cached.query],
            'en',
            [cached],
            {},
            new Date('2026-11-01T12:00:00Z'),
        ),
        [cached.query],
    );
    assert.deepEqual(
        googleAdsDueQueries(
            [cached.query],
            'en',
            [row({ volume: null })],
            {},
            NOW,
        ),
        [cached.query],
    );
    assert.deepEqual(
        googleAdsDueQueries(
            [cached.query],
            'en',
            [row({ volume: null })],
            { 'en:smash or pass pokemon': ISO_DAY },
            NOW,
        ),
        [],
    );
});

test('candidate selection respects language context, intent, API limits and normalized de-duplication', () => {
    const candidates = googleAdsCandidates(
        [
            row(),
            row({ query: 'SMASH OR PASS POKEMON' }),
            row({ language: 'shared', query: 'smash or pass fnaf' }),
            row({ language: 'fr', query: 'smash ou passe anime' }),
            row({ query: 'smash or pass significado' }),
            row({
                query: `smash or pass ${'a'.repeat(RESEARCH_LIMITS.adsKeywordLength)}`,
            }),
        ],
        'en',
    );
    assert.equal(candidates.length, 2);
    assert.ok(candidates.includes('smash or pass fnaf'));
});

function harness(overrides: Partial<GoogleAdsDependencies> = {}) {
    let clock = NOW.getTime();
    const calls: {
        method: string;
        language: Locale;
        token?: string;
        queries?: string[];
        at: number;
    }[] = [];
    const rows = new Map<Locale, ResearchEvidence[]>();
    const deps: GoogleAdsDependencies = {
        setupError: null,
        evidence: [],
        ideas: async (language, token) => {
            calls.push({ method: 'ideas', language, token, at: clock });
            return { rows: [row({ language })], nextPageToken: '' };
        },
        historical: async (language, queries) => {
            calls.push({ method: 'historical', language, queries, at: clock });
            return queries.map((query) => row({ query, language }));
        },
        loadRows: async (language) => rows.get(language) ?? [],
        saveRows: async (language, saved) => {
            rows.set(language, saved);
        },
        ...overrides,
    };
    return {
        deps,
        calls,
        rows,
        advance: (ms: number) => {
            clock += ms;
        },
        runtime: {
            clock: () => clock,
            sleep: async (ms: number) => {
                clock += ms;
            },
            saveState: async () => {},
        },
    };
}

test('Ads discovers all locales, paces requests and reuses metrics returned with ideas', async () => {
    const h = harness();
    const current = state();
    await collectGoogleAdsBatch(
        current,
        h.deps,
        h.runtime,
        NOW.getTime() + RESEARCH_LIMITS.batchMs,
    );
    assert.deepEqual(
        h.calls.map((call) => call.language),
        [...i18n.locales],
    );
    assert.ok(h.calls.every((call) => call.method === 'ideas'));
    for (let index = 1; index < h.calls.length; index++)
        assert.ok(
            h.calls[index].at - h.calls[index - 1].at >=
                RESEARCH_LIMITS.adsIntervalMs,
        );
    assert.equal(current.sources['google-ads'].state, 'ready');
    await collectGoogleAdsBatch(
        current,
        h.deps,
        h.runtime,
        NOW.getTime() + RESEARCH_LIMITS.batchMs,
    );
    assert.equal(h.calls.length, i18n.locales.length);
});

test('Ads enriches independently collected candidates without duplicating discovered canonical groups', async () => {
    const h = harness({
        evidence: [
            row({ source: 'autocomplete', query: 'smash or pass fnaf' }),
            row({ source: 'autocomplete' }),
        ],
    });
    await collectGoogleAdsBatch(
        state(),
        h.deps,
        h.runtime,
        NOW.getTime() + RESEARCH_LIMITS.batchMs,
    );
    const historical = h.calls.filter((call) => call.method === 'historical');
    assert.equal(historical.length, 1);
    assert.deepEqual(historical[0].queries, ['smash or pass fnaf']);
});

test('historical enrichment splits large queues into bounded non-overlapping requests', async () => {
    const candidates = Array.from(
        { length: RESEARCH_LIMITS.adsKeywordsPerRequest + 1 },
        (_, index) =>
            row({
                source: 'autocomplete',
                query: `smash or pass topic ${index}`,
                volume: undefined,
            }),
    );
    const h = harness({ evidence: candidates });
    await collectGoogleAdsBatch(
        state(),
        h.deps,
        h.runtime,
        NOW.getTime() + RESEARCH_LIMITS.batchMs,
    );
    const batches = h.calls.filter((call) => call.method === 'historical');
    assert.deepEqual(
        batches.map((batch) => batch.queries!.length),
        [RESEARCH_LIMITS.adsKeywordsPerRequest, 1],
    );
    assert.equal(
        new Set(batches.flatMap((batch) => batch.queries!)).size,
        candidates.length,
    );
});

test('Ads resumes opaque pagination and preserves its budget', async () => {
    const h = harness({
        ideas: async () => {
            h.advance(RESEARCH_LIMITS.adsBatchMs - RESEARCH_LIMITS.requestMs);
            return { rows: [row()], nextPageToken: 'page-two' };
        },
    });
    const current = state();
    await collectGoogleAdsBatch(
        current,
        h.deps,
        h.runtime,
        NOW.getTime() + RESEARCH_LIMITS.batchMs,
    );
    assert.equal(current.checkpoint.googleAds?.ideas.en?.pageToken, 'page-two');
    assert.equal(current.sources['google-ads'].state, 'partial');
    assert.ok(h.runtime.clock() - NOW.getTime() <= RESEARCH_LIMITS.adsBatchMs);
});

test('Ads stops immediately on denial, retains prior data and does not mark failed requests checked', async () => {
    const h = harness({
        ideas: async () => {
            throw new GoogleAdsApiError(403, 'PERMISSION_DENIED');
        },
    });
    h.rows.set('en', [row()]);
    const current = state();
    current.sources['google-ads'].lastSuccess = '2026-10-20T12:00:00Z';
    await collectGoogleAdsBatch(
        current,
        h.deps,
        h.runtime,
        NOW.getTime() + RESEARCH_LIMITS.batchMs,
    );
    assert.equal(current.sources['google-ads'].state, 'error');
    assert.equal(
        current.sources['google-ads'].lastSuccess,
        '2026-10-20T12:00:00Z',
    );
    assert.equal(h.rows.get('en')?.[0].volume?.min, 1200);
    assert.deepEqual(current.checkpoint.googleAds?.checked, {});
});

test('failed persistence does not advance an ideas page checkpoint', async () => {
    const h = harness({
        saveRows: async () => {
            throw new Error('Database unavailable');
        },
    });
    const current = state();
    await collectGoogleAdsBatch(
        current,
        h.deps,
        h.runtime,
        NOW.getTime() + RESEARCH_LIMITS.batchMs,
    );
    assert.equal(current.checkpoint.googleAds?.ideas.en, undefined);
    assert.deepEqual(current.checkpoint.googleAds?.checked, {});
    assert.equal(current.sources['google-ads'].lastSuccess, null);
});

test('legacy statuses gain Google Ads defaults and monthly estimates survive both report windows', () => {
    const legacy = Object.fromEntries(
        Object.entries(initialSourceStatuses()).filter(
            ([source]) => source !== 'google-ads',
        ),
    );
    const statuses = normalizeSourceStatuses(legacy);
    assert.equal(statuses['google-ads'].state, 'unconfigured');
    for (const window of [28, 90] as const) {
        const result = buildResearchReport(
            [row({ collectedAt: '2026-07-01T12:00:00Z' })],
            [],
            window,
            statuses,
            NOW,
        );
        assert.equal(result.opportunities[0].volume?.min, 1200);
        assert.equal(result.opportunities[0].volumeSource, 'google-ads');
    }
});

test('worldwide estimates take priority over country data and Ads wins equivalent API/import periods', () => {
    const result = buildResearchReport(
        [
            row({
                source: 'keyword-planner',
                geography: 'France',
                endDate: '2026-10-26',
                volume: { min: 5000, max: 5000, monthly: {} },
            }),
            row({
                source: 'keyword-planner',
                collectedAt: '2026-10-28T12:00:00Z',
                volume: { min: 1000, max: 10000, monthly: {} },
            }),
            row({ closeVariants: ['pokemon smash or pass'] }),
            row({ language: 'fr' }),
        ],
        [],
        28,
        initialSourceStatuses(),
        NOW,
    ).opportunities[0];
    assert.equal(result.volume?.min, 1200);
    assert.equal(result.volumeGeography, 'Worldwide');
    assert.equal(result.volumeSource, 'google-ads');
    assert.ok(result.keywords.includes('pokemon smash or pass'));
});

test('Google close variants group an existing candidate with its canonical query without copying or summing counts', () => {
    const result = buildResearchReport(
        [
            row({
                query: 'smash or pass one piece',
                closeVariants: ['smash or pass onepiece'],
            }),
            row({
                query: 'smash or pass onepiece',
                source: 'autocomplete',
                volume: undefined,
            }),
        ],
        [],
        28,
        initialSourceStatuses(),
        NOW,
    );
    assert.equal(result.opportunities.length, 1);
    assert.equal(result.opportunities[0].topic, 'One piece');
    assert.equal(result.opportunities[0].volume?.min, 1200);
    assert.equal(result.opportunities[0].evidence.length, 2);
});

test('Ads is prioritized and supporting collectors retain time within the shared batch', async () => {
    const order: string[] = [];
    const h = harness({
        ideas: async (language) => {
            order.push(`ads:${language}`);
            h.advance(1000);
            return { rows: [], nextPageToken: '' };
        },
    });
    const deps: CollectionDependencies = {
        ...h.runtime,
        configured: true,
        ads: h.deps,
        freshAt: async () => null,
        saveBucket: async () => {},
        completePages: async () => {},
        searchConsole: async () => {
            order.push('gsc');
            h.advance(RESEARCH_LIMITS.gscBatchMs);
            return [];
        },
        autocomplete: async () => {
            order.push('autocomplete');
            return [];
        },
    };
    await collectResearchBatch(state(), deps);
    assert.match(order[0], /^ads:/);
    assert.ok(order.includes('gsc'));
    assert.ok(order.includes('autocomplete'));
    assert.ok(h.runtime.clock() - NOW.getTime() <= RESEARCH_LIMITS.batchMs);
});
