import {
    DEFAULT_SEARCH_PROPERTY,
    RESEARCH_LIMITS,
    SEARCH_CONSOLE_SCOPE,
} from './config';
import type { ResearchEvidence } from './types';
import type { Locale } from '@/i18n-config';
import { fetchResearchJson, googleServiceHeaders, isRecord } from './transport';

export function searchConsoleConfigured(): boolean {
    return !!(
        process.env.SEARCH_CONSOLE_CLIENT_EMAIL &&
        process.env.SEARCH_CONSOLE_PRIVATE_KEY
    );
}

export async function collectAutocomplete(
    language: Locale,
    seed: string,
    now = new Date(),
): Promise<ResearchEvidence[]> {
    const url = new URL('https://suggestqueries.google.com/complete/search');
    url.search = new URLSearchParams({
        client: 'firefox',
        hl: language,
        q: seed,
    }).toString();
    const payload = await fetchResearchJson(url);
    if (
        !Array.isArray(payload) ||
        !Array.isArray(payload[1]) ||
        payload[1].some((query) => typeof query !== 'string')
    )
        throw new Error('Autocomplete returned an unexpected response.');
    return [...new Set(payload[1] as string[])]
        .filter((query) => query.length <= RESEARCH_LIMITS.queryLength)
        .map((query) => ({
            query,
            source: 'autocomplete',
            language,
            geography: 'Unspecified (Google-selected context)',
            seed,
            startDate: now.toISOString().slice(0, 10),
            endDate: now.toISOString().slice(0, 10),
            collectedAt: now.toISOString(),
        }));
}

export function parseSearchConsoleRows(
    payload: unknown,
    day: string,
    stage: 'queries' | 'pages',
    now = new Date(),
): ResearchEvidence[] {
    if (
        !isRecord(payload) ||
        (payload.rows !== undefined && !Array.isArray(payload.rows))
    )
        throw new Error('Search Console returned an unexpected response.');
    return ((payload.rows ?? []) as unknown[]).map((raw) => {
        if (
            !isRecord(raw) ||
            !Array.isArray(raw.keys) ||
            raw.keys.length !== (stage === 'queries' ? 1 : 2) ||
            raw.keys.some((key) => typeof key !== 'string') ||
            ['clicks', 'impressions', 'position'].some(
                (key) =>
                    typeof raw[key] !== 'number' ||
                    !Number.isFinite(raw[key]) ||
                    (raw[key] as number) < 0,
            )
        )
            throw new Error('Search Console returned invalid metrics.');
        return {
            query: raw.keys[0],
            ...(stage === 'pages' ? { page: raw.keys[1] } : {}),
            source: 'search-console',
            language: 'shared',
            geography: 'Worldwide',
            startDate: day,
            endDate: day,
            collectedAt: now.toISOString(),
            clicks: raw.clicks,
            impressions: raw.impressions,
            position: raw.position,
        } as ResearchEvidence;
    });
}
export async function collectSearchConsole(
    day: string,
    stage: 'queries' | 'pages',
    offset: number,
): Promise<ResearchEvidence[]> {
    const property =
        process.env.SEARCH_CONSOLE_PROPERTY ?? DEFAULT_SEARCH_PROPERTY;
    const headers = await googleServiceHeaders(SEARCH_CONSOLE_SCOPE);
    const response = await fetchResearchJson(
        `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`,
        {
            method: 'POST',
            headers: {
                Authorization: headers.get('authorization')!,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                startDate: day,
                endDate: day,
                dimensions: stage === 'queries' ? ['query'] : ['query', 'page'],
                aggregationType: stage === 'queries' ? 'byProperty' : 'byPage',
                type: 'web',
                dataState: 'final',
                rowLimit: RESEARCH_LIMITS.gscPageSize,
                startRow: offset,
            }),
        },
    );
    return parseSearchConsoleRows(response, day, stage);
}
