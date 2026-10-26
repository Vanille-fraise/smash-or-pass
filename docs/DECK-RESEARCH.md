# Deck research

The admin dashboard’s **Deck research** tab is a read-only research report. It does not create or edit decks, publish SEO text, or maintain an editorial backlog. No paid keyword provider or AI service is required.

## Collection and targeting

- **Search Console:** worldwide web-search visibility for the configured property. A resumable initial 90-day backfill is followed by seven-day refresh cycles. Dates use Google’s Pacific-time reporting calendar, with a three-day delay and finalized data only. Property/query rows supply totals; separate landing-page rows support deck matching and never contribute additional impressions. Query language remains **Shared / unknown**. Google may omit private queries or limit returned rows.
- **Autocomplete:** unofficial Google suggestions requested with `hl=en`, `es`, `fr`, and `pt`. No country is specified, so geographic context is Google-selected and must not be described as worldwide demand. Native/English phrase seeds and alphabet expansions rotate through a saved cursor. Unreturned seeds never become keyword evidence. Requests are paced at one per second, with a 32-request cap, seven-day per-seed cache, and a 45-second overall collection budget. The 18-second Search Console allocation leaves room for discovery. A full seed rotation takes multiple batches. Failures are shown in the source cards and are retried on later rotations.
- **Keyword Planner:** optional imports provide estimates, including ranges, zeroes and monthly history. The importer accepts UTF-8 and UTF-16 CSV/TSV exports, report preambles, quoted values and supported localized column names. Unsupported columns produce an actionable error. Imports require the export’s language, geography and measurement dates; country-specific data keeps its original scope. An identical targeting/date import replaces its predecessor. Maximum: 5 MB and 10,000 keyword rows (the hosting platform may enforce a smaller request limit).

Snapshots cover the last 28 or 90 observation days. Search Console uses the search date; suggestions and imports use collection time, with the original measurement period preserved in evidence. Stale-source badges distinguish old observations from fresh collection. If every source fails, the prior report remains available.

## Reading the report

Default results include playable-deck intent only. Enable **Include general and informational searches** to inspect meanings, translations, videos, general game queries and unrelated gaming searches. Intent and topic grouping use conservative language rules and a small explicit alias dictionary, not semantic AI judgments.

The report separates three evidence groups:

1. **Volume estimates available:** sort by the lower bound of the displayed estimate. Select the latest measurement period, then latest collection; retain its geography. Close variants and multiple exports are not added together.
2. **Search Console observations:** sort by property-level impressions. CTR is recomputed from clicks/impressions; average position is impression-weighted.
3. **Unquantified discoveries:** suggestions and imported keywords without volume estimates, in alphabetical order; demand is unquantified.

Metric groups are not combined into a popularity score. Missing values remain **Unknown**. Source-language settings do not establish the language of every phrase; an English phrase can be suggested in several language contexts without multiplying its Search Console metrics.

Exact names, explicit aliases and actual landing-page URLs identify existing public decks. Multiple matches require review. Expand a topic to inspect all source observations and localized title, heading, description and content-focus suggestions. These are deterministic editorial starting points; verify the topic, wording and deck roster before use. Google does not use the `meta keywords` tag.

## Operation

Deploy the committed migration along with the app. `npm run dev` and `npm run build` already apply Drizzle migration files; never use `db:push` for this feature. The additive migration introduces research state, evidence buckets and report snapshots; no existing data needs backfilling.

The daily Vercel cron runs at **06:00 UTC** through `/api/cron/search-research`. It requires `CRON_SECRET`. Refresh and CSV imports require the existing Firebase admin authorization. A database lease prevents overlapping manual, imported and scheduled batches. Interrupted collection resumes from saved checkpoints; a terminated function’s lease expires after two minutes. Long backfills can be advanced with additional manual refreshes. Google credentials and access must be configured as described in [SERVICES.md](SERVICES.md).

Admin endpoints (all private/no-store):

- `GET /api/dashboard/research?window=28`: report/status. Supports `window=28|90`, `language=en|fr|es|pt|shared`, `source=search-console|autocomplete|keyword-planner`, `kind=new|existing`, and `q`.
- `POST /api/dashboard/research/refresh`: perform one bounded collection batch.
- `POST /api/dashboard/research/import`: multipart `file`, `language`, `geography`, `startDate`, `endDate`.

## Optional paid research

These are alternatives, not dependencies. Indicative vendor prices checked October 26, 2026; tax and additional API usage are excluded.

| Service | Indicative cost | Value |
| --- | --- | --- |
| DataForSEO | $0.06 per queued batch of up to 1,000 volume checks; $50 minimum top-up | Automated volume enrichment. Four language batches would cost about $0.24 per refresh; discovery costs extra. |
| Ahrefs | Starter $29/month; Lite $129/month | Competitor/keyword investigation; Starter has no exports, while Lite supports manual exports. |
| Semrush | Pro $139.95/month; Business $499.95/month | Wider competitor and keyword research; API access is listed under Business. |

Sources: [DataForSEO rates](https://dataforseo.com/apis/google-ads-api), [minimum payment](https://dataforseo.com/help-center/minimum-payment), [Ahrefs limits](https://help.ahrefs.com/en/articles/9419051-about-ahrefs-starter-plan), [Semrush plans](https://www.semrush.com/kb/1547-seo-toolkit-pricing-and-plans). Autocomplete is not an official supported API. Trends alpha and direct Ads API planning are intentionally excluded from this implementation.

## Verification

Run `node --import tsx --test tests/*.test.ts`, `npx tsc --noEmit`, targeted ESLint on changed files, and `npm run build`. The dev-only `/en/preview/deck-research` fixture exercises all evidence groups and the import form with explicitly synthetic metrics; `/preview/*` is blocked in production. Do not copy fixture values into a demand report.
