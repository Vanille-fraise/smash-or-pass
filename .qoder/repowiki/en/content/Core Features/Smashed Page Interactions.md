# Smashed Page Interactions

<cite>
**Referenced Files in This Document**
- [smashed/page.tsx](file://src/app/[lang]/smashed/page.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [constants.ts](file://src/lib/constants.ts)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [preview/swipe/page.tsx](file://src/app/[lang]/preview/swipe/page.tsx)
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

## Introduction
This document explains the “Smashed” page interactions: how users review past swipe sessions, how cards are displayed and interacted with, and how the swipe engine is reused for both active swiping and read-only review browsing. It focuses on the user-facing flow from selecting a review to viewing individual card decisions, including visibility controls, copy-link behavior, and the disabled interactive card used for review playback.

## Project Structure
The “Smashed” feature lives under the Next.js App Router at `[lang]/smashed`. The page loads the user’s reviews, lets them pick one, and renders each reviewed card as a non-interactive `SwipeCard` so users can visually inspect their past decisions.

```mermaid
graph TB
A["App Router<br/>[lang]/smashed/page.tsx"] --> B["Sidebar with Review List"]
A --> C["Review Header<br/>Title, Thumbnail, Visibility, Copy Link"]
A --> D["Card Grid<br/>Non-interactive SwipeCards"]
D --> E["SwipeCard.tsx<br/>Visual swipe state only"]
A --> F["API Calls<br/>Reviews + List Details"]
```

**Diagram sources**
- [smashed/page.tsx:44-156](file://src/app/[lang]/smashed/page.tsx#L44-L156)
- [smashed/page.tsx:212-360](file://src/app/[lang]/smashed/page.tsx#L212-L360)
- [SwipeCard.tsx:54-112](file://src/components/SwipeCard.tsx#L54-L112)

**Section sources**
- [smashed/page.tsx:44-156](file://src/app/[lang]/smashed/page.tsx#L44-L156)
- [smashed/page.tsx:212-360](file://src/app/[lang]/smashed/page.tsx#L212-L360)

## Core Components
- **SmashedListsPage**: Loads the authenticated user’s reviews, enhances them with list metadata, manages selected review state, visibility editing, link copying, and renders a grid of review cards.
- **SwipeCard**: Provides the card visual layer, including drag physics, tilt, parallax, stamping, and swipe animations. In the Smashed page it is rendered in disabled mode so it shows the decision but does not accept input.
- **Deck and useDeck**: Provide the production swipe experience; they are referenced here to explain how the same card component is used differently in active vs. review contexts.
- **Constants**: Centralize thresholds, animation durations, device-tilt parameters, and progress bounds used by the card and deck layers.

**Section sources**
- [smashed/page.tsx:44-156](file://src/app/[lang]/smashed/page.tsx#L44-L156)
- [SwipeCard.tsx:54-112](file://src/components/SwipeCard.tsx#L54-L112)
- [Deck.tsx:41-458](file://src/components/Deck.tsx#L41-L458)
- [useDeck.ts:19-199](file://src/hooks/useDeck.ts#L19-L199)
- [constants.ts:1-69](file://src/lib/constants.ts#L1-L69)

## Architecture Overview
At runtime, the Smashed page orchestrates data fetching, UI state, and rendering. Each reviewed card is presented through `SwipeCard`, which in this context is configured as read-only.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "SmashedListsPage"
participant API as "Backend APIs"
participant Card as "SwipeCard (disabled)"
User->>Page : Open Smashed page
Page->>API : GET /api/reviews?userId=...
API-->>Page : Reviews list
Page->>API : GET /api/smash-lists
API-->>Page : List previews
Page->>Page : Enhance reviews with list name/thumbnail
User->>Page : Select a review
Page->>API : GET /api/reviews/{id}/cards
API-->>Page : Cards with smashed/pass status
Page->>Card : Render grid of disabled SwipeCards
Note over Card : Shows SMASH/PASS overlay<br/>No user interaction
```

**Diagram sources**
- [smashed/page.tsx:57-125](file://src/app/[lang]/smashed/page.tsx#L57-L125)
- [smashed/page.tsx:326-348](file://src/app/[lang]/smashed/page.tsx#L326-L348)
- [SwipeCard.tsx:54-112](file://src/components/SwipeCard.tsx#L54-L112)

## Detailed Component Analysis

### SmashedListsPage
Responsibilities:
- Load reviews for the current user.
- Fetch all lists to map review entries to list names and thumbnails.
- Load detailed card items for the selected review.
- Manage visibility editing via a confirmation modal and update local state.
- Provide a copy-link action that builds the public review URL and shows a notification.
- Render a responsive grid of review cards using disabled `SwipeCard` instances.

Key behaviors:
- Review selection triggers a detail fetch and populates the card grid.
- Visibility changes go through a modal confirmation before updating the server and local state.
- The header exposes a review navigation link and a visibility badge with a dropdown menu.
- When no review is selected, an empty state invites the user to start reviewing.

```mermaid
flowchart TD
Start(["Open Smashed Page"]) --> LoadReviews["Load reviews for user"]
LoadReviews --> LoadLists["Fetch all lists for metadata"]
LoadLists --> SetReviews["Enhance reviews with listName/listThumbnail"]
SetReviews --> SelectReview{"User selects review?"}
SelectReview --> |Yes| LoadCards["Fetch cards for review"]
LoadCards --> RenderGrid["Render grid of disabled SwipeCards"]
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

### SwipeCard (Read-Only Mode in Smashed)
In the Smashed page, `SwipeCard` is used as a visual display of the decision:
- It receives `disabled={true}` so pointer events do not trigger drag or swipe actions.
- It still computes its internal layout and styles, but the host prevents interaction.
- The review grid overlays a static “SMASH” or “PASS” label based on the item’s status.

Important props and modes:
- `disabled`: disables pointer capture and drag handling.
- `onSwipe`: present but unused in the review grid.
- Visual feedback like stamps and progress is not driven by user input in this context.

```mermaid
classDiagram
class SwipeCard {
+string id
+string name
+string imageSrc
+boolean disabled
+onSwipe(direction,id)
+onDrag(intensity)
+onSwipeProgress(progress)
+triggerSwipe(direction)
}
class SmashedListsPage {
+selectedReviewItems : ReviewCardItem[]
+renderDisabledCards()
}
SmashedListsPage --> SwipeCard : "renders in disabled mode"
```

**Diagram sources**
- [SwipeCard.tsx:54-112](file://src/components/SwipeCard.tsx#L54-L112)
- [smashed/page.tsx:326-348](file://src/app/[lang]/smashed/page.tsx#L326-L348)

**Section sources**
- [SwipeCard.tsx:54-112](file://src/components/SwipeCard.tsx#L54-L112)
- [smashed/page.tsx:326-348](file://src/app/[lang]/smashed/page.tsx#L326-L348)

### Deck and useDeck (Contextual Reference)
While the Smashed page uses disabled cards, the production swipe flow is implemented by `Deck` and `useDeck`:
- `useDeck` holds the deck queue, liked/disliked collections, stats, and persists votes via `/api/reviews/vote`.
- `Deck` wires keyboard and button inputs to `SwipeCard.triggerSwipe`, tracks analytics, and handles completion flows such as saving and redirecting to the review page.

This distinction clarifies why the Smashed page does not save new decisions: it is a read-only replay of already recorded votes.

```mermaid
sequenceDiagram
participant Deck as "Deck.tsx"
participant Hook as "useDeck.ts"
participant Card as "SwipeCard"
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

### Constants and Styling
- `constants.ts` centralizes swipe thresholds, animation durations, viewport breakpoints, device-tilt saturation, and progress bounds. These values influence how the card behaves during active swiping and how speeds scale across screen sizes.
- `SwipeCard.module.css` defines the card container, inner content transform target, dragging state, and stamp visuals.

These constants and styles ensure consistent motion and visual feedback across devices and contexts.

**Section sources**
- [constants.ts:1-69](file://src/lib/constants.ts#L1-L69)
- [SwipeCard.module.css:1-120](file://src/components/SwipeCard.module.css#L1-L120)

## Dependency Analysis
The Smashed page depends on:
- Authentication and language contexts for user identity and navigation language.
- API routes for reviews and list metadata.
- Shared components for layout, sidebar, thumbnail, visibility utilities, notifications, and share buttons.
- `SwipeCard` for rendering each reviewed card.

```mermaid
graph LR
Smashed["SmashedListsPage"] --> Auth["AuthContext"]
Smashed --> Lang["LanguageContext"]
Smashed --> API["/api/reviews*"]
Smashed --> Sidebar["Sidebar + SidebarItem"]
Smashed --> Thumbnail["ListThumbnail"]
Smashed --> Visibility["VisibilityUtils"]
Smashed --> Notification["useNotification"]
Smashed --> Card["SwipeCard (disabled)"]
```

**Diagram sources**
- [smashed/page.tsx:44-156](file://src/app/[lang]/smashed/page.tsx#L44-L156)
- [smashed/page.tsx:212-360](file://src/app/[lang]/smashed/page.tsx#L212-L360)

**Section sources**
- [smashed/page.tsx:44-156](file://src/app/[lang]/smashed/page.tsx#L44-L156)
- [smashed/page.tsx:212-360](file://src/app/[lang]/smashed/page.tsx#L212-L360)

## Performance Considerations
- Data loading is split into two phases: initial reviews plus list metadata, then per-review card details. This avoids fetching heavy card payloads until needed.
- The Smashed page renders cards in disabled mode, avoiding expensive pointer event handling and animation loops while preserving visual fidelity.
- For active swiping, `Deck` preloads upcoming images and depth assets to reduce jank when cards are promoted. This optimization is not required in the Smashed page because cards are static.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- No reviews appear: Ensure the user is authenticated and that `/api/reviews?userId=...` returns data. Check network errors and console logs around the review fetch.
- Missing list names or thumbnails: Verify `/api/smash-lists` returns list previews and that mapping logic finds the correct list ID.
- Visibility updates fail: Confirm the PUT request to `/api/reviews/{id}` succeeds and that the response updates local state. Inspect error handling paths and alerts.
- Copy link not working: Validate that the built URL includes the correct language path and that clipboard permissions are available.
- Disabled cards still respond to gestures: Ensure `disabled={true}` is passed to `SwipeCard` in the review grid and that no other prop enables interactivity.

**Section sources**
- [smashed/page.tsx:57-125](file://src/app/[lang]/smashed/page.tsx#L57-L125)
- [smashed/page.tsx:184-206](file://src/app/[lang]/smashed/page.tsx#L184-L206)
- [smashed/page.tsx:326-348](file://src/app/[lang]/smashed/page.tsx#L326-L348)

## Conclusion
The Smashed page provides a focused, read-only view of past swipe sessions. It composes shared components to load and display review data, manage visibility, and render each card through a disabled `SwipeCard`. While the active swipe experience is handled by `Deck` and `useDeck`, the Smashed page reuses the card’s visual layer to let users inspect their decisions without altering state. This separation keeps the review interface simple, performant, and consistent with the rest of the application’s design system.