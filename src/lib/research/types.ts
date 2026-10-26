import type { Locale } from '@/i18n-config';

export const RESEARCH_SOURCES = [
    'google-ads',
    'search-console',
    'autocomplete',
    'keyword-planner',
] as const;
export type ResearchSource = (typeof RESEARCH_SOURCES)[number];
export const RESEARCH_WINDOWS = [28, 90] as const;
export type ResearchWindow = (typeof RESEARCH_WINDOWS)[number];
export type LanguageContext = Locale | 'shared';
export type Volume = {
    min: number;
    max: number;
    monthly: Record<string, number | null>;
};

export interface ResearchEvidence {
    query: string;
    source: ResearchSource;
    language: LanguageContext;
    geography: string;
    startDate: string;
    endDate: string;
    collectedAt: string;
    seed?: string;
    page?: string;
    clicks?: number;
    impressions?: number;
    position?: number;
    volume?: Volume | null;
    monthlyHistory?: Record<string, number | null>;
    closeVariants?: string[];
}

export interface ResearchDeck {
    id: string;
    name: string;
}
export interface SeoBrief {
    language: Locale;
    title: string;
    heading: string;
    description: string;
    focus: string;
}
export interface DeckOpportunity {
    id: string;
    topic: string;
    primaryKeyword: string;
    keywords: string[];
    languages: LanguageContext[];
    group: 'volume' | 'observed' | 'discovery';
    intent: 'deck' | 'general' | 'informational';
    matches: ResearchDeck[];
    matchAmbiguous: boolean;
    volume: Volume | null;
    volumeGeography: string | null;
    volumeSource?: ResearchSource;
    volumeStartDate?: string;
    volumeEndDate?: string;
    volumeCollectedAt?: string;
    clicks: number | null;
    impressions: number | null;
    ctr: number | null;
    position: number | null;
    freshAt: string;
    evidence: ResearchEvidence[];
    briefs: SeoBrief[];
}

export interface SourceStatus {
    state: 'ready' | 'partial' | 'error' | 'unconfigured';
    lastSuccess: string | null;
    message: string;
}
export type SourceStatuses = Record<ResearchSource, SourceStatus>;
export interface ResearchReport {
    generatedAt: string | null;
    window: ResearchWindow;
    opportunities: DeckOpportunity[];
    sources: SourceStatuses;
    running: boolean;
}
export interface ResearchCheckpoint {
    googleAds?: GoogleAdsCheckpoint;
    gsc: {
        day: string;
        endDay: string;
        stage: 'queries' | 'pages';
        offset: number;
        backfilled: boolean;
        truncated?: boolean;
    } | null;
    autocomplete: number;
}

export interface GoogleAdsCheckpoint {
    cycle: string;
    nextLocale: number;
    ideas: Partial<Record<Locale, { pageToken: string; done: boolean }>>;
    checked: Record<string, string>;
    nextRequestAt: number;
}
