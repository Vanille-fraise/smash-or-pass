import {
    AUTOCOMPLETE_TASKS,
    DAY_MS,
    googleDay,
    RESEARCH_LIMITS,
    shiftDay,
} from './config';
import type { Locale } from '@/i18n-config';
import type {
    ResearchCheckpoint,
    ResearchEvidence,
    ResearchSource,
    SourceStatuses,
} from './types';
import {
    collectGoogleAdsBatch,
    type GoogleAdsDependencies,
} from './adsCollector';

export interface CollectionState {
    checkpoint: ResearchCheckpoint;
    sources: SourceStatuses;
}
export interface CollectionDependencies {
    ads?: GoogleAdsDependencies;
    configured: boolean;
    clock: () => number;
    sleep: (ms: number) => Promise<void>;
    autocomplete: (
        language: Locale,
        seed: string,
    ) => Promise<ResearchEvidence[]>;
    searchConsole: (
        day: string,
        stage: 'queries' | 'pages',
        offset: number,
    ) => Promise<ResearchEvidence[]>;
    freshAt: (id: string) => Promise<Date | null>;
    saveBucket: (
        id: string,
        source: ResearchSource,
        rows: ResearchEvidence[],
        scope?: string,
        page?: number,
    ) => Promise<void>;
    completePages: (scope: string, lastPage: number) => Promise<void>;
    saveState: (state: CollectionState) => Promise<void>;
}
const errorMessage = (error: unknown) =>
    error instanceof Error ? error.message : 'Collection failed.';

export async function collectResearchBatch(
    state: CollectionState,
    deps: CollectionDependencies,
): Promise<CollectionState> {
    const started = deps.clock();
    const deadline = started + RESEARCH_LIMITS.batchMs;
    const timestamp = () => new Date(deps.clock()).toISOString();
    const enoughTime = (end: number) =>
        deps.clock() + RESEARCH_LIMITS.requestMs < end;
    const latestDay = shiftDay(
        googleDay(new Date(started)),
        -RESEARCH_LIMITS.gscDelayDays,
    );
    if (deps.ads) await collectGoogleAdsBatch(state, deps.ads, deps, deadline);
    const source = state.sources['search-console'];
    if (!deps.configured) {
        source.state = 'unconfigured';
        source.message =
            'Enable Search Console API and configure the read-only service account.';
    } else {
        const previous = state.checkpoint.gsc;
        if (!previous || previous.day > previous.endDay)
            state.checkpoint.gsc = {
                day: shiftDay(
                    latestDay,
                    -(previous
                        ? RESEARCH_LIMITS.gscRefreshDays
                        : RESEARCH_LIMITS.historyDays) + 1,
                ),
                endDay: latestDay,
                stage: 'queries',
                offset: 0,
                backfilled: !!previous,
            };
        const cursor = state.checkpoint.gsc!;
        // An interrupted backfill should not resume dates that have aged out of our retained window.
        const earliest = shiftDay(latestDay, -RESEARCH_LIMITS.historyDays + 1);
        if (cursor.day < earliest) {
            cursor.day = earliest;
            cursor.stage = 'queries';
            cursor.offset = 0;
        }
        const gscDeadline = Math.min(
            deadline,
            deps.clock() + RESEARCH_LIMITS.gscBatchMs,
        );
        source.state = 'partial';
        source.message = `Resumable ${cursor.backfilled ? 'refresh' : '90-day backfill'}: ${cursor.day}.`;
        try {
            while (enoughTime(gscDeadline)) {
                const rows = await deps.searchConsole(
                    cursor.day,
                    cursor.stage,
                    cursor.offset,
                );
                const scope = `gsc:${cursor.day}:${cursor.stage}`;
                await deps.saveBucket(
                    `${scope}:${cursor.offset}`,
                    'search-console',
                    rows,
                    scope,
                    cursor.offset,
                );
                source.lastSuccess = timestamp();
                const fullPage = rows.length === RESEARCH_LIMITS.gscPageSize;
                if (
                    fullPage &&
                    cursor.offset + rows.length < RESEARCH_LIMITS.gscDailyRows
                )
                    cursor.offset += rows.length;
                else {
                    await deps.completePages(scope, cursor.offset);
                    cursor.offset = 0;
                    if (cursor.stage === 'queries') cursor.stage = 'pages';
                    else {
                        cursor.stage = 'queries';
                        cursor.day = shiftDay(cursor.day, 1);
                    }
                }
                const truncated = fullPage && cursor.offset === 0;
                if (truncated) cursor.truncated = true;
                source.message = truncated
                    ? 'Google’s daily row limit was reached; coverage is partial.'
                    : `Collected through ${cursor.day}; Google omits some private/low-volume queries.`;
                if (cursor.day > cursor.endDay) {
                    source.state = cursor.truncated ? 'partial' : 'ready';
                    source.message = `${cursor.truncated ? 'Partial coverage (daily row limit reached)' : 'Synchronized'} through ${cursor.endDay}. Google omits some queries; query language is unknown.`;
                    await deps.saveState(state);
                    break;
                }
                await deps.saveState(state);
            }
        } catch (error) {
            source.state = 'error';
            source.message = errorMessage(error);
        }
    }
    await deps.saveState(state);

    const autocomplete = state.sources.autocomplete;
    let requests = 0;
    let scanned = 0;
    let successes = 0;
    let failure: string | null = null;
    let nextRequest = deps.clock();
    while (
        requests < RESEARCH_LIMITS.autocompleteRequests &&
        scanned < AUTOCOMPLETE_TASKS.length &&
        enoughTime(deadline)
    ) {
        const task =
            AUTOCOMPLETE_TASKS[
                state.checkpoint.autocomplete % AUTOCOMPLETE_TASKS.length
            ];
        const id = `autocomplete:${task.language}:${task.seed}`;
        const fresh = await deps.freshAt(id);
        scanned++;
        if (
            fresh &&
            deps.clock() - fresh.getTime() <
                RESEARCH_LIMITS.autocompleteCacheDays * DAY_MS
        ) {
            state.checkpoint.autocomplete =
                (state.checkpoint.autocomplete + 1) % AUTOCOMPLETE_TASKS.length;
            continue;
        }
        const delay = Math.max(0, nextRequest - deps.clock());
        if (delay) await deps.sleep(delay);
        if (!enoughTime(deadline)) break;
        requests++;
        nextRequest = deps.clock() + RESEARCH_LIMITS.autocompleteIntervalMs;
        try {
            const rows = await deps.autocomplete(task.language, task.seed);
            await deps.saveBucket(id, 'autocomplete', rows);
            successes++;
            autocomplete.lastSuccess = timestamp();
        } catch (error) {
            failure = errorMessage(error);
        }
        state.checkpoint.autocomplete =
            (state.checkpoint.autocomplete + 1) % AUTOCOMPLETE_TASKS.length;
        await deps.saveState(state);
    }
    if (requests) {
        autocomplete.state = failure
            ? successes
                ? 'partial'
                : 'error'
            : 'ready';
        autocomplete.message = failure
            ? `${successes}/${requests} requests succeeded. ${failure}`
            : `${successes} seed requests collected. Rotating ${AUTOCOMPLETE_TASKS.length} language/seed combinations; geography unspecified, volumes unknown.`;
    }
    await deps.saveState(state);
    return state;
}
