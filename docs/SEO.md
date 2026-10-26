# Smashmaker SEO Report & Implementation Blueprint

> Living document. Every SEO-related change updates this file. See [Section 6](#6-the-always-improving-framework) for the maintenance cadence and [Appendix C](#appendix-c--checklist) for the tracking checklist.
>
> Last reviewed: 2026-09-18 against Google Search Central's AI-optimization guide, structured-data & spam-policy docs, Next.js 16 metadata docs, schema.org v30.0, and the 2024→2026 core/spam-update enforcement record (Section 2.4, Appendix B).
>
> **Status 2026-10-19: Phase 0 and Phase 1 are implemented.** Section 1.1 below describes the pre-implementation baseline and is kept for history; the live state is tracked in [Section 3](#3-gap-analysis) and [Appendix C](#appendix-c--checklist). Canonical origin is `https://smashmaker.cards` (every `smashmaker.com` in earlier revisions of this doc was wrong). Phase 2 is deferred; recap pages are excluded from referencing by decision.

> **Audit 2026-10-26: Google rendering remains broken.** Google's smartphone renderer confirms that `Disallow: /api/` blocks the public deck and home-feed requests. The `<noscript>` additions do not replace normal server-rendered content for Google. See the [Search Console investigation and saved evidence](SEO-INDEXING-AUDIT-2026-10-26.md) before treating Phase 1 crawlability as complete.

> **Repair, first stage (2026-10-26):** public catalog/deck resources now have specific robots allow rules and `X-Robots-Tag: noindex` with private, non-stored responses. Deck loading waits for the persisted Firebase session rather than profile creation; voting still requires an identified user. Server rendering and canonical alignment follow separately. These changes require deployment before the production Google tests can confirm the repair.

> **Repair, second stage (2026-10-26):** the existing home grid now server-renders its first 20 verified public decks and shuffle seed, then personalizes without blanking the grid. Public verified decks server-render verified card markup beneath the existing loader; player progress is reconciled before voting, and profile creation gates voting rather than content loading. Localized deck copies share the English canonical; localized homes keep their own canonicals. The root negotiates directly to home, and sitemap dates include a fixed significant rendering revision. No visible sections, dependencies, schema changes or environment variables were added. Production verification remains pending deployment.

> **Homepage UX follow-up (2026-10-26):** server personalization replaces the second stage's client-side feed replacement. A verified Firebase session cookie selects the viewer before querying the first batch. The client adopts that batch without refetching on authentication/profile updates; pagination retains the server viewer and seed. Homepages are request-rendered and private/no-store. With no valid cookie, visitors and crawlers receive the ordinary public grid; existing browser sessions establish their cookie in the background for subsequent page requests, without rearranging the current grid.

The HTTP-only, host-only session cookie lasts up to 14 days, uses SameSite=Lax and Secure in production, and is renewed through Firebase token changes. Cookie writes are serialized across login/account changes/logout and require a same-origin request; creation verifies the bearer token and account revocation. Server reads also check revocation. This cookie only selects public-feed ordering: private resources and mutations retain their existing bearer authorization. Profile failures and cookie exchange failures do not block public content or Firebase login. No dependencies, environment variables or database migrations were added. References: [Firebase session cookies](https://firebase.google.com/docs/auth/admin/manage-cookies), [Next.js cookies](https://nextjs.org/docs/app/api-reference/functions/cookies).

---

## 1. Executive Summary

### 1.1 Current posture — essentially bare

The app has exactly one SEO surface: a static `metadata` export in [`src/app/layout.tsx`](../src/app/layout.tsx) with title `"Smashmaker"` and a one-line description. Everything else is missing:

- No `generateMetadata` on any route — including the public shareable page [`src/app/[lang]/smash-list/[uuid]/page.tsx`](../src/app/[lang]/smash-list/[uuid]/page.tsx), so every shared list renders the same generic OG card.
- No `sitemap.ts`, no `robots.ts`, no favicon, no apple-touch-icon, no web manifest.
- No JSON-LD structured data anywhere (no `WebSite`, `VideoGame`, `ItemList`, `BreadcrumbList`, `Organization`).
- No canonical URLs, no hreflang alternates — despite shipping four locales (`en`, `sp`, `fr`, `pt`) under a `[lang]` route segment.
- No Open Graph or Twitter Card metadata beyond the bare title/description.
- The home page ([`src/app/[lang]/home/page.tsx`](../src/app/[lang]/home/page.tsx)) and the play page ([`Deck`](../src/components/Deck.tsx)) are `"use client"` components that fetch data client-side — crawlers receive an empty shell.
- `images.unoptimized: true` in [`next.config.ts`](../next.config.ts) disables Next.js image optimization (LCP risk).
- The root `/` immediately `redirect("/en")` with no landing content of its own.

### 1.2 Opportunity

Smashmaker sits at the intersection of three high-value SEO patterns:

1. **Programmatic SEO on UGC.** Every public list is a long-tail landing page backed by real, differentiated data: user-curated cards, vote statistics (`smash %`), creator attribution, and play counts. This is the Wise/Zapier/TripAdvisor pattern — a template filled with proprietary data — not the thin "scaled content abuse" pattern Google penalized in March 2026.
2. **"Smash or pass" search intent.** The concept is established internet culture with consistent query intent ("smash or pass [topic]", "[topic] smash or pass game"). Each list maps onto a query variation.
3. **Social virality via OG cards.** The product is inherently shareable (friends sharing lists). Dynamic OG images per list turn every share into a rich preview card, which drives click-through and, indirectly, discovery signals.

### 1.3 Top 3 risks if left unaddressed

| # | Risk | Impact |
|---|------|--------|
| 1 | Shared lists show a generic OG card ("Smashmaker" + one description) | Social shares get near-zero CTR; the core viral loop is dead on arrival |
| 2 | Crawlers see empty shells on `/home` and `/smash-list/[uuid]` | Zero indexation of the pages that actually hold content; the site is invisible to Google and AI Overviews |
| 3 | `sp` is not a valid ISO 639-1 code (Spanish is `es`) | hreflang would be rejected by Google; the Spanish locale is unsearchable in its own language |

---

## 2. 2026 SOTA Knowledge Base

This section consolidates the current state of the art from Google's own publications and reputable private-firm research. Each subsection ends with an **Application** note tying it back to Smashmaker.

### 2.1 Google's official stance on AI search (2026)

Source: [Google Search Central — Optimizing your website for generative AI features on Google Search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).

**SEO still drives AI Overviews and AI Mode.** Google's generative AI features are grounded in the core Search index via retrieval-augmented generation (RAG) and query fan-out. A page must be indexed and snippet-eligible to appear. There is no separate "AI index" — the same crawlability, content quality, and technical foundations apply.

**Mythbusted by Google explicitly:**

- **LLMS.txt files** — "You don't need to create new machine readable files, AI text files, markup, or Markdown to appear in Google Search... Google Search itself doesn't use them."
- **Content "chunking"** — "There's no requirement to break your content into tiny pieces for AI to better understand it."
- **Rewriting content for AI** — "AI systems can understand synonyms and general meanings... you don't have to worry that you don't have enough 'long-tail' keywords."
- **Seeking inauthentic mentions** — core ranking focuses on high-quality content; spam systems block the rest.
- **Overfocusing on structured data** — "Structured data isn't required for generative AI search... However, it's a good idea to continue using it as part of your overall SEO strategy, as it helps with being eligible for rich results."

**What Google says actually matters:**

- Non-commodity content with a unique point of view (first-hand experience, not restated summaries).
- Clear technical structure: crawlable, indexable, good page experience, reduced duplicate content.
- High-quality images and video — generative AI features surface these separately from web links.
- Search Console's new **[Generative AI performance report](https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports)** (rolled out June 2026, worldwide by Aug 2026) for measuring visibility in AI Overviews and AI Mode.
- Emerging **agent-friendly website practices** (browser agents inspecting DOM/accessibility tree; Universal Commerce Protocol).

**Application to Smashmaker:** The list pages are first-hand UGC (a user's curated opinion set) — inherently non-commodity. The priority is making them crawlable and indexable (Section 4, Phases 0–1). No LLMS.txt, no chunking, no AI-rewriting. Do add structured data for rich results, and do register in Search Console to access the Generative AI performance report.

### 2.2 Core Web Vitals 2026

Sources: [web.dev/articles/vitals](https://web.dev/articles/vitals), [Google Search Central — Core Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals).

Current metrics and "Good" thresholds (measured at the 75th percentile of real users):

| Metric | Measures | Good | Needs improvement | Poor |
|--------|----------|------|-------------------|------|
| **LCP** (Largest Contentful Paint) | Loading | ≤ 2.5s | 2.5–4.0s | > 4.0s |
| **INP** (Interaction to Next Paint) | Responsiveness | ≤ 200ms | 200–500ms | > 500ms |
| **CLS** (Cumulative Layout Shift) | Visual stability | ≤ 0.1 | 0.1–0.25 | > 0.25 |

**INP replaced FID** as the responsiveness metric (March 2024). It measures the latency of *all* interactions on a page, not just the first — which matters enormously for an interaction-heavy app.

**Application to Smashmaker:**

- **INP is the top risk.** The parallax renderer uses Three.js/WebGL with per-frame tilt tracking, drag physics, and shader passes. Heavy main-thread work between interaction and next paint will blow the 200ms budget. Mitigation: keep WebGL work off the main thread where possible, debounce tilt handlers, and measure INP per-route (Phase 3).
- **LCP risk from `images.unoptimized: true`.** List thumbnails and card images are served from R2 at full size with no responsive variants or modern format negotiation. On mobile this is a multi-MB LCP element. Mitigation: evaluate enabling Next.js Image optimization or pre-generating responsive variants in the image pipeline (Phase 3).
- **CLS risk is low** — the layout is fixed-viewport (`h-[100dvh]`, `overflow-hidden`) with reserved space for the navbar. Keep it that way; always set explicit dimensions on images.

### 2.3 Rich Results & structured data in 2026

Sources: [Google — Software app structured data](https://developers.google.com/search/docs/appearance/structured-data/software-app), [Google — Carousel (`ItemList`)](https://developers.google.com/search/docs/appearance/structured-data/carousel), [Google — Farewell, Sitelinks Search Box (Oct 2024)](https://developers.google.com/search/blog/2024/10/sitelinks-search-box), [Google — Site names](https://developers.google.com/search/docs/appearance/site-names), [Google — Intro to structured data](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data), [schema.org v30.0](https://schema.org/version/latest), [Google Search Central documentation updates](https://developers.google.com/search/updates).

**FAQ rich results were deprecated on May 7, 2026** ([background](https://www.getpassionfruit.com/blog/what-changed-with-google-drops-faq-rich-results-and-what-to-do-now)). Google removed FAQ rich results from Search entirely (they had already been narrowed to well-known authoritative government/health sites in Aug 2023); supporting UI and reporting layers are being retired in stages. Do **not** invest in `FAQPage` schema — it earns nothing now.

**Structured-data eligibility for Smashmaker — the 2026 reality check.** A distinction most guides get wrong: **valid schema.org markup ≠ a Google rich result.** Google renders rich results only for a specific, shrinking set of types. Several Smashmaker-relevant types earn *no* rich result, so they're worth adding for machine/AI comprehension but must not be sold internally as SERP features.

| Schema type | Use on Smashmaker | Google rich result in 2026? |
|-------------|-------------------|------------------------------|
| `BreadcrumbList` | Home > List name | **Yes** — breadcrumb trails in the SERP ([docs](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb)) |
| `Organization` | Root — publisher identity, logo, `sameAs` profiles | **Yes** — feeds knowledge panel + site name ([docs](https://developers.google.com/search/docs/appearance/structured-data/organization)) |
| `WebSite` | Root — site name | **Partially** — still used for [site names](https://developers.google.com/search/docs/appearance/site-names), but the **sitelinks search box was removed Nov 21, 2024** ([announcement](https://developers.google.com/search/blog/2024/10/sitelinks-search-box)); `SearchAction` now earns nothing |
| `VideoGame` | Each public list — name, image, author, playMode | **No, not alone** — Google: it "doesn't show a rich result for Software Apps that only have the `VideoGame` type"; must co-type with `WebApplication`/`MobileApplication` **and** add `offers.price` + `aggregateRating`/`review` ([software app docs](https://developers.google.com/search/docs/appearance/structured-data/software-app)) |
| `ItemList` | Each list's cards; related-lists rail | **No** — carousel rich results are limited to Recipe, Course, Movie, Restaurant ([carousel docs](https://developers.google.com/search/docs/appearance/structured-data/carousel)) |
| `Person` | Creator attribution on list pages | **Contextual** — no standalone result, but strengthens E-E-A-T; can feed [profile-page](https://developers.google.com/search/docs/appearance/structured-data/profile-page) author panels |
| `ImageObject` | List thumbnails / card images | **Yes** — eligible for [image rich results](https://developers.google.com/search/docs/appearance/structured-data/image-license) when licensing metadata is present |

**The one Smashmaker-specific opportunity:** the aggregate vote (`smash %`) is a genuine, proprietary user-rating signal. Mapped to `aggregateRating` on a `["VideoGame", "WebApplication"]` co-type with `offers.price: 0` (free), it *could* unlock the software-app star-rating rich result. **Caveat:** it must comply with the [review-snippet guidelines](https://developers.google.com/search/docs/appearance/structured-data/review-snippet) — the rating must reflect genuine user opinion about that specific list. Treat as a Phase 3 experiment, not a launch assumption.

**JSON-LD** is Google's [recommended format](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data) (over microdata/RDFa). Google's own guidance: don't *overfocus* on structured data for AI search, but do use it where a rich result actually exists.

**Application to Smashmaker:** Mark up every list as `"@type": ["VideoGame", "WebApplication"]` with `offers: { price: 0 }`, and add `aggregateRating` from vote stats once review-snippet compliance is confirmed. `BreadcrumbList` is the reliable rich-result win. `WebSite` + `Organization` on the root for site-name/knowledge-panel. `ItemList` on cards for comprehension only (no rich result). Skip `FAQPage` (deprecated) and skip `SearchAction` (dead feature) entirely.

### 2.4 Programmatic SEO under the scaled-content-abuse policy (2024 → 2026)

Sources: [Google Spam Policies — Scaled content abuse](https://developers.google.com/search/docs/essentials/spam-policies), [Google — New ways we're tackling spammy, low-quality content (Mar 2024)](https://blog.google/products-and-platforms/products/search/google-search-update-march-2024/), [Google Search Status Dashboard — update history](https://status.search.google.com/products/rGHU1u87FJnkP6W2GwMi/history), [Google — Update to the Site Reputation Policy (Aug 2026)](https://developers.google.com/search/blog/2026/08/update-site-reputation-policy), [Omnius — Best Programmatic SEO Examples (2026)](https://www.omnius.so/blog/best-programmatic-seo-examples).

**The policy.** Google introduced the **"scaled content abuse"** spam policy in **March 2024**. Its exact wording: *"Scaled content abuse is when many pages are generated for the primary purpose of manipulating search rankings and not helping users... creating large amounts of unoriginal content that provides little to no value to users, no matter how it's created."* Named examples include stitching/combining content from other pages without adding value, synonymizing/spinning, and pages whose content "makes little or no sense to a reader but contains search keywords."

**Enforcement is continuous, not a single event.** The policy is reinforced by successive updates — the **August 2025 spam update** (Aug 26 – Sep 22, 2025), the **December 2025 core update** (from Dec 11, 2025), the **March 2026 spam update** (from ~Mar 25, 2026), and the **August 2026 spam update** (Aug 18–21, 2026). Sites coasting on thin, template-swapped pages saw steep losses across these. The distinction Google draws is **intent and value, not method or volume** — 50,000 pages built on differentiated data are treated completely differently from 50,000 name-swapped pages.

**The winning pattern** (shared by every program that survived): a keyword pattern with consistent intent + a data source rivals can't trivially replicate + a template that answers the query with real utility.

| Program | Pattern | Data source | Status |
|---------|---------|-------------|--------|
| Wise | `convert [currency A] to [currency B]` | Proprietary live rate engine | Thriving (100M+ visits/mo) |
| Zapier | `connect [App A] to [App B]` | Proprietary integration DB | Thriving (600K+/mo from /apps/) |
| Canva | `[design type] templates` | Product output (template library) | Thriving (tens of millions/mo) |
| TripAdvisor | `things to do in [city]` | UGC verified reviews | Thriving (150M+/mo) |
| Zillow | `[property type] in [location]` | Public listings + proprietary estimates | Thriving (243M+/mo) |
| **G2** | `[Software A] vs [Software B]` | UGC reviews | **Declining** (12M → <1M/mo) — cautionary tale |

**G2's lesson:** a legitimate pattern still needs the data and template quality *maintained over time*, not launched once and left alone. Scale and category leadership don't grant permanent immunity to quality-signal shifts.

**The 4 self-checks before scaling:**

1. Do you have proprietary data, UGC, or structured information competitors can't easily replicate?
2. Does your site already have some existing search visibility/authority to build from?
3. Would each individual page provide real, standalone value if a user landed on it with zero SEO intent?
4. Would you be comfortable showing any single page (not just your best one) to a real prospective customer?

**Application to Smashmaker:** Every public list passes check #1 (UGC cards + vote stats + creator = proprietary), #3 (each list is a playable game with standalone entertainment value), and #4 (lists are moderated — `verified` state machine, moderation log, inappropriate-attempt counter). Check #2 is the weak spot today (no indexation = no authority), which is exactly what Phases 0–2 build. The keyword pattern is `smash or pass [topic]` / `[topic] smash or pass` — consistent intent across every variation. This is the TripAdvisor/Canva pattern, not the G2 thin-template pattern.

### 2.5 Google Discover for entertainment/gaming (2026)

Sources: [Google — Get on Discover (official)](https://developers.google.com/search/docs/appearance/google-discover), [InvestGame/Raptive — Winning on Google Discover: gaming media (2026)](https://investgame.net/wp-content/uploads/2026/03/2026-03-10-raptive_researchbrief_googlediscovergaming_wp.pdf), [seo-kreativ.de — Google Discover SEO 2026](https://www.seo-kreativ.de/en/blog/google-discover-seo-everything-you-need-to-know/).

**Why it matters:** Discover drives ~8% CTR versus ~2% for regular organic search. Gaming and entertainment media are among the strongest Discover categories. For a fun, visual, shareable product like Smashmaker, Discover is arguably a bigger traffic opportunity than classic SERP rankings.

**Requirements:**

- High-quality images **≥ 1200px wide** (Discover renders large cards).
- Engaging, non-clickbait titles (`max-image-preview:large` must be allowed).
- E-E-A-T signals: clear authorship, about/contact pages, consistent publishing.
- Mobile-first, fast (CWV "Good").
- Fresh content — Discover favors recently published/updated items.

**Application to Smashmaker:** List thumbnails and card images are the assets. The image pipeline already produces processed foreground/depth assets; ensure the OG/Discover image is ≥1200×630. Set `googleBot: { 'max-image-preview': 'large' }` in robots metadata. Surface `datePublished`/`dateModified` (lists have `createdAt`/`updatedAt`) in `VideoGame` JSON-LD. Creator attribution (`Person` schema) builds E-E-A-T. Discover is a Phase 3 monitoring target, but the metadata foundations are laid in Phases 0–1.

### 2.6 Multilingual / hreflang best practices

Sources: [Easton Dev — Next.js Multilingual SEO (2025-12)](https://eastondev.com/blog/en/posts/dev/20251225-nextjs-i18n-seo/), [Google Search Central — Localized versions](https://developers.google.com/search/docs/specialty/international/localized-versions).

**URL strategy.** Subdirectory (`example.com/en/`, `example.com/fr/`) is the recommended pattern — it consolidates domain authority, is simple to maintain, and has native Next.js App Router support via the `[lang]` segment. Smashmaker already uses this. Subdomains disperse authority; URL parameters (`?lang=`) are ignored by most crawlers.

**Valid ISO codes are mandatory.** hreflang values must be ISO 639-1 language codes, optionally with an ISO 3166-1 Alpha-2 region. `sp` is **not** a valid code — Spanish is `es`. `pt` is valid but ambiguous; if the audience is Brazilian, `pt-BR` is more precise. Google reports that 60%+ of multilingual sites misconfigure hreflang, and invalid codes are the most common cause.

**Symmetric bidirectional configuration.** Every locale variant must reference *all* others (including itself) plus an `x-default`. Asymmetric hreflang (A points to B but B doesn't point back) is ignored.

**Multilingual sitemap.** Each locale URL should appear in the sitemap with its own `lastModified`.

**Application to Smashmaker:**

- Fix `sp` → `es` in [`src/i18n-config.ts`](../src/i18n-config.ts) (Phase 0). This requires a redirect strategy for any existing `/sp/*` URLs (301 → `/es/*`).
- Decide on `pt` vs `pt-BR`. If the audience is primarily Brazilian, use `pt-BR`; otherwise `pt` is fine.
- Add `alternates.languages` in `generateMetadata` on every locale-aware route, symmetric across all four locales + `x-default` → `/en`.
- Emit per-locale URLs in `sitemap.ts`.

### 2.7 Next.js 16-specific SEO mechanics

Sources: [Next.js 16.3 — Metadata and OG images](https://nextjs.org/docs/app/getting-started/metadata-and-og-images), [Next.js — generateMetadata API](https://nextjs.org/docs/app/api-reference/functions/generate-metadata).

**Metadata API.** Two ways to define metadata, both Server-Component-only:

- Static `export const metadata: Metadata` — for stable pages (root layout, about, etc.).
- Dynamic `export async function generateMetadata({ params }, parent)` — for routes that depend on fetched data or route params. Use `ResolvingMetadata` to inherit parent OG images.

**Streaming metadata is disabled for bots by default.** Next.js 16 streams `generateMetadata` output into the HTML *after* initial paint for real users, but detects `Twitterbot`, `Slackbot`, `Bingbot`, etc. via User-Agent and serves them fully-resolved `<head>` metadata synchronously. This is configured via `htmlLimitedBots` in `next.config.ts`. **Implication:** OG cards resolve correctly for social crawlers without extra work — but verify with the Facebook Sharing Debugger and Twitter Card Validator after deploying.

**File conventions** (all under `src/app/`):

| File | Purpose |
|------|---------|
| `sitemap.ts` | Dynamic XML sitemap (`MetadataRoute.Sitemap`) |
| `robots.ts` | Dynamic robots.txt (`MetadataRoute.Robots`) |
| `opengraph-image.tsx` | Dynamic OG image via `ImageResponse` (per-route or global) |
| `twitter-image.tsx` | Dynamic Twitter card image |
| `favicon.ico` | Favicon |
| `icon.svg` / `apple-icon.png` | Modern icon + Apple touch icon |
| `manifest.webmanifest` | PWA manifest |

**`viewport` export.** Viewport and theme-color configuration must use the dedicated `export const viewport: Viewport`, not the deprecated `metadata.viewport`/`metadata.themeColor` fields.

**`ImageResponse` from `next/og`.** Generates dynamic OG images from JSX + CSS (satori + resvg). Only flexbox and a CSS subset are supported (no `display: grid`). Size convention: 1200×630.

**React `cache()` for dedup.** When `generateMetadata` and the page component both need the same data, wrap the fetcher in React's `cache()` so it executes once per request:

```ts
import { cache } from 'react'
export const getListForPage = cache(async (id: string) => getList(id))
```

**Application to Smashmaker:** All patterns above are used in Section 4. The existing `getList()` / `getPublicListPreviews()` in [`src/lib/smashLists.ts`](../src/lib/smashLists.ts) are the data sources; wrap them in `cache()` and feed `generateMetadata`, `opengraph-image.tsx`, and `sitemap.ts`.

---

## 3. Gap Analysis

Current state vs. target state, mapped to the phase that closes each gap.

| # | SEO surface | Current state | Target state | Phase |
|---|-------------|---------------|--------------|-------|
| 1 | Root metadata | Static title + description only | Title template `%s \| Smashmaker`, default title, description, `robots`, `metadataBase`, OG/Twitter defaults, `viewport` export | P0 |
| 2 | Locale layout metadata | None | `generateMetadata` in `[lang]/layout.tsx` with hreflang `alternates.languages` (4 locales + `x-default`) and per-locale canonical | P0 |
| 3 | `sitemap.ts` | Missing | Static routes (home per locale) + dynamic public verified lists from `getPublicListPreviews()`, paginated via sitemap index if >50k | P0 |
| 4 | `robots.ts` | Specific catalog/deck resource exceptions now override the general API block; resource GET responses are noindex and private/no-store | Verify public resources load in Google's renderer after deployment; other API/dev/personal restrictions remain | P0 |
| 5 | Favicon / icons | Missing (Next.js default only) | `favicon.ico`, `icon.svg`, `apple-icon.png` generated from `public/logo.svg` | P0 |
| 6 | Locale code validity | `sp` (invalid ISO 639-1) | `es` with 301 redirect from `/sp/*`; decide `pt` vs `pt-BR` | P0 |
| 7 | Smash-list metadata | None (inherits root) | `generateMetadata` per list: title = list name, description = list description or auto-generated, OG image = thumbnail, canonical, hreflang, `noindex` for private/unlisted, `notFound()` for missing | P1 |
| 8 | Dynamic OG image | None | `opengraph-image.tsx` per list via `ImageResponse`: list name, creator, thumbnail, item count, branding | P1 |
| 9 | Server-rendered list content | Request-scoped public/verified bootstrap supplies verified card markup to the existing Deck before hydration; existing loader/reveal and player reconciliation remain | Confirm visible populated decks in Google's renderer after deployment | P1 |
| 10 | Home page crawlability | Server-personalized first grid batch contains normal anchors; hydration retains the batch, and search/infinite scrolling reject stale responses while pagination pins the same viewer and seed | Confirm normal HTML links, private/no-store responses and successful Google rendering after deployment | P1 |
| 11 | JSON-LD structured data | None | `WebSite`+`SearchAction`, `Organization` (root); `VideoGame`, `ItemList`, `BreadcrumbList`, `Person` (per list) | P1 |
| 12 | 404/410 for non-public lists | Renders empty Deck | `notFound()` for missing; `noindex` + friendly "private list" page for private/unlisted | P1 |
| 13 | URL strategy | UUID-only (`/smash-list/[uuid]`) | Slug-based (`/list/[slug]-[shortId]`) with 301 from UUID; keyword-rich URLs | P2 |
| 14 | Internal linking | None (home → list only) | Related-lists rail on each list page; breadcrumbs; optional creator pages | P2 |
| 15 | Image optimization | `unoptimized: true` | Enable Next.js Image optimization or pre-generate responsive variants in the pipeline; measure LCP impact | P3 |
| 16 | Search Console | Not verified | Domain verified, sitemap submitted, Generative AI performance report enabled, Index Coverage + CWV + Discover monitored | P3 |
| 17 | Core Web Vitals monitoring | None | `web-vitals` reporting into the existing `/api/events` pipeline; INP per-route priority | P3 |
| 18 | Indexation tracking | None | Log indexed vs. published public lists; alert on coverage drops | P3 |
| 19 | Recap pages `/[lang]/list-reviews/[id]` | Not in gap analysis at all | **Excluded from referencing by decision (2026-10-19).** Blocked in `robots.txt` (`Disallow: /*/list-reviews/`) with no `noindex` tag, because a robots block would hide the tag from Google and converting the `"use client"` recap page to a server component was out of scope | — |
| 20 | Locale-less duplicate routes `src/app/home/page.tsx`, `src/app/smash-list/[uuid]/page.tsx` | Not in gap analysis at all | **Resolved — deleted.** [`src/proxy.ts`](../src/proxy.ts) 307-redirects every locale-less path, so neither page could ever be served or indexed and no duplicate-content risk existed; both were stale pre-i18n copies (home was `"use client"`, the list page a server component exporting no `metadata`). Removed together with three other dead tracked files — `src/app/[lang]/edit/page 2.tsx` (byte-identical to `page.tsx`), `src/lib/smashLists 2.ts` (older snapshot), `src/dictionaries/sp 2.json` (pre-`es` dictionary) — and the orphaned `src/components/SwipeCard.module.css`. The locale-less **defensive redirects** `src/app/page.tsx` and `src/app/dashboard/page.tsx` were deliberately kept: they are 3-line `redirect("/en…")` fallbacks, not stale logic, and stay the only guaranteed handler for `/` and `/dashboard` if the proxy is ever bypassed | — |
| 21 | AI-crawler posture | Not in gap analysis at all | **Allow all, including training agents** (GPTBot, CCBot, Google-Extended, Applebot-Extended…). `robots.ts` carries an explicit allow block listing every agent from `AI_CRAWLER_AGENTS` so a future `*` disallow can never silently cut them off. Non-rendering crawlers get list name/creator/card count through a `<noscript>` shell on the list page and a `<noscript>` link directory on home | P0/P1 |
| 22 | Edit-triggered de-indexing | `updateCard()` resets every non-private list to `not_checked` | **Open decision — deliberately not implemented.** [`src/lib/smashLists.ts:605-612`](../src/lib/smashLists.ts#L605) drops a public list out of `isListIndexable()` the moment any card is edited, so it starts emitting `noindex, nofollow` and leaves the sitemap within the hour. Re-moderation is only triggered from client code (`ListEditorPanel.tsx:1106`, `list-creation/page.tsx:415`), so the list **stays de-indexed until its creator re-validates**, and Google is not obliged to restore its prior standing. Options: accept the churn as the price of never indexing an unmoderated edit; keep the previous `verified` value while a re-check is pending; or auto-trigger `check-list` on edit | P2 |

**Implementation status (2026-10-19).** Rows 1–12 shipped (Phase 0 + Phase 1), with these deliberate deviations from the snippets below:

**Follow-up 2026-10-26:** the [indexing audit](SEO-INDEXING-AUDIT-2026-10-26.md) reopened rows 4, 9 and 10 after confirming the production API block. Both repair stages are now implemented and verified locally. The separate development database's production build serves 94 sitemap URLs, all checked for 200/self-canonical/noindex correctness and real card/grid markup. That count is separate from the 124 production URLs in the original audit. Google production rendering and coverage must be checked after deployment.

- Row 1: no `viewport` export was added — Next already emits the viewport meta the app relies on, and changing `maximum-scale` would alter pinch-zoom behaviour, which the zero-UI-change constraint forbids.
- Row 2: `alternates` lives on the **content pages** (`[lang]/home`, `[lang]/smash-list/[uuid]`), not the `[lang]` layout. Layout metadata is inherited by every child route, so a layout-level canonical would have been claimed by `/dashboard`, `/edit` etc. — and `/[lang]` itself now 308-redirects to `/[lang]/home`, making it an invalid canonical target.
- Row 3: the sitemap uses the new `getIndexableListEntries()` (public **and** verified, ≥1 card) rather than `getPublicListPreviews()`, and revalidates hourly instead of freezing at build time. Note that `verified` is the **terminal** state of the moderation lifecycle — `not_checked → under_verification → being_enhanced → verified` — so this single condition already means "moderation passed *and* the parallax pipeline settled". See Appendix A.3.
- Row 9, updated 2026-10-26: public verified decks bootstrap verified card data into the existing Deck. Its card markup is rendered normally before hydration, with visibility controlled by the existing reveal cycle. Private/unlisted/unverified decks never receive a public bootstrap. The small `<noscript>` title/summary remains a fallback, not Google's content strategy.
- Row 10, updated 2026-10-26: home uses `getRandomPublicListPreviews()` with the verified server-session viewer to seed its existing grid and shuffle seed. Hydration/profile restoration never refreshes the first batch. An explicit pagination viewer preserves public ordering after guest creation and requires a matching bearer identity for personalized continuation; an account mismatch stops appending until a new page visit. Searches start a new seed and cancel superseded requests. The redundant `<noscript>` directory has been removed.
- Row 11: `SearchAction` was **not** added (sitelinks search box removed 2024-11-21) and `FAQPage` was skipped (deprecated 2026-05-07), despite the snippets below still showing them. `aggregateRating` is deferred to Phase 3 pending review-snippet compliance.
- Rows 13, 14 (slugs, related-lists rail, visible breadcrumbs, creator pages): **deferred** — each is a DB migration, a visible UI change, or both. Breadcrumbs ship as JSON-LD only.

---

## 4. Phased Implementation Blueprint

Each phase lists concrete file changes with code patterns. All snippets are Next.js 16 App Router / TypeScript and reference real functions in this codebase. Effort estimates assume one developer familiar with the repo.

### Phase 0 — Foundations (~1–2 days)

The goal: make the site crawlable, indexable, and shareable at a baseline level. No per-list dynamic metadata yet — that's Phase 1.

#### 0.1 Expand root metadata + viewport

**File:** [`src/app/layout.tsx`](../src/app/layout.tsx)

```ts
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { LoaderProvider } from "../context/LoaderContext";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://smashmaker.cards";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    template: "%s | Smashmaker",
    default: "Smashmaker — Create & Play Smash or Pass Lists",
  },
  description:
    "Create your own smash lists and play smash or pass on cards in this fun, Tinder-like game. Browse public lists from other players or make your own and share with friends.",
  applicationName: "Smashmaker",
  keywords: [
    "smash or pass",
    "smash or pass game",
    "smash list",
    "pass list",
    "smashmaker",
    "online smash game",
    "create smash list",
  ],
  authors: [{ name: "Smashmaker" }],
  creator: "Smashmaker",
  publisher: "Smashmaker",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large", // required for Google Discover
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    siteName: "Smashmaker",
    title: "Smashmaker — Create & Play Smash or Pass Lists",
    description:
      "Browse public smash lists or create your own and share with friends. Smash or pass on every card.",
    url: SITE_URL,
    locale: "en_US",
    // images: provided by src/app/opengraph-image.tsx (Phase 0.5)
  },
  twitter: {
    card: "summary_large_image",
    title: "Smashmaker — Create & Play Smash or Pass Lists",
    description:
      "Browse public smash lists or create your own and share with friends.",
    // creator: "@smashmaker", // add once the handle exists
  },
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5, // allow pinch-zoom for a11y; do NOT use 1 (blocks zoom)
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang?: string }>;
}) {
  const { lang } = await params;
  return (
    <html lang={lang || "en"}>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <LoaderProvider>{children}</LoaderProvider>
      </body>
    </html>
  );
}
```

**Notes:**
- `metadataBase` is required for relative OG image URLs to resolve. Set `NEXT_PUBLIC_SITE_URL` in Vercel env.
- `maximumScale: 5` (not `1`) — blocking zoom is an a11y failure and a mobile-usability flag.
- `NEXT_PUBLIC_SITE_URL` must be set in the Vercel environment (production) and in `.env.local` (development); it backs `metadataBase`, every canonical/hreflang URL, and the sitemap.

#### 0.2 Locale layout metadata + hreflang

**File:** [`src/app/[lang]/layout.tsx`](../src/app/[lang]/layout.tsx)

Add a `generateMetadata` export. The existing component body is unchanged.

```ts
import type { Metadata } from "next";
import { Locale, i18n } from "../../i18n-config";
import { getDictionary } from "../../get-dictionary";
// ... existing imports unchanged ...

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://smashmaker.cards";

// Map app locale codes to BCP-47 / OpenGraph locale tags.
// 'sp' is legacy and will be migrated to 'es' (see 0.6).
const LOCALE_TO_OG: Record<string, string> = {
  en: "en_US",
  es: "es_ES",
  fr: "fr_FR",
  pt: "pt_BR",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const dictionary = await getDictionary(lang as Locale);

  // Build symmetric hreflang alternates for every locale + x-default.
  const languages: Record<string, string> = {};
  for (const locale of i18n.locales) {
    languages[locale] = `${SITE_URL}/${locale}`;
  }
  languages["x-default"] = `${SITE_URL}/${i18n.defaultLocale}`;

  return {
    title: {
      template: "%s | Smashmaker",
      default: dictionary.home?.title_start
        ? `${dictionary.home.title_start} ${dictionary.home.title_end ?? ""} | Smashmaker`
        : "Smashmaker",
    },
    description: dictionary.home?.subtitle ?? undefined,
    alternates: {
      canonical: `${SITE_URL}/${lang}`,
      languages,
    },
    openGraph: {
      locale: LOCALE_TO_OG[lang] ?? "en_US",
      url: `${SITE_URL}/${lang}`,
    },
  };
}

// ... existing LocalizedLayout component unchanged ...
```

**Notes:**
- hreflang must be **symmetric**: every locale page references all others. This is satisfied because the same `generateMetadata` runs for every `[lang]`.
- `x-default` points at `/en`.
- The dictionary lookup reuses the existing [`getDictionary`](../src/get-dictionary.ts) — no new i18n infrastructure.

#### 0.3 `robots.ts`

**File (new):** `src/app/robots.ts`

```ts
import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://smashmaker.cards";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/*/edit",        // list editor — behind auth, no index value
          "/*/dashboard",   // admin dashboard
          "/*/preview/",    // internal preview routes
          "/*/sound-test",  // dev utility
          "/*/smashed",     // personal results — behind auth
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
```

**Notes:**
- The `/*` wildcard matches the `[lang]` segment. Next.js robots rules are path-prefix matches; `/*/edit` covers `/en/edit`, `/fr/edit`, etc.
- Private/unlisted lists are handled per-page via `robots: noindex` in `generateMetadata` (Phase 1), not here — robots.txt disallow would *prevent* Google from seeing the noindex tag.
- `max-image-preview: large` is set in the root metadata `googleBot` block (0.1), which is the correct place for it.

#### 0.4 `sitemap.ts`

**File (new):** `src/app/sitemap.ts`

```ts
import type { MetadataRoute } from "next";
import { i18n } from "../i18n-config";
import { getPublicListPreviews } from "../lib/smashLists";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://smashmaker.cards";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // 1. Static routes — home for every locale.
  const staticRoutes: MetadataRoute.Sitemap = i18n.locales.map((locale) => ({
    url: `${SITE_URL}/${locale}/home`,
    lastModified: new Date(),
    changeFrequency: "daily",
    priority: 1.0,
  }));

  // 2. Dynamic routes — every public, verified list.
  //    getPublicListPreviews already filters privacy='public'; we additionally
  //    require verified='verified' to avoid indexing unmoderated content.
  const lists = await getPublicListPreviews();
  const listRoutes: MetadataRoute.Sitemap = lists
    .filter((list) => list.itemCount > 0)
    .map((list) => ({
      url: `${SITE_URL}/${i18n.defaultLocale}/smash-list/${list.id}`,
      lastModified: new Date(), // lists.updatedAt is not on the preview type; see note
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

  return [...staticRoutes, ...listRoutes];
}
```

**Notes:**
- **`lastmod` is the only field Google actually uses.** Per [Google's sitemap docs](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap): "Google ignores `<priority>` and `<changefreq>` values" and "uses the `<lastmod>` value if it's consistently and verifiably accurate." The `priority`/`changeFrequency` fields above are harmless but inert — the real work is an accurate `lastModified`. Emitting `new Date()` on every build makes `lastmod` shift each deploy, which Google discounts; prefer the true `lists.updatedAt`.
- `getPublicListPreviews()` ([`src/lib/smashLists.ts`](../src/lib/smashLists.ts)) returns `PublicSmashListPreview[]` which lacks `updatedAt`. For accurate `lastModified`, either (a) extend the preview select in [`src/db/repositories/lists.ts`](../src/db/repositories/lists.ts) to include `lists.updatedAt`, or (b) accept `new Date()` as a coarse signal. Option (a) is preferred — it's a one-line select addition.
- **Pagination:** Google caps a single sitemap at 50,000 URLs / 50MB. If the list count approaches this, split into `sitemap/[id].ts` (Next.js supports `generateSitemaps()` for sharding) with a sitemap index. Not needed at launch.
- Only `public` + `verified` + non-empty lists are emitted. Private/unlisted are excluded by the query; unverified are filtered out.

#### 0.5 Favicon + icons + static OG image

**Files (new):**
- `src/app/icon.svg` — verbatim copy of [`public/logo.svg`](../public/logo.svg), the card-plus mark (white card, black plus, `viewBox 0 0 24 32`).
- `src/app/favicon.ico` — PNG-compressed ICO with 16/32/48 entries, transparent.
- `src/app/apple-icon.png` — 180×180 transparent PNG, mark at 80% of the height; iOS flattens the transparency to black, which frames the white card.
- All three are regenerated by `node local-work/art/card-plus-logo/make-app-icons.mjs` (local-only script; it reads the committed `public/logo.svg` and writes only these files). Commit the binaries.
- `src/app/opengraph-image.tsx` — global default OG image (per-list dynamic OG is Phase 1).

```tsx
// src/app/opengraph-image.tsx
import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0a0a",
          color: "#fff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 72, fontWeight: 700 }}>Smashmaker</div>
        <div style={{ fontSize: 32, marginTop: 16, color: "#a1a1aa" }}>
          Create &amp; Play Smash or Pass Lists
        </div>
      </div>
    ),
    { ...size },
  );
}
```

**Notes:**
- `ImageResponse` supports flexbox + a CSS subset only (no grid). See [Next.js ImageResponse docs](https://nextjs.org/docs/app/api-reference/functions/image-response).
- The global OG image is the fallback; Phase 1 adds `src/app/[lang]/smash-list/[uuid]/opengraph-image.tsx` which overrides it for list pages.
- `favicon.ico` and `apple-icon.png` are generated from `public/logo.svg` by `node local-work/art/card-plus-logo/make-app-icons.mjs` (sharp for the rasters, a hand-rolled Vista+ ICO container because sharp cannot write `.ico`). Commit the binaries.

#### 0.6 Locale code fix: `sp` → `es`

**File:** [`src/i18n-config.ts`](../src/i18n-config.ts)

```ts
export const i18n = {
  defaultLocale: 'en',
  locales: ['en', 'es', 'fr', 'pt'], // 'sp' was invalid ISO 639-1; migrated to 'es'
} as const;

export type Locale = (typeof i18n)['locales'][number];
```

**Migration steps (must be done together):**

1. Rename the dictionary file `src/dictionaries/sp.json` → `es.json` (and update [`get-dictionary.ts`](../src/get-dictionary.ts) if it hardcodes locale filenames).
2. 301 `/sp/:path*` → `/es/:path*` in [`src/proxy.ts`](../src/proxy.ts), placed **before** locale negotiation. Next 16 replaced `middleware.ts` with the `proxy` export, so the old "add a middleware" instruction is wrong; see Appendix A.2.
3. Update any hardcoded `'sp'` references across the codebase (grep for `'sp'` and `"sp"`). Note [`src/app/api/users/route.ts`](../src/app/api/users/route.ts) wrote `users.language` unvalidated, so a stale client bundle could re-introduce `'sp'` rows; it now normalizes through `normalizeLocale()` in [`src/i18n-config.ts`](../src/i18n-config.ts), and `drizzle/0016_backfill_language_sp_to_es.sql` backfills existing rows.
4. Update the `LOCALE_TO_OG` map (0.2) to use `es: "es_ES"`.

**Status (2026-10-19): shipped.** All four steps plus the DB backfill landed together. Both dev and prod held zero `language='sp'` rows at migration time, so 0016 is an idempotent no-op kept as a guard against the build→deploy race.

**Decision needed:** `pt` vs `pt-BR`. If the Portuguese audience is Brazilian, use `pt-BR` (more precise for hreflang and OG locale). If it's generic/international Portuguese, keep `pt`. This is a product decision — flag it, don't guess. **Still open as of 2026-10-19**; the code ships `pt` URLs with `og:locale pt_BR`.

#### Phase 0 verification

- `curl -s https://smashmaker.cards/robots.txt` returns the rules.
- `curl -s https://smashmaker.cards/sitemap.xml` lists home (×4 locales) + public lists.
- View Source on `/en/home` shows `<link rel="alternate" hreflang="...">` for all 4 locales + x-default.
- Facebook Sharing Debugger / Twitter Card Validator show the default OG image.
- Favicon visible in browser tab.
- `/sp/home` 301-redirects to `/es/home`.

---

### Phase 1 — Per-page metadata + server-rendered content (~3–5 days)

The goal: make every public list a fully-formed, indexable, shareable landing page.

#### 1.1 `generateMetadata` for the smash-list page

**File:** [`src/app/[lang]/smash-list/[uuid]/page.tsx`](../src/app/[lang]/smash-list/[uuid]/page.tsx)

```tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getList } from "../../../../lib/smashLists";
import { i18n } from "../../../../i18n-config";
import Deck from "../../../../components/Deck";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://smashmaker.cards";

// Memoize so generateMetadata and the page component share one DB round-trip.
const getListForPage = cache(async (uuid: string) => getList(uuid));

type Props = { params: Promise<{ lang: string; uuid: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, uuid } = await params;
  const list = await getListForPage(uuid);

  // Missing list → 404 (noindex by definition).
  if (!list) {
    return { robots: { index: false, follow: false } };
  }

  // Private/unlisted → explicitly noindex, but still render for the owner.
  const isIndexable = list.privacy === "public" && list.verified === "verified";

  const title = list.verifiedName ?? list.name;
  const creatorName = list.creator?.username ?? "Anonymous";
  const cardCount = list.cards?.length ?? 0;
  const description =
    list.description?.trim() ||
    `Play "${title}" — a smash or pass list with ${cardCount} cards, created by ${creatorName} on Smashmaker.`;

  const ogImage =
    list.verifiedThumbnail ??
    list.thumbnail ??
    `${SITE_URL}/${lang}/smash-list/${uuid}/opengraph-image`; // dynamic OG (1.2)

  const languages: Record<string, string> = {};
  for (const locale of i18n.locales) {
    languages[locale] = `${SITE_URL}/${locale}/smash-list/${uuid}`;
  }
  languages["x-default"] = `${SITE_URL}/${i18n.defaultLocale}/smash-list/${uuid}`;

  return {
    title,
    description,
    robots: isIndexable
      ? { index: true, follow: true, googleBot: { "max-image-preview": "large" } }
      : { index: false, follow: false },
    alternates: {
      canonical: `${SITE_URL}/${lang}/smash-list/${uuid}`,
      languages,
    },
    openGraph: {
      type: "website",
      title: `${title} — Smash or Pass`,
      description,
      url: `${SITE_URL}/${lang}/smash-list/${uuid}`,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
      siteName: "Smashmaker",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} — Smash or Pass`,
      description,
      images: [ogImage],
    },
  };
}

export default async function SmashListPage({ params }: Props) {
  const { lang, uuid } = await params;
  const list = await getListForPage(uuid);

  if (!list) notFound();

  const isIndexable = list.privacy === "public" && list.verified === "verified";
  const title = list.verifiedName ?? list.name;
  const creatorName = list.creator?.username ?? "Anonymous";

  return (
    <div
      className="flex h-[100dvh] flex-col overflow-hidden overscroll-none touch-none items-center justify-center font-sans"
      style={{ paddingTop: "var(--navbar-height, 68px)" }}
    >
      {/* Server-rendered SEO shell: visible to crawlers, replaced by Deck on hydration.
          Keep it minimal and non-interactive — the Deck client component owns the UX. */}
      <noscript>
        <div style={{ padding: 24, color: "#fff" }}>
          <h1>{title}</h1>
          <p>
            A smash or pass list by {creatorName} with {list.cards?.length ?? 0} cards.
            Enable JavaScript to play.
          </p>
        </div>
      </noscript>

      {/* JSON-LD structured data (1.4) */}
      {isIndexable && <ListJsonLd list={list} lang={lang} uuid={uuid} />}

      <main className="flex h-full w-full max-w-5xl flex-col items-center justify-center px-6 py-2">
        <Deck initialListId={uuid} />
      </main>
    </div>
  );
}
```

**Notes:**
- `getList()` ([`src/lib/smashLists.ts`](../src/lib/smashLists.ts)) returns `PublicSmashList | null` with `name`, `verifiedName`, `description`, `privacy`, `verified`, `thumbnail`, `verifiedThumbnail`, `creator`, `cards` (string IDs). The `cards` array length gives the card count without a second query.
- `cache()` from React dedupes the fetch between `generateMetadata` and the page component — one DB round-trip per request.
- The `<noscript>` shell supplies list name, creator and card count when scripting is disabled. It does not remove Google's dependency on client-fetched content: the 2026-10-26 Google render tests show that the blocked content API still produces an empty/error deck. Ordinary server-rendered content and accessible public resources remain necessary; see the [indexing audit](SEO-INDEXING-AUDIT-2026-10-26.md).
- `notFound()` triggers the Next.js 404 page for missing lists.
- Private/unlisted lists get `robots: noindex` but still render (the owner needs to see them). They are also excluded from `sitemap.ts` (0.4).

#### 1.2 Dynamic OG image per list

**File (new):** `src/app/[lang]/smash-list/[uuid]/opengraph-image.tsx`

```tsx
import { ImageResponse } from "next/og";
import { getList } from "../../../../../lib/smashLists";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ListOGImage({
  params,
}: {
  params: Promise<{ lang: string; uuid: string }>;
}) {
  const { uuid } = await params;
  const list = await getList(uuid);

  const title = list?.verifiedName ?? list?.name ?? "Smashmaker";
  const creator = list?.creator?.username ?? "Anonymous";
  const cardCount = list?.cards?.length ?? 0;
  const thumb = list?.verifiedThumbnail ?? list?.thumbnail;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#0a0a0a",
          color: "#fff",
          fontFamily: "sans-serif",
        }}
      >
        {/* Thumbnail panel (left) */}
        {thumb && (
          <div style={{ width: 480, height: "100%", display: "flex", position: "relative" }}>
            {/* next/og supports <img> with absolute URLs */}
            <img src={thumb} alt="" style={{ width: 480, height: 630, objectFit: "cover" }} />
          </div>
        )}
        {/* Text panel (right) */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "0 48px",
          }}
        >
          <div style={{ fontSize: 24, color: "#a78bfa", marginBottom: 12 }}>
            SMASH OR PASS
          </div>
          <div style={{ fontSize: 56, fontWeight: 700, lineHeight: 1.1 }}>
            {title}
          </div>
          <div style={{ fontSize: 28, marginTop: 24, color: "#a1a1aa" }}>
            by {creator} · {cardCount} cards
          </div>
          <div style={{ fontSize: 22, marginTop: 48, color: "#71717a" }}>
            smashmaker.cards
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
```

**Notes:**
- `ImageResponse` supports `<img>` with absolute URLs. The thumbnail is an R2 URL — ensure it's publicly accessible (it is, per the existing CORS setup).
- If the thumbnail fails to load (private R2, broken URL), the layout still renders — the `thumb &&` guard skips the image panel.
- Per AGENTS.md: **no gradients**. The design uses flat colors from the existing dark palette (`#0a0a0a`, `#a78bfa` purple accent, zinc grays). Reuse the app's existing color tokens.
- This file overrides the global `src/app/opengraph-image.tsx` for list routes (Next.js resolves the most specific OG image).

#### 1.3 Server-render the home page list grid

**File:** [`src/app/[lang]/home/page.tsx`](../src/app/[lang]/home/page.tsx)

The home page is currently a single `"use client"` component. Split it:

- **New server component** `src/app/[lang]/home/page.tsx` — fetches `getRandomPublicListPreviews()` and renders the crawlable grid + hero.
- **New client component** `src/app/[lang]/home/HomeClient.tsx` — owns search input, scroll-depth tracking, and re-fetching on search. Receives the initial lists as a prop.

```tsx
// src/app/[lang]/home/page.tsx  (server component — NO "use client")
import type { Metadata } from "next";
import { getRandomPublicListPreviews } from "../../../lib/smashLists";
import { i18n } from "../../../i18n-config";
import HomeClient from "./HomeClient";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://smashmaker.cards";

export const metadata: Metadata = {
  title: "Play Smash or Pass Lists",
  description:
    "Browse public smash lists created by players. Smash or pass on every card, or create your own list and share it with friends.",
  alternates: { canonical: `${SITE_URL}/en/home` },
};

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  // Server-fetch the initial grid so crawlers see real list links + names.
  const initialLists = await getRandomPublicListPreviews();

  return <HomeClient lang={lang} initialLists={initialLists} />;
}
```

```tsx
// src/app/[lang]/home/HomeClient.tsx  ("use client")
"use client";
// ... move the existing HomePage body here, but:
//   - accept { lang, initialLists } as props
//   - initialize `lists` state from initialLists instead of []
//   - skip the initial fetch (only fetch on search/debounce)
//   - keep all existing analytics tracking (scroll depth, list select, search)
```

**Notes:**
- The server component renders the grid HTML (list names, thumbnails, `<a href="/en/smash-list/[uuid]">` links) — crawlers see and follow them.
- The client component hydrates and takes over interactivity (search, scroll tracking, re-fetch).
- `getRandomPublicListPreviews()` ([`src/lib/smashLists.ts`](../src/lib/smashLists.ts)) returns `PublicSmashListPreview[]` with `id`, `name`, `verifiedName`, `thumbnail`, `creator`, `itemCount`, `playCount` — everything the grid needs.
- This is the **single highest-impact change** for home page indexation. Today Google sees an empty `<div>`; after this it sees a grid of crawlable list links.
- Preserve all existing analytics instrumentation (`home_scroll_depth`, `home_list_select`, `home_search`) — they move into `HomeClient` unchanged.

#### 1.4 JSON-LD structured data components

**Directory (new):** `src/components/seo/`

```tsx
// src/components/seo/JsonLd.tsx — generic injector
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
```

```tsx
// src/components/seo/WebSiteSchema.tsx — root/home only
import { JsonLd } from "./JsonLd";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://smashmaker.cards";

export function WebSiteSchema() {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "Smashmaker",
        url: SITE_URL,
        description:
          "Create and play smash or pass lists. Browse public lists or make your own.",
        // NOTE: the sitelinks search box (SearchAction) was removed by Google on
        // Nov 21, 2024 — it no longer produces any rich result. WebSite is still
        // used for site names, so keep the node; potentialAction can be dropped.
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/en/home?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
        publisher: { "@id": `${SITE_URL}/#organization` },
      }}
    />
  );
}
```

```tsx
// src/components/seo/OrganizationSchema.tsx — root layout
import { JsonLd } from "./JsonLd";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://smashmaker.cards";

export function OrganizationSchema() {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "Smashmaker",
        url: SITE_URL,
        logo: `${SITE_URL}/icon.svg`,
        // sameAs: ["https://twitter.com/smashmaker", ...] — add when profiles exist
      }}
    />
  );
}
```

```tsx
// src/components/seo/ListJsonLd.tsx — per smash-list page
import { JsonLd } from "./JsonLd";
import type { PublicSmashList } from "../../lib/smashLists";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://smashmaker.cards";

export function ListJsonLd({
  list,
  lang,
  uuid,
}: {
  list: PublicSmashList;
  lang: string;
  uuid: string;
}) {
  const title = list.verifiedName ?? list.name;
  const url = `${SITE_URL}/${lang}/smash-list/${uuid}`;
  const creatorName = list.creator?.username ?? "Anonymous";

  return (
    <>
      {/* The list as a playable game */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "VideoGame",
          name: title,
          description:
            list.description ||
            `A smash or pass list with ${list.cards?.length ?? 0} cards by ${creatorName}.`,
          url,
          image: list.verifiedThumbnail ?? list.thumbnail ?? undefined,
          datePublished: list.createdAt,
          dateModified: list.updatedAt,
          applicationCategory: "Game",
          operatingSystem: "Web",
          playMode: "SinglePlayer",
          numberOfPlayers: { "@type": "QuantitativeValue", value: 1 },
          author: {
            "@type": "Person",
            name: creatorName,
            url: list.creator?.uid ? `${SITE_URL}/creator/${list.creator.uid}` : undefined,
          },
          publisher: { "@id": `${SITE_URL}/#organization` },
          inLanguage: lang,
        }}
      />
      {/* The cards as an ItemList */}
      {list.cards && list.cards.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: `${title} — cards`,
            url,
            numberOfItems: list.cards.length,
            itemListElement: list.cards.slice(0, 50).map((cardId, i) => ({
              "@type": "ListItem",
              position: i + 1,
              // Card names are not on PublicSmashList (only IDs); if names are
              // needed, extend getList to include them or fetch separately.
              // For now, position-only is valid ItemList markup.
            })),
          }}
        />
      )}
      {/* Breadcrumbs */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/${lang}/home` },
            { "@type": "ListItem", position: 2, name: title, item: url },
          ],
        }}
      />
    </>
  );
}
```

**Notes:**
- `PublicSmashList.cards` is `string[]` (card IDs), not full card objects. The `ItemList` emits position-only items, which is valid. To include card *names*, extend `getList()` to return card names (it already joins cards in [`getListById`](../src/db/repositories/lists.ts)) or use `getListWithCards()` and map names. This is a small enhancement — flag it, don't block on it. Note: `ItemList` earns **no** Google rich result (carousels are Recipe/Course/Movie/Restaurant only) — it's for machine comprehension, not a SERP feature (Section 2.3).
- **`VideoGame` earns no rich result on its own.** Per [Google's software-app docs](https://developers.google.com/search/docs/appearance/structured-data/software-app), co-type it as `"@type": ["VideoGame", "WebApplication"]` and add `offers: { price: 0 }` (the game is free) plus `aggregateRating` (from vote stats, once review-snippet-compliant) to be rich-result-eligible. The snippet above keeps `VideoGame` alone for launch simplicity; the co-type + `offers` upgrade is a small, worthwhile follow-up.
- `BreadcrumbList` is the reliable rich-result win here — it renders breadcrumb trails in the SERP.
- Skip `FAQPage` entirely (deprecated May 7, 2026) and skip `SearchAction` (sitelinks search box removed Nov 2024) — Section 2.3.
- Mount `WebSiteSchema` + `OrganizationSchema` in the root or `[lang]` layout; mount `ListJsonLd` in the smash-list page (already shown in 1.1).
- Validate with [Google's Rich Results Test](https://search.google.com/test/rich-results) after deploy.

#### 1.5 404 / private-list handling

- **Missing list:** `notFound()` in the page component (1.1) → Next.js renders `src/app/not-found.tsx`. Create a branded 404 page with a link home.
- **Private/unlisted list:** `generateMetadata` returns `robots: noindex` (1.1). The page still renders for the owner (auth-gated client-side). Add a visible "This list is private" banner for non-owners. Do **not** `notFound()` these — the owner needs the URL to work.
- **Unverified public list:** `robots: noindex` until `verified === 'verified'`. This prevents indexing content that hasn't passed moderation. Once verified, it flips to indexable automatically on the next crawl.

#### Phase 1 verification

- `curl -s https://smashmaker.cards/en/smash-list/[uuid] | grep -o '<title>[^<]*</title>'` shows the list name, not "Smashmaker".
- View Source on a list page shows `<meta property="og:title">`, `og:image`, `og:description` with list-specific values.
- Facebook Sharing Debugger shows the dynamic OG image with list name + creator + thumbnail.
- `curl -s https://smashmaker.cards/en/home` (no JS) shows a grid of `<a href="/en/smash-list/...">` links with list names.
- Rich Results Test passes for `VideoGame`, `ItemList`, `BreadcrumbList` on a public list URL.
- A private list URL returns `X-Robots-Tag: noindex` or `<meta name="robots" content="noindex">`.
- A missing UUID returns HTTP 404.

---

### Phase 2 — Programmatic SEO, URLs & internal linking (~1 week)

The goal: turn a pile of indexable list pages into a *crawlable, interlinked site* that compounds authority — while staying firmly on the right side of the scaled-content-abuse policy (Section 2.4).

Sources: [Google — URL structure best practices](https://developers.google.com/search/docs/crawling-indexing/url-structure), [Google — Link best practices](https://developers.google.com/search/docs/crawling-indexing/links-crawlable), [Google — Spam policies (scaled content abuse & doorways)](https://developers.google.com/search/docs/essentials/spam-policies).

#### 2.1 Slug-based URLs (keyword-rich, human-readable)

**Why.** Google's [URL structure guidance](https://developers.google.com/search/docs/crawling-indexing/url-structure) is explicit: *"use readable words rather than long ID numbers in your URLs."* `/en/smash-list/hot-anime-characters-a3f9` tells users and Google what the page is about; `/en/smash-list/550e8400-e29b-41d4-a716-446655440000` tells them nothing and earns no keyword relevance.

**Schema change (Drizzle migration required — see AGENTS.md):** add a nullable `slug` column to `lists`, then backfill.

```ts
// src/db/schema.ts — add to the `lists` table
export const lists = pgTable("lists", {
  // ... existing columns ...
  slug: text("slug"), // human-readable, e.g. "hot-anime-characters-a3f9"
});
```

```sql
-- drizzle/000X_add_list_slug.sql (sketch — generate with drizzle-kit, then review)
ALTER TABLE "lists" ADD COLUMN "slug" text;
-- Backfill existing production rows (AGENTS.md: migrations must handle backfills).
UPDATE "lists"
SET "slug" = trim(both '-' from lower(regexp_replace(coalesce(verified_name, name), '[^a-zA-Z0-9]+', '-', 'g')))
            || '-' || left(id::text, 4)
WHERE "slug" IS NULL;
CREATE UNIQUE INDEX "lists_slug_unique" ON "lists" ("slug");
```

**Routing.** Add `src/app/[lang]/list/[slug]/page.tsx` (resolves by slug); keep `/smash-list/[uuid]` alive via a **301 redirect** to the slug URL so already-shared links keep working. Update `sitemap.ts` (0.4) and every canonical/hreflang URL to the slug form.

> ⚠️ **Do this once, early.** Migrating URLs later means a second wave of 301s and re-crawls. If slugs are ever going to happen, Phase 2 is the time — before the catalog accumulates inbound links to UUID URLs.

**Decision needed:** slugs are a clear best practice, but a UUID URL with strong on-page metadata + structured data (Phases 0–1) still ranks. If resources are tight, ship Phases 0–1 first (they carry ~80% of the value) and treat slugs as the first Phase 2 item when there's bandwidth. Do **not** half-migrate (some lists slugged, some not).

#### 2.2 Related-lists internal linking

**Why.** Google's [link best practices](https://developers.google.com/search/docs/crawling-indexing/links-crawlable): *"Every page you care about should have a link from at least one other page on your site."* Today a list page is a leaf — it links nowhere. A related-lists rail (a) gives crawlers paths into deeper lists, (b) distributes authority across the catalog, and (c) increases pages/session.

**Implementation.** Server-render a "More lists like this" grid at the *bottom* of each list page (below the fold, inside the SEO shell — it never overlays the game, honoring AGENTS.md's "never change UI unless asked"). Data source: `getPublicListPreviews()`, excluding the current list, ordered by a simple similarity heuristic (same creator → similar `itemCount` → trending by `playCount`).

```tsx
// src/components/seo/RelatedLists.tsx (server component)
import Link from "next/link";
import { getPublicListPreviews } from "../../lib/smashLists";

export async function RelatedLists({
  excludeId,
  lang,
}: {
  excludeId: string;
  lang: string;
}) {
  const all = await getPublicListPreviews();
  const related = all
    .filter((l) => l.id !== excludeId && (l.verifiedName ?? l.name))
    .slice(0, 12);

  if (related.length === 0) return null;

  return (
    <section aria-label="More smash or pass lists">
      <h2>More lists like this</h2>
      <ul>
        {related.map((l) => (
          <li key={l.id}>
            {/* Descriptive anchor text = the list name (Google's guidance) */}
            <Link href={`/${lang}/smash-list/${l.id}`}>
              {l.verifiedName ?? l.name}
            </Link>
            <span> · {l.itemCount} cards</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
```

**Anchor text matters.** Use the list name as link text (descriptive, concise) — never "click here" / "play now." Emit real `<a href>` elements: Google *"can only crawl your link if it's an `<a>` HTML element with an `href` attribute"*; `<div onClick>` and `routerLink` are not reliably followed. If users can inject links anywhere (list descriptions, card URLs), mark them `rel="ugc nofollow"` per Google's guidance for user-generated links.

#### 2.3 Breadcrumb navigation

`BreadcrumbList` is the one reliable rich result in the set (Section 2.3). The `ListJsonLd` component (1.4) already emits the `BreadcrumbList` JSON-LD; add a matching visible trail **inside the non-interactive SEO shell only** (e.g. `Home › {List name}`) so it's crawlable without altering the play experience. **Decision:** keep visible breadcrumbs out of the game UI to honor "never change UI unless asked."

#### 2.4 Creator pages (E-E-A-T attribution) — optional

**Why.** Attribution is an [E-E-A-T signal](https://developers.google.com/search/docs/fundamentals/creating-helpful-content). A `/creator/[uid]` page listing a user's public lists, marked up with `Person` + `ItemList`, gives every list an authoritative author entity and creates a second internal-linking hub.

```tsx
// src/app/[lang]/creator/[uid]/page.tsx (server component)
// - fetch the creator's public + verified lists
// - generateMetadata: title = "{username} — Smashmaker lists", canonical, hreflang
// - JSON-LD: Person (name, url) + ItemList of their lists
// - notFound()/noindex if the creator has no public lists
```

**Caveat:** only emit a creator page when the creator has ≥1 public list — empty creator pages are thin/doorway content ([spam policies](https://developers.google.com/search/docs/essentials/spam-policies)). A creator page is an *author hub*, not a keyword-targeting page.

#### 2.5 Category / tag pages — conditional, gated by the 4 self-checks

**Why the caution.** Auto-generated category pages ("anime smash or pass", "movie smash or pass") are exactly the pattern that trips the [scaled-content-abuse and doorway policies](https://developers.google.com/search/docs/essentials/spam-policies) *if* they're thin. Build them only when each page has genuine standalone value.

**Gate — apply the Section 2.4 self-checks to any proposed category page *before* building it:**

1. **Proprietary data?** A category page must aggregate real lists + real vote stats, not restate the category name.
2. **Existing authority?** Only after Phases 0–1 have earned indexation.
3. **Standalone value?** A user landing with zero SEO intent must find a curated, ranked set of the best lists in that category.
4. **Comfortable showing any single page?** If a category has one list, no.

**Recommendation:** do **not** launch category pages at first. Ship them only once (a) the catalog is deep enough that categories have real content and (b) a genuine taxonomy exists (derived from list metadata, not invented). A premature category tree is a doorway-page risk with no upside.

#### Phase 2 verification

- `/en/smash-list/[uuid]` 301-redirects to `/en/list/[slug]`; the slug URL returns 200 with the same content and a self-referencing canonical.
- `curl -s https://smashmaker.cards/en/list/[slug]` shows a "More lists like this" section with ≥1 real `<a href>` link.
- [Rich Results Test](https://search.google.com/test/rich-results) shows the breadcrumb trail.
- Search Console URL Inspection confirms the slug URL is indexable and the UUID URL resolves as a redirect.
- Crawl depth: every public list is reachable from home within ≤3 clicks.

---

### Phase 3 — Measurement, monitoring & iteration (ongoing)

Nothing above is "set and forget." Google's guidance and the SERP features themselves change continuously; Phase 3 is the instrumentation that tells you whether Phases 0–2 worked and what to fix next.

Sources: [Google — Search Console](https://search.google.com/search-console), [Google — Generative AI performance report (Jun 2026)](https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports), [web.dev — Core Web Vitals](https://web.dev/articles/vitals), [web.dev — INP](https://web.dev/articles/inp), [web.dev — Optimize INP](https://web.dev/explore/how-to-optimize-inp), [Google — Core Web Vitals in Search](https://developers.google.com/search/docs/appearance/core-web-vitals).

#### 3.1 Search Console setup

1. **Verify the domain** (DNS verification covers all locales/subpaths at once).
2. **Submit `sitemap.xml`** via the Sitemaps report; confirm Google reads it and check for processing errors.
3. **Enable the Generative AI performance report** ([blog](https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports), [help](https://support.google.com/webmasters/answer/16984139)) — this is the 2026-specific view of impressions within AI Overviews and AI Mode. Rolled out June 2026, worldwide by August 2026.
4. **Monitor:** Index Coverage (are list pages indexed?), Core Web Vitals report (field data), Enhancements → Breadcrumbs, and the Discover report once traffic qualifies.
5. Review Google's new [website-owner AI controls](https://blog.google/products-and-platforms/products/search/new-controls-website-owners/) (June 2026) — decide the crawler/AI-training opt-in posture deliberately rather than by default.

#### 3.2 Core Web Vitals instrumentation (INP is the priority)

Add field reporting via the [`web-vitals`](https://www.npmjs.com/package/web-vitals) library, piped into the existing `/api/events` analytics endpoint — no new infrastructure.

```tsx
// src/components/seo/WebVitals.tsx ("use client")
"use client";
import { onLCP, onINP, onCLS } from "web-vitals";
import { useEffect } from "react";

export function WebVitals() {
  useEffect(() => {
    const send = (metric: { name: string; value: number; rating: string }) => {
      // Reuse the existing analytics event pipeline.
      navigator.sendBeacon?.(
        "/api/events",
        JSON.stringify({ event: "web_vital", ...metric, path: location.pathname }),
      );
    };
    onLCP(send);
    onINP(send); // the metric most at risk from the WebGL/Three.js renderer
    onCLS(send);
  }, []);
  return null;
}
```

**Why INP first.** INP (Interaction to Next Paint) replaced FID as the responsiveness Core Web Vital in [March 2024](https://web.dev/blog/inp-cwv-launch) and measures the latency of *all* interactions, not just the first. Smashmaker's drag/tilt physics and shader passes run on the main thread, so a slow frame between a swipe and the next paint directly inflates INP. Follow [web.dev's INP optimization playbook](https://web.dev/explore/how-to-optimize-inp): break up long tasks, yield to the main thread (`scheduler.yield()` / `setTimeout(…, 0)`), debounce tilt handlers, and keep per-frame WebGL work off the interaction path. Target: **INP ≤ 200ms at the 75th percentile** ([thresholds](https://web.dev/articles/vitals)).

#### 3.3 Image optimization (LCP)

`images.unoptimized: true` in [`next.config.ts`](../next.config.ts) disables Next.js's automatic resizing/format negotiation. Two options to evaluate with a Lighthouse/CrUX before-and-after:
- **Flip to optimized** and configure `remotePatterns` for the R2 host — Next.js then serves AVIF/WebP at responsive sizes.
- **Or** pre-generate responsive variants in the existing image pipeline (the one that already produces foreground/depth assets) and keep `unoptimized: true`.

Measure LCP on a real list page (mobile, throttled) before and after; the OG/Discover image must stay **≥1200px wide** ([Discover requirement](https://developers.google.com/search/docs/appearance/google-discover)).

#### 3.4 Indexation & CTR tracking

- **Indexation rate:** periodically sample published public+verified lists and check indexed status (Search Console URL Inspection, or the Index Coverage report vs. sitemap URL count). Track `indexed / published` over time.
- **CTR iteration:** use the Search Console Performance report (and the Generative AI report) to find lists with high impressions but low CTR; A/B their `title`/`description`/OG image. This is the cheapest ongoing win — no code, just metadata copy.

#### 3.5 Review cadence

- **Quarterly:** re-read the [Google Search Central changelog](https://developers.google.com/search/updates) and the [Search Status Dashboard](https://status.search.google.com/products/rGHU1u87FJnkP6W2GwMi/history) for core/spam updates, new rich-result types, and deprecations. Update this doc.
- **Per release:** run the Appendix C checklist — no new route ships without metadata + a sitemap entry + a robots rule.
- **On alert:** Search Console emails (coverage errors, manual actions, CWV regressions) are triaged the same sprint.

---

## 5. Success Metrics per Phase

| Phase | Primary success metric | How to verify |
|-------|------------------------|---------------|
| **P0** | Site is crawlable & shareable at baseline | `robots.txt` + `sitemap.xml` live; Search Console accepts the sitemap with 0 errors; default OG card renders in the Facebook Sharing Debugger & Twitter Card Validator; hreflang shows **0 errors** in Search Console's International Targeting; favicon visible; `/sp/*` 301s to `/es/*` |
| **P1** | Every public list is a unique, indexable, shareable page | 100% of public+verified lists have a unique `title`/`description`/OG image; `curl` (no JS) shows list name + creator + card count in the HTML; Rich Results Test passes for `BreadcrumbList`; home grid renders crawlable `<a href>` links to lists |
| **P2** | The catalog is an interlinked site, not isolated leaves | Slug URLs indexed & UUID URLs 301 correctly; breadcrumb rich results appear in Search Console; every list reachable ≤3 clicks from home; average internal links per list ≥ 5; pages/session trends up |
| **P3** | Visibility compounds & stays healthy | Indexation rate grows month-over-month; CWV "Good" on ≥75% of pageviews (INP ≤ 200ms); Discover impressions > 0; Generative AI performance report shows the site appearing in AI Overviews/Mode; organic CTR improves on iterated lists |

**North-star metric:** count of public lists receiving ≥1 organic or AI-referral session per week. That single number ties indexation (P0–P2) to actual discovery (P3).

---

## 6. The "Always Improving" Framework

This document is the **single source of truth** for SEO decisions. It is designed to be maintained, not archived.

**Governance**
- Every SEO-related PR updates this file (the gap analysis row, the phase notes, and the changelog at the bottom).
- No new route ships without: a `generateMetadata`/`metadata` export, a `sitemap.ts` entry, and a `robots.ts` rule. The Appendix C checklist is part of the PR template.

**Quarterly review (calendar it)**
1. Re-read the [Google Search Central changelog](https://developers.google.com/search/updates) + [Search Status Dashboard](https://status.search.google.com/products/rGHU1u87FJnkP6W2GwMi/history) for algorithm updates, new rich-result types, and deprecations.
2. Re-check the assumptions this doc makes against reality (e.g. "does `VideoGame` still earn no rich result?", "is the FAQ deprecation still in force?", "any new AI-search feature?").
3. Refresh Section 2 sources; replace anything stale; note what changed in the changelog.

**Continuous monitoring (automated)**
- Search Console alerts: coverage errors, manual actions, CWV regressions.
- `web-vitals` field data (3.2) feeding the existing analytics pipeline.
- Indexation-rate sampling (3.4).

**The improvement loop**
```
Measure (Search Console + web-vitals) → Hypothesize (which gap limits discovery?)
  → Change (one phase item) → Verify (Appendix C + before/after) → Log (changelog)
```

**Anti-patterns to avoid** (each is a documented Google spam signal — Section 2.4):
- Launching category/tag pages before they have real depth (doorway pages).
- Auto-generating list descriptions with spun/AI text that adds no value (scaled content abuse).
- Chasing every SERP feature without measuring impact (wasted effort on deprecated features like `FAQPage`).
- Treating this doc as done once Phases 0–2 ship (SEO decays; the quarterly review is not optional).

---

## 7. Appendix

### Appendix A — Reusable code patterns

The full per-file snippets live inline in Section 4. These are the *shared* helpers that DRY up the repeated logic (AGENTS.md: "generalize as much as possible, with idiomatic function to reuse code").

#### A.1 Shared SEO helpers (`src/lib/seo.ts`)

The hreflang `languages` map is built identically in `[lang]/layout.tsx` (0.2) and `smash-list/[uuid]/page.tsx` (1.1). Extract it once:

```ts
// src/lib/seo.ts
import { i18n } from "../i18n-config";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://smashmaker.cards";

/** Absolute, canonical site URL for a path. */
export function siteUrl(path = "/"): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Symmetric hreflang map for a per-locale path template.
 * Every locale references every other locale + x-default (Google requires
 * bidirectional annotations or it ignores them).
 * Reused by [lang]/layout.tsx (0.2) and smash-list/[uuid]/page.tsx (1.1).
 */
export function hreflangLanguages(
  pathTemplate: (locale: string) => string,
): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const locale of i18n.locales) {
    languages[locale] = siteUrl(pathTemplate(locale));
  }
  languages["x-default"] = siteUrl(pathTemplate(i18n.defaultLocale));
  return languages;
}
```

Usage in `generateMetadata`:

```ts
alternates: {
  canonical: siteUrl(`/${lang}/smash-list/${uuid}`),
  languages: hreflangLanguages((l) => `/${l}/smash-list/${uuid}`),
}
```

#### A.2 Legacy-locale 301 redirect (`src/proxy.ts`)

Supports the `sp` → `es` fix (0.6) without touching every route. **Next 16 has no
`middleware.ts`** — the request hook is the `proxy` export in
[`src/proxy.ts`](../src/proxy.ts), whose matcher already excludes `/api` and any
path containing a dot. The redirect must run before locale negotiation, or `/sp`
negotiates to `/en/sp/...`:

```ts
// src/proxy.ts — inside export function proxy(request), before negotiation
if (pathname === '/sp' || pathname.startsWith('/sp/')) {
    const url = request.nextUrl.clone();
    url.pathname = `/es${pathname.slice('/sp'.length)}`;
    return NextResponse.redirect(url, 301); // permanent — preserves link equity
}
```

#### A.3 Sitemap sharding (when the catalog grows past ~45k URLs)

Google caps a single sitemap at **50,000 URLs / 50MB** ([docs](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)). Next.js supports sharding via `generateSitemaps()`, which emits a sitemap index automatically. Note: `priority`/`changeFrequency` are omitted below because **Google ignores them** — only `lastmod` matters.

```ts
// src/app/sitemap.ts (sharded form)
import type { MetadataRoute } from "next";
import { getPublicListPreviews, countPublicLists } from "../lib/smashLists";
import { siteUrl } from "../lib/seo";

const SHARD_SIZE = 45_000; // stay under Google's 50k/50MB cap

export async function generateSitemaps() {
  const total = await countPublicLists();
  return Array.from({ length: Math.max(1, Math.ceil(total / SHARD_SIZE)) }, (_, id) => ({ id }));
}

export default async function sitemap({
  params,
}: {
  params: { id: number };
}): Promise<MetadataRoute.Sitemap> {
  const lists = await getPublicListPreviews({
    offset: params.id * SHARD_SIZE,
    limit: SHARD_SIZE,
  });
  return lists.map((l) => ({
    url: siteUrl(`/en/smash-list/${l.id}`),
    lastModified: l.updatedAt ? new Date(l.updatedAt) : undefined, // real timestamp, not new Date()
  }));
}
```

> The `{ offset, limit }` option on `getPublicListPreviews()` **does exist** (added before this doc was last reviewed) at [`src/lib/smashLists.ts`](../src/lib/smashLists.ts) / [`src/db/repositories/lists.ts`](../src/db/repositories/lists.ts), so sharding only needs `countPublicLists()`. Not needed at current catalog size (~90 indexable lists as of 2026-10-19).
>
> Sharding must also filter `verified`: `getPublicListPreviews()` filters `privacy='public'` only, which would index unmoderated lists. The shipped [`src/app/sitemap.ts`](../src/app/sitemap.ts) uses `getIndexableListEntries()` (`privacy='public' AND verified='verified'` with ≥1 card) and real `lists.updatedAt` for `lastmod`.
>
> **`verified` already implies "enhanced" — do not widen the gate to include `being_enhanced`.** The lifecycle is `not_checked → under_verification → being_enhanced → verified`, where `being_enhanced` is the *transient* state a list holds while the Modal parallax pipeline runs, not a peer of `verified`: [`check-list/route.ts:159`](../src/app/api/moderation/check-list/route.ts#L159) sets `being_enhanced` instead of `verified` when moderation passes with processable cards, the `after()` hook at lines 170–179 runs `processCards()` and promotes to `verified` in its `finally`, and [`list-status/route.ts:37`](../src/app/api/moderation/list-status/route.ts#L37) self-heals a stuck `being_enhanced` once `listHasPendingCardImages()` reports nothing pending. A list with no images to process goes straight to `verified`. So `isListIndexable()` testing `verified === 'verified'` is exactly "public + moderation-passed + enhancement-settled", and a mid-enhancement list is correctly `noindex` and sitemap-excluded for the seconds that takes.

### Appendix B — Sources

All URLs verified reachable on **2026-09-18**. Google-official sources are listed first; they take precedence over private-firm research where they conflict.

**Google Search Central — official documentation & announcements**

1. Optimizing your website for generative AI features on Google Search — https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
2. Creating helpful, reliable, people-first content (E-E-A-T) — https://developers.google.com/search/docs/fundamentals/creating-helpful-content
3. Core Web Vitals — https://developers.google.com/search/docs/appearance/core-web-vitals
4. Spam policies (scaled content abuse, doorways, site reputation abuse) — https://developers.google.com/search/docs/essentials/spam-policies
5. New ways we're tackling spammy, low-quality content (Mar 2024) — https://blog.google/products-and-platforms/products/search/google-search-update-march-2024/
6. Update to the Site Reputation Policy (Aug 2026) — https://developers.google.com/search/blog/2026/08/update-site-reputation-policy
7. Search Status Dashboard — core/spam update history — https://status.search.google.com/products/rGHU1u87FJnkP6W2GwMi/history
8. Build and submit a sitemap — https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
9. URL structure best practices — https://developers.google.com/search/docs/crawling-indexing/url-structure
10. Link best practices for Google — https://developers.google.com/search/docs/crawling-indexing/links-crawlable
11. Tell Google about localized versions of your page (hreflang) — https://developers.google.com/search/docs/specialty/international/localized-versions
12. Get on Google Discover — https://developers.google.com/search/docs/appearance/google-discover
13. Introduction to structured data — https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data
14. Software app (`SoftwareApplication`) structured data — the `VideoGame` note — https://developers.google.com/search/docs/appearance/structured-data/software-app
15. Carousel (`ItemList`) structured data — https://developers.google.com/search/docs/appearance/structured-data/carousel
16. Breadcrumb structured data — https://developers.google.com/search/docs/appearance/structured-data/breadcrumb
17. Organization structured data — https://developers.google.com/search/docs/appearance/structured-data/organization
18. Site names documentation — https://developers.google.com/search/docs/appearance/site-names
19. Farewell, Sitelinks Search Box (John Mueller, Oct 21 2024) — https://developers.google.com/search/blog/2024/10/sitelinks-search-box
20. Profile page structured data — https://developers.google.com/search/docs/appearance/structured-data/profile-page
21. Image metadata / license structured data — https://developers.google.com/search/docs/appearance/structured-data/image-license
22. Review snippet structured data guidelines — https://developers.google.com/search/docs/appearance/structured-data/review-snippet
23. Introducing Search Generative AI performance reports (Jun 2026) — https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports
24. Generative AI performance report (Search Console help) — https://support.google.com/webmasters/answer/16984139
25. New opportunities, control and insights for website owners (Jun 2026) — https://blog.google/products-and-platforms/products/search/new-controls-website-owners/
26. Search Central documentation updates (changelog) — https://developers.google.com/search/updates
27. Rich Results Test — https://search.google.com/test/rich-results
28. Google Search Console — https://search.google.com/search-console

**web.dev (Google-run, authoritative for performance metrics)**

29. Web Vitals (LCP/INP/CLS thresholds) — https://web.dev/articles/vitals
30. Interaction to Next Paint (INP) — https://web.dev/articles/inp
31. How to optimize INP — https://web.dev/explore/how-to-optimize-inp
32. INP is officially a Core Web Vital (Mar 2024) — https://web.dev/blog/inp-cwv-launch

**Next.js — official documentation**

33. Metadata and OG images (App Router) — https://nextjs.org/docs/app/getting-started/metadata-and-og-images
34. `generateMetadata` API reference — https://nextjs.org/docs/app/api-reference/functions/generate-metadata
35. `ImageResponse` / `next/og` — https://nextjs.org/docs/app/api-reference/functions/image-response
36. `sitemap.ts` file convention — https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap
37. `robots.ts` file convention — https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots

**schema.org — official vocabulary**

38. `VideoGame` type — https://schema.org/VideoGame
39. `ItemList` type — https://schema.org/ItemList
40. `WebSite` type — https://schema.org/WebSite
41. Latest release (v30.0) — https://schema.org/version/latest

**Private firms & industry research (secondary — defer to Google where they conflict)**

42. Omnius — Best Programmatic SEO Examples (2026) — https://www.omnius.so/blog/best-programmatic-seo-examples
43. InvestGame / Raptive — Winning on Google Discover: gaming media (Mar 2026) — https://investgame.net/wp-content/uploads/2026/03/2026-03-10-raptive_researchbrief_googlediscovergaming_wp.pdf
44. seo-kreativ.de — Google Discover SEO: Everything You Need to Know in 2026 — https://www.seo-kreativ.de/en/blog/google-discover-seo-everything-you-need-to-know/
45. Easton Dev — Next.js Multilingual SEO (Dec 2025) — https://eastondev.com/blog/en/posts/dev/20251225-nextjs-i18n-seo/
46. Greadme — What is ItemList Schema: Complete Guide (2026) — https://www.greadme.com/blog/schemas/what-is-itemlist-schema-complete-guide
47. Search Engine Journal — Google Removes Sitelinks Search Box Documentation — https://www.searchenginejournal.com/google-removes-sitelinks-search-box-documentation/533973/
48. Passionfruit — FAQ Rich Results Deprecated: Google's May 2026 Change — https://www.getpassionfruit.com/blog/what-changed-with-google-drops-faq-rich-results-and-what-to-do-now
49. SitePoint — Core Web Vitals 2026: Fix Interaction to Next Paint — https://www.sitepoint.com/core-web-vitals-2026-fix-interaction-to-next-paint/
50. Aleyda Solís — on the FAQ deprecation & why schema still matters (LinkedIn, May 2026) — https://www.linkedin.com/posts/aleyda_google-finally-deprecated-faq-rich-results-activity-7459166916641910784-gI52
51. `web-vitals` npm package (field CWV reporting) — https://www.npmjs.com/package/web-vitals

### Appendix C — Checklist

Tick-box version of the gap analysis (Section 3) for PR tracking. Copy into the PR description for any SEO-related change.

**Phase 0 — Foundations** (shipped 2026-10-19)
- [x] Root `metadata`: title template, description, `robots`, `metadataBase`, OG/Twitter defaults
- [ ] `viewport` export (not the deprecated `metadata.viewport`) — **deliberately skipped**: Next already emits the viewport meta the app depends on, and adding `maximum-scale` would change pinch-zoom, which the zero-UI-change constraint forbids
- [x] `[lang]` hreflang cluster, symmetric + `x-default` — emitted from the **content pages** (`[lang]/home`, `[lang]/smash-list/[uuid]`), not the layout, because layout metadata is inherited by every child route
- [x] `sitemap.ts` (home per locale + public verified lists, real `lastModified`), hourly `revalidate`
- [x] `robots.ts` (allow `/`; disallow `/api/`, `/*/edit`, `/*/dashboard`, `/*/preview/`, `/*/sound-test`, `/*/smashed`, `/*/list-creation`, `/*/list-reviews/`; sitemap + host; explicit AI-agent allow block)
- [x] `favicon.ico`, `icon.svg`, `apple-icon.png` (the first two pre-existed as App Router conventions; all three are now generated from `public/logo.svg` by `local-work/art/card-plus-logo/make-app-icons.mjs`)
- [x] Global `opengraph-image.tsx` default — lives at `[lang]/home/opengraph-image.tsx`: file conventions do not inherit from a parent segment, and a root-level one was 307-redirected by the locale proxy into a 404
- [x] `sp` → `es` migration + 301 redirect (in `src/proxy.ts`, before negotiation) + `drizzle/0016` backfill + `normalizeLocale()` at the users API write sites
- [ ] `pt` vs `pt-BR` decision recorded — **still open**; ships as `pt` URLs with `og:locale pt_BR`

**Phase 1 — Per-page metadata + server-rendered content** (shipped 2026-10-19)
- [x] `smash-list/[uuid]` `generateMetadata` (title/description/OG/canonical/hreflang from `getList`, deduped via `cache()`)
- [x] `noindex` for private/unlisted/unverified; `notFound()` for missing (a bogus UUID now returns HTTP 404 instead of 200-with-empty-Deck)
- [x] Per-list `opengraph-image.tsx` via `ImageResponse` (no gradients; palette from `OG_COLORS`); thumbnails transcoded through sharp because R2 serves WebP and satori has no WebP decoder
- [x] Verified public card markup is server-rendered in the existing Deck before hydration; progress and profile readiness gate voting, with the existing reveal sequence preserved
- [x] Home server-renders the viewer's first grid batch and real `<a href>` links; hydration retains that batch, and pagination pins its viewer/seed while rejecting superseded responses
- [x] JSON-LD: `WebSite` + `Organization` (layout); `["VideoGame","WebApplication"]` + `offers` + `ItemList` + `BreadcrumbList` + `Person` (list). `SearchAction` intentionally omitted (sitelinks search box removed 2024-11-21)
- [x] `not-found.tsx` — existing loader-then-redirect page retained unchanged (zero-UI constraint)
- [ ] Rich Results Test passes; Facebook/Twitter debuggers show the per-list card — pending a production deploy

**Phase 2 — Programmatic SEO & internal linking** (deferred 2026-10-19 — every item is a DB migration, a visible UI change, or both; breadcrumbs ship as JSON-LD only)
- [ ] `slug` column + Drizzle migration + backfill (reviewed SQL)
- [ ] `/list/[slug]` route + 301 from `/smash-list/[uuid]`
- [ ] Related-lists rail (server-rendered, real anchor text, `ugc nofollow` on user links)
- [ ] Visible breadcrumb in the SEO shell + `BreadcrumbList` JSON-LD
- [ ] (Optional) creator pages with `Person` + `ItemList`; noindex when empty
- [ ] (Conditional) category pages — only after passing the 4 self-checks

**Phase 3 — Measurement & iteration**
- [ ] Search Console verified; sitemap submitted; Generative AI performance report enabled
- [ ] `web-vitals` reporting into `/api/events`; INP tracked per route
- [ ] Image-optimization decision (`unoptimized` flip vs. pre-generated variants) + LCP before/after
- [ ] Indexation-rate sampling; CTR iteration on high-impression/low-CTR lists
- [ ] Quarterly changelog + Search Status Dashboard review scheduled

---

## Changelog

| Date | Change | Impact / notes |
|------|--------|----------------|
| 2026-09-18 | Initial report authored. Researched against Google's AI-optimization guide, structured-data docs, spam policies, sitemap/URL/link docs, web.dev CWV, Next.js 16 metadata, and 2026 programmatic-SEO/Discover research (Appendix B). | Baseline. Documented current bare SEO posture; produced 4-phase blueprint + gap analysis + checklists. |
| 2026-09-18 | Accuracy pass on rich-result claims. Corrected: `WebSite`+`SearchAction` sitelinks search box (removed Nov 21 2024), `VideoGame` (no rich result unless co-typed + `offers` + rating), `ItemList` (carousel = Recipe/Course/Movie/Restaurant only). Corrected the scaled-content-abuse timeline (policy from Mar 2024; enforced via Aug 2025 / Dec 2025 / Mar 2026 / Aug 2026 updates — not a single "Mar 2026 core update"). Noted Google ignores sitemap `priority`/`changefreq`. | Prevents wasted effort on dead SERP features; keeps the programmatic-SEO story defensible. |
| 2026-10-19 | **Phase 0 + Phase 1 implemented** (crawling, indexing, per-list referencing). New: `src/lib/seo.ts`, `robots.ts`, `sitemap.ts`, per-locale + per-list `generateMetadata`, per-list and home `opengraph-image.tsx`, `apple-icon.png`, `src/components/seo/*` JSON-LD, `<noscript>` crawler shells on home and the list page. `sp`→`es` fully migrated incl. `drizzle/0016` backfill and a `proxy.ts` 301. Canonical origin fixed to `smashmaker.cards` throughout this doc (the blueprint's `smashmaker.com` never existed). Appendix A.2 rewritten for Next 16's `proxy` export; A.3 corrected (`offset`/`limit` exist; sitemap must filter `verified`). Gap rows added for recap pages (excluded, robots-blocked), locale-less duplicate routes (unreachable behind the proxy, left in place) and the AI-crawler posture (allow all incl. training). Phase 2 deferred. | Verified: sitemap lists only public+verified non-empty lists with real `lastmod`; private/unlisted/unverified lists emit `noindex` and still render; bogus UUID → 404; `/sp/home` → 301 `/es/home`; both OG images render 1200×630 flat-color PNGs; before/after headless screenshots show identical layout boxes (additions are zero-size) and list-page pixel diff within the same-server noise floor. |
| 2026-10-19 | **Dead-file cleanup** (closes gap row 20). Deleted six tracked files that could never be served or referenced: the unreachable locale-less routes `src/app/home/page.tsx` and `src/app/smash-list/[uuid]/page.tsx` (`proxy.ts` 307s both before route resolution), the iCloud duplicates `src/app/[lang]/edit/page 2.tsx` (byte-identical to `page.tsx`), `src/lib/smashLists 2.ts` (older snapshot) and `src/dictionaries/sp 2.json` (pre-`es` dictionary), plus the orphaned `src/components/SwipeCard.module.css` (no `SwipeCard.tsx` exists; `Card.tsx` imports `Card.module.css`). The locale-less defensive redirects `src/app/page.tsx` and `src/app/dashboard/page.tsx` were kept on purpose. No SEO surface was touched. | Verified invisible: the before/after curl matrix matches on every status code and redirect — `/`, `/home`, `/dashboard` and locale-less list URLs still 307 to `/en…`, `/sp/home` still 301s to `/es/home`, all four locale homes and a public list still 200, `robots.txt` and `favicon.ico` (190372 B) unchanged. Scoped `tsc --noEmit` over `src/` + `tests/` is clean and all 165 tests pass. The sitemap grew 93→94 URLs during the run because a list passed moderation in the shared DB — the hourly revalidation working, not a regression. |
| 2026-10-23 | **Brand mark replaced with the card-plus glyph** (white card, black plus, `viewBox 0 0 24 32`). `public/logo.svg`, `src/app/icon.svg`, `src/app/favicon.ico` (PNG-in-ICO 16/32/48) and `src/app/apple-icon.png` (180×180 transparent) regenerated by `local-work/art/card-plus-logo/make-app-icons.mjs`; deleted the orphaned old glyphs `public/favicon.ico` (0 B), `public/logo-normal.svg`, `public/logo-super-simplified.svg`; recap `PosterHeader` chip recoloured `BRAND.white`→`BRAND.black` so the white card reads on it. JSON-LD `logo` (`/icon.svg`) now resolves to the new mark. | Verified: 115 recap tests pass, `tsc --noEmit` clean; `/icon.svg` 255 B, `/favicon.ico` 685 B, `/apple-icon.png` 1235 B all 200; ICO decodes back to 16/32/48 PNGs showing the card on dark chrome; navbar HTML inlines the new 24×32 svg; posters 6 and 1 render the chip and ghost watermark correctly; `/logo-normal.svg` no longer serves the old glyph (proxy funnels it to the home page). |
| 2026-10-26 | **Search Console investigation**: inspected all 124 live sitemap URLs and all 26 supplied crawled-not-indexed examples, reviewed SEO history, and reproduced blocked public content requests with Google's smartphone renderer on an affected deck, another deck and home. Saved the [audit and screenshots](SEO-INDEXING-AUDIT-2026-10-26.md); reopened rows 4, 9 and 10 and corrected the `<noscript>` claim. | Documentation only. All sitemap URLs return 200 with self-canonicals and no `noindex`; 23/26 example crawl dates predate the October 19 implementation and five examples are assets. Current rendering is nevertheless broken because `/api/` is blocked. Other category examples and Google-selected canonicals remain needed for exact attribution. |
| 2026-10-26 | **Rendering-access repair, first stage:** allow the catalog/deck API resources for the wildcard and named crawler groups while keeping other APIs blocked; exclude resource responses from indexing/shared caches; remove profile loading from public deck loading and keep unauthenticated swipe controls disabled. | Verified locally against the development database: 31 crawler/header cases, TypeScript, targeted lint and production build pass. Production Google rendering verification remains pending deployment. |
| 2026-10-26 | **Server rendering and canonical alignment:** seed the existing homepage grid and verified public decks, reject stale client responses, preserve returning progress and profile-gated voting, consolidate deck canonicals/OG/JSON-LD/sitemap identity to English, remove the false authored-language declaration, shorten root/bare-locale redirects, and record a fixed significant sitemap revision. | All 560 tests, production build and targeted lint/type checks pass against the development database. All 94 development sitemap URLs pass the local production audit; seeded API pagination matches the HTML and has no duplicates; private/unlisted/unverified fixtures retain exclusion and never bootstrap cards. Desktop/mobile comparisons preserve the existing layout, with matching homepage geometry and no production browser errors. Google production tests and representative indexing requests remain required after deployment. |
| 2026-10-26 | **Server personalization (`88c122f`):** verify a Firebase session cookie before the first feed query, remove hydration/profile-triggered feed replacement, and pin pagination to the server viewer/seed. Keep localized homepage canonicals and public crawlable anchors. | All 581 tests, targeted lint, TypeScript and production build pass on the development database. All four localized homepages return private/no-store responses with 20 ordinary links and matching seeded API pagination. A real restored guest is recognized in server HTML and retains all 20 cards through hydration; live scrolling appends to 40 unique cards with no console errors. Desktop/mobile fixture geometry is unchanged. Secure cookie flags, same-origin protection and invalid-cookie public fallback pass the local production audit. Production deployment remains pending. |
| _next_ | _(append a row per SEO change: what, when, observed impact)_ | |
