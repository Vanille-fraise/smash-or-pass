import { i18n, type Locale } from '@/i18n-config';
import { isoDay, RESEARCH_LIMITS } from './config';
import { normalizeQuery, queryTopic } from './report';
import type { CollectionDependencies, CollectionState } from './collector';
import type { GoogleAdsPage } from './googleAds';
import type { GoogleAdsCheckpoint, ResearchEvidence } from './types';

export interface GoogleAdsDependencies {
    setupError: string | null;
    evidence: ResearchEvidence[];
    ideas: (language: Locale, pageToken: string) => Promise<GoogleAdsPage>;
    historical: (
        language: Locale,
        queries: string[],
    ) => Promise<ResearchEvidence[]>;
    loadRows: (language: Locale) => Promise<ResearchEvidence[]>;
    saveRows: (language: Locale, rows: ResearchEvidence[]) => Promise<void>;
}
type Runtime = Pick<CollectionDependencies, 'clock' | 'sleep' | 'saveState'>;

function keywordKeys(row: ResearchEvidence): string[] {
    return [row.query, ...(row.closeVariants ?? [])].map(normalizeQuery);
}
export function mergeGoogleAdsRows(
    previous: ResearchEvidence[],
    incoming: ResearchEvidence[],
    requested: string[] = [],
): ResearchEvidence[] {
    // Google already deduplicates each response; replace overlapping cached groups in one pass.
    const replaced = new Set([
        ...requested.map(normalizeQuery),
        ...incoming.flatMap(keywordKeys),
    ]);
    return [
        ...previous.filter(
            (row) => !keywordKeys(row).some((key) => replaced.has(key)),
        ),
        ...incoming,
    ];
}

export function googleAdsCandidates(
    evidence: ResearchEvidence[],
    language: Locale,
): string[] {
    const queries = new Map<string, string>();
    for (const row of evidence) {
        if (row.language !== language && row.language !== 'shared') continue;
        const query = row.query.trim();
        if (
            query.length > RESEARCH_LIMITS.adsKeywordLength ||
            query.split(/\s+/).length > RESEARCH_LIMITS.adsKeywordWords ||
            queryTopic(query).intent !== 'deck'
        )
            continue;
        queries.set(normalizeQuery(query), query);
    }
    return [...queries.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, query]) => query);
}

export function googleAdsDueQueries(
    queries: string[],
    language: Locale,
    rows: ResearchEvidence[],
    checked: Record<string, string>,
    now: Date,
): string[] {
    const today = isoDay(now);
    const expectedMonth = isoDay(
        new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)),
    ).slice(0, 7);
    const fresh = new Set(
        rows
            .filter(
                (row) =>
                    row.volume !== null &&
                    row.volume !== undefined &&
                    row.endDate.slice(0, 7) >= expectedMonth &&
                    row.collectedAt.slice(0, 7) === today.slice(0, 7),
            )
            .flatMap(keywordKeys),
    );
    return queries.filter((query) => {
        const key = normalizeQuery(query);
        return checked[`${language}:${key}`] !== today && !fresh.has(key);
    });
}

export async function collectGoogleAdsBatch(
    state: CollectionState,
    deps: GoogleAdsDependencies,
    runtime: Runtime,
    overallDeadline: number,
) {
    const source = state.sources['google-ads'];
    if (deps.setupError) {
        source.state = 'unconfigured';
        source.message = deps.setupError;
        await runtime.saveState(state);
        return;
    }
    const deadline = Math.min(
        overallDeadline,
        runtime.clock() + RESEARCH_LIMITS.adsBatchMs,
    );
    const now = () => new Date(runtime.clock());
    const month = isoDay(now()).slice(0, 7);
    const previous = state.checkpoint.googleAds;
    if (!previous || previous.cycle !== month)
        state.checkpoint.googleAds = {
            cycle: month,
            nextLocale: 0,
            ideas: {},
            checked: {},
            nextRequestAt: previous?.nextRequestAt ?? 0,
        };
    const cursor: GoogleAdsCheckpoint = state.checkpoint.googleAds!;
    let requests = 0;
    let idle = 0;
    let discovered = 0;
    let measured = 0;
    let finished = false;
    const enoughTime = () =>
        runtime.clock() + RESEARCH_LIMITS.requestMs < deadline;
    async function request<T>(
        call: () => Promise<T>,
    ): Promise<{ value: T } | null> {
        const delay = Math.max(0, cursor.nextRequestAt - runtime.clock());
        if (runtime.clock() + delay + RESEARCH_LIMITS.requestMs >= deadline)
            return null;
        if (delay) await runtime.sleep(delay);
        try {
            const value = await call();
            requests++;
            return { value };
        } finally {
            // Pace from completion, including failures, so token acquisition never causes a request burst.
            cursor.nextRequestAt =
                runtime.clock() + RESEARCH_LIMITS.adsIntervalMs;
        }
    }
    const markChecked = (language: Locale, queries: string[]) => {
        for (const query of queries)
            cursor.checked[`${language}:${normalizeQuery(query)}`] =
                isoDay(now());
    };
    const recordSuccess = async (
        language: Locale,
        rows: ResearchEvidence[],
        updateCheckpoint: () => void,
    ) => {
        await deps.saveRows(language, rows);
        updateCheckpoint();
        source.lastSuccess = now().toISOString();
        await runtime.saveState(state);
    };
    try {
        while (enoughTime() && idle < i18n.locales.length) {
            const language =
                i18n.locales[cursor.nextLocale % i18n.locales.length];
            cursor.nextLocale = (cursor.nextLocale + 1) % i18n.locales.length;
            const before = requests;
            let rows = await deps.loadRows(language);
            const ideas = {
                ...(cursor.ideas[language] ?? { pageToken: '', done: false }),
            };
            if (!ideas.done) {
                const page = await request(() =>
                    deps.ideas(language, ideas.pageToken),
                );
                if (!page) break;
                if (
                    page.value.nextPageToken &&
                    page.value.nextPageToken === ideas.pageToken
                )
                    throw new Error(
                        'Google Ads pagination did not advance; collection will retry later.',
                    );
                rows = mergeGoogleAdsRows(rows, page.value.rows);
                ideas.pageToken = page.value.nextPageToken;
                ideas.done = !ideas.pageToken;
                discovered += page.value.rows.length;
                await recordSuccess(language, rows, () => {
                    cursor.ideas[language] = ideas;
                    markChecked(
                        language,
                        page.value.rows.flatMap((row) => [
                            row.query,
                            ...(row.closeVariants ?? []),
                        ]),
                    );
                });
            }
            const queries = googleAdsDueQueries(
                googleAdsCandidates([...deps.evidence, ...rows], language),
                language,
                rows,
                cursor.checked,
                now(),
            ).slice(0, RESEARCH_LIMITS.adsKeywordsPerRequest);
            if (queries.length) {
                const response = await request(() =>
                    deps.historical(language, queries),
                );
                if (!response) break;
                rows = mergeGoogleAdsRows(rows, response.value, queries);
                measured += response.value.length;
                await recordSuccess(language, rows, () =>
                    markChecked(language, [
                        ...queries,
                        ...response.value.flatMap((row) => [
                            row.query,
                            ...(row.closeVariants ?? []),
                        ]),
                    ]),
                );
            }
            idle = requests === before ? idle + 1 : 0;
            await runtime.saveState(state);
        }
        finished = idle >= i18n.locales.length;
        source.state = finished ? 'ready' : 'partial';
        source.message = finished
            ? 'Worldwide Google Search estimates are up to date for available data. Monthly values include grouped close variants; language is a collection setting.'
            : `Resumable worldwide collection: ${discovered} ideas and ${measured} measured queries in this batch. Remaining work continues on Refresh or the daily run.`;
    } catch (error) {
        source.state = requests ? 'partial' : 'error';
        source.message =
            error instanceof Error
                ? error.message
                : 'Google Ads collection failed. Saved estimates are retained.';
    }
    await runtime.saveState(state);
}
