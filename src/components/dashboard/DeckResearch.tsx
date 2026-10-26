'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import { i18n } from '@/i18n-config';
import { authFetch } from '@/lib/authFetch';
import { DAY_MS, LANGUAGE_LABELS, SOURCE_LABELS } from '@/lib/research/config';
import {
    RESEARCH_SOURCES,
    RESEARCH_WINDOWS,
    type DeckOpportunity,
    type ResearchReport,
    type ResearchWindow,
    type Volume,
} from '@/lib/research/types';
import { filterResearchOpportunities } from '@/lib/research/report';

const FIELD =
    'min-w-0 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-200 outline-none focus:border-zinc-400';
const BUTTON =
    'rounded-full bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-200 disabled:cursor-wait disabled:opacity-50';
const GROUP_LABELS = {
    volume: 'Volume estimates available',
    observed: 'Search Console observations',
    discovery: 'Unquantified discoveries',
};
const POLL_MS = 5_000;
const NUMBER = new Intl.NumberFormat('en');
const STALE_DAYS = {
    'google-ads': 40,
    'search-console': 2,
    autocomplete: 7,
    'keyword-planner': 40,
};
const UNKNOWN = 'Unknown';

function date(value: string | null) {
    return value
        ? new Date(value).toLocaleString()
        : 'No successful collection yet';
}
function volume(value: Volume | null): string {
    if (!value) return UNKNOWN;
    return value.min === value.max
        ? NUMBER.format(value.min)
        : `${NUMBER.format(value.min)}–${NUMBER.format(value.max)}`;
}
async function responseJson(response: Response) {
    const json = await response.json();
    if (!response.ok) throw new Error(json.error ?? 'Research request failed.');
    return json;
}

function OpportunityDetail({ row }: { row: DeckOpportunity }) {
    return (
        <div className="max-w-[calc(100vw-2rem-2px)] space-y-6 px-4 py-5 sm:max-w-none sm:px-6">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-400">
                <span>Collected {date(row.freshAt)}</span>
                {row.volumeCollectedAt && (
                    <span>
                        Estimate collected {date(row.volumeCollectedAt)}
                    </span>
                )}
                <span>
                    CTR{' '}
                    {row.ctr === null
                        ? UNKNOWN
                        : `${(row.ctr * 100).toFixed(1)}%`}
                </span>
                <span>
                    Average position{' '}
                    {row.position === null ? UNKNOWN : row.position.toFixed(1)}
                </span>
                {row.matches.map((match) => (
                    <a
                        key={match.id}
                        href={`/en/smash-list/${encodeURIComponent(match.id)}`}
                        className="text-zinc-200 underline underline-offset-4"
                    >
                        {match.name}
                    </a>
                ))}
            </div>
            <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Observed wording
                </h4>
                <div className="flex flex-wrap gap-2">
                    {row.keywords.map((keyword) => (
                        <span
                            key={keyword}
                            className="rounded-md border border-zinc-700 px-2 py-1 text-xs text-zinc-300"
                        >
                            {keyword}
                        </span>
                    ))}
                </div>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
                {row.briefs.map((brief) => (
                    <div
                        key={brief.language}
                        className="rounded-lg border border-zinc-800 bg-zinc-950 p-4"
                    >
                        <h4 className="mb-3 text-sm font-semibold text-zinc-200">
                            {LANGUAGE_LABELS[brief.language]} SEO brief
                        </h4>
                        <dl className="space-y-3 text-sm">
                            {(
                                [
                                    ['Title', brief.title],
                                    ['Heading', brief.heading],
                                    ['Description', brief.description],
                                    ['Content focus', brief.focus],
                                ] as const
                            ).map(([label, text]) => (
                                <div key={label}>
                                    <dt className="mb-1 text-xs text-zinc-500">
                                        {label}
                                    </dt>
                                    <dd className="text-zinc-300">{text}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                ))}
            </div>
            <details>
                <summary className="cursor-pointer text-sm text-zinc-300">
                    Source evidence · {row.evidence.length} observations
                </summary>
                <div className="mt-3 max-h-80 overflow-auto rounded-lg border border-zinc-800">
                    <table className="w-full min-w-[680px] text-left text-xs">
                        <thead className="bg-zinc-900 text-zinc-400">
                            <tr>
                                {[
                                    'Query / source',
                                    'Language / geography',
                                    'Measured period',
                                    'Metrics',
                                ].map((label) => (
                                    <th
                                        key={label}
                                        className="px-3 py-2 font-medium"
                                    >
                                        {label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800">
                            {row.evidence.map((item, index) => (
                                <tr key={index}>
                                    <td className="max-w-xs break-words px-3 py-3 text-zinc-200">
                                        {item.query}
                                        <span className="mt-1 block text-zinc-500">
                                            {SOURCE_LABELS[item.source]}
                                            {item.page
                                                ? ' · landing-page row (excluded from totals)'
                                                : ''}
                                        </span>
                                        {item.seed && (
                                            <span className="mt-1 block text-zinc-500">
                                                Seed: {item.seed}
                                            </span>
                                        )}
                                        {!!item.closeVariants?.length && (
                                            <span className="mt-1 block text-zinc-500">
                                                Grouped close variants:{' '}
                                                {item.closeVariants.join(', ')}.
                                                The estimate covers the group.
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-3 py-3 text-zinc-400">
                                        {LANGUAGE_LABELS[item.language]}
                                        <span className="block">
                                            {item.geography}
                                        </span>
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-3 text-zinc-400">
                                        {item.startDate || UNKNOWN}
                                        <br />
                                        {item.endDate || UNKNOWN}
                                    </td>
                                    <td className="px-3 py-3 text-zinc-400">
                                        {item.source === 'keyword-planner' ||
                                        item.source === 'google-ads' ? (
                                            <>
                                                <span>
                                                    {volume(
                                                        item.volume ?? null,
                                                    )}{' '}
                                                    Google estimate / month
                                                </span>
                                                {Object.entries(
                                                    item.monthlyHistory ??
                                                        item.volume?.monthly ??
                                                        {},
                                                ).map(([month, count]) => (
                                                    <span
                                                        key={month}
                                                        className="block"
                                                    >
                                                        {month}:{' '}
                                                        {count === null
                                                            ? UNKNOWN
                                                            : NUMBER.format(
                                                                  count,
                                                              )}
                                                    </span>
                                                ))}
                                            </>
                                        ) : item.source === 'search-console' ? (
                                            `${NUMBER.format(item.impressions ?? 0)} impressions · ${NUMBER.format(item.clicks ?? 0)} clicks`
                                        ) : (
                                            'Suggestion; volume unknown'
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </details>
        </div>
    );
}

export default function DeckResearch({
    initialReport,
}: {
    initialReport?: ResearchReport;
}) {
    const [report, setReport] = useState<ResearchReport | null>(
        initialReport ?? null,
    );
    const [window, setWindow] = useState<ResearchWindow>(
        initialReport?.window ?? RESEARCH_WINDOWS[0],
    );
    const [language, setLanguage] = useState('');
    const [source, setSource] = useState('');
    const [kind, setKind] = useState('');
    const [query, setQuery] = useState('');
    const [showOtherIntent, setShowOtherIntent] = useState(false);
    const [expanded, setExpanded] = useState<string | null>(null);
    const [showImport, setShowImport] = useState(false);
    const [pending, setPending] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const load = useCallback(
        async (signal?: AbortSignal) => {
            if (initialReport) return;
            try {
                const json = await responseJson(
                    await authFetch(
                        `/api/dashboard/research?window=${window}`,
                        { signal },
                    ),
                );
                if (!signal?.aborted) {
                    setReport(json);
                    setError(null);
                }
            } catch (cause) {
                if (!signal?.aborted)
                    setError(
                        cause instanceof Error
                            ? cause.message
                            : 'Could not load research.',
                    );
            }
        },
        [window, initialReport],
    );
    useEffect(() => {
        const controller = new AbortController();
        void load(controller.signal);
        return () => controller.abort();
    }, [load]);
    useEffect(() => {
        if (!report?.running || initialReport) return;
        const controller = new AbortController();
        const timer = setTimeout(() => void load(controller.signal), POLL_MS);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [report, initialReport, load]);

    async function action(path: 'refresh' | 'import', body?: FormData) {
        setPending(path);
        setError(null);
        setNotice(null);
        try {
            const result = await responseJson(
                await authFetch(`/api/dashboard/research/${path}`, {
                    method: 'POST',
                    body,
                }),
            );
            setNotice(
                path === 'import'
                    ? `${NUMBER.format(result.imported)} keywords imported. Estimates keep the export’s targeting and dates.`
                    : 'Batch finished. Source coverage and any collection issues are shown below.',
            );
            if (path === 'import') setShowImport(false);
            await load();
        } catch (cause) {
            setError(
                cause instanceof Error ? cause.message : 'Request failed.',
            );
        } finally {
            setPending(null);
        }
    }

    const visibleReport =
        report?.window === window || initialReport ? report : null;
    const rows = filterResearchOpportunities(
        visibleReport?.opportunities ?? [],
        { language, source, kind, query, includeOtherIntent: showOtherIntent },
    );

    return (
        <section className="space-y-5" aria-label="Deck research">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                    <h2 className="text-lg font-semibold text-zinc-100">
                        Deck research
                    </h2>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-zinc-400">
                        Discover decks from worldwide Google Ads volume
                        estimates, supported by search suggestions and your
                        site’s visibility.
                    </p>
                    <p className="mt-2 text-xs text-zinc-500">
                        {visibleReport?.generatedAt
                            ? `Report updated ${date(visibleReport.generatedAt)}`
                            : 'Your first collection will create the report.'}
                    </p>
                </div>
                <div className="flex shrink-0 gap-2">
                    <button
                        type="button"
                        onClick={() => setShowImport((value) => !value)}
                        className="rounded-full border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                        aria-expanded={showImport}
                    >
                        Import data
                    </button>
                    <button
                        type="button"
                        onClick={() => void action('refresh')}
                        disabled={
                            !!pending || !!report?.running || !!initialReport
                        }
                        className={BUTTON}
                    >
                        {pending === 'refresh' || report?.running
                            ? 'Collecting…'
                            : 'Refresh'}
                    </button>
                </div>
            </div>
            {error && (
                <div
                    role="alert"
                    className="rounded-lg border border-red-800 bg-red-950/50 px-4 py-3 text-sm text-red-300"
                >
                    {error}
                </div>
            )}
            {notice && (
                <p
                    role="status"
                    className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-zinc-300"
                >
                    {notice}
                </p>
            )}
            {showImport && (
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        void action(
                            'import',
                            new FormData(event.currentTarget),
                        );
                    }}
                    className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 sm:p-5"
                >
                    <div>
                        <h3 className="text-sm font-semibold">
                            Import Keyword Planner data
                        </h3>
                        <p className="mt-1 text-xs leading-5 text-zinc-400">
                            Export the ideas table with average monthly
                            searches. Enter the exact export settings; a country
                            export will retain its country scope.
                        </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="grid gap-1.5 text-xs text-zinc-400">
                            Language
                            <select name="language" className={FIELD}>
                                {i18n.locales.map((locale) => (
                                    <option key={locale} value={locale}>
                                        {LANGUAGE_LABELS[locale]}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="grid gap-1.5 text-xs text-zinc-400">
                            Geographic targeting
                            <input
                                name="geography"
                                required
                                maxLength={100}
                                placeholder="e.g. Worldwide or France"
                                className={FIELD}
                            />
                        </label>
                        <label className="grid gap-1.5 text-xs text-zinc-400">
                            Period start
                            <input
                                name="startDate"
                                type="date"
                                required
                                className={FIELD}
                            />
                        </label>
                        <label className="grid gap-1.5 text-xs text-zinc-400">
                            Period end
                            <input
                                name="endDate"
                                type="date"
                                required
                                className={FIELD}
                            />
                        </label>
                    </div>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <input
                            name="file"
                            type="file"
                            accept=".csv,.tsv,.txt"
                            required
                            aria-label="Keyword Planner export"
                            className="min-w-0 text-xs text-zinc-400 file:mr-3 file:rounded-full file:border-0 file:bg-zinc-800 file:px-3 file:py-2 file:text-zinc-200"
                        />
                        <button
                            className={BUTTON}
                            disabled={!!pending || !!initialReport}
                        >
                            {pending === 'import'
                                ? 'Importing…'
                                : 'Import export'}
                        </button>
                    </div>
                </form>
            )}
            {report && (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    {RESEARCH_SOURCES.map((key) => {
                        const status = report.sources[key];
                        const stale =
                            status.lastSuccess &&
                            Date.now() - Date.parse(status.lastSuccess) >
                                STALE_DAYS[key] * DAY_MS;
                        return (
                            <div
                                key={key}
                                className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-sm font-medium text-zinc-200">
                                        {SOURCE_LABELS[key]}
                                    </h3>
                                    <span
                                        className={`rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] ${status.state === 'error' ? 'text-red-300' : 'text-zinc-400'}`}
                                    >
                                        {status.state === 'error'
                                            ? 'error'
                                            : stale
                                              ? 'stale'
                                              : status.lastSuccess
                                                ? status.state
                                                : status.state ===
                                                    'unconfigured'
                                                  ? 'setup needed'
                                                  : 'awaiting data'}
                                    </span>
                                </div>
                                <p className="mt-2 text-xs leading-5 text-zinc-400">
                                    {status.message}
                                </p>
                                <p className="mt-3 text-[11px] text-zinc-500">
                                    {date(status.lastSuccess)}
                                </p>
                            </div>
                        );
                    })}
                </div>
            )}
            <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/30 p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                    <div
                        className="mr-auto flex gap-1"
                        aria-label="Observation window"
                    >
                        {RESEARCH_WINDOWS.map((days) => (
                            <button
                                key={days}
                                type="button"
                                onClick={() => setWindow(days)}
                                disabled={!!initialReport || !!pending}
                                aria-pressed={window === days}
                                className={`rounded-full px-3 py-1.5 text-xs font-medium ${window === days ? 'bg-zinc-100 text-zinc-900' : 'bg-zinc-800 text-zinc-400'}`}
                            >
                                {days} days
                            </button>
                        ))}
                    </div>
                    <span className="text-xs text-zinc-500">
                        {rows.length}{' '}
                        {rows.length === 1 ? 'opportunity' : 'opportunities'}
                    </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search topics or keywords"
                        aria-label="Search research"
                        className={FIELD}
                    />
                    <select
                        value={language}
                        onChange={(event) => setLanguage(event.target.value)}
                        aria-label="Filter language"
                        className={FIELD}
                    >
                        <option value="">All language contexts</option>
                        {Object.entries(LANGUAGE_LABELS).map(([key, label]) => (
                            <option key={key} value={key}>
                                {label}
                            </option>
                        ))}
                    </select>
                    <select
                        value={source}
                        onChange={(event) => setSource(event.target.value)}
                        aria-label="Filter source"
                        className={FIELD}
                    >
                        <option value="">All evidence sources</option>
                        {RESEARCH_SOURCES.map((key) => (
                            <option key={key} value={key}>
                                {SOURCE_LABELS[key]}
                            </option>
                        ))}
                    </select>
                    <select
                        value={kind}
                        onChange={(event) => setKind(event.target.value)}
                        aria-label="Filter deck match"
                        className={FIELD}
                    >
                        <option value="">New and existing decks</option>
                        <option value="new">New deck ideas</option>
                        <option value="existing">Existing decks</option>
                    </select>
                </div>
                <label className="flex items-center gap-2 text-xs text-zinc-400">
                    <input
                        type="checkbox"
                        checked={showOtherIntent}
                        onChange={(event) =>
                            setShowOtherIntent(event.target.checked)
                        }
                        className="accent-zinc-300"
                    />
                    Include general and informational searches
                </label>
            </div>
            {!visibleReport && !error ? (
                <p className="py-12 text-center text-sm text-zinc-500">
                    Loading research…
                </p>
            ) : !rows.length ? (
                <div className="rounded-xl border border-dashed border-zinc-800 px-5 py-12 text-center">
                    <h3 className="text-sm font-medium text-zinc-300">
                        {report?.generatedAt
                            ? 'No matching opportunities'
                            : 'Start with real search evidence'}
                    </h3>
                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">
                        {report?.generatedAt
                            ? 'Try another filter, collect another batch or import Keyword Planner data.'
                            : 'Refresh to collect suggestions, or import a Keyword Planner export. Search Console will join the report after its read-only setup.'}
                    </p>
                </div>
            ) : (
                (Object.keys(GROUP_LABELS) as DeckOpportunity['group'][]).map(
                    (group) => {
                        const grouped = rows.filter(
                            (row) => row.group === group,
                        );
                        if (!grouped.length) return null;
                        return (
                            <div
                                key={group}
                                className="overflow-hidden rounded-xl border border-zinc-800"
                            >
                                <div className="border-b border-zinc-800 bg-zinc-900/50 px-4 py-3 sm:px-5">
                                    <h3 className="text-sm font-semibold text-zinc-200">
                                        {GROUP_LABELS[group]}
                                    </h3>
                                    <p className="mt-1 text-xs text-zinc-500">
                                        {group === 'volume'
                                            ? 'Sorted by the lower bound of the displayed estimate. Targeting and dates remain attached to each keyword.'
                                            : group === 'observed'
                                              ? 'Sorted by property-level impressions. These measure Smashmaker visibility, not total searches.'
                                              : 'Alphabetical candidates with no available search-volume estimate. Demand has not been quantified.'}
                                    </p>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm sm:min-w-[650px]">
                                        <thead className="bg-zinc-900/30 text-xs text-zinc-500">
                                            <tr>
                                                {[
                                                    'Deck / keyword',
                                                    'Language context',
                                                    'Est. monthly Google searches',
                                                    'Site impressions',
                                                    'Deck match',
                                                ].map((label, index) => (
                                                    <th
                                                        key={label}
                                                        className={`${index !== 0 && index !== 2 ? 'hidden sm:table-cell' : ''} px-4 py-3 font-medium`}
                                                    >
                                                        {label}
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-zinc-800">
                                            {grouped.map((row) => (
                                                <Fragment key={row.id}>
                                                    <tr className="align-top">
                                                        <td className="max-w-xs break-words px-4 py-4">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setExpanded(
                                                                        (
                                                                            value,
                                                                        ) =>
                                                                            value ===
                                                                            row.id
                                                                                ? null
                                                                                : row.id,
                                                                    )
                                                                }
                                                                aria-expanded={
                                                                    expanded ===
                                                                    row.id
                                                                }
                                                                className="text-left font-medium text-zinc-100 hover:text-zinc-300"
                                                            >
                                                                {expanded ===
                                                                row.id
                                                                    ? '−'
                                                                    : '+'}{' '}
                                                                {row.topic}
                                                            </button>
                                                            <span className="mt-1 block text-xs text-zinc-400">
                                                                {
                                                                    row.primaryKeyword
                                                                }
                                                            </span>
                                                            {row.intent !==
                                                                'deck' && (
                                                                <span className="mt-1 block text-xs text-zinc-500">
                                                                    {row.intent}{' '}
                                                                    intent
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="hidden px-4 py-4 text-xs leading-5 text-zinc-400 sm:table-cell">
                                                            {row.languages
                                                                .map(
                                                                    (key) =>
                                                                        LANGUAGE_LABELS[
                                                                            key
                                                                        ],
                                                                )
                                                                .join(', ')}
                                                        </td>
                                                        <td className="px-4 py-4 text-zinc-300">
                                                            {volume(row.volume)}
                                                            {row.volumeGeography && (
                                                                <span className="mt-1 block text-xs text-zinc-500">
                                                                    {row.volumeSource
                                                                        ? `${SOURCE_LABELS[row.volumeSource]} · `
                                                                        : ''}
                                                                    {
                                                                        row.volumeGeography
                                                                    }
                                                                </span>
                                                            )}
                                                            {row.volumeStartDate &&
                                                                row.volumeEndDate && (
                                                                    <span className="mt-1 block text-xs text-zinc-500">
                                                                        {
                                                                            row.volumeStartDate
                                                                        }{' '}
                                                                        –{' '}
                                                                        {
                                                                            row.volumeEndDate
                                                                        }
                                                                    </span>
                                                                )}
                                                        </td>
                                                        <td className="hidden px-4 py-4 text-zinc-300 sm:table-cell">
                                                            {row.impressions ===
                                                            null
                                                                ? UNKNOWN
                                                                : NUMBER.format(
                                                                      row.impressions,
                                                                  )}
                                                            {row.clicks !==
                                                                null && (
                                                                <span className="mt-1 block text-xs text-zinc-500">
                                                                    {NUMBER.format(
                                                                        row.clicks,
                                                                    )}{' '}
                                                                    clicks
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="hidden px-4 py-4 text-xs text-zinc-400 sm:table-cell">
                                                            {row.matchAmbiguous
                                                                ? 'Multiple matches — review'
                                                                : row.matches
                                                                        .length
                                                                  ? 'Existing deck'
                                                                  : 'New deck idea'}
                                                        </td>
                                                    </tr>
                                                    {expanded === row.id && (
                                                        <tr>
                                                            <td
                                                                colSpan={5}
                                                                className="border-t border-zinc-800 bg-zinc-900/40"
                                                            >
                                                                <OpportunityDetail
                                                                    row={row}
                                                                />
                                                            </td>
                                                        </tr>
                                                    )}
                                                </Fragment>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        );
                    },
                )
            )}
            <p className="text-xs leading-5 text-zinc-500">
                Google Ads numbers are rounded estimates, including close
                variants. The 28/90-day window filters site observations,
                suggestions and CSV collection dates; cached Ads estimates keep
                their own measurement period. Language contexts describe
                collection settings, not a verified language for every query.
                Missing metrics stay unknown. Keyword variants are not added
                together, and advertising competition is not treated as SEO
                difficulty. SEO briefs are suggestions for review.
            </p>
        </section>
    );
}
