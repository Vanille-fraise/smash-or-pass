# Edit Screen Interactions

<cite>
**Referenced Files in This Document**
- [edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [constants.ts](file://src/lib/constants.ts)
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
This document explains the edit screen interactions for managing card lists and swiping through cards. It covers how users add, edit, reorder, and delete items; how drag-and-drop works on both desktop and touch; how images are uploaded and optimized; and how swipe gestures integrate with list data and persistence. The goal is to make the interaction model clear for both developers and non-technical readers.

## Project Structure
The edit experience spans a few key areas:
- Edit page: list management, item editing, drag-and-drop reordering, batch uploads, conflict resolution, and modal flows.
- Swipe deck: interactive card swiping with physics, animations, and parallax visuals.
- Image pipeline: upload, optimization, and storage integration.
- Constants: shared thresholds and animation timings that tune feel across components.

```mermaid
graph TB
subgraph "Edit Page"
EP["edit/page.tsx"]
DnD["@dnd-kit/core + sortable"]
Modal["EditListThumbnailModal.tsx"]
IU["ImageUpload.tsx"]
end
subgraph "Swipe Deck"
Deck["Deck.tsx"]
Card["SwipeCard.tsx"]
Hook["useDeck.ts"]
end
subgraph "Media"
ImgLib["imageUpload.ts"]
C["constants.ts"]
end
EP --> DnD
EP --> Modal
EP --> IU
Deck --> Card
Deck --> Hook
Card --> C
IU --> ImgLib
EP --> ImgLib
```

**Diagram sources**
- [edit/page.tsx:149-303](file://src/app/[lang]/edit/page.tsx#L149-L303)
- [Deck.tsx:34-117](file://src/components/Deck.tsx#L34-L117)
- [SwipeCard.tsx:113-199](file://src/components/SwipeCard.tsx#L113-L199)
- [useDeck.ts:19-197](file://src/hooks/useDeck.ts#L19-L197)
- [ImageUpload.tsx:20-149](file://src/components/ImageUpload.tsx#L20-L149)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)

**Section sources**
- [edit/page.tsx:305-800](file://src/app/[lang]/edit/page.tsx#L305-L800)
- [Deck.tsx:34-384](file://src/components/Deck.tsx#L34-L384)
- [SwipeCard.tsx:1-795](file://src/components/SwipeCard.tsx#L1-L795)
- [useDeck.ts:1-201](file://src/hooks/useDeck.ts#L1-L201)
- [ImageUpload.tsx:1-149](file://src/components/ImageUpload.tsx#L1-L149)
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [EditListThumbnailModal.tsx:1-99](file://src/components/EditListThumbnailModal.tsx#L1-L99)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)

## Core Components
- Edit page orchestrates list CRUD, item editing, drag-and-drop reordering, batch image processing, and conflict handling.
- SwipeCard implements pointer-based dragging, velocity-based swipe decisions, stamping feedback, and parallax tilt.
- Deck coordinates the active card stack, preloading, keyboard shortcuts, and completion flow.
- useDeck manages local state for liked/disliked sets, loading from lists, and persisting votes.
- ImageUpload and imageUpload.ts provide a unified path for file selection, drag-and-drop, paste, optimization, and upload.
- EditListThumbnailModal allows updating list name and thumbnail via the same image pipeline.

**Section sources**
- [edit/page.tsx:75-139](file://src/app/[lang]/edit/page.tsx#L75-L139)
- [SwipeCard.tsx:113-199](file://src/components/SwipeCard.tsx#L113-L199)
- [Deck.tsx:34-117](file://src/components/Deck.tsx#L34-L117)
- [useDeck.ts:19-197](file://src/hooks/useDeck.ts#L19-L197)
- [ImageUpload.tsx:20-149](file://src/components/ImageUpload.tsx#L20-L149)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)
- [EditListThumbnailModal.tsx:18-99](file://src/components/EditListThumbnailModal.tsx#L18-L99)

## Architecture Overview
The edit screen has two primary interaction modes:
- List editor mode: manage items (add/edit/delete/reorder), upload images, handle conflicts, and update list metadata.
- Swipe mode: interactively like/pass cards with rich motion and feedback.

```mermaid
sequenceDiagram
participant U as "User"
participant E as "Edit Page"
participant S as "SortableItem (dnd-kit)"
participant I as "ImageUpload"
participant L as "imageUpload.ts"
participant API as "API Routes"
U->>E : Open list
E->>API : GET /api/smash-lists/{id}?edit=true
API-->>E : Items[]
U->>S : Drag & drop reorder
S-->>E : onDragEnd(newOrder)
E->>API : PUT /api/smash-lists/{id} {cards}
U->>I : Drop/Paste image
I->>L : processAndUploadImage(file)
L->>API : POST /api/upload (presigned URL)
API-->>L : uploadUrl, publicUrl
L-->>I : {url, filename}
I-->>E : dataUrl or final URL
U->>E : Save changes
E->>API : PATCH/POST updates
```

**Diagram sources**
- [edit/page.tsx:101-139](file://src/app/[lang]/edit/page.tsx#L101-L139)
- [edit/page.tsx:149-303](file://src/app/[lang]/edit/page.tsx#L149-L303)
- [ImageUpload.tsx:29-82](file://src/components/ImageUpload.tsx#L29-L82)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)

## Detailed Component Analysis

### Edit Page: List Management and Item Editing
Responsibilities:
- Load lists and items, create/delete lists, and update list metadata (name, thumbnail, privacy).
- Add single items or batch-add multiple images with parallel uploads.
- Handle duplicate names during batch import with keep/replace/ignore strategies.
- Provide press-and-hold drag on touch to reorder items without interfering with scrolling.
- Open an edit panel when clicking a card; track changes and save only when modified.

Key interactions:
- Press-and-hold drag: A custom rAF loop scales the card body while held, adds a small bump and vibration, then eases back on release. Movement beyond tolerance cancels the hold.
- Reordering: dnd-kit provides sensors and sorting strategy; trailing clicks after drag are suppressed to avoid opening the edit panel unintentionally.
- Batch uploads: Parallel processing with progress notifications; conflict detection prompts user choice before proceeding.

```mermaid
flowchart TD
Start(["Open Edit Page"]) --> LoadLists["Load Lists and Items"]
LoadLists --> UserAction{"User Action?"}
UserAction --> |Add Item| OpenForm["Open Add/Edit Form"]
UserAction --> |Reorder| HoldDrag["Press-and-Hold Drag"]
UserAction --> |Batch Upload| SelectFiles["Select Files/Folder"]
HoldDrag --> Reorder["Update Order via dnd-kit"]
Reorder --> SaveOrder["PUT updated order"]
OpenForm --> Validate["Validate Name/Image"]
Validate --> |Valid| Upload["Upload Image(s)"]
Upload --> Persist["Persist Changes"]
SelectFiles --> Process["Parallel Process Images"]
Process --> Conflicts{"Name Conflicts?"}
Conflicts --> |Yes| Resolve["Resolve: Keep/Replace/Ignore"]
Conflicts --> |No| Persist
Resolve --> Persist
Persist --> Refresh["Refresh UI and Lists"]
Refresh --> End(["Done"])
```

**Diagram sources**
- [edit/page.tsx:305-800](file://src/app/[lang]/edit/page.tsx#L305-L800)
- [edit/page.tsx:149-303](file://src/app/[lang]/edit/page.tsx#L149-L303)

**Section sources**
- [edit/page.tsx:75-139](file://src/app/[lang]/edit/page.tsx#L75-L139)
- [edit/page.tsx:305-800](file://src/app/[lang]/edit/page.tsx#L305-L800)
- [edit/page.tsx:149-303](file://src/app/[lang]/edit/page.tsx#L149-L303)

### SwipeCard: Gesture Physics and Visual Feedback
Responsibilities:
- Track pointer events to compute drag distance, velocity, and rotation.
- Decide swipe direction based on threshold and momentum.
- Animate swipe-out with duration tuned by velocity and viewport width.
- Provide visual labels (LIKE/NOPE) and stamping effect for likes.
- Drive parallax tilt via a frame loop that reads hover/orbit inputs and publishes normalized tilt to ParallaxCanvas.

Key behaviors:
- Thresholds and speeds are derived from constants to ensure consistent feel across devices.
- On phone viewports, swipe distance and speed scale relative to screen size.
- Grab bubble pop scales the card body while held; this is also exposed to the preview panel for tuning.

```mermaid
sequenceDiagram
participant U as "User"
participant C as "SwipeCard"
participant P as "ParallaxCanvas"
participant D as "Deck"
U->>C : Pointer down
C->>C : Track dx/dy, velocity
C->>P : Publish tilt (normalized)
U->>C : Pointer move
C->>C : Update transform and progress
U->>C : Pointer up
alt Over threshold
C->>C : Animate swipe out
C->>D : onSwipe(direction)
else Not over threshold
C->>C : Reset drag
end
```

**Diagram sources**
- [SwipeCard.tsx:498-599](file://src/components/SwipeCard.tsx#L498-L599)
- [SwipeCard.tsx:601-664](file://src/components/SwipeCard.tsx#L601-L664)
- [Deck.tsx:119-182](file://src/components/Deck.tsx#L119-L182)

**Section sources**
- [SwipeCard.tsx:113-199](file://src/components/SwipeCard.tsx#L113-L199)
- [SwipeCard.tsx:498-599](file://src/components/SwipeCard.tsx#L498-L599)
- [SwipeCard.tsx:601-664](file://src/components/SwipeCard.tsx#L601-L664)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)

### Deck: Stack Management and Completion Flow
Responsibilities:
- Manage top/next cards, preload upcoming cards, and expose swipe actions.
- Handle keyboard shortcuts (arrow keys, P/S) to trigger swipes.
- On completion, wait for pending votes, fetch review ID, and navigate to the review page.

Key behaviors:
- Uses loader gates to coordinate overlay transitions during load and finish states.
- Computes stacked card scale based on swipe progress for smooth visual transitions.

**Section sources**
- [Deck.tsx:34-117](file://src/components/Deck.tsx#L34-L117)
- [Deck.tsx:119-182](file://src/components/Deck.tsx#L119-L182)
- [Deck.tsx:184-256](file://src/components/Deck.tsx#L184-L256)

### useDeck: State, Voting, and Loading
Responsibilities:
- Maintain deck, liked/disliked arrays, and stats.
- Load list data from API, map fields for parallax, and track totals/seen counts.
- Persist votes asynchronously and allow waiting for all pending votes.

Key behaviors:
- Maps backend card kinds to parallax types for correct rendering.
- Supports replay mode by resetting seen counters when appropriate.

**Section sources**
- [useDeck.ts:19-197](file://src/hooks/useDeck.ts#L19-L197)

### Image Upload Pipeline
Responsibilities:
- Accept files via drag-and-drop, file input, or clipboard paste.
- Analyze images for animation/transparency and choose optimal format and size limits.
- Optimize and upload via presigned URLs, returning public URLs for storage.

Key behaviors:
- Progress callbacks inform users of analysis, optimization, and upload stages.
- Unique filenames prevent collisions; formats adapt to preserve transparency or animation.

**Section sources**
- [ImageUpload.tsx:20-149](file://src/components/ImageUpload.tsx#L20-L149)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)

### Edit List Thumbnail Modal
Responsibilities:
- Allow editing list name and thumbnail using the same image upload flow.
- Provide paste support and preview removal.

**Section sources**
- [EditListThumbnailModal.tsx:18-99](file://src/components/EditListThumbnailModal.tsx#L18-L99)

## Dependency Analysis
- Edit page depends on dnd-kit for drag-and-drop, framer-motion for animations, and various UI components for modals and forms.
- SwipeCard depends on constants for thresholds and integrates with ParallaxCanvas for depth effects.
- Deck composes SwipeCard instances and uses useDeck for state and navigation.
- ImageUpload delegates to imageUpload.ts for processing and uploading.

```mermaid
graph LR
EP["edit/page.tsx"] --> DK["@dnd-kit/*"]
EP --> IMG["ImageUpload.tsx"]
IMG --> IL["imageUpload.ts"]
Deck["Deck.tsx"] --> SC["SwipeCard.tsx"]
Deck --> UD["useDeck.ts"]
SC --> CT["constants.ts"]
```

**Diagram sources**
- [edit/page.tsx:24-42](file://src/app/[lang]/edit/page.tsx#L24-L42)
- [ImageUpload.tsx:20-149](file://src/components/ImageUpload.tsx#L20-L149)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)
- [Deck.tsx:34-117](file://src/components/Deck.tsx#L34-L117)
- [SwipeCard.tsx:113-199](file://src/components/SwipeCard.tsx#L113-L199)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)

**Section sources**
- [edit/page.tsx:24-42](file://src/app/[lang]/edit/page.tsx#L24-L42)
- [Deck.tsx:34-117](file://src/components/Deck.tsx#L34-L117)
- [SwipeCard.tsx:113-199](file://src/components/SwipeCard.tsx#L113-L199)
- [ImageUpload.tsx:20-149](file://src/components/ImageUpload.tsx#L20-L149)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)

## Performance Considerations
- Parallel image uploads reduce total time for batch imports; progress updates keep users informed.
- Swipe animations are velocity-aware and viewport-adaptive to maintain responsiveness on smaller screens.
- Parallax surfaces are precomputed where possible to avoid heavy per-frame computations on the GPU.
- Press-and-hold drag uses requestAnimationFrame for smooth scaling and haptic feedback without blocking main thread.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate names during batch import: Use the conflict resolver to rename, replace, or ignore duplicates before adding.
- Images not uploading: Ensure file type is valid and network requests succeed; check progress messages for analysis/upload errors.
- Swipe feels inconsistent: Adjust thresholds and speeds via constants if needed; verify viewport detection for phone vs desktop behavior.
- Reorder click opens edit panel: Ensure drag activation guard prevents trailing clicks from triggering edit mode.

**Section sources**
- [edit/page.tsx:615-696](file://src/app/[lang]/edit/page.tsx#L615-L696)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)
- [SwipeCard.tsx:244-265](file://src/components/SwipeCard.tsx#L244-L265)
- [edit/page.tsx:465-489](file://src/app/[lang]/edit/page.tsx#L465-L489)

## Conclusion
The edit screen combines robust list management, intuitive drag-and-drop reordering, and a polished swipe experience. By centralizing image processing and leveraging responsive gesture logic, it delivers a consistent and efficient workflow for curating and reviewing card collections. Developers can extend or tune behavior through constants and modular components while maintaining clear separation between editing and swiping concerns.

[No sources needed since this section summarizes without analyzing specific files]