import { i18n, type Locale } from '@/i18n-config';
import type { SourceStatuses } from './types';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const RESEARCH_LIMITS = {
    batchMs: 45_000,
    gscBatchMs: 18_000,
    requestMs: 5_000,
    lockMs: 120_000,
    autocompleteRequests: 32,
    autocompleteIntervalMs: 1_000,
    autocompleteCacheDays: 7,
    gscRefreshDays: 7,
    gscDelayDays: 3,
    gscPageSize: 25_000,
    gscDailyRows: 50_000,
    historyDays: 90,
    importBytes: 5 * 1024 * 1024,
    importRows: 10_000,
    queryLength: 300,
} as const;
export const RESEARCH_STATE_ID = 'daily';
export const SEARCH_CONSOLE_SCOPE =
    'https://www.googleapis.com/auth/webmasters.readonly';
export const DEFAULT_SEARCH_PROPERTY = 'sc-domain:smashmaker.cards';
export const SOURCE_LABELS = {
    'search-console': 'Search Console',
    autocomplete: 'Autocomplete',
    'keyword-planner': 'Keyword Planner',
} as const;
export const LANGUAGE_LABELS = {
    en: 'English',
    fr: 'French',
    es: 'Spanish',
    pt: 'Portuguese',
    shared: 'Shared / unknown',
} as const;
const COMMON_SEEDS = [
    'smash or pass',
    'smash or pas',
    'do you smash',
    'would you smash',
];
const NATIVE_SEEDS: Record<Locale, string[]> = {
    en: [],
    fr: ['smash ou pass', 'smash ou passe'],
    es: ['smash o pass'],
    pt: ['smash ou passa', 'pego ou passo'],
};
const EXPANSIONS = ['', ...'abcdefghijklmnopqrstuvwxyz'];
// Interleave languages and seeds so a bounded daily batch never starves a locale.
export const AUTOCOMPLETE_TASKS = EXPANSIONS.flatMap((letter) =>
    Array.from(
        {
            length: Math.max(
                ...i18n.locales.map(
                    (locale) =>
                        COMMON_SEEDS.length + NATIVE_SEEDS[locale].length,
                ),
            ),
        },
        (_, seedIndex) =>
            i18n.locales.flatMap((language) => {
                const seed = [...COMMON_SEEDS, ...NATIVE_SEEDS[language]][
                    seedIndex
                ];
                return seed
                    ? [
                          {
                              language,
                              seed: `${seed}${letter ? ` ${letter}` : ''}`,
                          },
                      ]
                    : [];
            }),
    ).flat(),
);

export function initialSourceStatuses(): SourceStatuses {
    return {
        'search-console': {
            state: 'unconfigured',
            lastSuccess: null,
            message: 'Read-only Google credentials have not been configured.',
        },
        autocomplete: {
            state: 'ready',
            lastSuccess: null,
            message:
                'Awaiting first collection. Suggestions have no search-volume metric.',
        },
        'keyword-planner': {
            state: 'ready',
            lastSuccess: null,
            message:
                'Optional: import a Google Keyword Planner export with its targeting settings.',
        },
    };
}

export function isoDay(date = new Date()): string {
    return date.toISOString().slice(0, 10);
}
export function shiftDay(day: string, delta: number): string {
    return isoDay(new Date(Date.parse(day) + delta * DAY_MS));
}
export function googleDay(now = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Los_Angeles',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(now);
}
