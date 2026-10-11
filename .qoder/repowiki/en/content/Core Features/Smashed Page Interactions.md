# Smashed Page Interactions

<cite>
**Referenced Files in This Document**
- [smashed/page.tsx](file://src/app/[lang]/smashed/page.tsx)
- [Card.tsx](file://src/components/Card.tsx)
- [Card.module.css](file://src/components/Card.module.css)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [constants.ts](file://src/lib/constants.ts)
- [tokens.ts](file://src/lib/card/tokens.ts)
- [preview/swipe/page.tsx](file://src/app/[lang]/preview/swipe/page.tsx)
</cite>

## Update Summary
**Changes Made**
- Enhanced Card component review variant with permanent dark verdict stamp fill for improved visual distinction between smash/pass decisions during review sessions
- Updated centered verdict stamp styling with `bg-green-950/80` and `bg-red-950/80` backgrounds for better contrast and readability
- Maintained unified border styling documentation (shadow-sm ring-1 ring-zinc-800) across all card display modes
- Improved text legibility documentation for small grid cells through specialized review styling
- Enhanced visual consistency between list-review and smashed review cards through unified border styling and improved gradient overlays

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

## Introduction
This document explains the "Smashed" page interactions: how users review past swipe sessions, how cards are displayed and interacted with, and how the card system is reused for both active swiping and read-only review browsing. It focuses on the user-facing flow from selecting a review to viewing individual card decisions, including visibility controls, copy-link behavior, and the unified Card component used in review mode for displaying verdicts. The implementation features enhanced visual consistency between list-review and smashed review cards through unified border styling, improved gradient overlays with specialized review-specific styling, and permanent dark verdict stamp fills for improved visual distinction between smash/pass decisions.

## Project Structure
The "Smashed" feature lives under the Next.js App Router at `[lang]/smashed`. The page loads the user's reviews, lets them pick one, and renders each reviewed card as a non-interactive `Card` component with the "review" variant so users can visually inspect their past decisions using the canonical centered verdict stamp with permanent dark fill. Both the smashed page and list-reviews page now share consistent visual styling with unified border treatment and improved gradient overlays that include specialized review-specific styling for optimal text legibility.

```mermaid
graph TB
A["App Router<br/>[lang]/smashed/page.tsx"] --> B["Sidebar with Review List"]
A --> C["Review Header<br/>Title, Thumbnail, Visibility, Copy Link"]
A --> D["Card Grid<br/>Non-interactive Cards (review variant)"]
D --> E["Card.tsx<br/>Unified component with review variant"]
E --> F[".reviewOverlay & .reviewName<br/>Specialized review styling"]
E --> G["Permanent Dark Verdict Stamp<br/>Enhanced visual distinction"]
A --> H["API Calls<br/>Reviews + List Details"]
I["List Reviews Page<br/>[lang]/list-reviews/[id]/page.tsx"] --> J["DeckRecap Component"]
J --> E
```

**Diagram sources**
- [smashed/page.tsx:44-156](file://src/app/[lang]/smashed/page.tsx#L44-L156)
- [smashed/page.tsx:212-360](file://src/app/[lang]/smashed/page.tsx#L212-L360)
- [Card.tsx:52-57](file://src/components/Card.tsx#L52-L57)
- [Card.tsx:864-876](file://src/components/Card.tsx#L864-L876)
- [Card.module.css:60-70](file://src/components/Card.module.css#L60-L70)
- [list-reviews/[id]/page.tsx:16-26](file://src/app/[lang]/list-reviews/[id]/page.tsx#L16-L26)

**Section sources**
- [smashed/page.tsx:44-156](file://src/app/[lang]/smashed/page.tsx#L44-L156)
- [smashed/page.tsx:212-360](file://src/app/[lang]/smashed/page.tsx#L212-L360)
- [list-reviews/[id]/page.tsx:16-26](file://src/app/[lang]/list-reviews/[id]/page.tsx#L16-L26)

## Core Components
- **SmashedListsPage**: Loads the authenticated user's reviews, enhances them with list metadata, manages selected review state, visibility editing, link copying, and renders a grid of review cards using the unified Card component with consistent styling.
- **Card**: Provides the unified card visual layer with support for multiple variants including "swipe" (interactive), "preview" (static editor), and "review" (read-only verdict display). In the Smashed page it is rendered with `variant="review"` and `disabled={true}` so it shows the decision but does not accept input. The review variant now uses specialized `.reviewOverlay` and `.reviewName` classes for optimal text legibility in small grid cells, and features permanent dark verdict stamp fills (`bg-green-950/80` for smash, `bg-red-950/80` for pass) for improved visual distinction.
- **DeckRecap**: Handles the list-reviews page display, providing interactive statistics overlays and maintaining visual consistency with the smashed page through shared Card component styling.
- **Deck and useDeck**: Provide the production swipe experience; they are referenced here to explain how the same Card component is used differently in active vs. review contexts.
- **Constants and Tokens**: Centralize thresholds, animation durations, device-tilt parameters, progress bounds, and verdict colors used by the card and deck layers.

**Updated** The Card component now serves as the single source of truth for all card rendering across the application, replacing the previous SwipeCard component. Both smashed and list-review pages now use unified border styling (`shadow-sm ring-1 ring-zinc-800`) and improved gradient overlays with specialized review styling for enhanced visual consistency. The review variant includes dedicated `.reviewOverlay` and `.reviewName` CSS classes that provide a full-card bottom-anchored gradient ramp optimized for small grid cells, plus permanent dark verdict stamp fills for significantly improved visual distinction between smash and pass decisions during review sessions.

**Section sources**
- [smashed/page.tsx:44-156](file://src/app/[lang]/smashed/page.tsx#L44-L156)
- [Card.tsx:52-57](file://src/components/Card.tsx#L52-L57)
- [Card.tsx:123-130](file://src/components/Card.tsx#L123-L130)
- [Card.tsx:864-876](file://src/components/Card.tsx#L864-L876)
- [Card.module.css:60-70](file://src/components/Card.module.css#L60-L70)
- [DeckRecap.tsx:48-360](file://src/components/DeckRecap.tsx#L48-L360)
- [Deck.tsx:41-458](file://src/components/Deck.tsx#L41-L458)
- [useDeck.ts:19-199](file://src/hooks/useDeck.ts#L19-L199)
- [constants.ts:1-69](file://src/lib/constants.ts#L1-L69)
- [tokens.ts:10-16](file://src/lib/card/tokens.ts#L10-L16)

## Architecture Overview
At runtime, the Smashed page orchestrates data fetching, UI state, and rendering. Each reviewed card is presented through the unified `Card` component configured with `variant="review"`, which displays a canonical centered verdict stamp with permanent dark fill rather than custom corner stamps. Both the smashed page and list-reviews page now maintain visual consistency through shared styling patterns and improved gradient overlays with specialized review-specific styling for optimal text legibility.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "SmashedListsPage"
participant API as "Backend APIs"
participant Card as "Card (review variant)"
User->>Page : Open Smashed page
Page->>API : GET /api/reviews?userId=...
API-->>Page : Reviews list
Page->>API : GET /api/smash-lists
API-->>Page : List previews
Page->>Page : Enhance reviews with list name/thumbnail
User->>Page : Select a review
Page->>API : GET /api/reviews/{id}/cards
API-->>Page : Cards with smashed/pass status
Page->>Card : Render grid of Cards with variant="review"<br/>and unified styling (shadow-sm ring-1 ring-zinc-800)
Note over Card : Shows centered SMASH/PASS stamp with permanent dark fill<br/>Uses .reviewOverlay/.reviewName for optimal text legibility<br/>No user interaction<br/>Consistent visual appearance with soft gradient overlay
```

**Diagram sources**
- [smashed/page.tsx:57-125](file://src/app/[lang]/smashed/page.tsx#L57-L125)
- [smashed/page.tsx:326-348](file://src/app/[lang]/smashed/page.tsx#L326-L348)
- [Card.tsx:864-876](file://src/components/Card.tsx#L864-L876)

## Detailed Component Analysis

### SmashedListsPage
Responsibilities:
- Load reviews for the current user.
- Fetch all lists to map review entries to list names and thumbnails.
- Load detailed card items for the selected review.
- Manage visibility editing via a confirmation modal and update local state.
- Provide a copy-link action that builds the public review URL and shows a notification.
- Render a responsive grid of review cards using the unified `Card` component with `variant="review"` and consistent styling.

Key behaviors:
- Review selection triggers a detail fetch and populates the card grid.
- Visibility changes go through a modal confirmation before updating the server and local state.
- The header exposes a review navigation link and a visibility badge with a dropdown menu.
- When no review is selected, an empty state invites the user to start reviewing.
- Cards are rendered with unified border styling for visual consistency.

```mermaid
flowchart TD
Start(["Open Smashed Page"]) --> LoadReviews["Load reviews for user"]
LoadReviews --> LoadLists["Fetch all lists for metadata"]
LoadLists --> SetReviews["Enhance reviews with listName/listThumbnail"]
SetReviews --> SelectReview{"User selects review?"}
SelectReview --> |Yes| LoadCards["Fetch cards for review"]
LoadCards --> RenderGrid["Render grid of Cards with variant='review'<br/>and unified styling"]
SelectReview --> |No| EmptyState["Show empty state"]
RenderGrid --> EditVisibility{"Edit visibility?"}
EditVisibility --> |Yes| ConfirmModal["Show confirmation modal"]
ConfirmModal --> UpdateServer["PUT privacy to server"]
UpdateServer --> UpdateLocal["Update local review state"]
UpdateLocal --> RenderGrid
EditVisibility --> |No| RenderGrid
```

**Diagram sources**
- [smashed/page.tsx:57-125](file://src/app/[lang]/smashed/page.tsx#L57-L125)
- [smashed/page.tsx:158-206](file://src/app/[lang]/smashed/page.tsx#L158-L206)
- [smashed/page.tsx:326-360](file://src/app/[lang]/smashed/page.tsx#L326-L360)

**Section sources**
- [smashed/page.tsx:44-156](file://src/app/[lang]/smashed/page.tsx#L44-L156)
- [smashed/page.tsx:158-206](file://src/app/[lang]/smashed/page.tsx#L158-L206)
- [smashed/page.tsx:212-360](file://src/app/[lang]/smashed/page.tsx#L212-L360)

### Card Component (Review Variant)
In the Smashed page, the unified `Card` component is used with `variant="review"` to provide a consistent visual display of decisions:
- It receives `variant="review"` and `disabled={true}` so pointer events do not trigger drag or swipe actions.
- It still computes its internal layout and styles, but the host prevents interaction.
- The review grid overlays a canonical centered "SMASH" or "PASS" label based on the item's status, using standardized colors and rotation from tokens.
- Cards are styled with unified border treatment (`shadow-sm ring-1 ring-zinc-800`) for visual consistency across the application.
- The review variant uses specialized `.reviewOverlay` and `.reviewName` CSS classes that provide a full-card bottom-anchored gradient ramp optimized for small grid cells where the swipe card's fixed bottom band would appear as a heavy black bar.
- **Enhanced**: The verdict stamp now features permanent dark fill backgrounds (`bg-green-950/80` for smash, `bg-red-950/80` for pass) for significantly improved visual distinction between smash and pass decisions during review sessions.

Important props and modes:
- `variant="review"`: enables the read-only verdict display mode.
- `verdict`: specifies "smash" or "pass" for the centered stamp.
- `disabled`: disables pointer capture and drag handling.
- `onSwipe`: present but unused in the review grid.
- `className`: applies unified styling including shadow and ring borders.
- Visual feedback like the centered stamp and progress is not driven by user input in this context.

**Updated** The Card component now provides a unified interface for all card types, eliminating the need for separate SwipeCard implementation. Both smashed and list-review pages use consistent styling with `shadow-sm ring-1 ring-zinc-800` and improved gradient overlays with specialized review styling for enhanced visual coherence. The review variant now uses a proper soft full-card gradient ramp (`bg-gradient-to-t from-black/60 to-transparent`) instead of heavy black bars, ensuring consistent visual appearance across all card display modes including 180px grid cells. The specialized `.reviewOverlay` and `.reviewName` classes maintain distinct visual appearance separate from swipe card's bottom band design, ensuring proper gradient rendering and text legibility for small grid cells. **Most importantly**, the verdict stamp now features permanent dark fill backgrounds for dramatically improved visual distinction between smash and pass decisions, making it much easier for users to quickly identify their past decisions during review sessions.

```mermaid
classDiagram
class Card {
+string id
+string name
+string imageSrc
+boolean disabled
+CardVariant variant
+CardVerdict verdict
+onSwipe(direction,id)
+onDrag(intensity)
+onSwipeProgress(progress)
+triggerSwipe(direction)
}
class SmashedListsPage {
+selectedReviewItems : ReviewCardItem[]
+renderReviewCards()
}
class DeckRecap {
+visibleCards : Card[]
+togglePinned(cardId)
}
class ReviewStyling {
+.reviewOverlay : Full-card gradient ramp
+.reviewName : Optimized text styling
+.permanentDarkFill : Enhanced visual distinction
}
SmashedListsPage --> Card : "renders with variant='review'<br/>and unified styling"
DeckRecap --> Card : "renders with variant='review'<br/>and unified styling"
Card --> ReviewStyling : "uses specialized review CSS classes<br/>with permanent dark verdict stamp fill"
```

**Diagram sources**
- [Card.tsx:52-57](file://src/components/Card.tsx#L52-L57)
- [Card.tsx:123-130](file://src/components/Card.tsx#L123-L130)
- [Card.tsx:864-876](file://src/components/Card.tsx#L864-L876)
- [Card.module.css:60-70](file://src/components/Card.module.css#L60-L70)
- [smashed/page.tsx:326-348](file://src/app/[lang]/smashed/page.tsx#L326-L348)
- [DeckRecap.tsx:308-353](file://src/components/DeckRecap.tsx#L308-L353)

**Section sources**
- [Card.tsx:52-57](file://src/components/Card.tsx#L52-L57)
- [Card.tsx:123-130](file://src/components/Card.tsx#L123-L130)
- [Card.tsx:864-876](file://src/components/Card.tsx#L864-L876)
- [Card.module.css:60-70](file://src/components/Card.module.css#L60-L70)
- [smashed/page.tsx:326-348](file://src/app/[lang]/smashed/page.tsx#L326-L348)
- [DeckRecap.tsx:308-353](file://src/components/DeckRecap.tsx#L308-L353)

### List Reviews Page and DeckRecap
The list-reviews page provides an alternative view of review data through the DeckRecap component, which offers additional interactive features like popularity statistics and sorting capabilities while maintaining visual consistency with the smashed page.

Key features:
- Renders cards with the same unified styling as the smashed page
- Provides interactive statistics overlays showing smash percentages
- Supports sorting by popularity and filtering unpopular opinions
- Maintains consistent visual appearance through shared Card component styling

**Updated** The DeckRecap component now uses the same unified border styling (`shadow-sm ring-1 ring-zinc-800`) and improved gradient overlays with specialized review styling as the smashed page, ensuring visual consistency across different review viewing experiences. The soft full-card gradient ramp with `.reviewOverlay` and `.reviewName` classes provides better visual harmony compared to the previous heavy black bar approach, particularly for small grid cells. **Additionally**, the permanent dark verdict stamp fill ensures consistent visual distinction between smash and pass decisions across all review viewing modes.

**Section sources**
- [list-reviews/[id]/page.tsx:16-26](file://src/app/[lang]/list-reviews/[id]/page.tsx#L16-L26)
- [DeckRecap.tsx:48-360](file://src/components/DeckRecap.tsx#L48-L360)

### Deck and useDeck (Contextual Reference)
While the Smashed page uses Cards in review mode, the production swipe flow is implemented by `Deck` and `useDeck`:
- `useDeck` holds the deck queue, liked/disliked collections, stats, and persists votes via `/api/reviews/vote`.
- `Deck` wires keyboard and button inputs to `Card.triggerSwipe`, tracks analytics, and handles completion flows such as saving and redirecting to the review page.

This distinction clarifies why the Smashed page does not save new decisions: it is a read-only replay of already recorded votes using the unified Card component.

```mermaid
sequenceDiagram
participant Deck as "Deck.tsx"
participant Hook as "useDeck.ts"
participant Card as "Card (swipe variant)"
participant API as "/api/reviews/vote"
Deck->>Card : triggerSwipe(direction)
Card-->>Deck : onSwipe(direction)
Deck->>Hook : swipe(direction)
Hook->>API : POST vote(listId,cardId,smashed)
Hook-->>Deck : update deck/liked/disliked/stats
```

**Diagram sources**
- [Deck.tsx:148-176](file://src/components/Deck.tsx#L148-L176)
- [useDeck.ts:42-86](file://src/hooks/useDeck.ts#L42-L86)

**Section sources**
- [Deck.tsx:41-458](file://src/components/Deck.tsx#L41-L458)
- [useDeck.ts:19-199](file://src/hooks/useDeck.ts#L19-L199)

### Constants, Tokens, and Styling
- `constants.ts` centralizes swipe thresholds, animation durations, viewport breakpoints, device-tilt saturation, and progress bounds. These values influence how the card behaves during active swiping and how speeds scale across screen sizes.
- `tokens.ts` defines the canonical verdict colors (`VERDICT_SMASH_COLOR`, `VERDICT_PASS_COLOR`) and rotation angle (`VERDICT_STAMP_ROTATE_DEG`) used consistently across the application.
- `Card.module.css` defines the card container, inner content transform target, dragging state, and interactive stamp visuals for the swipe variant. The review overlay now uses a soft gradient ramp (`bg-gradient-to-t from-black/60 to-transparent`) instead of heavy black bars, with specialized `.reviewOverlay` and `.reviewName` classes for optimal text legibility in small grid cells.
- Unified styling pattern: Both smashed and list-review pages now apply `shadow-sm ring-1 ring-zinc-800` className to Card components for consistent visual appearance.

These constants and styles ensure consistent motion and visual feedback across devices and contexts, with the unified Card component providing a single source of truth for all card rendering.

**Updated** The verdict colors and stamp rotation are now centralized in tokens.ts and used consistently across all card variants. Both smashed and list-review pages now share unified border styling and improved gradient overlays with specialized review styling for enhanced visual consistency. The review overlay transition from heavy black bars to soft gradient ramps ensures better visual harmony across all card display modes, with dedicated CSS classes providing optimal text legibility for small grid cells. **Most significantly**, the permanent dark verdict stamp fill (`bg-green-950/80` and `bg-red-950/80`) provides dramatically improved visual distinction between smash and pass decisions, making review sessions more efficient and user-friendly.

**Section sources**
- [constants.ts:1-69](file://src/lib/constants.ts#L1-L69)
- [tokens.ts:10-16](file://src/lib/card/tokens.ts#L10-L16)
- [Card.module.css:1-132](file://src/components/Card.module.css#L1-L132)
- [smashed/page.tsx:338](file://src/app/[lang]/smashed/page.tsx#L338)
- [DeckRecap.tsx:319](file://src/components/DeckRecap.tsx#L319)

## Dependency Analysis
The Smashed page depends on:
- Authentication and language contexts for user identity and navigation language.
- API routes for reviews and list metadata.
- Shared components for layout, sidebar, thumbnail, visibility utilities, notifications, and share buttons.
- Unified `Card` component for rendering each reviewed card with the review variant and consistent styling.

```mermaid
graph LR
Smashed["SmashedListsPage"] --> Auth["AuthContext"]
Smashed --> Lang["LanguageContext"]
Smashed --> API["/api/reviews*"]
Smashed --> Sidebar["Sidebar + SidebarItem"]
Smashed --> Thumbnail["ListThumbnail"]
Smashed --> Visibility["VisibilityUtils"]
Smashed --> Notification["useNotification"]
Smashed --> Card["Card (review variant)<br/>with unified styling & review overlay<br/>& permanent dark verdict stamp fill"]
ListReview["ListReviewPage"] --> DeckRecap["DeckRecap"]
DeckRecap --> Card
```

**Diagram sources**
- [smashed/page.tsx:44-156](file://src/app/[lang]/smashed/page.tsx#L44-L156)
- [smashed/page.tsx:212-360](file://src/app/[lang]/smashed/page.tsx#L212-L360)
- [list-reviews/[id]/page.tsx:16-26](file://src/app/[lang]/list-reviews/[id]/page.tsx#L16-L26)
- [DeckRecap.tsx:48-360](file://src/components/DeckRecap.tsx#L48-L360)

**Section sources**
- [smashed/page.tsx:44-156](file://src/app/[lang]/smashed/page.tsx#L44-L156)
- [smashed/page.tsx:212-360](file://src/app/[lang]/smashed/page.tsx#L212-L360)
- [list-reviews/[id]/page.tsx:16-26](file://src/app/[lang]/list-reviews/[id]/page.tsx#L16-L26)

## Performance Considerations
- Data loading is split into two phases: initial reviews plus list metadata, then per-review card details. This avoids fetching heavy card payloads until needed.
- The Smashed page renders Cards in review mode, avoiding expensive pointer event handling and animation loops while preserving visual fidelity through the unified component.
- For active swiping, `Deck` preloads upcoming images and depth assets to reduce jank when cards are promoted. This optimization is not required in the Smashed page because cards are static.
- The unified Card component reduces code duplication and ensures consistent performance characteristics across different card types.
- Shared styling patterns eliminate redundant CSS calculations and improve rendering performance through consistent class application.

**Updated** Using the unified Card component eliminates the overhead of maintaining separate implementations and ensures consistent performance across all card types. The shared styling approach also improves rendering efficiency by reducing CSS complexity. The improved gradient overlays with specialized review styling provide better visual performance compared to heavy solid color bars, particularly for small grid cells where text legibility is crucial. **The permanent dark verdict stamp fill adds minimal performance overhead while significantly improving visual clarity and user experience during review sessions.**

## Troubleshooting Guide
Common issues and resolutions:
- No reviews appear: Ensure the user is authenticated and that `/api/reviews?userId=...` returns data. Check network errors and console logs around the review fetch.
- Missing list names or thumbnails: Verify `/api/smash-lists` returns list previews and that mapping logic finds the correct list ID.
- Visibility updates fail: Confirm the PUT request to `/api/reviews/{id}` succeeds and that the response updates local state. Inspect error handling paths and alerts.
- Copy link not working: Validate that the built URL includes the correct language path and that clipboard permissions are available.
- Cards not displaying properly: Ensure `variant="review"` is passed to the Card component in the review grid and that the `verdict` prop is correctly set.
- Verdict stamp not showing: Verify that the `verdict` prop contains either "smash" or "pass" and that the Card component is receiving the proper token colors from `tokens.ts`.
- Inconsistent visual appearance: Check that both smashed and list-review pages are applying the unified styling class (`shadow-sm ring-1 ring-zinc-800`) to Card components.
- Styling conflicts: Ensure no custom CSS is overriding the unified border styling applied to Card components.
- Gradient overlay issues: Verify that the review overlay gradient (`bg-gradient-to-t from-black/60 to-transparent`) is rendering correctly and not being overridden by other styles.
- Text legibility problems in small grid cells: Ensure the specialized `.reviewOverlay` and `.reviewName` CSS classes are being applied correctly to maintain optimal text readability.
- **Verdict stamp visibility issues**: Check that the permanent dark fill backgrounds (`bg-green-950/80` for smash, `bg-red-950/80` for pass) are rendering correctly and providing sufficient contrast against the card artwork.
- **Visual distinction problems**: If users report difficulty distinguishing between smash and pass decisions, verify that the verdict stamp colors from `tokens.ts` are being applied correctly alongside the dark fill backgrounds.

**Updated** Added troubleshooting guidance for the unified Card component, verdict stamp display, visual consistency issues between different review viewing modes, the improved gradient overlay system, text legibility concerns in small grid cells through specialized review styling, and the new permanent dark verdict stamp fill functionality that enhances visual distinction between smash and pass decisions.

**Section sources**
- [smashed/page.tsx:57-125](file://src/app/[lang]/smashed/page.tsx#L57-L125)
- [smashed/page.tsx:184-206](file://src/app/[lang]/smashed/page.tsx#L184-L206)
- [smashed/page.tsx:326-348](file://src/app/[lang]/smashed/page.tsx#L326-L348)
- [Card.tsx:864-876](file://src/components/Card.tsx#L864-L876)
- [Card.module.css:60-70](file://src/components/Card.module.css#L60-L70)
- [tokens.ts:10-16](file://src/lib/card/tokens.ts#L10-L16)
- [DeckRecap.tsx:308-353](file://src/components/DeckRecap.tsx#L308-L353)

## Conclusion
The Smashed page provides a focused, read-only view of past swipe sessions using the unified Card component with the review variant. It composes shared components to load and display review data, manage visibility, and render each card through a Card component configured for read-only verdict display. While the active swipe experience is handled by `Deck` and `useDeck`, the Smashed page reuses the Card's visual layer to let users inspect their decisions without altering state. This unified approach eliminates code duplication, ensures consistent visual design across the application, and maintains the separation between interactive and read-only card experiences. The canonical centered verdict stamp provides a consistent visual language throughout the application, replacing the previous custom corner stamps with a standardized approach.

**Enhanced Visual Consistency and User Experience**: Both the smashed page and list-reviews page now feature unified border styling (`shadow-sm ring-1 ring-zinc-800`) and improved gradient overlays with specialized review styling applied to Card components, creating a cohesive visual experience across different review viewing modes. The transition from heavy black bars to soft full-card gradient ramps (`bg-gradient-to-t from-black/60 to-transparent`) ensures consistent visual appearance across all card display modes including 180px grid cells. The specialized `.reviewOverlay` and `.reviewName` CSS classes maintain distinct visual appearance separate from swipe card's bottom band design, ensuring proper gradient rendering and text legibility for small grid cells. **Most significantly**, the permanent dark verdict stamp fill (`bg-green-950/80` for smash, `bg-red-950/80` for pass) dramatically improves visual distinction between smash and pass decisions, making review sessions much more efficient and user-friendly. This enhancement provides clear visual cues that help users quickly identify their past decisions, improving the overall review experience throughout the application.