import type { Locale } from '@/i18n-config';
import {
    GOOGLE_ADS_LANGUAGES,
    GOOGLE_ADS_SCOPE,
    GOOGLE_ADS_VERSION,
    RESEARCH_LIMITS,
    researchSeeds,
} from './config';
import { fetchResearchJson, googleServiceHeaders, isRecord } from './transport';
import type { ResearchEvidence } from './types';

const CUSTOMER_ID_PATTERN = /^\d{10}$/;
const MONTHS = [
    'JANUARY',
    'FEBRUARY',
    'MARCH',
    'APRIL',
    'MAY',
    'JUNE',
    'JULY',
    'AUGUST',
    'SEPTEMBER',
    'OCTOBER',
    'NOVEMBER',
    'DECEMBER',
];
const MIN_YEAR = 1900;
const MAX_YEAR = 9999;
type AdsMethod = 'generateKeywordIdeas' | 'generateKeywordHistoricalMetrics';
export interface GoogleAdsPage {
    rows: ResearchEvidence[];
    nextPageToken: string;
}
export interface GoogleAdsConfiguration {
    customerId: string;
    loginCustomerId?: string;
}

export function googleAdsConfiguration(
    env: Record<string, string | undefined> = process.env,
):
    | { error: string; config: null }
    | { error: null; config: GoogleAdsConfiguration } {
    if (!env.GOOGLE_ADS_CUSTOMER_ID)
        return {
            error: 'Set GOOGLE_ADS_CUSTOMER_ID to the 10-digit advertiser account ID. Keyword planning requires Basic API access or higher.',
            config: null,
        };
    if (!env.SEARCH_CONSOLE_CLIENT_EMAIL || !env.SEARCH_CONSOLE_PRIVATE_KEY)
        return {
            error: 'Configure the existing Google service-account email and private key used for Search Console.',
            config: null,
        };
    const customerId = env.GOOGLE_ADS_CUSTOMER_ID.replace(/-/g, '').trim();
    const loginCustomerId = env.GOOGLE_ADS_LOGIN_CUSTOMER_ID?.replace(
        /-/g,
        '',
    ).trim();
    if (
        !CUSTOMER_ID_PATTERN.test(customerId) ||
        (loginCustomerId !== undefined &&
            !CUSTOMER_ID_PATTERN.test(loginCustomerId))
    ) {
        return {
            error: 'Google Ads customer and optional manager IDs must each contain 10 digits.',
            config: null,
        };
    }
    return {
        error: null,
        config: { customerId, ...(loginCustomerId ? { loginCustomerId } : {}) },
    };
}

export class GoogleAdsApiError extends Error {
    constructor(
        readonly status: number,
        readonly code: string,
    ) {
        const message =
            status === 429 || code === 'RESOURCE_EXHAUSTED'
                ? 'Google Ads quota reached. Saved estimates are retained; collection can resume later.'
                : code === 'SERVICE_DISABLED' || code === 'API_NOT_ENABLED'
                  ? 'Enable Google Ads API in the Cloud project that owns the service account.'
                  : [
                          'INVALID_CUSTOMER_ID',
                          'INVALID_LOGIN_CUSTOMER_ID',
                          'CUSTOMER_NOT_FOUND',
                          'CUSTOMER_NOT_ENABLED',
                      ].includes(code)
                    ? 'Check the advertiser customer ID, optional manager ID, and that the Google Ads account is enabled.'
                    : status === 401 ||
                        status === 403 ||
                        code === 'PERMISSION_DENIED'
                      ? 'Google Ads access denied. Verify Basic API access or higher, planning permissions, and the service account’s access to the advertiser account.'
                      : `Google Ads request failed (${code || `HTTP ${status}`}). Saved estimates are retained.`;
        super(message);
    }
}
function apiError(response: Response, payload: unknown): Error {
    const error =
        isRecord(payload) && isRecord(payload.error) ? payload.error : {};
    const details = Array.isArray(error.details) ? error.details : [];
    const failures = details.flatMap((detail) =>
        isRecord(detail) && Array.isArray(detail.errors) ? detail.errors : [],
    );
    const codes = failures.flatMap((failure) =>
        isRecord(failure) && isRecord(failure.errorCode)
            ? Object.values(failure.errorCode)
            : [],
    );
    return new GoogleAdsApiError(
        response.status,
        String(
            codes.find((code) => typeof code === 'string') ??
                error.status ??
                '',
        ),
    );
}

function count(value: unknown): number | null {
    if (value === undefined || value === null) return null;
    if (
        (typeof value !== 'string' && typeof value !== 'number') ||
        !/^\d+$/.test(String(value))
    )
        throw new Error('Google Ads returned an invalid search count.');
    const result = Number(value);
    if (!Number.isSafeInteger(result))
        throw new Error(
            'Google Ads returned a search count outside the supported range.',
        );
    return result;
}
function measurement(metrics: unknown) {
    const monthly: Record<string, number | null> = {};
    if (metrics !== undefined && metrics !== null && !isRecord(metrics))
        throw new Error('Google Ads returned invalid metrics.');
    const data = isRecord(metrics) ? metrics : {};
    if (
        data.monthlySearchVolumes !== undefined &&
        !Array.isArray(data.monthlySearchVolumes)
    )
        throw new Error('Google Ads returned invalid monthly history.');
    for (const raw of (data.monthlySearchVolumes ?? []) as unknown[]) {
        if (!isRecord(raw))
            throw new Error('Google Ads returned invalid monthly history.');
        const year = count(raw.year);
        const month = MONTHS.indexOf(String(raw.month));
        if (year === null || year < MIN_YEAR || year > MAX_YEAR || month < 0)
            throw new Error(
                'Google Ads returned an invalid measurement period.',
            );
        monthly[`${year}-${String(month + 1).padStart(2, '0')}`] = count(
            raw.monthlySearches,
        );
    }
    const periods = Object.keys(monthly).sort();
    const first = periods[0];
    const last = periods[periods.length - 1];
    const average = count(data.avgMonthlySearches);
    return {
        volume:
            average === null ? null : { min: average, max: average, monthly },
        monthlyHistory: monthly,
        startDate: first ? `${first}-01` : '',
        endDate: last
            ? new Date(
                  Date.UTC(
                      Number(last.slice(0, 4)),
                      Number(last.slice(5, 7)),
                      0,
                  ),
              )
                  .toISOString()
                  .slice(0, 10)
            : '',
    };
}

export function parseGoogleAdsPage(
    payload: unknown,
    language: Locale,
    method: AdsMethod,
    now = new Date(),
): GoogleAdsPage {
    if (
        !isRecord(payload) ||
        (payload.results !== undefined && !Array.isArray(payload.results)) ||
        (payload.nextPageToken !== undefined &&
            typeof payload.nextPageToken !== 'string')
    )
        throw new Error('Google Ads returned an unexpected response.');
    const rows = ((payload.results ?? []) as unknown[]).map((raw) => {
        if (
            !isRecord(raw) ||
            typeof raw.text !== 'string' ||
            !raw.text.trim() ||
            raw.text.length > RESEARCH_LIMITS.queryLength ||
            (raw.closeVariants !== undefined &&
                (!Array.isArray(raw.closeVariants) ||
                    raw.closeVariants.some(
                        (value) => typeof value !== 'string',
                    )))
        )
            throw new Error('Google Ads returned invalid keyword data.');
        return {
            query: raw.text.trim(),
            source: 'google-ads' as const,
            language,
            geography: 'Worldwide',
            collectedAt: now.toISOString(),
            closeVariants: [...new Set((raw.closeVariants ?? []) as string[])],
            ...measurement(
                raw[
                    method === 'generateKeywordIdeas'
                        ? 'keywordIdeaMetrics'
                        : 'keywordMetrics'
                ],
            ),
        };
    });
    return { rows, nextPageToken: (payload.nextPageToken ?? '') as string };
}

export class GoogleAdsClient {
    constructor(
        private readonly config: GoogleAdsConfiguration,
        private readonly headers: () => Promise<Headers> = () =>
            googleServiceHeaders(GOOGLE_ADS_SCOPE),
        private readonly fetcher: typeof fetch = fetch,
    ) {}

    async ideas(language: Locale, pageToken = ''): Promise<GoogleAdsPage> {
        return this.request('generateKeywordIdeas', language, {
            keywordSeed: { keywords: researchSeeds(language) },
            pageSize: RESEARCH_LIMITS.adsPageSize,
            ...(pageToken ? { pageToken } : {}),
        });
    }
    async historical(
        language: Locale,
        keywords: string[],
    ): Promise<ResearchEvidence[]> {
        if (
            !keywords.length ||
            keywords.length > RESEARCH_LIMITS.adsKeywordsPerRequest
        )
            throw new Error('Invalid Google Ads keyword batch size.');
        return (
            await this.request('generateKeywordHistoricalMetrics', language, {
                keywords,
            })
        ).rows;
    }
    private async request(
        method: AdsMethod,
        language: Locale,
        body: Record<string, unknown>,
    ): Promise<GoogleAdsPage> {
        const signal = AbortSignal.timeout(RESEARCH_LIMITS.requestMs);
        const headers = new Headers(await this.headers());
        signal.throwIfAborted();
        headers.set('Content-Type', 'application/json');
        if (this.config.loginCustomerId)
            headers.set('login-customer-id', this.config.loginCustomerId);
        const payload = await fetchResearchJson(
            `https://googleads.googleapis.com/${GOOGLE_ADS_VERSION}/customers/${this.config.customerId}:${method}`,
            {
                method: 'POST',
                headers,
                signal,
                body: JSON.stringify({
                    language: GOOGLE_ADS_LANGUAGES[language],
                    geoTargetConstants: [],
                    keywordPlanNetwork: 'GOOGLE_SEARCH',
                    includeAdultKeywords: true,
                    ...body,
                }),
            },
            apiError,
            this.fetcher,
        );
        return parseGoogleAdsPage(payload, language, method);
    }
}
