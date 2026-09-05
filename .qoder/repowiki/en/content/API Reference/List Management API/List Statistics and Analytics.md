# List Statistics and Analytics

<cite>
**Referenced Files in This Document**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/dashboard/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [schema.ts](file://src/db/schema.ts)
- [page.tsx](file://src/app/[lang]/dashboard/page.tsx)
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
This document provides detailed API documentation for list statistics and analytics endpoints. It focuses on the stats endpoint used to retrieve engagement metrics, view counts, interaction rates, and performance indicators for a given list. It also covers drilldown capabilities for detailed analytics, time-based filtering, metric aggregation, response schemas, caching strategies, performance optimization techniques, dashboard integration patterns, real-time update considerations, and data export approaches. Examples of analytics queries, metric calculations, and visualization implementations are included to help you integrate these endpoints effectively into dashboards and reports.

## Project Structure
The analytics functionality is implemented as Next.js API routes under the app directory:
- Stats endpoint per list: src/app/api/smash-lists/[list]/stats/route.ts
- Dashboard overview endpoint: src/app/api/dashboard/route.ts
- Drilldown endpoint for detailed analytics: src/app/api/dashboard/drilldown/route.ts
- Data access via repositories: src/db/repositories/lists.ts, src/db/repositories/reviews.ts
- Database schema definitions: src/db/schema.ts
- Dashboard UI consuming the APIs: src/app/[lang]/dashboard/page.tsx

```mermaid
graph TB
subgraph "API Routes"
A["/api/smash-lists/[list]/stats"] --> B["Stats Route Handler"]
C["/api/dashboard"] --> D["Dashboard Route Handler"]
E["/api/dashboard/drilldown"] --> F["Drilldown Route Handler"]
end
subgraph "Data Layer"
G["Lists Repository"]
H["Reviews Repository"]
I["Database Schema"]
end
subgraph "UI"
J["Dashboard Page"]
end
B --> G
B --> H
D --> G
D --> H
F --> G
F --> H
J --> B
J --> C
J --> E
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/dashboard/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [schema.ts](file://src/db/schema.ts)
- [page.tsx](file://src/app/[lang]/dashboard/page.tsx)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/dashboard/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [schema.ts](file://src/db/schema.ts)
- [page.tsx](file://src/app/[lang]/dashboard/page.tsx)

## Core Components
- Stats Endpoint (/api/smash-lists/[list]/stats): Returns aggregated metrics for a specific list such as views, interactions, engagement rate, and performance indicators. Supports optional time filters and grouping parameters.
- Dashboard Endpoint (/api/dashboard): Provides high-level metrics across lists or for a selected scope, suitable for dashboard tiles and summary charts.
- Drilldown Endpoint (/api/dashboard/drilldown): Enables detailed breakdown by dimensions (e.g., date, card, user segment), supporting granular analysis and export.

Key responsibilities:
- Input validation and parameter normalization (time ranges, groupings, pagination).
- Metric computation using repository functions that query the database according to the schema.
- Response shaping with consistent schemas for frontend consumption.
- Optional caching headers and error handling.

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/dashboard/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [schema.ts](file://src/db/schema.ts)

## Architecture Overview
The analytics pipeline follows a layered architecture:
- API layer: Next.js route handlers parse requests, validate inputs, and orchestrate calls to repositories.
- Repository layer: Encapsulates database queries and aggregations based on the schema.
- Data layer: Drizzle ORM schema defines entities and relationships; underlying storage holds list metadata, reviews, and events.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant StatsRoute as "Stats Route"
participant ListsRepo as "Lists Repository"
participant ReviewsRepo as "Reviews Repository"
participant DB as "Database"
Client->>StatsRoute : GET /api/smash-lists/{list}/stats?from=...&to=...&group=...
StatsRoute->>StatsRoute : Validate params & compute time window
StatsRoute->>ListsRepo : Fetch list context (visibility, owner)
StatsRoute->>ReviewsRepo : Query aggregated metrics (views, interactions)
ReviewsRepo->>DB : Execute aggregate queries
DB-->>ReviewsRepo : Aggregated results
ReviewsRepo-->>StatsRoute : Metrics payload
StatsRoute-->>Client : {metrics, timeframe, group}
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [schema.ts](file://src/db/schema.ts)

## Detailed Component Analysis

### Stats Endpoint (/api/smash-lists/[list]/stats)
Purpose:
- Retrieve list-specific engagement metrics including view counts, interaction counts, engagement rate, and performance indicators.
- Support time-based filtering (from/to), grouping (e.g., daily, weekly), and optional dimension filters.

Request parameters:
- list: UUID identifying the list.
- from, to: ISO timestamps defining the time window.
- group: Grouping granularity (e.g., day, week, month).
- additional filters: e.g., source, device, region if supported by the implementation.

Response schema:
- metrics: Object containing:
  - views: number
  - interactions: number
  - engagement_rate: number (percentage)
  - performance_indicators: object with keys like avg_time_on_page, conversion_rate, bounce_rate
- timeframe: Object with from and to timestamps
- group: string indicating grouping granularity
- data_points: Array of time-bucketed metrics when grouping is requested

Example usage:
- GET /api/smash-lists/{uuid}/stats?from=2024-01-01T00:00:00Z&to=2024-01-31T23:59:59Z&group=day

Caching strategy:
- Use cache-control headers for public read-only responses.
- Consider server-side memoization for repeated identical queries within short intervals.

Error handling:
- Return 404 when list not found or inaccessible.
- Return 400 for invalid parameters.
- Return 5xx for internal errors with structured error messages.

```mermaid
flowchart TD
Start(["Request Received"]) --> Validate["Validate 'list' and time params"]
Validate --> Valid{"Valid?"}
Valid --> |No| Err400["Return 400 Bad Request"]
Valid --> |Yes| FetchList["Fetch list context"]
FetchList --> Found{"List exists and accessible?"}
Found --> |No| Err404["Return 404 Not Found"]
Found --> |Yes| Aggregate["Aggregate metrics via repositories"]
Aggregate --> GroupCheck{"Grouping requested?"}
GroupCheck --> |Yes| Bucket["Compute time buckets"]
GroupCheck --> |No| BuildResp["Build flat metrics"]
Bucket --> BuildResp
BuildResp --> CacheHeaders["Set cache-control headers"]
CacheHeaders --> Return(["Return JSON response"])
Err400 --> End(["End"])
Err404 --> End
Return --> End
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

### Dashboard Endpoint (/api/dashboard)
Purpose:
- Provide high-level metrics for dashboard tiles and summary charts.
- Can aggregate across multiple lists or a selected subset.

Request parameters:
- scope: global, owner, or list-specific identifiers.
- from, to: Time window.
- metrics: Selective fields to include.

Response schema:
- summary: Object with totals and averages (e.g., total_views, total_interactions, avg_engagement_rate)
- trends: Time-series array for charting
- filters_applied: Object reflecting active filters

Usage example:
- GET /api/dashboard?scope=owner&from=2024-01-01T00:00:00Z&to=2024-01-31T23:59:59Z&metrics=views,interactions,engagement_rate

**Section sources**
- [route.ts](file://src/app/api/dashboard/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

### Drilldown Endpoint (/api/dashboard/drilldown)
Purpose:
- Enable detailed breakdown by dimensions such as date, card, user segment, or traffic source.
- Supports pagination and sorting for large datasets.

Request parameters:
- group_by: Dimension key (e.g., date, card_id, source)
- from, to: Time window
- page, limit: Pagination controls
- sort_by, sort_order: Sorting options

Response schema:
- rows: Array of dimension buckets with counts and metrics
- meta: Pagination info (page, limit, total)
- filters_applied: Active filter set

Usage example:
- GET /api/dashboard/drilldown?group_by=date&from=2024-01-01T00:00:00Z&to=2024-01-31T23:59:59Z&page=1&limit=100

**Section sources**
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

### Data Models and Relationships
The database schema defines core entities and relationships relevant to analytics:
- Lists: Metadata about each list (visibility, owner, timestamps).
- Reviews/Interactions: Events tied to lists/cards used to compute engagement metrics.
- Users: Ownership and segmentation information.

```mermaid
erDiagram
LIST {
uuid id PK
string owner_id FK
enum visibility
timestamp created_at
timestamp updated_at
}
REVIEW {
uuid id PK
uuid list_id FK
uuid user_id FK
enum action
timestamp occurred_at
}
USER {
uuid id PK
string email
timestamp created_at
}
LIST ||--o{ REVIEW : contains
USER ||--o{ LIST : owns
USER ||--o{ REVIEW : performs
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)

## Dependency Analysis
Component dependencies:
- Stats Route depends on Lists and Reviews repositories for data retrieval and aggregation.
- Dashboard and Drilldown routes similarly depend on repositories for scoped and filtered queries.
- Repositories rely on the database schema to construct queries and ensure type safety.

```mermaid
graph LR
StatsRoute["Stats Route"] --> ListsRepo["Lists Repository"]
StatsRoute --> ReviewsRepo["Reviews Repository"]
DashboardRoute["Dashboard Route"] --> ListsRepo
DashboardRoute --> ReviewsRepo
DrilldownRoute["Drilldown Route"] --> ListsRepo
DrilldownRoute --> ReviewsRepo
ListsRepo --> Schema["Schema Definitions"]
ReviewsRepo --> Schema
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/dashboard/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/dashboard/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [schema.ts](file://src/db/schema.ts)

## Performance Considerations
- Indexing: Ensure indexes on frequently filtered columns (e.g., occurred_at, list_id, user_id) to optimize aggregation queries.
- Query optimization: Use targeted SELECT clauses and avoid unnecessary joins; leverage pre-aggregation where possible.
- Caching: Apply appropriate cache-control headers for read-heavy endpoints; consider server-side memoization for identical requests.
- Pagination: Enforce reasonable limits on drilldown responses to prevent large payloads.
- Time windows: Restrict default maximum time ranges to reduce load; require explicit confirmation for large spans.
- Connection pooling: Configure database connection pools appropriately for concurrent requests.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid parameters: Validate from/to formats and ensure from <= to; return 400 with clear messages.
- Missing list: Verify list existence and accessibility; return 404 with contextual details.
- Slow queries: Check execution plans, add missing indexes, and consider materialized views for heavy aggregations.
- Large payloads: Enforce pagination and limit parameters; suggest client-side chunking for exports.
- Caching problems: Inspect cache-control headers and browser cache behavior; use cache busting for updates.

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/dashboard/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)

## Conclusion
The list statistics and analytics endpoints provide robust mechanisms to retrieve engagement metrics, view counts, interaction rates, and performance indicators. With drilldown capabilities, time-based filtering, and well-defined response schemas, they support comprehensive dashboard integrations. By applying caching strategies, optimizing queries, and enforcing pagination, the system remains performant under load. The provided examples and diagrams guide integration efforts for real-time updates and data export workflows.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Dashboard Integration Patterns
- Polling: Periodic GET requests to /api/dashboard with incremental time windows.
- Real-time updates: Consider WebSocket or Server-Sent Events for live metrics if supported by the backend.
- Visualization: Use time-series charts for trends, bar charts for dimension breakdowns, and KPI cards for summary metrics.

**Section sources**
- [page.tsx](file://src/app/[lang]/dashboard/page.tsx)
- [route.ts](file://src/app/api/dashboard/route.ts)

### Data Export Capabilities
- CSV/JSON export: Extend drilldown responses to support format selection and streaming for large datasets.
- Scheduled exports: Implement background jobs to generate periodic reports and store them in object storage.

**Section sources**
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)

### Example Analytics Queries and Calculations
- Engagement rate: interactions / views * 100
- Average time on page: sum(time_spent) / count(views)
- Conversion rate: conversions / interactions * 100

[No sources needed since this section provides general guidance]