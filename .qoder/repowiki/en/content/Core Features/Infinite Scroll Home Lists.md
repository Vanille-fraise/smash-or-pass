# Infinite Scroll Home Lists

<cite>
**Referenced Files in This Document**   
- [src/app/[lang]/home/page.tsx](file://src/app/[lang]/home/page.tsx)
- [src/lib/listPagination.ts](file://src/lib/listPagination.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/lib/smashLists.ts](file://src/lib/smashLists.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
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
This document explains how the home page implements infinite scroll for public smash lists. It covers the client-side list loading, search and randomization behavior, pagination constants, server route handling, repository queries, and data models. The goal is to make the feature understandable for both developers and non-technical readers while preserving precise code-level references.

## Project Structure
The infinite scroll feature spans a small set of focused files:
- Client home page component that renders the UI, manages local state, and triggers paginated fetches.
- A shared pagination constant used by both client and server.
- A Next.js API route that routes requests by scope and forwards them to the business layer.
- A business layer module that maps database results into frontend-friendly types.
- A database repository that builds SQL queries for public list previews and random selection.

```mermaid
graph TB
Client["Client Page<br/>src/app/[lang]/home/page.tsx"] --> API["API Route<br/>src/app/api/smash-lists/route.ts"]
API --> Business["Business Layer<br/>src/lib/smashLists.ts"]
Business --> Repo["Repository<br/>src/db/repositories/lists.ts"]
Repo --> DB["Database"]
Client --> Constants["Pagination Constant<br/>src/lib/listPagination.ts"]
```

**Diagram sources**
- [src/app/[lang]/home/page.tsx:137-204](file://src/app/[lang]/home/page.tsx#L137-L204)
- [src/app/api/smash-lists/route.ts:18-66](file://src/app/api/smash-lists/route.ts#L18-L66)
- [src/lib/smashLists.ts:195-203](file://src/lib/smashLists.ts#L195-L203)
- [src/db/repositories/lists.ts:126-169](file://src/db/repositories/lists.ts#L126-L169)
- [src/lib/listPagination.ts:1-5](file://src/lib/listPagination.ts#L1-L5)

**Section sources**
- [src/app/[lang]/home/page.tsx:1-318](file://src/app/[lang]/home/page.tsx#L1-L318)
- [src/lib/listPagination.ts:1-5](file://src/lib/listPagination.ts#L1-L5)
- [src/app/api/smash-lists/route.ts:1-148](file://src/app/api/smash-lists/route.ts#L1-L148)
- [src/lib/smashLists.ts:42-56](file://src/lib/smashLists.ts#L42-L56)
- [src/db/repositories/lists.ts:126-169](file://src/db/repositories/lists.ts#L126-L169)

## Core Components
- Client home page: Manages search input, debounced query, initial load, infinite scroll sentinel, scroll-depth analytics, and list rendering.
- Pagination constant: Shared page size for public list previews.
- API route: Parses request parameters, enforces security, selects scope logic, and returns list previews.
- Business layer: Maps database rows to typed preview objects and exposes functions for public and random lists.
- Repository: Builds efficient SQL queries with joins, counts, ordering, offset pagination, and deterministic random shuffling via seed.

Key responsibilities:
- Client: User interaction, state management, IntersectionObserver-based pagination trigger, deduplication safety net, and analytics events.
- Server: Scope routing, authentication checks, parameter validation, and delegating to repository functions.
- Repository: Stable ordering, total order tiebreakers, optional limit, and deterministic randomization.

**Section sources**
- [src/app/[lang]/home/page.tsx:25-204](file://src/app/[lang]/home/page.tsx#L25-L204)
- [src/lib/listPagination.ts:1-5](file://src/lib/listPagination.ts#L1-L5)
- [src/app/api/smash-lists/route.ts:18-66](file://src/app/api/smash-lists/route.ts#L18-L66)
- [src/lib/smashLists.ts:195-203](file://src/lib/smashLists.ts#L195-L203)
- [src/db/repositories/lists.ts:126-169](file://src/db/repositories/lists.ts#L126-L169)

## Architecture Overview
The infinite scroll flow connects the client’s user interactions to server-side data retrieval and back to rendered list items.

```mermaid
sequenceDiagram
participant User as "User"
participant Client as "HomePage<br/>page.tsx"
participant API as "GET /api/smash-lists<br/>route.ts"
participant Business as "smashLists.ts"
participant Repo as "lists.ts"
participant DB as "Database"
User->>Client : Open home page
Client->>Client : Generate session seed (random-public)
Client->>API : GET ?scope=random-public&seed=...&offset=0
API->>Business : getRandomPublicListPreviews(limit, offset, seed)
Business->>Repo : getRandomPublicListPreviews({limit, offset, seed})
Repo->>DB : Query public lists with deterministic shuffle
DB-->>Repo : List previews
Repo-->>Business : DbPublicListPreview[]
Business-->>API : PublicSmashListPreview[]
API-->>Client : JSON array
Client->>Client : Render grid + sentinel
User->>Client : Scroll to bottom
Client->>Client : IntersectionObserver detects sentinel
Client->>API : GET ?scope=random-public&seed=...&offset=nextOffset
API->>Business : getRandomPublicListPreviews(...)
Business->>Repo : getRandomPublicListPreviews(...)
Repo->>DB : Query next page
DB-->>Repo : List previews
Repo-->>Business : DbPublicListPreview[]
Business-->>API : PublicSmashListPreview[]
API-->>Client : JSON array
Client->>Client : Append new items + update hasMore
```

**Diagram sources**
- [src/app/[lang]/home/page.tsx:137-204](file://src/app/[lang]/home/page.tsx#L137-L204)
- [src/app/api/smash-lists/route.ts:18-66](file://src/app/api/smash-lists/route.ts#L18-L66)
- [src/lib/smashLists.ts:195-203](file://src/lib/smashLists.ts#L195-L203)
- [src/db/repositories/lists.ts:163-169](file://src/db/repositories/lists.ts#L163-L169)

## Detailed Component Analysis

### Client Home Page: Infinite Scroll and Search
Responsibilities:
- Manage local state for lists, search input, debounced search, loading states, and pagination flags.
- Generate a stable session seed for random-public lists so pages do not repeat.
- Debounce search input to reduce network calls.
- Fetch initial page and subsequent pages using an IntersectionObserver sentinel.
- Deduplicate appended items on the client side.
- Track scroll depth analytics once per visit.

Key behaviors:
- Initial load sets `loading` and populates the list array.
- Subsequent loads set `loadingMore` and append new items after deduplication.
- `hasMore` is derived from whether the returned array length equals the page size.
- When no more results are available, the sentinel is unmounted.
- Search switches scope to public lists and includes the query; otherwise it uses random-public with the session seed.

```mermaid
flowchart TD
Start(["Component Mount"]) --> InitSeed["Generate session seed"]
InitSeed --> FetchInitial["Fetch page 0"]
FetchInitial --> SetLoading["Set loading true"]
SetLoading --> BuildParams{"Search active?"}
BuildParams --> |Yes| ParamsPublic["scope=public<br/>query=search"]
BuildParams --> |No| ParamsRandom["scope=random-public<br/>seed=session"]
ParamsPublic --> CallAPI["GET /api/smash-lists"]
ParamsRandom --> CallAPI
CallAPI --> HandleResponse["Update lists<br/>Set hasMore based on page size"]
HandleResponse --> RenderGrid["Render list grid"]
RenderGrid --> SentinelCheck{"Sentinel visible?"}
SentinelCheck --> |Yes| FetchNext["Fetch next page with offset"]
FetchNext --> AppendDedupe["Append items<br/>dedupe by id"]
AppendDedupe --> UpdateHasMore["Update hasMore"]
UpdateHasMore --> RenderGrid
SentinelCheck --> |No| Idle["Idle until scroll"]
```

**Diagram sources**
- [src/app/[lang]/home/page.tsx:137-204](file://src/app/[lang]/home/page.tsx#L137-L204)

Important implementation details:
- Debounce delay prevents excessive searches.
- IntersectionObserver only triggers when not already loading or when more results are expected.
- `inFlightRef` guards against concurrent loads.
- Scroll-depth analytics use requestAnimationFrame throttling and emit once per visit.

**Section sources**
- [src/app/[lang]/home/page.tsx:25-204](file://src/app/[lang]/home/page.tsx#L25-L204)
- [src/app/[lang]/home/page.tsx:206-318](file://src/app/[lang]/home/page.tsx#L206-L318)

### Pagination Constant
Shared constant defining the number of items per page for public list previews. Both client and server rely on this value to determine pagination boundaries and to compute whether more results exist.

- Value: 20 items per page.
- Purpose: Keep client-side `hasMore` logic consistent with server-side limits.

**Section sources**
- [src/lib/listPagination.ts:1-5](file://src/lib/listPagination.ts#L1-L5)

### API Route: Scope Routing and Security
Responsibilities:
- Parse query parameters: scope, query, ownerId, offset, seed.
- Enforce security for owner-scoped access.
- Route to appropriate business function based on scope.
- Return JSON arrays of list previews.

Routing logic:
- If `ownerId` is present, verify authentication and ensure the requester owns the lists.
- Reject `scope=all` without `ownerId`.
- For `random-public`, call random preview function with limit, offset, and seed.
- For `public` or any query, call public preview function with optional limit and offset.

```mermaid
flowchart TD
Request["GET /api/smash-lists"] --> Parse["Parse params:<br/>scope, query, ownerId, offset, seed"]
Parse --> OwnerCheck{"ownerId provided?"}
OwnerCheck --> |Yes| AuthVerify["verifyAuth(request)"]
AuthVerify --> OwnerMatch{"userId matches ownerId?"}
OwnerMatch --> |No| Forbidden["Return 403"]
OwnerMatch --> |Yes| OwnedLists["getOwnedListSummaries(ownerId)"]
OwnedLists --> Respond["Return JSON"]
OwnerCheck --> |No| ScopeAll{"scope === all?"}
ScopeAll --> |Yes| BadRequest["Return 400"]
ScopeAll --> |No| RandomScope{"scope === random-public?"}
RandomScope --> |Yes| RandomFetch["getRandomPublicListPreviews(limit, offset, seed)"]
RandomScope --> |No| PublicFetch["getPublicListPreviews(query, limit?, offset)"]
RandomFetch --> Respond
PublicFetch --> Respond
```

**Diagram sources**
- [src/app/api/smash-lists/route.ts:18-66](file://src/app/api/smash-lists/route.ts#L18-L66)

**Section sources**
- [src/app/api/smash-lists/route.ts:18-66](file://src/app/api/smash-lists/route.ts#L18-L66)

### Business Layer: Data Mapping and API Functions
Responsibilities:
- Define typed preview structures consumed by the client.
- Map database rows to frontend-friendly types.
- Expose functions for public and random list previews.

Key types:
- `PublicSmashListPreview`: Contains list identifiers, names, thumbnails, creator info, item count, and play count.

Functions:
- `getPublicListPreviews(query?, limit?, offset?)`: Returns public list previews with optional search and pagination.
- `getRandomPublicListPreviews(limit?, offset?, seed?)`: Returns randomized public list previews with deterministic ordering via seed.

**Section sources**
- [src/lib/smashLists.ts:42-56](file://src/lib/smashLists.ts#L42-L56)
- [src/lib/smashLists.ts:162-178](file://src/lib/smashLists.ts#L162-L178)
- [src/lib/smashLists.ts:195-203](file://src/lib/smashLists.ts#L195-L203)

### Repository: SQL Queries and Deterministic Randomization
Responsibilities:
- Build efficient queries for public list previews including card counts and play counts.
- Provide stable ordering with unique tiebreakers to support offset pagination safely.
- Implement deterministic randomization using a seed for reproducible sessions.

Query characteristics:
- Joins lists with users and left-joins aggregated card counts and play counts.
- Orders by play count descending, creation date descending, and list id ascending to ensure total order.
- Supports optional limit and offset.
- Randomized queries accept a seed to pin shuffle across pages.

```mermaid
flowchart TD
BuildParts["Build query parts:<br/>cardCounts, playCounts, firstVerifiedCardThumbnail"] --> Select["Select preview fields:<br/>id, name, verifiedName,<br/>thumbnail, verifiedThumbnail,<br/>creator info, itemCount, playCount"]
Select --> Where["Where condition:<br/>search or privacy=public"]
Where --> OrderBy["Order by:<br/>playCount DESC, createdAt DESC, id ASC"]
OrderBy --> OffsetLimit{"Options include limit/offset?"}
OffsetLimit --> |Yes| Apply["Apply limit and offset"]
OffsetLimit --> |No| ReturnAll["Return all matching rows"]
Apply --> ReturnRows["Return DbPublicListPreview[]"]
ReturnAll --> ReturnRows
```

**Diagram sources**
- [src/db/repositories/lists.ts:76-124](file://src/db/repositories/lists.ts#L76-L124)
- [src/db/repositories/lists.ts:126-169](file://src/db/repositories/lists.ts#L126-L169)

**Section sources**
- [src/db/repositories/lists.ts:76-169](file://src/db/repositories/lists.ts#L76-L169)

## Dependency Analysis
The feature exhibits clear separation of concerns:
- Client depends on the API route and shared pagination constant.
- API route depends on business layer functions and auth utilities.
- Business layer depends on repository functions and user service for creator population.
- Repository depends on database schema and Drizzle query builder.

```mermaid
graph LR
Client["page.tsx"] --> API["route.ts"]
Client --> Constants["listPagination.ts"]
API --> Business["smashLists.ts"]
Business --> Repo["db/repositories/lists.ts"]
Repo --> DB["Database"]
```

**Diagram sources**
- [src/app/[lang]/home/page.tsx:137-204](file://src/app/[lang]/home/page.tsx#L137-L204)
- [src/app/api/smash-lists/route.ts:18-66](file://src/app/api/smash-lists/route.ts#L18-L66)
- [src/lib/smashLists.ts:195-203](file://src/lib/smashLists.ts#L195-L203)
- [src/db/repositories/lists.ts:126-169](file://src/db/repositories/lists.ts#L126-L169)
- [src/lib/listPagination.ts:1-5](file://src/lib/listPagination.ts#L1-L5)

**Section sources**
- [src/app/[lang]/home/page.tsx:137-204](file://src/app/[lang]/home/page.tsx#L137-L204)
- [src/app/api/smash-lists/route.ts:18-66](file://src/app/api/smash-lists/route.ts#L18-L66)
- [src/lib/smashLists.ts:195-203](file://src/lib/smashLists.ts#L195-L203)
- [src/db/repositories/lists.ts:126-169](file://src/db/repositories/lists.ts#L126-L169)
- [src/lib/listPagination.ts:1-5](file://src/lib/listPagination.ts#L1-L5)

## Performance Considerations
- Debounced search reduces unnecessary network requests during typing.
- IntersectionObserver avoids polling and efficiently triggers pagination only when needed.
- Client-side deduplication prevents duplicate items even if server ordering changes.
- Stable server-side ordering with a unique tiebreaker ensures safe offset pagination.
- Deterministic randomization via seed avoids repeated lists within a session.
- Scroll-depth analytics are throttled with requestAnimationFrame to minimize layout thrashing.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate items appearing: Ensure server ordering includes a unique tiebreaker and client appends with deduplication by id.
- Repeated lists across pages: Verify the session seed is generated once per search session and passed consistently with offset.
- No more results but sentinel remains: Confirm `hasMore` is set based on response length equaling the page size and that the sentinel is unmounted when false.
- Search not triggering updates: Check debounce timing and that the debounced value is used to build query parameters.
- Analytics not emitted: Ensure scroll event listeners are attached and the once-guard allows emission on pagehide.

**Section sources**
- [src/app/[lang]/home/page.tsx:137-204](file://src/app/[lang]/home/page.tsx#L137-L204)
- [src/app/[lang]/home/page.tsx:83-127](file://src/app/[lang]/home/page.tsx#L83-L127)

## Conclusion
The infinite scroll home lists feature combines a responsive client interface with robust server-side pagination and deterministic randomization. By sharing a pagination constant, enforcing secure scope routing, and building stable SQL queries, the system delivers smooth user experiences while maintaining correctness and performance. The architecture cleanly separates concerns, making it easier to extend or modify individual components without affecting the entire flow.

[No sources needed since this section summarizes without analyzing specific files]