# SEO Strategy and Implementation

<cite>
**Referenced Files in This Document**
- [SEO.md](file://docs/SEO.md)
- [layout.tsx](file://src/app/layout.tsx)
- [layout.tsx (localized)](file://src/app/[lang]/layout.tsx)
- [smash-list page](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [i18n-config.ts](file://src/i18n-config.ts)
- [next.config.ts](file://next.config.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)
10. [Appendices](#appendices)

## Introduction
This document consolidates the current state of SEO for the application and provides a phased, code-mapped implementation plan to make every public list crawlable, indexable, and shareable with rich previews. It focuses on metadata, structured data, multilingual hreflang, sitemaps, robots, dynamic OG images, and performance considerations aligned with 2026 best practices.

## Project Structure
The app uses Next.js App Router with locale-based routing under src/app/[lang]. The root layout defines global metadata; localized layouts wrap providers and navigation. Public list pages are currently minimal shells that render a client-side Deck component. A comprehensive SEO blueprint exists in docs/SEO.md, detailing gaps and phased fixes.

```mermaid
graph TB
A["Root Layout<br/>src/app/layout.tsx"] --> B["Localized Layout<br/>src/app/[lang]/layout.tsx"]
B --> C["Home Page<br/>src/app/[lang]/home/page.tsx"]
B --> D["Smash List Page<br/>src/app/[lang]/smash-list/[uuid]/page.tsx"]
D --> E["Deck Client<br/>components/Deck.tsx"]
D --> F["List Data<br/>src/lib/smashLists.ts"]
```

**Diagram sources**
- [layout.tsx:16-20](file://src/app/layout.tsx#L16-L20)
- [layout.tsx (localized):18-43](file://src/app/[lang]/layout.tsx#L18-L43)
- [smash-list page:3-11](file://src/app/[lang]/smash-list/[uuid]/page.tsx#L3-L11)
- [smashLists.ts:210-237](file://src/lib/smashLists.ts#L210-L237)

**Section sources**
- [layout.tsx:16-20](file://src/app/layout.tsx#L16-L20)
- [layout.tsx (localized):18-43](file://src/app/[lang]/layout.tsx#L18-L43)
- [smash-list page:3-11](file://src/app/[lang]/smash-list/[uuid]/page.tsx#L3-L11)

## Core Components
- Root metadata: Currently a static title and description in the root layout. Needs expansion with viewport, robots, Open Graph defaults, icons, and canonical configuration.
- Localized layout: Provides language context and providers but lacks generateMetadata for hreflang alternates and per-locale canonical URLs.
- Smash-list page: Minimal shell without metadata or server-rendered content; needs generateMetadata, JSON-LD, and a crawlable shell.
- Data layer: smashLists.ts exposes getList and getPublicListPreviews used by routes and sitemaps.

Key gaps identified in the SEO blueprint include missing sitemap, robots, favicon/icons, dynamic OG images, JSON-LD, hreflang, and server-rendered content for crawlers.

**Section sources**
- [layout.tsx:16-20](file://src/app/layout.tsx#L16-L20)
- [layout.tsx (localized):18-43](file://src/app/[lang]/layout.tsx#L18-L43)
- [smash-list page:3-11](file://src/app/[lang]/smash-list/[uuid]/page.tsx#L3-L11)
- [smashLists.ts:195-237](file://src/lib/smashLists.ts#L195-L237)

## Architecture Overview
The SEO architecture centers around Next.js metadata conventions and structured data:
- Root layout sets site-wide defaults.
- Localized layout adds hreflang alternates and per-locale canonicals.
- Per-list pages implement generateMetadata, dynamic OG images, JSON-LD, and a noscript shell for crawlers.
- Sitemap and robots guide indexing and discovery.
- Data functions from smashLists.ts feed metadata and images.

```mermaid
sequenceDiagram
participant Bot as "Search/Social Bot"
participant Route as "Next.js Route"
participant Meta as "generateMetadata"
participant Data as "getList / getPublicListPreviews"
participant OG as "ImageResponse"
participant HTML as "Page HTML + JSON-LD"
Bot->>Route : Request /{lang}/smash-list/{uuid}
Route->>Meta : generateMetadata(params)
Meta->>Data : getList(uuid)
Data-->>Meta : PublicSmashList
Meta-->>Route : Metadata (title, description, canonical, alternates, robots)
Route->>OG : Render dynamic OG image (optional)
Route-->>Bot : HTML with <head> metadata + JSON-LD
```

**Diagram sources**
- [smash-list page:3-11](file://src/app/[lang]/smash-list/[uuid]/page.tsx#L3-L11)
- [smashLists.ts:210-237](file://src/lib/smashLists.ts#L210-L237)
- [SEO.md:586-698](file://docs/SEO.md#L586-L698)

## Detailed Component Analysis

### Root Layout Metadata
Current state: Static title and description only. Target state includes template titles, default title/description, robots directives, Open Graph defaults, viewport export, and icons.

Implementation guidance:
- Add metadataBase, title templates, robots with googleBot settings, Open Graph defaults, and viewport export.
- Ensure NEXT_PUBLIC_SITE_URL is set for canonical and relative URL resolution.

**Section sources**
- [layout.tsx:16-20](file://src/app/layout.tsx#L16-L20)
- [SEO.md:252-357](file://docs/SEO.md#L252-L357)

### Localized Layout and Hreflang
Current state: No generateMetadata; no hreflang alternates; no per-locale canonicals.

Target state:
- Implement generateMetadata in the localized layout to emit symmetric alternates.languages across all locales plus x-default.
- Set per-locale canonical URLs and Open Graph locale mapping.

Locale code fix:
- Replace invalid 'sp' with 'es' and add redirects for legacy /sp/* paths.

**Section sources**
- [layout.tsx (localized):18-43](file://src/app/[lang]/layout.tsx#L18-L43)
- [i18n-config.ts:1-7](file://src/i18n-config.ts#L1-L7)
- [SEO.md:358-421](file://docs/SEO.md#L358-L421)
- [SEO.md:549-570](file://docs/SEO.md#L549-L570)

### Robots and Sitemap
Missing files: robots.ts and sitemap.ts.

Robots strategy:
- Allow public content; disallow API, edit, dashboard, preview, sound-test, and personal results.
- Point to sitemap and set host.

Sitemap strategy:
- Emit static home routes per locale.
- Emit dynamic verified public lists via getPublicListPreviews.
- Use accurate lastModified where possible.

**Section sources**
- [SEO.md:423-500](file://docs/SEO.md#L423-L500)

### Per-List Metadata and Server-Rendered Shell
Current state: Page renders only the Deck client component; no metadata or structured data.

Target state:
- Implement generateMetadata per list using getList(uuid).
- Set title, description, canonical, alternates.languages, robots (noindex for private/unlisted), Open Graph, and Twitter cards.
- Add a noscript shell so crawlers see list name, creator, and card count even before hydration.
- Inject JSON-LD structured data (VideoGame/WebApplication co-type, ItemList, BreadcrumbList, Person).

Dynamic OG image:
- Create per-route opengraph-image.tsx to render list-specific previews with thumbnail, title, creator, and card count.

**Section sources**
- [smash-list page:3-11](file://src/app/[lang]/smash-list/[uuid]/page.tsx#L3-L11)
- [smashLists.ts:210-237](file://src/lib/smashLists.ts#L210-L237)
- [SEO.md:586-785](file://docs/SEO.md#L586-L785)

### Home Page Crawlability
Current state: Client-only rendering hides content from crawlers.

Target state:
- Split into a server component that fetches getRandomPublicListPreviews and renders a crawlable grid and hero.
- Keep interactive search/scroll logic in a child client component.

**Section sources**
- [SEO.md:786-800](file://docs/SEO.md#L786-L800)

### Structured Data (JSON-LD)
Types to implement:
- WebSite and Organization at root for site identity and knowledge panel signals.
- Per-list VideoGame/WebApplication co-type with offers.price=0 and aggregateRating when compliant.
- ItemList for cards and BreadcrumbList for navigation structure.
- Person for creator attribution.

Notes:
- Skip FAQPage (deprecated) and SearchAction (removed feature).
- Focus on types that earn rich results or improve machine comprehension.

**Section sources**
- [SEO.md:857-994](file://docs/SEO.md#L857-L994)

### Multilingual Strategy
- Fix locale codes: replace 'sp' with 'es'.
- Decide pt vs pt-BR based on audience.
- Ensure symmetric hreflang alternates across all locales and x-default.
- Include per-locale URLs in sitemap.

**Section sources**
- [i18n-config.ts:1-7](file://src/i18n-config.ts#L1-L7)
- [SEO.md:160-177](file://docs/SEO.md#L160-L177)
- [SEO.md:549-570](file://docs/SEO.md#L549-L570)

### Image Optimization and Core Web Vitals
Current config disables Next.js image optimization.

Recommendations:
- Evaluate enabling image optimization or pre-generating responsive variants in the pipeline.
- Monitor LCP impact; ensure thumbnails meet Discover requirements (≥1200px wide).
- Keep CLS low by reserving space and avoiding layout shifts.

**Section sources**
- [next.config.ts:9-25](file://next.config.ts#L9-L25)
- [SEO.md:70-89](file://docs/SEO.md#L70-L89)
- [SEO.md:144-158](file://docs/SEO.md#L144-L158)

## Dependency Analysis
The SEO flow depends on route-level metadata generation and data retrieval:

```mermaid
flowchart TD
Start(["Request"]) --> Route["Route Handler"]
Route --> Meta["generateMetadata"]
Meta --> Data["getList / getPublicListPreviews"]
Data --> DB["Database Repositories"]
Meta --> OG["Dynamic OG Image"]
Route --> HTML["HTML + JSON-LD"]
HTML --> Index["Indexing & Rich Results"]
```

**Diagram sources**
- [smash-list page:3-11](file://src/app/[lang]/smash-list/[uuid]/page.tsx#L3-L11)
- [smashLists.ts:195-237](file://src/lib/smashLists.ts#L195-L237)
- [SEO.md:586-785](file://docs/SEO.md#L586-L785)

**Section sources**
- [smashLists.ts:195-237](file://src/lib/smashLists.ts#L195-L237)
- [SEO.md:586-785](file://docs/SEO.md#L586-L785)

## Performance Considerations
- INP risk due to heavy WebGL interactions; debounce tilt handlers and measure per-route.
- LCP risk from unoptimized images; consider enabling Next.js image optimization or pre-generated variants.
- CLS risk is low if dimensions are reserved; maintain fixed-viewport patterns.
- Use React cache() to deduplicate data fetching between metadata and page components.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and checks:
- Verify robots.txt serves expected rules and points to sitemap.
- Validate sitemap lists home per locale and verified public lists.
- Confirm hreflang alternates are symmetric and include x-default.
- Test OG images with Facebook Sharing Debugger and Twitter Card Validator.
- Ensure favicon and icons are present and resolve correctly.
- Redirect legacy /sp/* to /es/* with 301.

**Section sources**
- [SEO.md:571-579](file://docs/SEO.md#L571-L579)

## Conclusion
The application has a solid foundation for programmatic SEO through UGC-driven list pages. Implementing the phased plan—root metadata, localized hreflang, robots/sitemap, per-list metadata and dynamic OG images, JSON-LD, and server-rendered shells—will unlock indexation, social sharing, and rich results while maintaining performance and accessibility.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Phase Checklist Summary
- Foundations: root metadata, viewport, robots, sitemap, icons, locale fix.
- Per-page: generateMetadata, dynamic OG, JSON-LD, server-rendered shell.
- Advanced: slug-based URLs, internal linking, image optimization, Search Console verification, CWV monitoring.

**Section sources**
- [SEO.md:217-240](file://docs/SEO.md#L217-L240)
- [SEO.md:244-580](file://docs/SEO.md#L244-L580)
- [SEO.md:582-800](file://docs/SEO.md#L582-L800)