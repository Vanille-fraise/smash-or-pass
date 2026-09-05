# List Content Management

<cite>
**Referenced Files in This Document**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [Deck.module.css](file://src/components/Deck.module.css)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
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
This document explains the list content management features centered around the Deck component and swipe interactions. It covers how cards are rendered, how users interact via swipes, how state is managed with the useDeck hook, and how items are added, organized, and displayed within lists. It also addresses responsive design, accessibility, performance for large decks, and customization patterns for card appearance and behavior.

## Project Structure
The deck and swipe system spans UI components, hooks, data repositories, and Next.js pages:
- UI components: Deck and SwipeCard handle rendering and gesture logic.
- Hook: useDeck manages deck state, item ordering, and interaction feedback.
- Data layer: smashLists and database repositories manage list and review data.
- Page integration: The smash-list page orchestrates loading, displaying, and updating the deck.

```mermaid
graph TB
subgraph "UI"
Deck["Deck.tsx"]
SwipeCard["SwipeCard.tsx"]
end
subgraph "Hooks"
useDeck["useDeck.ts"]
end
subgraph "Data"
smashLists["smashLists.ts"]
listsRepo["lists.ts"]
reviewsRepo["reviews.ts"]
end
subgraph "Pages"
SmashListPage["[uuid]/page.tsx"]
end
SmashListPage --> Deck
Deck --> SwipeCard
Deck --> useDeck
useDeck --> smashLists
useDeck --> listsRepo
useDeck --> reviewsRepo
```

**Diagram sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)

**Section sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)

## Core Components
- Deck: Renders a stack of cards, handles swipe gestures, coordinates animations, and exposes callbacks for user actions (e.g., like, dislike). It composes SwipeCard instances and integrates with useDeck to reflect state changes.
- SwipeCard: Represents an individual card with touch/mouse event handling, visual feedback, and accessibility attributes. It renders media and metadata and responds to drag/swipe progress.
- useDeck: Centralized state manager for the deck including current index, card order, pending actions, and real-time updates. It provides methods to add/remove items, reorder, and trigger side effects on interactions.

Key responsibilities:
- Rendering pipeline: Deck selects the top card(s), passes props to SwipeCard, and applies styles/animations based on gesture progress.
- Gesture handling: Pointer/touch events translate into drag deltas, thresholds, and outcomes (swipe left/right or reset).
- State synchronization: useDeck persists and broadcasts changes to subscribers; it batches updates and debounces rapid interactions.

**Section sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)

## Architecture Overview
The deck architecture follows a unidirectional data flow:
- Page loads list data and initializes the deck.
- Deck subscribes to useDeck and renders SwipeCard instances.
- User gestures update local gesture state; upon threshold, useDeck commits the action and triggers API calls if needed.
- Real-time updates propagate back through useDeck to re-render the deck efficiently.

```mermaid
sequenceDiagram
participant Page as "Smash List Page"
participant Deck as "Deck Component"
participant Card as "SwipeCard"
participant Hook as "useDeck"
participant API as "Data Layer"
Page->>Deck : "Render deck with initial items"
Deck->>Hook : "Subscribe to deck state"
Deck->>Card : "Render top card with props"
Card->>Card : "Handle pointer/touch events"
Card-->>Deck : "Gesture progress and outcome"
Deck->>Hook : "Commit action (e.g., swipe right)"
Hook->>API : "Persist change / sync"
API-->>Hook : "Acknowledge / updated state"
Hook-->>Deck : "Emit new state"
Deck-->>Card : "Re-render next card"
```

**Diagram sources**
- [page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

## Detailed Component Analysis

### Deck Component
Responsibilities:
- Manages the visible stack and active card index.
- Coordinates gesture lifecycle and animation frames.
- Invokes useDeck methods for committing interactions.
- Applies responsive layout and accessibility attributes.

Implementation highlights:
- Uses requestAnimationFrame or CSS transforms for smooth transitions.
- Batches multiple interactions to avoid excessive re-renders.
- Exposes callbacks for analytics, sound effects, and haptics.

Customization points:
- Override render functions for card content.
- Provide custom animation curves and thresholds.
- Inject additional metadata into card props.

**Section sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [Deck.module.css](file://src/components/Deck.module.css)

### SwipeCard Component
Responsibilities:
- Captures pointer/touch input and computes drag vectors.
- Visualizes feedback (rotation, opacity, overlays).
- Emits semantic events for accessibility (aria-live regions, focus management).
- Renders media, titles, and contextual actions.

Implementation highlights:
- Debounced event listeners to reduce jank.
- Threshold-based decision for swipe completion vs. reset.
- Keyboard support for alternative navigation.

Customization points:
- Swap media rendering strategy (lazy loading, placeholders).
- Add overlays (emojis, badges) based on state.
- Adjust hit areas and sensitivity.

**Section sources**
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)

### useDeck Hook
Responsibilities:
- Maintains ordered list of items and current index.
- Provides methods to add, remove, reorder, and mark items as viewed.
- Handles real-time synchronization and optimistic updates.
- Emits events for interaction feedback (sound, analytics).

Implementation highlights:
- Immutable updates with minimal diffs to prevent full re-renders.
- Queueing and deduplication of rapid actions.
- Integration with persistence and remote sync.

Customization points:
- Configure thresholds and timing for swipe decisions.
- Plug in custom storage adapters.
- Extend event emitters for telemetry.

**Section sources**
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

### Swipe Flow Algorithm
The swipe algorithm translates raw pointer movements into actionable outcomes:

```mermaid
flowchart TD
Start(["Pointer Down"]) --> Track["Track Move Events"]
Track --> ComputeDelta["Compute Delta X/Y"]
ComputeDelta --> Threshold{"Exceeds Threshold?"}
Threshold --> |No| Reset["Reset Position"]
Threshold --> |Yes| Commit["Commit Swipe Action"]
Commit --> UpdateState["Update Deck State"]
UpdateState --> NextCard["Render Next Card"]
Reset --> End(["Idle"])
NextCard --> End
```

**Diagram sources**
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)

## Dependency Analysis
Component relationships and data flows:

```mermaid
classDiagram
class Deck {
+render()
+onGesture(progress)
+onAction(action)
}
class SwipeCard {
+onPointerDown(e)
+onPointerMove(e)
+onPointerUp(e)
+renderContent()
}
class UseDeck {
+state
+addItem(item)
+removeItem(id)
+reorder(from,to)
+commitAction(action)
}
class SmashLists {
+fetchList(uuid)
+updateList(list)
}
class ListsRepo {
+getById(id)
+updateById(id,data)
}
class ReviewsRepo {
+createReview(review)
+listByListId(listId)
}
Deck --> SwipeCard : "renders"
Deck --> UseDeck : "uses"
UseDeck --> SmashLists : "calls"
UseDeck --> ListsRepo : "reads/writes"
UseDeck --> ReviewsRepo : "reads/writes"
```

**Diagram sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

**Section sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

## Performance Considerations
- Virtualization: For large decks, render only visible cards and reuse nodes to minimize DOM size.
- Animation efficiency: Prefer CSS transforms and will-change hints; avoid layout thrashing.
- Event throttling: Throttle or debounce pointer events to maintain smooth interactions.
- Optimistic updates: Apply local state immediately and reconcile with server responses to reduce perceived latency.
- Image optimization: Lazy-load images, use appropriate sizes, and cache aggressively.
- Memoization: Memoize expensive computations and derived values in useDeck to prevent unnecessary re-renders.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Stutter during swipes: Ensure pointer events are passive where possible and avoid heavy work in move handlers.
- Inconsistent state after rapid actions: Verify that useDeck queues and deduplicates actions correctly.
- Accessibility regressions: Confirm aria roles, labels, and keyboard navigation are present on SwipeCard.
- Memory leaks: Clean up event listeners and timers when components unmount.
- Network errors: Implement retry logic and user feedback for failed API calls.

**Section sources**
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)

## Conclusion
The Deck and SwipeCard components provide a robust foundation for list content management with intuitive swipe interactions. The useDeck hook centralizes state and synchronization, enabling real-time updates and scalable performance. By following the customization and optimization guidelines, developers can tailor card appearance and behavior while maintaining responsiveness and accessibility across devices.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Responsive Design Considerations
- Adaptive card sizing: Scale card dimensions based on viewport width.
- Touch-friendly targets: Ensure minimum tap area and spacing.
- Orientation changes: Recalculate gesture thresholds and layout on orientation change.

[No sources needed since this section provides general guidance]

### Accessibility Features
- Keyboard navigation: Arrow keys or Enter/Space to simulate swipe actions.
- Screen reader support: Announce card content and action outcomes via aria-live.
- Focus management: Maintain logical focus order and restore focus after actions.

[No sources needed since this section provides general guidance]

### Customization Examples
- Card appearance: Modify styles in SwipeCard.module.css and override render functions in Deck.
- Behavior tweaks: Adjust thresholds and timing in useDeck configuration.
- Media handling: Integrate lazy loaders or placeholder strategies in SwipeCard.

[No sources needed since this section provides general guidance]