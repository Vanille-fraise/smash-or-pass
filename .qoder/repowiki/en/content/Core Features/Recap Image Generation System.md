# Recap Image Generation System

<cite>
**Referenced Files in This Document**
- [page.tsx](file://src/app/[lang]/preview/recap/page.tsx)
- [route.ts](file://src/app/api/preview/recap/route.ts)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [Card.tsx](file://src/components/Card.tsx)
- [Card.module.css](file://src/components/Card.module.css)
- [renderRecapImage.ts](file://src/lib/recap/renderRecapImage.ts)
- [exampleData.ts](file://src/lib/recap/exampleData.ts)
- [types.ts](file://src/lib/recap/types.ts)
- [brand.ts](file://src/lib/recap/brand.ts)
- [imageUtils.ts](file://src/lib/recap/imageUtils.ts)
- [loadFonts.ts](file://src/lib/recap/loadFonts.ts)
- [tokens.ts](file://src/lib/card/tokens.ts)
</cite>

## Update Summary
**Changes Made**
- Updated Critical Rendering Fix section to document the flex-col layout collapse issue resolution
- Added new Card Sizing Architecture section explaining the w-full class implementation
- Enhanced troubleshooting guide with specific guidance for card rendering issues
- Updated dependency analysis to include Card component sizing dependencies

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Critical Rendering Fix](#critical-rendering-fix)
6. [Card Sizing Architecture](#card-sizing-architecture)
7. [Centralized Token System](#centralized-token-system)
8. [Detailed Component Analysis](#detailed-component-analysis)
9. [Dependency Analysis](#dependency-analysis)
10. [Performance Considerations](#performance-considerations)
11. [Troubleshooting Guide](#troubleshooting-guide)
12. [Conclusion](#conclusion)

## Introduction
This document explains the Recap Image Generation System used by the project to produce 1080×1080 recap images for card lists. The system is currently exposed as a development-only preview pipeline: a Next.js page opens a gallery, each thumbnail requests a server-side PNG from an API route, and that route builds example data, loads fonts and assets, then renders one of several recap designs into an image response.

The design contract is intentionally decoupled from how data is produced: all designs consume a shared `RecapData` type, so the same rendering logic can later be wired to real review data without changing the design implementations. **Updated**: The system now derives critical visual properties from a centralized token system, ensuring perfect consistency between DOM cards and server-rendered recap posters. **Critical Fix Applied**: A critical rendering issue was resolved where flex-col layout caused cards to collapse to 0x0 pixels; the fix added w-full class to ensure proper card sizing and artwork display.

## Project Structure
The recap image generation feature spans client pages, a Node runtime API route, and a small library of server-side utilities:

- Client preview gallery: `/[lang]/preview/recap/page.tsx`
- Server image renderer: `/api/preview/recap/route.ts`
- Shared recap library:
  - Data contract and allowed IDs/sizes: `lib/recap/types.ts`
  - Brand constants and geometry: `lib/recap/brand.ts`
  - Example deck builder: `lib/recap/exampleData.ts`
  - Font loader: `lib/recap/loadFonts.ts`
  - Image normalization and caching: `lib/recap/imageUtils.ts`
  - Render entry point: `lib/recap/renderRecapImage.ts`
- Centralized visual tokens: `lib/card/tokens.ts`
- In-app recap UI (not image generation): `components/DeckRecap.tsx`
- Card component with sizing fixes: `components/Card.tsx` and `components/Card.module.css`

```mermaid
graph TB
Gallery["Client Gallery<br/>preview/recap/page.tsx"] --> ApiRoute["Preview API Route<br/>api/preview/recap/route.ts"]
ApiRoute --> Renderer["Render Entry Point<br/>lib/recap/renderRecapImage.ts"]
Renderer --> Fonts["Font Loader<br/>lib/recap/loadFonts.ts"]
Renderer --> Brand["Brand Constants<br/>lib/recap/brand.ts"]
Brand --> Tokens["Centralized Tokens<br/>lib/card/tokens.ts"]
Renderer --> Utils["Image Utilities<br/>lib/recap/imageUtils.ts"]
ApiRoute --> ExampleData["Example Deck Builder<br/>lib/recap/exampleData.ts"]
ExampleData --> Types["Types & Validators<br/>lib/recap/types.ts"]
Renderer --> Types
Gallery --> Types
DeckRecap["DeckRecap Component<br/>components/DeckRecap.tsx"] --> CardComponent["Card Component<br/>components/Card.tsx"]
CardComponent --> CardCSS["Card Styles<br/>components/Card.module.css"]
```

**Diagram sources**
- [page.tsx:1-411](file://src/app/[lang]/preview/recap/page.tsx#L1-L411)
- [route.ts:1-37](file://src/app/api/preview/recap/route.ts#L1-L37)
- [renderRecapImage.ts:1-24](file://src/lib/recap/renderRecapImage.ts#L1-L24)
- [loadFonts.ts:1-59](file://src/lib/recap/loadFonts.ts#L1-L59)
- [brand.ts:1-89](file://src/lib/recap/brand.ts#L1-L89)
- [tokens.ts:1-17](file://src/lib/card/tokens.ts#L1-L17)
- [imageUtils.ts:1-294](file://src/lib/recap/imageUtils.ts#L1-L294)
- [exampleData.ts:1-96](file://src/lib/recap/exampleData.ts#L1-L96)
- [types.ts:1-45](file://src/lib/recap/types.ts#L1-L45)
- [DeckRecap.tsx:1-360](file://src/components/DeckRecap.tsx#L1-L360)
- [Card.tsx:1-904](file://src/components/Card.tsx#L1-L904)
- [Card.module.css:1-120](file://src/components/Card.module.css#L1-L120)

**Section sources**
- [page.tsx:1-411](file://src/app/[lang]/preview/recap/page.tsx#L1-L411)
- [route.ts:1-37](file://src/app/api/preview/recap/route.ts#L1-L37)
- [renderRecapImage.ts:1-24](file://src/lib/recap/renderRecapImage.ts#L1-L24)
- [exampleData.ts:1-96](file://src/lib/recap/exampleData.ts#L1-L96)
- [types.ts:1-45](file://src/lib/recap/types.ts#L1-L45)
- [brand.ts:1-89](file://src/lib/recap/brand.ts#L1-L89)
- [imageUtils.ts:1-294](file://src/lib/recap/imageUtils.ts#L1-L294)
- [loadFonts.ts:1-59](file://src/lib/recap/loadFonts.ts#L1-L59)
- [tokens.ts:1-17](file://src/lib/card/tokens.ts#L1-L17)
- [DeckRecap.tsx:1-360](file://src/components/DeckRecap.tsx#L1-L360)
- [Card.tsx:1-904](file://src/components/Card.tsx#L1-L904)
- [Card.module.css:1-120](file://src/components/Card.module.css#L1-L120)

## Core Components
- Preview gallery page: Renders thumbnails for every supported design and size combination, opens a full-size viewer, and supports keyboard navigation and direct PNG downloads.
- Preview API route: Validates parameters, builds example recap data, and returns a 1080×1080 PNG using the shared render entry point.
- Render entry point: Loads fonts and logo, selects the requested design, and produces an `ImageResponse`.
- Example data builder: Builds a synthetic but realistic set of cards with deterministic smash/pass distribution, pulling public verified cards when possible and falling back to flat tiles.
- Image utilities: Normalize remote images to JPEG data URLs, generate deterministic placeholder tiles, load the logo SVG, and provide concurrency-safe helpers.
- Font loader: Reads vendored Geist and Noto Emoji font files and returns satori-compatible font descriptors.
- Centralized token system: Single source of truth for card geometry and verdict colors shared between DOM cards and recap posters.
- Brand constants: Centralize poster dimensions, colors derived from tokens, typography families, and watermark/stamp layout values.
- Types: Define the shared `RecapData` contract, allowed design IDs, and example sizes.
- Card component with critical sizing fix: Handles interactive card rendering with proper width constraints and aspect ratio enforcement.

**Section sources**
- [page.tsx:1-411](file://src/app/[lang]/preview/recap/page.tsx#L1-L411)
- [route.ts:1-37](file://src/app/api/preview/recap/route.ts#L1-L37)
- [renderRecapImage.ts:1-24](file://src/lib/recap/renderRecapImage.ts#L1-L24)
- [exampleData.ts:1-96](file://src/lib/recap/exampleData.ts#L1-L96)
- [imageUtils.ts:1-294](file://src/lib/recap/imageUtils.ts#L1-L294)
- [loadFonts.ts:1-59](file://src/lib/recap/loadFonts.ts#L1-L59)
- [brand.ts:1-89](file://src/lib/recap/brand.ts#L1-L89)
- [tokens.ts:1-17](file://src/lib/card/tokens.ts#L1-L17)
- [types.ts:1-45](file://src/lib/recap/types.ts#L1-L45)
- [Card.tsx:1-904](file://src/components/Card.tsx#L1-L904)

## Architecture Overview
The preview flow is a simple request-response pipeline with server-side image processing:

```mermaid
sequenceDiagram
participant User as "User"
participant Gallery as "Gallery Page<br/>preview/recap/page.tsx"
participant API as "Preview API<br/>api/preview/recap/route.ts"
participant Data as "Example Data<br/>lib/recap/exampleData.ts"
participant Render as "Renderer<br/>lib/recap/renderRecapImage.ts"
participant Fonts as "Font Loader<br/>lib/recap/loadFonts.ts"
participant Utils as "Image Utils<br/>lib/recap/imageUtils.ts"
User->>Gallery : Open recap gallery
Gallery->>API : GET /api/preview/recap?design=...&size=...
API->>API : Validate design and size
API->>Data : buildExampleData(size)
Data-->>API : RecapData
API->>Render : renderRecapImage(data, designId)
Render->>Fonts : loadRecapFonts()
Render->>Utils : logoDataUrl()
Render-->>API : ImageResponse PNG
API-->>Gallery : 1080×1080 PNG
Gallery-->>User : Display or download image
```

**Diagram sources**
- [page.tsx:1-411](file://src/app/[lang]/preview/recap/page.tsx#L1-L411)
- [route.ts:1-37](file://src/app/api/preview/recap/route.ts#L1-L37)
- [exampleData.ts:1-96](file://src/lib/recap/exampleData.ts#L1-L96)
- [renderRecapImage.ts:1-24](file://src/lib/recap/renderRecapImage.ts#L1-L24)
- [loadFonts.ts:1-59](file://src/lib/recap/loadFonts.ts#L1-L59)
- [imageUtils.ts:1-294](file://src/lib/recap/imageUtils.ts#L1-L294)

## Critical Rendering Fix
**New** A critical rendering issue was identified and resolved in the DeckRecap component where flex-col layout caused cards to collapse to 0x0 pixels, preventing proper artwork display.

### Issue Description
The flex-col layout in the card container was causing the Card components to collapse to zero dimensions because:
- Flex containers with `flex-col` direction don't automatically establish a height context for children
- Cards without explicit width constraints would shrink to 0px width
- The aspect-ratio property alone couldn't prevent collapse without a defined width

### Solution Implementation
The fix was implemented through the Card component's CSS module, which applies the `w-full` class along with `aspect-[3/4]`:

```css
.card {
  @apply relative w-full max-w-sm aspect-[3/4] rounded-xl select-none touch-none cursor-grab active:cursor-grabbing;
}
```

### Impact Assessment
This fix ensures that:
- Cards maintain their intended 3:4 aspect ratio regardless of parent container behavior
- Artwork displays correctly within the card boundaries
- The grid layout in DeckRecap properly distributes space among cards
- No visual regression occurs in existing card rendering contexts

**Section sources**
- [Card.module.css:3-11](file://src/components/Card.module.css#L3-L11)
- [Card.tsx:787-895](file://src/components/Card.tsx#L787-L895)

## Card Sizing Architecture
**New** The card sizing system relies on a combination of CSS classes and component-level styling to ensure consistent rendering across different contexts.

### Width Constraint Strategy
The Card component implements a multi-layered approach to width management:

1. **Base Width**: `w-full` ensures the card takes up available width from its parent
2. **Maximum Width**: `max-w-sm` prevents cards from becoming too large on wide screens
3. **Aspect Ratio**: `aspect-[3/4]` maintains the playing card proportions
4. **Responsive Behavior**: The card adapts to different screen sizes while maintaining proportions

### Grid Integration
In the DeckRecap component, cards are rendered within a responsive grid:

```jsx
<div className="grid w-full grid-cols-2 gap-4 px-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
  {visibleCards.map((card) => (
    <Card key={card.id} variant="review" ... />
  ))}
</div>
```

This grid structure works seamlessly with the card's width constraints to create a responsive layout.

**Section sources**
- [Card.module.css:3-11](file://src/components/Card.module.css#L3-L11)
- [DeckRecap.tsx:308-354](file://src/components/DeckRecap.tsx#L308-L354)

## Centralized Token System
The recap branding system now derives critical visual properties from a centralized token system in `src/lib/card/tokens.ts`, ensuring perfect consistency between DOM cards and server-rendered recap posters.

### Token Architecture
The centralized token system defines the single source of truth for playing-card visual language:

- **Card Geometry**: Aspect ratio (3/4) and border radius (12px) match the DOM card's `aspect-[3/4] rounded-xl` styling
- **Verdict Colors**: Smash (#22c55e green-500) and Pass (#ef4444 red-500) colors mirror Tailwind classes used across the app
- **Stamp Rotation**: -12 degree rotation matches Tailwind's `-rotate-12` utility class

### Token Integration
The recap brand system imports these tokens rather than maintaining duplicate values:

```typescript
// src/lib/recap/brand.ts imports from centralized tokens
import {
  CARD_ASPECT_RATIO,
  CARD_RADIUS_PX,
  VERDICT_PASS_COLOR,
  VERDICT_SMASH_COLOR,
  VERDICT_STAMP_ROTATE_DEG,
} from "../card/tokens";
```

### Consistency Guarantees
This architecture provides several critical benefits:

1. **Visual Consistency**: DOM cards and recap posters always render with identical geometry and colors
2. **Single Source of Truth**: Changes to visual language only need to be made in one location
3. **Type Safety**: TypeScript ensures both surfaces use compatible token types
4. **Test Coverage**: Automated tests verify that recap branding stays synchronized with tokens

```mermaid
flowchart TD
Tokens["Centralized Tokens<br/>lib/card/tokens.ts"] --> DOMCard["DOM Card Component<br/>src/components/Card.tsx"]
Tokens --> RecapBrand["Recap Brand System<br/>src/lib/recap/brand.ts"]
DOMCard --> AppUI["In-App Experience"]
RecapBrand --> RecapPoster["Server-Rendered Poster"]
AppUI -.-> VisualConsistency["Visual Consistency"]
RecapPoster -.-> VisualConsistency
```

**Diagram sources**
- [tokens.ts:1-17](file://src/lib/card/tokens.ts#L1-L17)
- [brand.ts:7-13](file://src/lib/recap/brand.ts#L7-L13)

**Section sources**
- [tokens.ts:1-17](file://src/lib/card/tokens.ts#L1-L17)
- [brand.ts:1-13](file://src/lib/recap/brand.ts#L1-L13)

## Detailed Component Analysis

### Preview Gallery Page
The gallery page is development-only and exposes a grid of recap previews across multiple designs and sizes. It constructs image URLs pointing at the preview API, shows loading/error states, and provides a modal viewer with keyboard navigation.

Key behaviors:
- Generates per-thumbnail URLs with `design` and `size` query parameters.
- Opens a modal viewer that cycles through designs and sizes using arrow keys.
- Allows direct PNG download links for each preview.
- Restricts access to development mode.

```mermaid
flowchart TD
Start(["Open Gallery"]) --> LoadThumbnails["Load Thumbnails<br/>GET /api/preview/recap"]
LoadThumbnails --> ThumbnailState{"Image Loaded?"}
ThumbnailState --> |Yes| ShowThumbnail["Show Thumbnail"]
ThumbnailState --> |No| ShowPlaceholder["Show Loading/Error Placeholder"]
ShowThumbnail --> ClickView["Click View Full Size"]
ClickView --> OpenModal["Open Modal Viewer"]
OpenModal --> Navigate["Navigate Designs/Sizes"]
Navigate --> DownloadPNG["Download PNG"]
DownloadPNG --> End(["Done"])
```

**Diagram sources**
- [page.tsx:16-18](file://src/app/[lang]/preview/recap/page.tsx#L16-L18)
- [page.tsx:53-91](file://src/app/[lang]/preview/recap/page.tsx#L53-L91)
- [page.tsx:93-265](file://src/app/[lang]/preview/recap/page.tsx#L93-L265)
- [page.tsx:267-411](file://src/app/[lang]/preview/recap/page.tsx#L267-L411)

**Section sources**
- [page.tsx:1-411](file://src/app/[lang]/preview/recap/page.tsx#L1-L411)

### Preview API Route
The API route validates inputs, builds example data, and delegates rendering to the shared entry point. It is explicitly Node runtime and force-dynamic because it uses filesystem access and image libraries.

Validation rules:
- Only accepts design IDs defined by the recap types.
- Only accepts example sizes defined by the recap types.
- Returns 404 outside development mode.
- Disables caching for generated images.

```mermaid
flowchart TD
Request["GET /api/preview/recap"] --> CheckEnv{"Development Mode?"}
CheckEnv --> |No| NotFound["Return 404"]
CheckEnv --> |Yes| ParseParams["Parse design and size"]
ParseParams --> ValidateDesign{"Valid Design ID?"}
ValidateDesign --> |No| ErrorDesign["Return 400 Invalid Design"]
ValidateDesign --> |Yes| ValidateSize{"Valid Size?"}
ValidateSize --> |No| ErrorSize["Return 400 Invalid Size"]
ValidateSize --> |Yes| BuildData["buildExampleData(size)"]
BuildData --> Render["renderRecapImage(data, designId)"]
Render --> Response["Return PNG with no-store cache"]
```

**Diagram sources**
- [route.ts:1-37](file://src/app/api/preview/recap/route.ts#L1-L37)

**Section sources**
- [route.ts:1-37](file://src/app/api/preview/recap/route.ts#L1-L37)

### Render Entry Point
The render function is the single bridge between data and output:
- Loads fonts and logo concurrently.
- Selects the requested design implementation.
- Produces a fixed 1080×1080 `ImageResponse`.

This design ensures that future production routes can reuse the same rendering path with real review data.

**Section sources**
- [renderRecapImage.ts:1-24](file://src/lib/recap/renderRecapImage.ts#L1-L24)

### Example Data Builder
The example builder creates a stable dataset suitable for comparing designs:
- Pulls public, verified cards from the database when available.
- Falls back to deterministic flat-color tiles if the database is unavailable or short.
- Uses a deterministic pattern to assign smash/pass status.
- Produces profile avatar placeholders for identity rows.

```mermaid
flowchart TD
Start(["buildExampleData(size)"]) --> LoadPool["Load Public Verified Card Pool"]
LoadPool --> BuildCards["Build Cards With Deterministic Smash/Pass"]
BuildCards --> FetchImages["Fetch Images Or Generate Tiles"]
FetchImages --> Avatars["Generate Avatar Placeholders"]
Avatars --> Assemble["Assemble RecapData"]
Assemble --> Return(["Return RecapData"])
```

**Diagram sources**
- [exampleData.ts:1-96](file://src/lib/recap/exampleData.ts#L1-L96)

**Section sources**
- [exampleData.ts:1-96](file://src/lib/recap/exampleData.ts#L1-L96)

### Image Utilities
Image utilities handle the most complex server-side work:
- Remote image fetching with retries and timeouts.
- Normalization through sharp into capped JPEG data URLs.
- Caching of successful results and transient failure handling.
- Deterministic placeholder tile generation with text labels.
- Logo SVG loading and dimension adjustment.
- Concurrency-safe mapping helpers.

```mermaid
flowchart TD
Input["toImageDataUrl(url)"] --> SharpCheck{"Sharp Available?"}
SharpCheck --> |No| FallbackNull["Return Null"]
SharpCheck --> |Yes| FetchLoop["Fetch With Retries"]
FetchLoop --> ValidResponse{"OK And Under Size Limit?"}
ValidResponse --> |No| ReturnNull["Return Null"]
ValidResponse --> |Yes| Resize["Resize To Max Edge"]
Resize --> Encode["Encode As JPEG Data URL"]
Encode --> Cache["Cache Result"]
Cache --> Output["Return Data URL"]
```

**Diagram sources**
- [imageUtils.ts:113-182](file://src/lib/recap/imageUtils.ts#L113-L182)
- [imageUtils.ts:186-251](file://src/lib/recap/imageUtils.ts#L186-L251)
- [imageUtils.ts:255-269](file://src/lib/recap/imageUtils.ts#L255-L269)
- [imageUtils.ts:273-293](file://src/lib/recap/imageUtils.ts#L273-L293)

**Section sources**
- [imageUtils.ts:1-294](file://src/lib/recap/imageUtils.ts#L1-L294)

### Font Loader
The font loader reads local font files and returns satori-compatible descriptors:
- Loads four Geist weights.
- Loads a monochrome Noto Emoji subset for verdict marks.
- Caches the result to avoid repeated disk reads.

**Section sources**
- [loadFonts.ts:1-59](file://src/lib/recap/loadFonts.ts#L1-L59)

### Brand Constants
Brand constants now derive critical visual properties from the centralized token system while maintaining other brand-specific configuration:

- **Token-Derived Values**: Card aspect ratio, radius, verdict colors, and stamp rotation are imported from `lib/card/tokens.ts`
- **Brand-Specific Values**: Poster dimensions, color palette, typography families, and watermark/stamp layout remain in brand.ts
- **Consistency Guarantee**: The comment explicitly states that card geometry and verdict colors are shared with DOM cards through the token system

Key token-derived exports:
- `CARD_ASPECT = CARD_ASPECT_RATIO` (3/4)
- `CARD_RADIUS_PX` (12px) 
- `BRAND.smash` and `BRAND.pass` (verdict colors)
- `STAMP_ROTATE_DEG` (-12 degrees)

**Section sources**
- [brand.ts:1-89](file://src/lib/recap/brand.ts#L1-L89)
- [tokens.ts:1-17](file://src/lib/card/tokens.ts#L1-L17)

### Types
Types define the shared contract:
- `RecapCard`: id, name, normalized image data URL, and verdict.
- `RecapData`: list metadata, avatars, accent colors, cards, and counts.
- Allowed design IDs and validators.
- Example sizes and validators.

This contract is the boundary between data producers and design renderers.

**Section sources**
- [types.ts:1-45](file://src/lib/recap/types.ts#L1-L45)

### In-App Recap UI
The in-app recap component displays user feedback on completed reviews. It fetches review items, optional popularity stats, and supports sorting and filtering. While not part of the image generation pipeline, it shares brand semantics and is the likely consumer of recap exports in the future.

**Section sources**
- [DeckRecap.tsx:1-360](file://src/components/DeckRecap.tsx#L1-L360)

### Card Component
The Card component handles interactive card rendering with comprehensive functionality including:
- Swipe gestures and animations
- Parallax effects and tilt interactions
- Verdict stamps for review mode
- Responsive sizing with proper aspect ratio enforcement
- Accessibility features and keyboard navigation

**Section sources**
- [Card.tsx:1-904](file://src/components/Card.tsx#L1-L904)
- [Card.module.css:1-120](file://src/components/Card.module.css#L1-L120)

## Dependency Analysis
The recap image generation system now has a more robust dependency structure with centralized token management and proper card sizing:

- Client gallery depends on the preview API and shared types.
- Preview API depends on example data, types, and the render entry point.
- Render entry point depends on fonts, brand, image utilities, and design implementations.
- Example data depends on database access and image utilities.
- Image utilities depend on sharp, filesystem access, and brand constants.
- Font loader depends on vendored font files and brand constants.
- **Brand system depends on centralized tokens for visual consistency**.
- **DeckRecap depends on Card component for proper rendering**.
- **Card component depends on CSS module for sizing constraints**.

```mermaid
graph LR
Gallery["preview/recap/page.tsx"] --> API["api/preview/recap/route.ts"]
API --> Types["lib/recap/types.ts"]
API --> Example["lib/recap/exampleData.ts"]
API --> Render["lib/recap/renderRecapImage.ts"]
Render --> Fonts["lib/recap/loadFonts.ts"]
Render --> Brand["lib/recap/brand.ts"]
Brand --> Tokens["lib/card/tokens.ts"]
Render --> Utils["lib/recap/imageUtils.ts"]
Example --> Utils
Example --> DB["Database Schema"]
DeckRecap["DeckRecap.tsx"] --> Card["Card.tsx"]
Card --> CardCSS["Card.module.css"]
```

**Diagram sources**
- [page.tsx:1-411](file://src/app/[lang]/preview/recap/page.tsx#L1-L411)
- [route.ts:1-37](file://src/app/api/preview/recap/route.ts#L1-L37)
- [exampleData.ts:1-96](file://src/lib/recap/exampleData.ts#L1-L96)
- [renderRecapImage.ts:1-24](file://src/lib/recap/renderRecapImage.ts#L1-L24)
- [loadFonts.ts:1-59](file://src/lib/recap/loadFonts.ts#L1-L59)
- [brand.ts:1-89](file://src/lib/recap/brand.ts#L1-L89)
- [tokens.ts:1-17](file://src/lib/card/tokens.ts#L1-L17)
- [imageUtils.ts:1-294](file://src/lib/recap/imageUtils.ts#L1-L294)
- [DeckRecap.tsx:1-360](file://src/components/DeckRecap.tsx#L1-L360)
- [Card.tsx:1-904](file://src/components/Card.tsx#L1-L904)
- [Card.module.css:1-120](file://src/components/Card.module.css#L1-L120)

**Section sources**
- [page.tsx:1-411](file://src/app/[lang]/preview/recap/page.tsx#L1-L411)
- [route.ts:1-37](file://src/app/api/preview/recap/route.ts#L1-L37)
- [exampleData.ts:1-96](file://src/lib/recap/exampleData.ts#L1-L96)
- [renderRecapImage.ts:1-24](file://src/lib/recap/renderRecapImage.ts#L1-L24)
- [loadFonts.ts:1-59](file://src/lib/recap/loadFonts.ts#L1-L59)
- [brand.ts:1-89](file://src/lib/recap/brand.ts#L1-L89)
- [tokens.ts:1-17](file://src/lib/card/tokens.ts#L1-L17)
- [imageUtils.ts:1-294](file://src/lib/recap/imageUtils.ts#L1-L294)
- [DeckRecap.tsx:1-360](file://src/components/DeckRecap.tsx#L1-L360)
- [Card.tsx:1-904](file://src/components/Card.tsx#L1-L904)
- [Card.module.css:1-120](file://src/components/Card.module.css#L1-L120)

## Performance Considerations
- Fixed poster size: All outputs are 1080×1080, which keeps memory and rendering costs predictable.
- Image normalization: Remote images are resized and encoded to JPEG data URLs before being embedded in SVG, preventing oversized payloads and unsupported formats.
- Concurrency control: Image fetching and tile generation use bounded concurrency to avoid overwhelming network or CPU resources.
- Caching: Successful image conversions and solid tiles are cached; transient failures are not cached so they can be retried.
- Font loading: Fonts are read once and cached across renders.
- Example pool sharing: The public card pool is memoized across requests to reduce repeated database queries.
- No-store responses: Generated images are marked `no-store`, avoiding stale previews during design iteration.
- **Token efficiency**: Centralized tokens eliminate redundant calculations and ensure consistent visual rendering across different surfaces.
- **Card sizing optimization**: Proper width constraints prevent unnecessary reflows and ensure efficient layout calculations.

## Troubleshooting Guide
Common issues and their likely causes:

- Gallery returns 404 outside development:
  - The preview gallery and API route are intentionally restricted to development mode.
- API returns 400 invalid design or size:
  - The design ID or size does not match the allowed sets defined in the recap types.
- Thumbnails show error state:
  - Remote image fetch failed after retries, was too large, or returned a non-retryable error.
- First load of a size is slow:
  - Card art must be fetched and normalized; subsequent loads benefit from caching.
- Missing fonts or emoji glyphs:
  - Ensure vendored font files exist under the expected paths and that the Node runtime is used.
- Database-dependent placeholders appear:
  - If the database is unreachable or lacks public verified cards, the example builder falls back to flat tiles.
- **Visual inconsistencies between DOM cards and recap posters**:
  - Verify that centralized tokens are properly imported and not overridden locally.
  - Check that both surfaces reference the same token file (`lib/card/tokens.ts`).
- **Card rendering issues (collapsed to 0x0 pixels)**:
  - Ensure Card component has proper `w-full` class applied in CSS module.
  - Verify parent containers don't override width constraints with conflicting flex properties.
  - Check that aspect-ratio is properly enforced alongside width constraints.
  - Confirm that grid layouts properly distribute space among child cards.

Operational checks:
- Confirm environment is development.
- Verify design and size query parameters.
- Check network connectivity to remote image hosts.
- Verify font file paths and permissions.
- Inspect sharp availability and health.
- **Validate token synchronization**: Ensure recap branding imports tokens correctly and doesn't maintain duplicate values.
- **Verify card sizing**: Check that Card component CSS includes proper width and aspect-ratio constraints.

**Section sources**
- [page.tsx:276-276](file://src/app/[lang]/preview/recap/page.tsx#L276-L276)
- [route.ts:11-35](file://src/app/api/preview/recap/route.ts#L11-L35)
- [imageUtils.ts:113-182](file://src/lib/recap/imageUtils.ts#L113-L182)
- [loadFonts.ts:22-58](file://src/lib/recap/loadFonts.ts#L22-L58)
- [exampleData.ts:23-50](file://src/lib/recap/exampleData.ts#L23-L50)
- [brand.ts:7-13](file://src/lib/recap/brand.ts#L7-L13)
- [Card.module.css:3-11](file://src/components/Card.module.css#L3-L11)

## Conclusion
The Recap Image Generation System provides a controlled, reusable pipeline for producing consistent 1080×1080 recap images. Its strengths include a strict data contract, centralized brand configuration, robust image normalization, and clear separation between data building and rendering. **Updated**: The introduction of a centralized token system ensures perfect visual consistency between DOM cards and server-rendered recap posters, eliminating potential drift between different rendering surfaces. **Critical Fix Applied**: A critical rendering issue was resolved where flex-col layout caused cards to collapse to 0x0 pixels; the fix added w-full class to ensure proper card sizing and artwork display. The current preview implementation is ideal for evaluating designs against realistic imagery, while its architecture leaves a straightforward path to production usage with real review data.