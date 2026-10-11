# Analytics Tracking System

<cite>
**Referenced Files in This Document**
- [AnalyticsTracker.tsx](file://src/components/AnalyticsTracker.tsx)
- [tracker.ts](file://src/lib/analytics/tracker.ts)
- [events.ts](file://src/lib/analytics/events.ts)
- [route.ts](file://src/app/api/events/route.ts)
- [analytics.ts](file://src/db/repositories/analytics.ts)
- [schema.ts](file://src/db/schema.ts)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [CreateListButton.tsx](file://src/components/CreateListButton.tsx)
</cite>

## Update Summary
**Changes Made**
- Updated Event Registry section to document the new navCreateList event for list creation tracking
- Added Navigation Bar Integration section to explain how the Create List button tracks user interactions
- Enhanced Event Names table to include the new navigation event
- Updated Architecture Overview to reflect the complete navigation tracking flow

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
This document explains the Analytics Tracking System used by the application to capture user interactions and page navigation, normalize and validate events on the server, and persist them into a high-performance analytics schema. The system is designed to be non-blocking for the UI, resilient to failures, and efficient at scale through batching, dictionary encoding, and optimized database indexes. **Updated**: The system now includes comprehensive navigation tracking including the new list creation feature from the navigation bar.

## Project Structure
The analytics system spans client components, a shared event registry, a Next.js API route, and a Drizzle-backed data layer:

- Client instrumentation:
  - A zero-render component that wires page view tracking and delegated click tracking across the app.
  - A tracker module that queues events, manages sessions, and flushes batches to the server.
- Shared definitions:
  - Centralized event names, payload types, route normalization, and ignore rules.
- Server ingestion:
  - An API route that authenticates requests, validates payloads, and persists events.
- Data persistence:
  - Repository functions that resolve dictionaries (event types, routes, users) and insert fact rows with enhanced neon-http driver compatibility.
  - Database schema defining small dictionary tables and an append-only fact table with time-based indexes.

```mermaid
graph TB
subgraph "Client"
AT["AnalyticsTracker.tsx"]
TR["tracker.ts"]
EV["events.ts"]
TN["TopNav.tsx"]
CLB["CreateListButton.tsx"]
end
subgraph "Server"
API["/api/events/route.ts"]
REPO["db/repositories/analytics.ts"]
DB["PostgreSQL (Drizzle)"]
end
AT --> TR
TR --> EV
TR --> API
TN --> CLB
CLB --> EV
API --> REPO
REPO --> DB
```

**Diagram sources**
- [AnalyticsTracker.tsx:1-63](file://src/components/AnalyticsTracker.tsx#L1-L63)
- [tracker.ts:1-194](file://src/lib/analytics/tracker.ts#L1-L194)
- [events.ts:1-155](file://src/lib/analytics/events.ts#L1-L155)
- [TopNav.tsx:1-425](file://src/components/TopNav.tsx#L1-L425)
- [CreateListButton.tsx:1-78](file://src/components/CreateListButton.tsx#L1-L78)
- [route.ts:1-109](file://src/app/api/events/route.ts#L1-L109)
- [analytics.ts:1-166](file://src/db/repositories/analytics.ts#L1-L166)

**Section sources**
- [AnalyticsTracker.tsx:1-63](file://src/components/AnalyticsTracker.tsx#L1-L63)
- [tracker.ts:1-194](file://src/lib/analytics/tracker.ts#L1-L194)
- [events.ts:1-155](file://src/lib/analytics/events.ts#L1-L155)
- [TopNav.tsx:1-425](file://src/components/TopNav.tsx#L1-L425)
- [CreateListButton.tsx:1-78](file://src/components/CreateListButton.tsx#L1-L78)
- [route.ts:1-109](file://src/app/api/events/route.ts#L1-L109)
- [analytics.ts:1-166](file://src/db/repositories/analytics.ts#L1-L166)
- [schema.ts:115-166](file://src/db/schema.ts#L115-L166)

## Core Components
- Client tracker: Initializes session, detects mobile device state, caches Firebase tokens, and schedules batched flushes via keepalive fetch. It enforces production-only behavior and ignores automation environments.
- Event registry: Defines all tracked event names, categorical encodings, route normalization, and ignored paths to ensure consistency between client and server.
- Ingest API: Authenticates requests using Firebase tokens, sanitizes and bounds incoming payloads, and delegates to the repository for persistence.
- Repository: Resolves surrogate keys and dictionary IDs for users, event types, and routes; performs a single multi-row insert into the fact table with enhanced neon-http driver compatibility.
- Schema: Uses small dictionary tables for event names and routes, a user mapping table, and an append-only fact table with BRIN and composite indexes for time-series queries.

**Section sources**
- [tracker.ts:1-194](file://src/lib/analytics/tracker.ts#L1-L194)
- [events.ts:1-155](file://src/lib/analytics/events.ts#L1-L155)
- [route.ts:1-109](file://src/app/api/events/route.ts#L1-L109)
- [analytics.ts:1-166](file://src/db/repositories/analytics.ts#L1-L166)
- [schema.ts:115-166](file://src/db/schema.ts#L115-L166)

## Architecture Overview
The system follows a client-to-server pipeline with strict validation and efficient storage:

```mermaid
sequenceDiagram
participant UI as "React UI"
participant Comp as "AnalyticsTracker.tsx"
participant Trk as "tracker.ts"
participant Nav as "TopNav.tsx"
participant Btn as "CreateListButton.tsx"
participant API as "/api/events/route.ts"
participant Repo as "db/repositories/analytics.ts"
participant DB as "PostgreSQL"
UI->>Comp : User clicks or navigates
Comp->>Trk : trackEvent(name, payload)
Nav->>Btn : CreateListButton with analyticsId
Btn->>Trk : trackEvent(navCreateList)
Trk->>Trk : Queue event + scheduleFlush()
Trk->>API : POST /api/events (keepalive, Bearer token)
API->>API : verifyAuth(), sanitizeEvent()
API->>Repo : insertEvents(uid, events[])
Repo->>DB : Resolve user/event_type/route dicts (neon-http compatible)
Repo->>DB : INSERT analytics_events (multi-row)
DB-->>Repo : success
Repo-->>API : count
API-->>Trk : 204 No Content
```

**Diagram sources**
- [AnalyticsTracker.tsx:16-63](file://src/components/AnalyticsTracker.tsx#L16-L63)
- [tracker.ts:79-118](file://src/lib/analytics/tracker.ts#L79-L118)
- [TopNav.tsx:170-175](file://src/components/TopNav.tsx#L170-L175)
- [CreateListButton.tsx:60-78](file://src/components/CreateListButton.tsx#L60-L78)
- [route.ts:69-109](file://src/app/api/events/route.ts#L69-L109)
- [analytics.ts:107-152](file://src/db/repositories/analytics.ts#L107-L152)
- [schema.ts:143-166](file://src/db/schema.ts#L143-L166)

## Detailed Component Analysis

### Client Instrumentation: AnalyticsTracker.tsx
- Renders nothing and adds no render cost.
- Initializes the tracker once on mount.
- Emits page_view on real route changes, skipping ignored paths and deduplicating identical routes.
- Attaches a single passive capture-phase click listener that reads closest elements with data-analytics-id, validates names against the central registry, and tracks with optional meta and refId.

```mermaid
flowchart TD
Start(["Mount"]) --> Init["initTracker()"]
Init --> Nav["On route change"]
Nav --> CheckIgnored{"isIgnoredPath(pathname)?"}
CheckIgnored -- "Yes" --> End(["No-op"])
CheckIgnored -- "No" --> Dedup{"Same as lastRoute?"}
Dedup -- "Yes" --> End
Dedup -- "No" --> TrackPV["trackEvent(page_view)"]
TrackPV --> End
Click["Click captured"] --> FindTarget["closest('[data-analytics-id]')"]
FindTarget --> ValidName{"isTrackableName(id)?"}
ValidName -- "No" --> End
ValidName -- "Yes" --> TrackBtn["trackEvent(id, {meta, refId})"]
TrackBtn --> End
```

**Diagram sources**
- [AnalyticsTracker.tsx:16-63](file://src/components/AnalyticsTracker.tsx#L16-L63)
- [events.ts:69-80](file://src/lib/analytics/events.ts#L69-L80)
- [events.ts:133-155](file://src/lib/analytics/events.ts#L133-L155)

**Section sources**
- [AnalyticsTracker.tsx:1-63](file://src/components/AnalyticsTracker.tsx#L1-L63)

### Tracker Module: tracker.ts
- Production gating: only enabled in production browser tabs; disabled in headless automation.
- Session management: persists a UUID in sessionStorage (fallback to in-memory if unavailable).
- Mobile detection: uses media query and listens for changes.
- Auth integration: subscribes to auth state changes, refreshes cached Firebase token periodically, and flushes queued events when a token becomes available.
- Flushing strategy: batches up to a threshold or after idle timeout; uses keepalive fetch with Authorization header; never throws or blocks UI.

```mermaid
flowchart TD
Enable["computeEnabled()"] --> |true| Init["initTracker()"]
Enable --> |false| Stop["No-op"]
Init --> Session["readSessionId()"]
Init --> Mobile["detect isMobile"]
Init --> Auth["onAuthStateChanged + refreshToken()"]
Auth --> FlushReady{"token present?"}
FlushReady -- "No" --> Wait["Hold queue"]
FlushReady -- "Yes" --> Flush["flush()"]
Flush --> Keepalive["POST /api/events (keepalive)"]
Track["trackEvent()"] --> Queue["push to queue"]
Queue --> Schedule["scheduleFlush()"]
Schedule --> Flush
```

**Diagram sources**
- [tracker.ts:54-118](file://src/lib/analytics/tracker.ts#L54-L118)
- [tracker.ts:120-167](file://src/lib/analytics/tracker.ts#L120-L167)
- [tracker.ts:169-194](file://src/lib/analytics/tracker.ts#L169-L194)

**Section sources**
- [tracker.ts:1-194](file://src/lib/analytics/tracker.ts#L1-L194)

### Event Registry: events.ts
- Central source of truth for event names, payload shapes, categorical encodings, and route normalization.
- Enforces allowed names and length limits to prevent abuse.
- Normalizes routes by collapsing locale segments and UUIDs to keep the routes dictionary small.
- Ignores transient or development paths to avoid noise.

Key responsibilities:
- Define EVENT constants for all tracked actions including navigation events (navSoundToggle, navProfileOpen, navSignIn, navMenuOpen, navLanguage, navHome, **navCreateList**), deck controls, home screen interactions, playing screen events, loading overlay events, editor buttons, and server-side mutation facts.
- Provide isTrackableName to whitelist event names.
- Provide pathnameToRoute and isIgnoredPath for consistent routing metadata.
- Encode categorical values compactly (e.g., swipe method and direction).

**Updated**: Added support for the new navCreateList event that tracks list creation interactions from the navigation bar, enabling comprehensive analytics for user journey through the list creation workflow.

**Section sources**
- [events.ts:1-155](file://src/lib/analytics/events.ts#L1-L155)

### Navigation Bar Integration: TopNav.tsx and CreateListButton.tsx
- The TopNav component integrates the CreateListButton with analytics tracking for list creation functionality.
- CreateListButton provides a reusable component that renders either as a Link (in navbar) or Button (in sidebar) with proper analytics attribution.
- The navigation bar "Create List" button triggers the navCreateList event when clicked, providing visibility into user intent to create lists.

Implementation details:
- TopNav.tsx imports and uses CreateListButton with analyticsId set to EVENT.navCreateList
- CreateListButton accepts analyticsId prop and applies it to both Link and Button variants
- The component supports deep-linking to the editor's guided list creation flow
- Proper handling of guest vs authenticated user states with appropriate labels

```mermaid
flowchart TD
User["User clicks 'Create List'"] --> TopNav["TopNav.tsx"]
TopNav --> CreateListBtn["CreateListButton.tsx"]
CreateListBtn --> Analytics["data-analytics-id='nav.create_list'"]
Analytics --> Tracker["AnalyticsTracker captures event"]
Tracker --> TrackEvent["trackEvent('nav.create_list')"]
```

**Diagram sources**
- [TopNav.tsx:170-175](file://src/components/TopNav.tsx#L170-L175)
- [CreateListButton.tsx:60-78](file://src/components/CreateListButton.tsx#L60-L78)

**Section sources**
- [TopNav.tsx:170-175](file://src/components/TopNav.tsx#L170-L175)
- [CreateListButton.tsx:1-78](file://src/components/CreateListButton.tsx#L1-L78)

### Ingest API: /api/events/route.ts
- Authenticates requests using Firebase tokens; silently drops unauthenticated requests.
- Validates and bounds incoming fields:
  - Name must be known and within length limits.
  - Route is re-normalized and bounded.
  - Numeric fields validated; refId must be a valid UUID.
  - Props JSON size capped.
- Sanitizes and filters invalid events, then calls the repository to persist.

```mermaid
sequenceDiagram
participant C as "Client"
participant R as "route.ts"
participant V as "verifyAuth()"
participant S as "sanitizeEvent()"
participant I as "insertEvents()"
C->>R : POST {sessionId, events[]}
R->>V : verifyAuth(request)
alt authenticated
R->>S : sanitize each event
S-->>R : valid events[]
R->>I : insertEvents(userId, events[])
I-->>R : count
R-->>C : 204 No Content
else not authenticated
R-->>C : 204 No Content
end
```

**Diagram sources**
- [route.ts:69-109](file://src/app/api/events/route.ts#L69-L109)
- [route.ts:30-67](file://src/app/api/events/route.ts#L30-L67)

**Section sources**
- [route.ts:1-109](file://src/app/api/events/route.ts#L1-L109)

### Repository: db/repositories/analytics.ts
- Resolves user surrogate key with upsert semantics.
- Dictionary-encodes event names and routes in parallel using SQL CTEs with upserts and union selects.
- Performs a single multi-row insert into the fact table, preserving order via event_id.
- Provides logEventServer for authoritative mutation facts emitted from API handlers.

**Updated**: Critical fix applied for neon-http driver compatibility. The `resolveEventTypes()` and `resolveRoutes()` functions now properly handle JavaScript arrays by expanding them into `ARRAY[...]` SQL constructs instead of direct parameter binding. This prevents the neon-http driver from stringifying arrays incorrectly (e.g., `String(['a']) -> 'a'`), which would result in malformed array literals being sent to the database.

```mermaid
flowchart TD
Start(["insertEvents(uid, events[])"]) --> Keys["resolveUserKey(uid)"]
Keys --> Dicts["resolveEventTypes(names), resolveRoutes(routes)"]
Dicts --> ArrayExpand["Expand JS arrays to ARRAY[...] SQL constructs"]
ArrayExpand --> MapRows["Map events to rows with ids"]
MapRows --> Insert["INSERT analytics_events (multi-row)"]
Insert --> Done(["Return count"])
```

**Diagram sources**
- [analytics.ts:33-49](file://src/db/repositories/analytics.ts#L33-L49)
- [analytics.ts:53-80](file://src/db/repositories/analytics.ts#L53-L80)
- [analytics.ts:83-106](file://src/db/repositories/analytics.ts#L83-L106)
- [analytics.ts:113-152](file://src/db/repositories/analytics.ts#L113-L152)

**Section sources**
- [analytics.ts:1-166](file://src/db/repositories/analytics.ts#L1-L166)

### Database Schema: src/db/schema.ts
- analytics_event_types: stores unique event names mapped to smallint IDs.
- analytics_routes: stores normalized routes mapped to smallint IDs.
- analytics_users: maps Firebase uids to surrogate bigserial keys.
- analytics_events: append-only fact table with:
  - event_id as ordering proxy
  - ts defaulting to now()
  - value, ref_id, meta, is_mobile, props columns
  - BRIN index on ts for time-range scans
  - Composite index on (event_type_id, ts) for type-based time series

```mermaid
erDiagram
ANALYTICS_USERS ||--o{ ANALYTICS_EVENTS : "user_key"
ANALYTICS_EVENT_TYPES ||--o{ ANALYTICS_EVENTS : "event_type_id"
ANALYTICS_ROUTES ||--o{ ANALYTICS_EVENTS : "route_id"
ANALYTICS_USERS {
bigint user_key PK
text uid UK
timestamp first_seen
}
ANALYTICS_EVENT_TYPES {
smallint event_type_id PK
text name UK
}
ANALYTICS_ROUTES {
smallint route_id PK
text route UK
}
ANALYTICS_EVENTS {
bigserial event_id
smallint event_type_id
bigint user_key
uuid session_id
smallint route_id
timestamp ts
real value
uuid ref_id
smallint meta
boolean is_mobile
jsonb props
}
```

**Diagram sources**
- [schema.ts:115-166](file://src/db/schema.ts#L115-L166)

**Section sources**
- [schema.ts:115-166](file://src/db/schema.ts#L115-L166)

## Dependency Analysis
- Client-side dependencies:
  - AnalyticsTracker depends on tracker and events modules for initialization, event emission, and path/name validation.
  - Tracker depends on events for route normalization and ignore logic, and on Firebase for auth token management.
  - TopNav depends on CreateListButton for list creation functionality and events for analytics tracking.
  - CreateListButton depends on events for analytics event identification.
- Server-side dependencies:
  - API route depends on authentication utilities and the repository for persistence.
  - Repository depends on Drizzle ORM and schema definitions for SQL generation and inserts with enhanced neon-http driver compatibility.
- External integrations:
  - Firebase Authentication for user identity and token issuance.
  - PostgreSQL via Drizzle for durable analytics storage with improved driver compatibility.

```mermaid
graph LR
AT["AnalyticsTracker.tsx"] --> TR["tracker.ts"]
TR --> EV["events.ts"]
TR --> FB["Firebase Auth"]
TR --> API["/api/events/route.ts"]
TN["TopNav.tsx"] --> CLB["CreateListButton.tsx"]
CLB --> EV
API --> AUTH["verifyAuth()"]
API --> REPO["db/repositories/analytics.ts"]
REPO --> SCHEMA["db/schema.ts"]
REPO --> DB["PostgreSQL (neon-http compatible)"]
```

**Diagram sources**
- [AnalyticsTracker.tsx:11-14](file://src/components/AnalyticsTracker.tsx#L11-L14)
- [tracker.ts:7-16](file://src/lib/analytics/tracker.ts#L7-L16)
- [TopNav.tsx:12-15](file://src/components/TopNav.tsx#L12-L15)
- [CreateListButton.tsx:1-5](file://src/components/CreateListButton.tsx#L1-L5)
- [route.ts:1-4](file://src/app/api/events/route.ts#L1-L4)
- [analytics.ts:1-9](file://src/db/repositories/analytics.ts#L1-L9)
- [schema.ts:115-166](file://src/db/schema.ts#L115-L166)

**Section sources**
- [AnalyticsTracker.tsx:11-14](file://src/components/AnalyticsTracker.tsx#L11-L14)
- [tracker.ts:7-16](file://src/lib/analytics/tracker.ts#L7-L16)
- [TopNav.tsx:12-15](file://src/components/TopNav.tsx#L12-L15)
- [CreateListButton.tsx:1-5](file://src/components/CreateListButton.tsx#L1-L5)
- [route.ts:1-4](file://src/app/api/events/route.ts#L1-L4)
- [analytics.ts:1-9](file://src/db/repositories/analytics.ts#L1-L9)
- [schema.ts:115-166](file://src/db/schema.ts#L115-L166)

## Performance Considerations
- Batching: Events are queued and flushed in batches to reduce network overhead.
- Dictionary encoding: Event names and routes are stored as smallints to minimize storage and improve query performance.
- Append-only fact table: Inserts preserve order via auto-incrementing event_id; wall-clock timestamps provide server-authoritative timing.
- Indexing: BRIN index on ts optimizes time-range scans; composite index on (event_type_id, ts) supports common analytical queries.
- Non-blocking UI: Tracker never awaits or throws; failed sends are fire-and-forget.
- Payload bounds: Strict limits on route length and props size protect dictionary and storage growth.
- **Database Driver Optimization**: Enhanced neon-http driver compatibility through proper array parameter handling, preventing serialization issues and improving query performance.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and mitigations:
- Events not appearing:
  - Ensure tracker is initialized and enabled in production environments.
  - Verify that the path is not ignored and the event name is whitelisted.
  - Confirm that a valid Firebase token is present before flush occurs.
- Silent drops:
  - Unauthenticated requests are dropped without error responses to avoid surfacing auth errors to clients.
  - Invalid or oversized payloads are sanitized or dropped to protect storage.
- Storage growth:
  - Monitor dictionary sizes; names and routes are bounded and normalized.
  - Review props usage; large objects are rejected beyond byte limits.
- Cleanup:
  - Legacy analytics_daily table has been removed via migration.
- **Neon-http Driver Issues**:
  - If experiencing database connection or query issues, verify that the ARRAY[...] SQL construct expansion is working correctly in the resolveEventTypes() and resolveRoutes() functions.
  - The fix ensures JavaScript arrays are properly expanded into individual scalar parameters rather than being stringified as single values.
  - Monitor database logs for any remaining array binding errors that might indicate driver compatibility issues.
- **Navigation Event Issues**:
  - If navCreateList events are not being tracked, verify that the CreateListButton component is properly integrated in TopNav.tsx.
  - Check that the analyticsId prop is correctly set to EVENT.navCreateList.
  - Ensure the data-analytics-id attribute is being applied to the rendered element.

**Section sources**
- [route.ts:69-109](file://src/app/api/events/route.ts#L69-L109)
- [events.ts:69-80](file://src/lib/analytics/events.ts#L69-L80)
- [events.ts:133-155](file://src/lib/analytics/events.ts#L133-L155)
- [analytics.ts:53-80](file://src/db/repositories/analytics.ts#L53-L80)
- [analytics.ts:83-106](file://src/db/repositories/analytics.ts#L83-L106)
- [TopNav.tsx:170-175](file://src/components/TopNav.tsx#L170-L175)
- [CreateListButton.tsx:60-78](file://src/components/CreateListButton.tsx#L60-L78)

## Conclusion
The Analytics Tracking System provides a robust, scalable, and low-impact mechanism for capturing user interactions and page views. By centralizing event definitions, enforcing strict validation, and optimizing storage with dictionary encoding and indexes, it balances fidelity with performance. The design ensures resilience—failures do not impact the UI—and offers a clear foundation for future analytics features such as dashboards and rollups. **Updated**: The recent addition of comprehensive navigation tracking, including the navCreateList event for list creation from the navigation bar, enhances the system's ability to track user journeys through key workflows. The recent fix for neon-http driver array binding issues ensures reliable data persistence across different database driver implementations, making the system more robust and maintainable.

[No sources needed since this section summarizes without analyzing specific files]