# Search Console indexing investigation — 2026-10-26

## Finding

The strongest confirmed defect is that **Google can crawl the HTML pages but cannot fetch their main content**. Production `robots.txt` blocks `/api/`, while both the home feed and every playable deck load their content from `/api/smash-lists` in the browser. Google's own smartphone renderer explicitly reported this block on **Brand Mascots**, an affected URL in the supplied Search Console export, as well as a second deck and the English homepage.

This is a credible explanation for current rendering and indexing problems. It does **not** establish Google's private reason for every exclusion: the 77 discovered URLs, four duplicates and four 404 examples have not been supplied, and most of the supplied crawl dates predate the latest SEO work.

This investigation changes documentation only. No application code, UI, database, robots rules or production deployment was changed.

**Implementation follow-up (2026-10-26):** the subsequent rendering repair is documented in [SEO.md](SEO.md). This report preserves the original production observations; it is not a claim that the repair is already deployed or that Google has indexed the affected pages.

## Inputs and scope

- Summary export: `smashmaker/Chart.csv`, `Critical issues.csv`, `Metadata.csv`, `Non-critical issues.csv` supplied by the owner. Latest chart observation: **2026-10-23**, with **6 indexed and 116 not indexed** URLs. The filter is **All known pages**, not just sitemap URLs.
- Detailed export: `smashmaker-2/Chart.csv`, `Metadata.csv`, `Table.csv`. Issue: **Crawled - currently not indexed**. All **26** example URLs were inspected. The chart ends October 23, while one example has a last-crawl date of October 24; preserve that difference rather than treating every field as one synchronized snapshot.
- Live audit: every one of the **124 sitemap URLs**, supplementary redirect/locale/error/parameter checks, public catalog and deck endpoints, and three Google Rich Results Test smartphone renders.
- Source/history inspection at repository HEAD `7c5456e`. Commit `3c4f1bd`, dated **2026-10-19 20:04 +02:00**, introduced the SEO implementation and `robots.txt`. The exact production deployment time was not independently verified.
- No authenticated Search Console access, Google-selected canonicals, crawl-statistics history, manual-actions report, or verified Googlebot server logs were available.

## 1. Confirmed: the content API is blocked during Google rendering

The request chain is:

1. The HTML page returns 200 with a unique title, canonical and structured data.
2. [`Deck.tsx`](../src/components/Deck.tsx#L117) waits for client authentication initialization before calling `loadFromList()`.
3. [`useDeck.ts`](../src/hooks/useDeck.ts#L135) fetches `/api/smash-lists/{id}`.
4. [`robots.ts`](../src/app/robots.ts#L7) emits `Disallow: /api/` for the wildcard crawler group. Google cannot retrieve the deck data.

The home feed has the same dependency on `/api/smash-lists?scope=random-public&seed=…&offset=0`.

### Direct Google evidence

| Tested URL | Google result | Resource failure |
|---|---|---|
| [Brand Mascots](https://smashmaker.cards/en/smash-list/6fae1a4b-df24-45ab-9704-16ceca87c0ad), listed in the owner's export with last crawl October 24 | HTML crawled successfully, 200; one valid breadcrumb item | `/api/smash-lists/6fae1a4b-df24-45ab-9704-16ceca87c0ad`: **Googlebot blocked by robots.txt** |
| [Pvz Fusion Bosses](https://smashmaker.cards/en/smash-list/0359547a-1f97-4022-8846-5b81b5b662d0) | HTML crawled successfully, 200; one valid breadcrumb item | Its deck API request is blocked; Google's screenshot shows **0/0** and an empty/error deck |
| [English home](https://smashmaker.cards/en/home) | HTML crawled successfully, 200 | The random-public catalog request is blocked |

Google also reported blocked analytics, guest-profile and avatar requests. Analytics is unnecessary for indexing; public content must not depend on completing profile requests. These observations are **not** a recommendation to unblock all user endpoints.

Saved evidence:

![Google reports the affected Brand Mascots deck API blocked by robots.txt](seo-indexing-2026-10-26/google-blocked-resources.jpg)

![Google renders an empty Pvz Fusion Bosses deck with zero cards](seo-indexing-2026-10-26/google-rendered-deck.jpg)

Test result links, which may expire: [Brand Mascots](https://search.google.com/test/rich-results/result?id=A0cQTiB4-FPrB4aVuqrMVQ), [Pvz Fusion Bosses](https://search.google.com/test/rich-results/result?id=ExTJbcleiSiImebaPtYK9A), [English home](https://search.google.com/test/rich-results/result?id=00TEthyr3AvSBBbUaytOSw).

A curl request with a Googlebot user-agent does not reproduce Google's robots enforcement. The actual Google render above supplies that missing evidence. A green breadcrumb result confirms markup eligibility, not that Google saw the cards or indexed the page. Google's [JavaScript SEO guide](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) explains the separate crawl/render/index stages and blocked-resource limitation.

## 2. Confirmed: the server response contains very little deck content

Across all **120** sitemap deck pages:

- After removing scripts, styles, SVGs and `<noscript>`, every initial HTML body has the **same text**: navigation, action buttons and zeroed counters.
- No page has a normal body `<h1>` before hydration. This alone is not an indexing prohibition; it demonstrates that the list heading is confined to the fallback.
- The `<noscript>` block contains only the deck title, author and card count. None of these 120 pages includes an additional authored description there.
- All 120 meta descriptions use the same sentence template with a different title/count/author.
- Structured `ItemList` entries contain positions but no card names. Structured data therefore does not supply the missing roster.

The real content exists: an unauthenticated request to the sample Pvz deck API returned 13 cards, including **Abyssal Gargantuar**. The HTML page never supplies those cards as initial deck data; it passes only `initialListId` to the client component.

`<noscript>` helps a browser with scripting disabled. It is not a reliable replacement for normal server-rendered content in Google's JavaScript-enabled renderer. The Google screenshot demonstrates that it does not rescue the broken playable deck. The earlier claim in [SEO.md](SEO.md) that this shell removes Google's rendering dependency was too strong.

Even after correcting robots access, Google will usually see only the first cards unless more of the roster is present in ordinary HTML. More metadata alone will not resolve that content limitation. Google's [technical requirements](https://developers.google.com/search/docs/essentials/technical) require indexable content as well as an accessible, working page; meeting those requirements still does not guarantee indexing.

## 3. The detailed export separates old observations from current failures

The 26 examples comprise:

| URL kind | Count | Current finding |
|---|---:|---|
| Deck HTML pages | 20 | All return 200, have a self-canonical, and contain no `noindex`. Nineteen exact English URLs are in the sitemap; the Spanish variant's English counterpart is in it. |
| Spanish homepage | 1 | 200, correct self-canonical and index permission; same client-feed architecture as the tested English homepage. |
| JavaScript chunk URLs | 4 | Three old chunk URLs now return 404; one returns JavaScript with 200. These are resources, not missing deck landing pages. |
| Favicon URL | 1 | Returns an icon with 200. This is not an HTML landing page to optimize for standalone indexing. |

**23 of 26** last-crawl dates predate October 19. Within the **21 actual HTML pages**, **18** predate that date. Examples include **Rap Blockbusters and Night Drives** (May 16), **Dead Cells Biomes** (June 11), and **League of Legends Popular Skins** (September 2).

Before commit `3c4f1bd`, deck routes had no list-specific metadata or canonical and returned only the client deck shell. That older version can explain much of the historical non-indexing. It cannot explain away the current robots defect: the new Google test reproduces that defect on Brand Mascots, whose supplied last-crawl date is October 24.

The three currently missing old JavaScript URLs belong to this crawled-not-indexed export. They must **not** be assumed to be the same URLs as the separate four-entry “Not found (404)” category. Current pages reference newer fingerprinted bundles, and the Google tests loaded their first-party scripts. Do not block `/_next/static/` or remove required resources to make the report look cleaner.

The source chart contains only one populated indexed/not-indexed observation. It does not establish a loss from a previous indexed count. The six daily impression observations are also too little evidence to attribute a traffic trend to one change.

## 4. Crawl discovery and language variants add weaker signals

### Internal links

The initial English homepage contains **40 deck links inside `<noscript>`** and **zero deck links outside it**. All 40 point to current sitemap decks. The other **80** sitemap decks are absent from this directory. Deck pages link back to home and account/editor actions, without links to other decks.

The interactive home feed emits real anchors when its API succeeds, but Google's test cannot load that API. The sitemap enables discovery; it does not replace a working internal link graph or guarantee crawling. This is a plausible contributor to the **77 discovered URLs**, not proof that those exact URLs are orphaned. Google's [link guidance](https://developers.google.com/search/docs/crawling-indexing/links-crawlable) recommends crawlable anchors and at least one internal link to each important page.

### Canonical language strategy

Each deck advertises four locale variants through hreflang, and each variant self-canonicalizes. The sampled English, French, Spanish and Portuguese variants all return 200 while retaining the same deck title and authored content. The sitemap suggests only the English variant.

Thus 120 decks advertise **480 potential deck URLs**, plus four homepages. This is not 480 distinct decks and does not mean all 480 are known to Google. Google's [canonicalization documentation](https://developers.google.com/search/docs/crawling-indexing/canonicalization) treats versions with translated boilerplate but unchanged main content as duplicates. Hreflang does not make that main content unique or require separate indexing.

The current configuration creates competing preferences for equivalent deck content. Choose a consistent canonical strategy for each untranslated deck and retain suitable language alternates. Do not mechanically canonicalize genuinely translated content to English. This is a secondary consolidation issue; it does not prove which four URLs are in “Duplicate without user-selected canonical.” Missing canonicals from older crawls or other URL shapes remain possible.

### Sitemap modification dates

**97 of 120** deck sitemap `lastmod` values predate October 19 because the sitemap uses only the list row's `updatedAt`. Significant template/structured-data changes are not reflected in those timestamps. That may reduce the freshness signal for older pages, although it neither prevents crawling nor proves why they were not revisited. A future fix should represent genuine significant page changes, not reset every URL's date on every deployment. See Google's [sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

## 5. Interpretation of the other report categories

| Category | Count | Assessment |
|---|---:|---|
| Page with redirect | 5 | Usually expected for aliases. Live `/`, `/en`, `/home`, `/sp/home`, HTTP, www and trailing-slash variants redirect. Exact five examples remain unavailable. |
| Not found (404) | 4 | No 404 was found among today's 124 sitemap URLs. Missing decks or obsolete paths are possible; inspect the four actual examples before deciding whether a repair is required. |
| Duplicate without user-selected canonical | 4 | Current sitemap pages all have canonicals. Old crawl data and language/URL variants are plausible causes; Google's selected canonical for each example is needed. |
| Discovered – currently not indexed | 77 | Google's crawl scheduling decision, not evidence that 77 pages currently return errors. Weak rendered links and duplicate variants are plausible contributors. Historical crawl capacity/demand cannot be established without Crawl Stats and logs. |
| Crawled – currently not indexed | 26 | Detailed evidence combines 21 HTML pages with five resources, mostly old crawls, plus a confirmed current content-rendering defect. |

These are exclusion reasons, not a list of 116 equally actionable bugs. “Not Started” describes validation workflow, not an indexing switch. Google's [Page Indexing report documentation](https://support.google.com/webmasters/answer/7440203) explains these states. The screenshot alone is not evidence of a penalty or manual action.

### Live redirect checks

| Requested URL | Response | Destination |
|---|---:|---|
| `https://smashmaker.cards/` | 307 | `/en/` |
| `/en/` | 308 | `/en` |
| `/en` | 307 | `/en/home` |
| `/home` | 307 | `/en/home` |
| `/sp/home` | 301 | `/es/home` |
| `http://smashmaker.cards/en/home` | 308 | HTTPS equivalent |
| `https://www.smashmaker.cards/en/home` | 307 | Non-www equivalent |
| `/en/home/` | 308 | `/en/home` |

The root has three redirects before the final 200. Shortening this and using permanent redirects for permanent aliases would clarify signals, but this is lower priority than restoring content rendering. The locale negotiation behavior must be preserved deliberately.

## 6. Checks that passed, and their limits

- **124/124** sitemap URLs returned 200: four localized homes and 120 English decks.
- Every sitemap URL had exactly one expected self-canonical, five hreflang entries, and no `noindex` in HTML or `X-Robots-Tag` headers.
- No duplicate page titles across the sitemap set. This does not mean the body content is sufficiently distinct.
- Public catalog returned 120 decks matching the sitemap's deck IDs.
- A synthetic missing deck and a production preview URL correctly returned 404.
- A tracking-parameter URL canonicalized to its clean deck URL.
- Basic Googlebot user-agent checks returned the same content/metadata without a challenge. Only Google's actual renderer test verifies the resource block.
- Single-pass time to first byte across the sitemap audit: median **0.411 s**, 95th percentile **0.781 s**, maximum **0.868 s**, with concurrency capped at three. This is not historical Googlebot latency or Core Web Vitals and cannot rule out earlier outages or overload.
- Google's tests recognized valid breadcrumbs on both decks. Structured-data success does not establish indexing success.

## 7. Recommended implementation order and acceptance criteria

1. **Restore public content access for rendering.** Prefer ordinary server-rendered initial content for the public feed/deck, with client interactivity layered over it. The smallest immediate robots mitigation is a narrowly scoped allow rule for the public catalog/deck resource path, while retaining other API restrictions and existing authorization checks. Public content should not wait for a guest profile to be created. Test before and after with Google's renderer; the deck resource must load and the deck must show cards. An API response can remain excluded from standalone indexing with an appropriate response directive if needed. Robots rules are not access control.
2. **Make genuine deck content available in normal HTML.** Reuse existing content and presentation rather than adding an unrelated SEO panel. Serve deck identity and useful card names/images without a successful browser API fetch or WebGL. The current investigation does not authorize a visual redesign. Any visible additions require a separate UI request. `<noscript>`, JSON-LD and generated description templates are insufficient as the sole content strategy.
3. **Restore crawlable internal paths to the catalog.** Server-render an initial set of real deck links using the existing grid, then provide a crawlable path through the remaining catalog. Verify each intended canonical page has an incoming link, rather than relying only on infinite scrolling or the sitemap.
4. **Align canonical, hreflang and sitemap preferences for untranslated decks.** Confirm Google's selected canonical on the supplied Spanish variant and the four duplicate examples before choosing a migration. This can often be a metadata-only adjustment.
5. **Revisit accurate `lastmod` and moderation churn.** Significant template changes should be reflected honestly. Separately, [`updateCard()`](../src/lib/smashLists.ts#L605) resets public lists to `not_checked`, which adds `noindex` and removes them from the sitemap until revalidation. This is a real architectural risk, already recorded as gap 22; it is not the observed cause for today's 120 indexable decks.
6. **Verify through Search Console after deployment.** On a few representative affected canonical URLs, compare indexed versus live inspection, inspect loaded resources/rendered HTML, and request indexing after the fix. Confirm sitemap processing and examine Crawl Stats host availability. Re-evaluate coverage after recrawling rather than repeatedly resubmitting every URL. Google determines timing and eligibility; no indexing date can be guaranteed.

Remaining owner-provided evidence: the example tables for the 77 discovered URLs, four duplicates and four 404s, plus URL Inspection's Google-selected/user-declared canonicals and Crawl Stats. These would resolve the remaining URL-specific uncertainty without speculative changes.

## Detailed HTML examples from the supplied export

Every HTML example below returns 200 with a self-canonical and no `noindex` on the audit date. Crawl dates come from Search Console, not the live requests.

| Deck/page | Locale | Last crawled | Exact URL in current sitemap |
|---|---|---|---|
| [Brand Mascots](https://smashmaker.cards/en/smash-list/6fae1a4b-df24-45ab-9704-16ceca87c0ad) | en | 2026-10-24 | Yes |
| [Homepage](https://smashmaker.cards/es/home) | es | 2026-10-23 | Yes |
| [Ultimate Smash or Pass](https://smashmaker.cards/es/smash-list/4fcd8b2f-37bf-4565-bc9c-619c2f02b545) | es | 2026-10-22 | No; English counterpart is included |
| [League of Legends Popular Skins](https://smashmaker.cards/en/smash-list/623c6401-7254-4909-939b-b4bf2d0258a8) | en | 2026-09-02 | Yes |
| [Guitar Gods and Arena Monsters](https://smashmaker.cards/en/smash-list/38d0b75e-6eff-4fec-b418-d6a346f7d0eb) | en | 2026-08-25 | Yes |
| [Pvz Fusion Odyssey Zombies](https://smashmaker.cards/en/smash-list/4a156dd8-327f-4c6b-b33c-b7ee8464d3a1) | en | 2026-08-24 | Yes |
| [Hollow Knight Biomes](https://smashmaker.cards/en/smash-list/ad153baa-e026-404c-bc1f-1e93e7dd1c95) | en | 2026-08-24 | Yes |
| [Dofus Boss Dungeons Lvl 50 99](https://smashmaker.cards/en/smash-list/76faa5a9-473d-4912-a0d4-2ace74a8b648) | en | 2026-08-24 | Yes |
| [Culinary Weirdest Specialities](https://smashmaker.cards/en/smash-list/703600e2-40a9-4d83-ac6b-7e04837a4a86) | en | 2026-08-24 | Yes |
| [Miss USA 2021](https://smashmaker.cards/en/smash-list/503e1311-3758-4c49-bebe-b57ebf76f198) | en | 2026-08-24 | Yes |
| [Miss France 2021](https://smashmaker.cards/en/smash-list/4bc18f51-012f-4ccf-8ea0-7297c997496d) | en | 2026-08-23 | Yes |
| [thomas smash or pass](https://smashmaker.cards/en/smash-list/4ec66e5c-479d-4b47-ba87-90bd53cf0ff4) | en | 2026-08-22 | Yes |
| [Dead Cells Bosses](https://smashmaker.cards/en/smash-list/9b7bd265-088e-4731-97a3-f03b15de30ba) | en | 2026-08-09 | Yes |
| [Pvz Fusion Base Plants](https://smashmaker.cards/en/smash-list/497ed0b2-2c28-4017-b3b0-f2d52373ea75) | en | 2026-08-08 | Yes |
| [Miss USA 2024](https://smashmaker.cards/en/smash-list/265492cd-b7ea-47a6-9e3f-03b6b04cfb2e) | en | 2026-07-30 | Yes |
| [Dofus Boss Dungeons Lvl 1 49](https://smashmaker.cards/en/smash-list/70033101-ee5a-48ac-9caf-79d82a1f4765) | en | 2026-07-25 | Yes |
| [Pvz Fusion Odyssey Fusions](https://smashmaker.cards/en/smash-list/249768e4-f1b5-447f-94e4-4818c755b1f9) | en | 2026-07-16 | Yes |
| [League of Legends Temporary Game Modes](https://smashmaker.cards/en/smash-list/43805d46-8b60-488f-b3cf-93247b0e18fc) | en | 2026-07-16 | Yes |
| [Best USA Pastries](https://smashmaker.cards/en/smash-list/86280385-8e7f-4495-8e5b-d82ec10791f7) | en | 2026-07-01 | Yes |
| [Dead Cells Biomes](https://smashmaker.cards/en/smash-list/be4715b2-54d0-40ac-8b0e-c81044a4e203) | en | 2026-06-11 | Yes |
| [Rap Blockbusters and Night Drives](https://smashmaker.cards/en/smash-list/ba5f814b-14f5-4628-80d1-1b0b1e88cf7e) | en | 2026-05-16 | Yes |
