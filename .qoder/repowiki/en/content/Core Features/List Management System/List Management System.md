Based on my analysis of the codebase, I can now update the documentation to reflect the changes related to infinite scroll capabilities, offset-based pagination, and stable ordering through ascending ID tiebreaking. Here's the updated documentation:

# List Management System

<cite>
**Referenced Files in This Document**
- [schema.ts](file://src/db/schema.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [index.ts](file://src/db/index.ts)
- [page.tsx](file://src/app/[lang]/edit/page.tsx)
- [page.tsx](file://src/app/[lang]/smashed/page.tsx)
- [page.tsx](file://src/app/[lang]/home/page.tsx)
- [listPagination.ts](file://src/lib/listPagination.ts)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive documentation for infinite scroll capabilities with IntersectionObserver implementation
- Updated API endpoints section to document offset-based pagination parameters
- Enhanced repository pattern section to explain stable ordering through ascending ID tiebreaking
- Added new section covering client-side infinite scroll implementation
- Updated performance considerations to include pagination optimization strategies

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Infinite Scroll Implementation](#infinite-scroll-implementation)
7. [Offset-Based Pagination](#offset-based-pagination)
8. [Stable Ordering System](#stable-ordering-system)
9. [Dependency Analysis](#dependency-analysis)
10. [Performance Considerations](#performance-considerations)
11. [Troubleshooting Guide](#troubleshooting-guide)
12. [Conclusion](#conclusion)

## Introduction
This document explains the List Management System that powers creation, editing, organization, and consumption of swipeable lists (decks). It covers CRUD operations for lists, thumbnail management, visibility controls, sharing mechanisms, the Deck component architecture for swipe interactions, data models and database relationships, repository pattern usage, API endpoints, permissions and ownership validation, and performance optimization strategies for large lists. The system now includes enhanced infinite scroll capabilities with offset-based pagination and stable ordering through ascending ID tiebreaking.

## Project Structure
The list feature spans several layers:
- Data layer: Drizzle schema and repositories define entities and persistence logic.
- API layer: Next.js route handlers expose REST endpoints for list operations.
- UI layer: React components render decks, cards, thumbnails, and modals for editing and visibility.
- Hooks and utilities: Stateful hooks manage deck behavior; utility modules encapsulate business logic.

```mermaid
graph TB
subgraph "API Layer"
A1["/api/smash-lists"]
A2["/api/smash-lists/[list]"]
A3["/api/smash-lists/[list]/stats"]
end
subgraph "Data Layer"
D1["db/schema.ts"]
D2["db/repositories/lists.ts"]
D3["db/index.ts"]
end
subgraph "UI Layer"
U1["components/Deck.tsx"]
U2["components/SwipeCard.tsx"]
U3["components/ListThumbnail.tsx"]
U4["components/EditListThumbnailModal.tsx"]
U5["components/VisibilityChangeModal.tsx"]
U6["components/CopyLinkButton.tsx"]
U7["components/PlayListLink.tsx"]
U8["app/[lang]/home/page.tsx"]
end
subgraph "Hooks & Lib"
H1["hooks/useDeck.ts"]
L1["lib/smashLists.ts"]
L2["lib/listPagination.ts"]
end
A1 --> D2
A2 --> D2
A3 --> D2
D2 --> D1
D2 --> D3
U1 --> H1
U1 --> L1
U2 --> H1
U3 --> L1
U4 --> L1
U5 --> L1
U6 --> L1
U7 --> L1
U8 --> L2
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [index.ts](file://src/db/index.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [page.tsx](file://src/app/[lang]/home/page.tsx)
- [listPagination.ts](file://src/lib/listPagination.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [index.ts](file://src/db/index.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [page.tsx](file://src/app/[lang]/home/page.tsx)
- [listPagination.ts](file://src/lib/listPagination.ts)

## Core Components
- Repository layer: Encapsulates all list-related persistence operations with a consistent interface.
- API routes: Provide REST endpoints for creating, reading, updating, deleting lists and their metadata.
- Deck and SwipeCard: Render interactive swipeable cards with gestures and state transitions.
- Thumbnail and visibility modals: Manage list cover images and public/private states.
- Sharing utilities: Generate and copy shareable links to lists.
- Infinite scroll components: Handle progressive loading of large datasets.

Key responsibilities:
- Lists repository: CRUD for lists and list items, batch operations, filtering/sorting helpers, and pagination support.
- API handlers: Input validation, authorization checks, response formatting, and pagination parameter handling.
- Deck hook: Manages current card index, swipe direction, animations, and actions like smash/pass.
- UI components: Present list details, thumbnails, and user interactions.
- Home page: Implements infinite scroll with IntersectionObserver for progressive content loading.

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [page.tsx](file://src/app/[lang]/home/page.tsx)

## Architecture Overview
The system follows a layered architecture:
- Presentation: React components render decks and controls.
- Interaction: useDeck orchestrates swipe gestures and updates local state.
- Business logic: lib/smashLists provides shared utilities for list operations.
- Persistence: db/repositories/lists abstracts database access via Drizzle ORM.
- API: Next.js route handlers validate requests, enforce permissions, and delegate to repositories.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant API as "Next.js API Routes"
participant Repo as "Lists Repository"
participant DB as "Database"
participant UI as "Deck/UI Components"
Client->>API : Create/Update/Delete List
API->>Repo : Execute operation
Repo->>DB : Query/Mutation
DB-->>Repo : Result
Repo-->>API : Response payload
API-->>Client : JSON response
Client->>UI : Open list page
UI->>API : Fetch list by UUID
API->>Repo : Read list + items
Repo->>DB : SELECT list, items
DB-->>Repo : Rows
Repo-->>API : Enriched list
API-->>UI : List data
UI->>UI : Render Deck + Cards
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [index.ts](file://src/db/index.ts)
- [Deck.tsx](file://src/components/Deck.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)

## Detailed Component Analysis

### Data Models and Database Relationships
- List entity: Represents a user-owned or shared collection with metadata such as title, description, thumbnail URL, visibility, and timestamps.
- List item entity: Represents individual cards within a list, including content fields, ordering, and optional media references.
- Ownership and permissions: Each list has an owner identifier; visibility flags control public access. Shared lists may include collaborator roles.

```mermaid
erDiagram
LIST {
uuid id PK
string title
text description
string thumbnail_url
enum visibility
uuid owner_id FK
timestamp created_at
timestamp updated_at
}
LIST_ITEM {
uuid id PK
uuid list_id FK
text content
int order_index
string media_url
timestamp created_at
timestamp updated_at
}
LIST ||--o{ LIST_ITEM : contains
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)

### Repository Pattern Implementation
The repository encapsulates all list-related persistence logic:
- Create, read, update, delete operations for lists and list items.
- Batch inserts for adding multiple items efficiently.
- Filtering and sorting helpers for large datasets.
- Transactional boundaries where needed to maintain consistency.
- **Updated** Enhanced pagination support with offset-based queries and stable ordering through ascending ID tiebreaking.

Best practices:
- Validate inputs before mutations.
- Use transactions for multi-step writes.
- Return normalized payloads to the API layer.
- Implement deterministic ordering to ensure consistent pagination results.

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [index.ts](file://src/db/index.ts)

### API Endpoints for List Operations
Endpoints provide RESTful access to list functionality:
- POST /api/smash-lists: Create a new list with ownership and visibility settings.
- GET /api/smash-lists: Retrieve lists with pagination and filters.
- GET /api/smash-lists/[list]: Fetch a specific list by UUID, including items.
- PATCH /api/smash-lists/[list]: Update list metadata (title, description, thumbnail, visibility).
- DELETE /api/smash-lists/[list]: Delete a list (owner-only unless shared permissions allow).
- GET /api/smash-lists/[list]/stats: Aggregate statistics for analytics.

**Updated** Enhanced pagination parameters:
- `offset`: Number of records to skip (default: 0)
- `limit`: Maximum number of records to return (optional)
- `seed`: Session-specific seed for random-public lists to ensure consistent ordering across pages
- `scope`: Filter by "public", "random-public", or requires "ownerId" for "all"

Security and validation:
- Authentication checks ensure only authorized users can modify lists.
- Ownership validation prevents unauthorized edits.
- Visibility enforcement ensures public lists are accessible without auth when allowed.
- Offset validation clamps negative values to prevent invalid pagination.

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)

### Deck Component Architecture for Swipe Interactions
The Deck component renders a stack of SwipeCard instances and manages:
- Current card index and navigation.
- Gesture handling for swipe left/right/up/down.
- Animation states during transitions.
- Actions triggered by swipes (e.g., smash/pass), which update local state and optionally persist changes.

useDeck hook centralizes:
- Card state (current, previous, next).
- Swipe direction detection and thresholds.
- Callbacks for onSmash/onPass events.
- Integration with list data fetching and updates.

```mermaid
classDiagram
class Deck {
+renderCards()
+handleSwipe(direction)
+onAction(action)
}
class SwipeCard {
+renderContent()
+onPointerDown(e)
+onPointerMove(e)
+onPointerUp(e)
}
class UseDeck {
+currentIndex
+direction
+swipeThreshold
+onSmash()
+onPass()
}
Deck --> SwipeCard : "renders"
Deck --> UseDeck : "uses"
```

**Diagram sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)

**Section sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)

### Thumbnail Management
Thumbnail management includes:
- Uploading and storing images.
- Updating list metadata with the new thumbnail URL.
- Previewing and editing thumbnails via modal interfaces.

Workflow:
- User selects an image file.
- Upload handler processes and stores the image.
- List metadata is updated with the new thumbnail URL.
- UI refreshes to reflect the change.

**Section sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [smashLists.ts](file://src/lib/smashLists.ts)

### Visibility Controls and Permissions
Visibility controls allow owners to set lists as public or private:
- Public lists are discoverable and viewable without authentication.
- Private lists require authentication and ownership/collaboration permissions.

Permissions model:
- Owner can edit/delete regardless of visibility.
- Collaborators may have limited permissions based on role.
- Viewers can only view public lists or those they have access to.

**Updated** Fixed visual regression in visibility menu component by resolving duplicate light/dark mode CSS classes that caused color rendering issues when toggling between themes. The visibility menus now properly handle theme switching with consistent styling across different modes.

Implementation details:
- Theme-aware CSS classes using Tailwind's zinc color palette (`bg-zinc-900`, `text-white`, `text-zinc-400`)
- Consistent styling across edit and smashed pages
- Proper hover states and active indicators
- Responsive design for mobile and desktop views

**Section sources**
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [page.tsx](file://src/app/[lang]/edit/page.tsx:1369-1394)
- [page.tsx](file://src/app/[lang]/smashed/page.tsx:281-306)

### Sharing Mechanisms
Sharing features enable users to distribute lists:
- Generate shareable links containing the list UUID.
- Copy link button for quick sharing.
- Playlist-style links for direct playback/viewing.

Implementation highlights:
- Link generation uses list UUID and base URL.
- Clipboard integration for one-click copying.
- Optional deep links to open directly in the app.

**Section sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [smashLists.ts](file://src/lib/smashLists.ts)

### Practical Examples: List Creation Workflow
Typical workflow:
1. User opens create form.
2. Enters title, description, and optional thumbnail.
3. Submits form to POST /api/smash-lists.
4. Server validates input, creates list, returns list object.
5. UI navigates to list detail page.

Content addition patterns:
- Add single item via inline form.
- Bulk upload multiple items using batch endpoint.
- Reorder items via drag-and-drop or order indices.

Collaborative features:
- Invite collaborators via email or link.
- Assign roles (viewer, editor).
- Real-time sync of changes across devices.

[No sources needed since this section describes conceptual workflows]

### Real-Time Updates
Real-time capabilities can be implemented via:
- WebSocket connections for live collaboration.
- Polling endpoints for periodic updates.
- Optimistic UI updates with rollback on failure.

Recommendations:
- Use optimistic updates for better UX.
- Debounce frequent updates to reduce server load.
- Implement conflict resolution for concurrent edits.

[No sources needed since this section provides general guidance]

## Infinite Scroll Implementation
The home page implements sophisticated infinite scroll functionality using IntersectionObserver for efficient viewport detection:

### Key Features
- **Progressive Loading**: Loads initial page of lists, then progressively loads more as user scrolls
- **Session-Specific Randomization**: Uses a session seed to ensure consistent random ordering across pages
- **Deduplication Safety**: Client-side deduplication prevents showing the same list twice
- **Performance Optimization**: Debounced search, intersection observer for efficient scrolling detection
- **User Experience**: Loading indicators, empty states, and smooth transitions

### Implementation Details
The infinite scroll system consists of several coordinated components:

1. **State Management**: Tracks loading states, hasMore flag, and accumulated list data
2. **Intersection Observer**: Detects when sentinel element enters viewport to trigger loading
3. **Seed Management**: Generates unique session seeds for random-public list shuffling
4. **API Integration**: Handles offset-based pagination with proper error handling

```mermaid
flowchart TD
A[User Scrolls] --> B{Sentinel Visible?}
B --> |Yes| C[Check Loading State]
C --> |Not Loading| D[Fetch Next Page]
D --> E[Update State with New Lists]
E --> F[Dedupe Against Existing Lists]
F --> G[Append to Display]
B --> |No| H[Wait for Scroll]
C --> |Loading| H
```

**Diagram sources**
- [page.tsx](file://src/app/[lang]/home/page.tsx)

**Section sources**
- [page.tsx](file://src/app/[lang]/home/page.tsx)

## Offset-Based Pagination
The system now supports robust offset-based pagination for efficient handling of large datasets:

### API Parameters
- **offset**: Number of records to skip (clamped to >= 0)
- **limit**: Maximum records per page (optional, defaults to PUBLIC_LISTS_PAGE_SIZE)
- **seed**: Session-specific seed for consistent random ordering
- **scope**: Filter scope ("public", "random-public", or requires "ownerId")

### Backend Implementation
The repository layer implements pagination with deterministic ordering:

```typescript
// Stable ordering with ascending ID tiebreaker
.orderBy(
    desc(sql`coalesce(${queryParts.playCounts.playCount}, 0)`),
    desc(lists.createdAt),
    // Final unique tiebreaker: makes the order total so offset paging
    // can never return the same list twice.
    asc(lists.id)
)
```

### Client-Side Usage
The home page demonstrates proper pagination implementation:

```typescript
const fetchLists = useCallback(async (offset: number) => {
    const params = new URLSearchParams();
    params.set("scope", debouncedSearch ? PUBLIC_LISTS_SCOPE : RANDOM_PUBLIC_LISTS_SCOPE);
    if (debouncedSearch) params.set("query", debouncedSearch);
    else params.set("seed", seedRef.current);
    params.set("offset", String(offset));
    
    const res = await fetch(`/api/smash-lists?${params.toString()}`);
    const data = await res.json();
    setHasMore(data.length === PUBLIC_LISTS_PAGE_SIZE);
}, []);
```

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [page.tsx](file://src/app/[lang]/home/page.tsx)
- [listPagination.ts](file://src/lib/listPagination.ts)

## Stable Ordering System
The system implements a deterministic ordering mechanism to ensure consistent pagination results:

### Ordering Strategy
1. **Primary Sort**: Play count (descending) - most popular lists first
2. **Secondary Sort**: Creation date (descending) - newer lists preferred
3. **Final Tiebreaker**: List ID (ascending) - ensures unique, stable ordering

### Benefits
- **Consistent Pagination**: Same offset always returns the same results
- **No Duplicate Results**: Ascending ID tiebreaker prevents repeated entries
- **Predictable Behavior**: Users see consistent ordering across sessions with seed
- **Performance**: Efficient database queries with proper indexing

### Random Public Lists
For random-public lists, the system uses MD5 hashing with a session seed:
```typescript
const order = options.seed
    ? sql`md5(${lists.id} || ${options.seed})`
    : RANDOM_PUBLIC_LIST_ORDER;
```

This ensures that each browsing session gets a unique but consistent shuffle order.

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)

## Dependency Analysis
The following diagram illustrates key dependencies between components, hooks, libraries, and API routes:

```mermaid
graph LR
API1["/api/smash-lists/route.ts"] --> Repo["db/repositories/lists.ts"]
API2["/api/smash-lists/[list]/route.ts"] --> Repo
API3["/api/smash-lists/[list]/stats/route.ts"] --> Repo
Repo --> Schema["db/schema.ts"]
Repo --> DBIndex["db/index.ts"]
UI1["components/Deck.tsx"] --> Hook["hooks/useDeck.ts"]
UI2["components/SwipeCard.tsx"] --> Hook
UI3["components/ListThumbnail.tsx"] --> Lib["lib/smashLists.ts"]
UI4["components/EditListThumbnailModal.tsx"] --> Lib
UI5["components/VisibilityChangeModal.tsx"] --> Lib
UI6["components/CopyLinkButton.tsx"] --> Lib
UI7["components/PlayListLink.tsx"] --> Lib
Home["app/[lang]/home/page.tsx"] --> Pagination["lib/listPagination.ts"]
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [page.tsx](file://src/app/[lang]/home/page.tsx)
- [listPagination.ts](file://src/lib/listPagination.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [page.tsx](file://src/app/[lang]/home/page.tsx)
- [listPagination.ts](file://src/lib/listPagination.ts)

## Performance Considerations
Optimization strategies for large lists:
- **Pagination**: Load items in chunks to reduce initial payload size.
- **Virtualization**: Render only visible cards to minimize DOM overhead.
- **Caching**: Cache frequently accessed list data client-side.
- **Lazy loading**: Defer heavy operations until needed.
- **Debouncing**: Throttle rapid user actions like typing or resizing.
- **Efficient queries**: Use selective field retrieval and proper indexing.
- **Intersection Observer**: Use modern APIs for efficient scroll detection instead of scroll event listeners.
- **Memory management**: Clean up observers and event listeners properly.

**Updated** Infinite scroll optimizations:
- **Progressive Loading**: Load content incrementally as user scrolls
- **Session Seeding**: Ensure consistent random ordering across pagination
- **Client-Side Deduplication**: Prevent duplicate entries even with backend issues
- **Efficient State Updates**: Batch updates to minimize re-renders
- **Memory Cleanup**: Properly dispose of IntersectionObserver instances

Memory management:
- Clean up event listeners and timers.
- Avoid retaining large objects in state unnecessarily.
- Dispose of IntersectionObserver instances when components unmount.

Network efficiency:
- Compress responses where appropriate.
- Use conditional requests (ETag/Last-Modified) for caching.
- Implement proper error handling and retry logic for failed requests.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Permission errors: Verify ownership and visibility settings; ensure authenticated user has required roles.
- Thumbnail upload failures: Check file size limits, supported formats, and storage configuration.
- Swipe not working: Confirm gesture thresholds and pointer event bindings.
- Slow rendering: Enable virtualization and reduce re-renders via memoization.
- Data inconsistencies: Inspect transaction boundaries and error handling in repository methods.
- **Visual regression in visibility menus**: If experiencing color rendering issues when toggling between light/dark themes, verify that CSS classes are not duplicated and follow the established pattern using Tailwind's zinc color palette.
- **Infinite scroll not loading more**: Check IntersectionObserver setup, sentinel element visibility, and API offset parameters.
- **Duplicate lists appearing**: Verify client-side deduplication logic and backend ordering stability.
- **Random lists repeating**: Ensure session seed is maintained across pagination requests.

Debugging tips:
- Log API request/response payloads.
- Inspect network tab for failed requests.
- Use browser dev tools to monitor component state changes.
- Check for CSS class conflicts in visibility menu components.
- Monitor IntersectionObserver callbacks for scroll-triggered loading.
- Verify offset calculations and pagination parameters in API calls.

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [page.tsx](file://src/app/[lang]/edit/page.tsx:1369-1394)
- [page.tsx](file://src/app/[lang]/smashed/page.tsx:281-306)
- [page.tsx](file://src/app/[lang]/home/page.tsx)

## Conclusion
The List Management System provides a robust foundation for creating, editing, and interacting with swipeable lists. Its layered architecture separates concerns effectively, enabling scalability and maintainability. With the recent enhancements including infinite scroll capabilities, offset-based pagination, and stable ordering through ascending ID tiebreaking, the system now handles large datasets efficiently while maintaining consistent user experiences. By leveraging the repository pattern, well-defined API endpoints, intuitive UI components, and modern web APIs like IntersectionObserver, the system supports both individual and collaborative use cases. With attention to permissions, performance, real-time updates, and visual consistency across themes, it delivers a seamless user experience for managing large collections of content.