import DeckResearch from '@/components/dashboard/DeckResearch';
import { initialSourceStatuses } from '@/lib/research/config';
import { buildResearchReport } from '@/lib/research/report';
import type { ResearchEvidence } from '@/lib/research/types';

export default function ResearchPreview() {
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    const base = {
        startDate: day,
        endDate: day,
        collectedAt: now.toISOString(),
        geography: 'Worldwide',
    };
    const evidence: ResearchEvidence[] = [
        {
            ...base,
            query: 'smash or pass pokemon',
            source: 'google-ads',
            language: 'en',
            startDate: '2025-10-01',
            endDate: '2026-09-30',
            closeVariants: ['pokemon smash or pass'],
            volume: {
                min: 1200,
                max: 1200,
                monthly: { '2026-08': 1100, '2026-09': 1300 },
            },
        },
        {
            ...base,
            query: 'smash or pass pokemon',
            source: 'keyword-planner',
            language: 'en',
            volume: { min: 1000, max: 10000, monthly: {} },
            startDate: '2025-10-01',
            endDate: '2026-09-30',
        },
        {
            ...base,
            query: 'smash or pass pokemon',
            source: 'autocomplete',
            language: 'fr',
            geography: 'Unspecified (Google-selected context)',
        },
        {
            ...base,
            query: 'smash or pass anime',
            source: 'search-console',
            language: 'shared',
            impressions: 420,
            clicks: 12,
            position: 8.4,
        },
        {
            ...base,
            query: 'smash or pass fnaf',
            source: 'autocomplete',
            language: 'pt',
            geography: 'Unspecified (Google-selected context)',
        },
        {
            ...base,
            query: 'smash or pass league of legends',
            source: 'autocomplete',
            language: 'es',
            geography: 'Unspecified (Google-selected context)',
        },
        {
            ...base,
            query: 'smash or pass significado',
            source: 'autocomplete',
            language: 'es',
            geography: 'Unspecified (Google-selected context)',
        },
    ];
    const sources = initialSourceStatuses();
    for (const source of Object.values(sources)) {
        source.state = 'ready';
        source.lastSuccess = now.toISOString();
        source.message =
            'Preview fixture — synthetic data for layout verification.';
    }
    const report = buildResearchReport(
        evidence,
        [{ id: 'preview-anime', name: 'Anime' }],
        28,
        sources,
        now,
    );
    return (
        <main className="min-h-dvh bg-zinc-950 px-4 pb-10 pt-24 text-zinc-100 sm:px-6">
            <div className="mx-auto max-w-7xl">
                <p className="mb-5 text-xs text-zinc-500">
                    Development preview · synthetic fixture data, not a demand
                    report
                </p>
                <DeckResearch initialReport={report} />
            </div>
        </main>
    );
}
