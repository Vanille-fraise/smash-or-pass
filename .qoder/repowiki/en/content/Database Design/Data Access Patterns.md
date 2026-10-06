# Data Access Patterns

<cite>
**Referenced Files in This Document**
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/lib/listPagination.ts](file://src/lib/listPagination.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
</cite>

## Update Summary
**Changes Made**
- Updated repository pattern section to reflect enhanced database query patterns with proper ascending ID tiebreaking for stable pagination ordering
- Added detailed explanation of stable pagination implementation in the Lists Repository
- Enhanced pagination and sorting sections with specific examples of deterministic ordering strategies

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
This document explains the data access patterns used by the Smash or Pass application. It focuses on how database operations are organized using a repository pattern, how queries are constructed and optimized, and how transactions, caching, and concurrency are handled. It also provides guidance for testing data access layers and mock strategies for unit tests.

## Project Structure
The data layer is implemented with Drizzle ORM and organized under src/db. The schema is defined in TypeScript and migrated via SQL files. Repository modules encapsulate CRUD and complex queries for domain entities such as lists, reviews, and users. API routes call these repositories to perform data operations.

```mermaid
graph TB
subgraph "API Routes"
R1["reviews/route.ts"]
R2["reviews/vote/route.ts"]
R3["smash-lists/route.ts"]
R4["smash-lists/[list]/route.ts"]
R5["users/route.ts"]
R6["users/[uid]/route.ts"]
end
subgraph "Data Layer"
RepoLists["repositories/lists.ts"]
RepoReviews["repositories/reviews.ts"]
RepoUsers["repositories/users.ts"]
DBIndex["db/index.ts"]
Schema["db/schema.ts"]
end
subgraph "Database"
DBCfg["drizzle.config.ts"]
Migrations["drizzle/*.sql"]
end
R1 --> RepoReviews
R2 --> RepoReviews
R3 --> RepoLists
R4 --> RepoLists
R5 --> RepoUsers
R6 --> RepoUsers
RepoLists --> DBIndex
RepoReviews --> DBIndex
RepoUsers --> DBIndex
DBIndex --> Schema
DBIndex --> DBCfg
DBCfg --> Migrations
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Core Components
- Database connection and client initialization: central entry point for all DB interactions.
- Schema definitions: typed tables and relations that drive migrations and query generation.
- Repositories: per-domain modules encapsulating CRUD, filtering, sorting, pagination, and aggregation.
- API routes: thin controllers delegating to repositories and returning HTTP responses.

Key responsibilities:
- Connection management and configuration (pooling, timeouts).
- Type-safe query construction using Drizzle.
- Transaction boundaries around multi-step writes.
- Error handling and consistent error propagation.

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)

## Architecture Overview
The application follows a layered architecture:
- API routes receive requests, parse inputs, and delegate to repositories.
- Repositories implement the repository pattern, abstracting SQL details and exposing typed methods.
- The database layer uses Drizzle ORM with a configured connection pool and migration scripts.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "API Route"
participant Repo as "Repository"
participant DB as "Drizzle Client"
participant Store as "Database"
Client->>Route : "HTTP Request"
Route->>Repo : "Call method with parameters"
Repo->>DB : "Execute query/transaction"
DB-->>Repo : "Result set / status"
Repo-->>Route : "Typed result or error"
Route-->>Client : "HTTP Response"
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/index.ts](file://src/db/index.ts)

## Detailed Component Analysis

### Database Configuration and Connection Management
- Centralized client setup ensures consistent pooling, timeouts, and environment-specific settings.
- Drizzle config defines dialect, schema path, and migration metadata.
- Migration SQL files define the evolving schema.

Recommendations:
- Use connection pooling with appropriate min/max sizes based on expected concurrency.
- Set statement and idle timeouts to prevent resource leaks.
- Enable query logging in development for performance analysis.

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

### Schema Definitions
- Typed table definitions enable type-safe queries and reduce runtime errors.
- Relations and indexes should be declared to support common query patterns.

Guidelines:
- Define primary keys, unique constraints, and foreign keys explicitly.
- Add indexes on frequently filtered/sorted columns.
- Keep schema changes incremental via migrations.

**Section sources**
- [src/db/schema.ts](file://src/db/schema.ts)

### Repository Pattern Implementation

#### Lists Repository
Responsibilities:
- CRUD for smash lists.
- Filtering by owner, visibility, and tags.
- Sorting and pagination for list browsing.
- Aggregation endpoints for stats.

Common scenarios:
- Create a new list with default visibility.
- Update list metadata and thumbnail.
- Fetch paginated lists with optional filters and sort order.
- Compute aggregate counts for dashboard.

Optimization tips:
- Select only required fields to reduce payload size.
- Use indexed columns for WHERE clauses.
- Apply LIMIT/OFFSET or keyset pagination for large datasets.

**Enhanced Pagination with Stable Ordering**
The Lists Repository implements robust pagination with deterministic ordering to ensure consistent results across multiple requests. The `getPublicListPreviews` function uses a multi-level ordering strategy:

1. Primary sort by play count (descending)
2. Secondary sort by creation date (descending) 
3. **Final unique tiebreaker**: ascending list ID to ensure total ordering

This approach guarantees that offset-based pagination never returns duplicate records, even when multiple lists have identical play counts and creation dates. The ascending ID tiebreaker makes the ordering completely deterministic and stable.

```typescript
// Example of stable pagination ordering
.orderBy(
    desc(sql`coalesce(${queryParts.playCounts.playCount}, 0)`),
    desc(lists.createdAt),
    // Final unique tiebreaker: makes the order total so offset paging
    // can never return the same list twice.
    asc(lists.id)
)
```

**Section sources**
- [src/db/repositories/lists.ts:126-161](file://src/db/repositories/lists.ts#L126-L161)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)

#### Reviews Repository
Responsibilities:
- CRUD for review cards within a list.
- Voting logic with atomic updates.
- Filtering by list ID, status, and moderation flags.
- Pagination and sorting by creation time or votes.

Complex queries:
- Count votes per card.
- Aggregate review statistics per list.

Concurrency and consistency:
- Use transactions when updating vote counts and timestamps together.
- Implement optimistic locking if needed to avoid lost updates.

**Section sources**
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)

#### Users Repository
Responsibilities:
- User profile CRUD.
- Avatar upload linkage and metadata updates.
- Guest-to-registered user merge operations.

Transactions:
- Merge guest data into registered account atomically.
- Ensure referential integrity during merges.

**Section sources**
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)

### Transactions and Concurrency
- Wrap multi-step writes in transactions to maintain consistency.
- For high-concurrency counters (e.g., votes), prefer atomic increments or row-level locks.
- Avoid long-running transactions; keep them focused on write operations.

Best practices:
- Begin transaction at repository boundary.
- Commit on success, rollback on any error.
- Catch and translate database errors into application-level exceptions.

**Section sources**
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)

### Caching Strategies
- Cache read-heavy endpoints (e.g., list listings, public profiles) with short TTLs.
- Use cache invalidation on mutations (create/update/delete).
- Consider CDN caching for static assets and images.

Implementation notes:
- Choose an in-memory cache for single-process workloads or a distributed cache for scaled deployments.
- Validate cache keys to avoid collisions.
- Monitor hit rates and adjust TTLs accordingly.

[No sources needed since this section provides general guidance]

### Query Optimization Techniques
- Prefer selective SELECT columns to minimize network overhead.
- Leverage indexes on filter and sort columns.
- Use EXPLAIN plans to identify slow queries.
- Batch operations where possible to reduce round trips.

**Stable Pagination Strategy**
For reliable pagination, always include a unique identifier (like ID) as the final ORDER BY clause to ensure deterministic ordering. This prevents duplicate records from appearing across different pages when using OFFSET-based pagination.

[No sources needed since this section provides general guidance]

### Testing Data Access Layers
- Unit tests: Mock the database client or use an in-memory SQLite instance.
- Integration tests: Spin up a test database, run migrations, and execute real queries.
- Assertions: Verify returned types, side effects, and error conditions.

Mock strategies:
- Replace the Drizzle client with a mock that returns predefined results.
- Assert repository calls and transaction boundaries.
- Simulate failures to validate error handling paths.

[No sources needed since this section provides general guidance]

## Dependency Analysis
Repositories depend on the centralized DB client and schema definitions. API routes depend on repositories. Drizzle config and migrations define the underlying schema evolution.

```mermaid
graph LR
Routes["API Routes"] --> Repos["Repositories"]
Repos --> DBIndex["db/index.ts"]
DBIndex --> Schema["db/schema.ts"]
DBIndex --> DBCfg["drizzle.config.ts"]
DBCfg --> Migrations["drizzle/*.sql"]
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Performance Considerations
- Connection pooling: Tune pool size based on CPU cores and expected concurrent requests.
- Query selection: Only fetch necessary fields; avoid SELECT *.
- Indexing: Add indexes for frequent WHERE and ORDER BY columns.
- Pagination: Use keyset pagination for large result sets to avoid OFFSET cost.
- Caching: Cache hot reads with appropriate TTLs; invalidate on writes.
- Transactions: Keep them short and focused; avoid holding locks longer than necessary.

**Stable Pagination Performance**
When implementing stable pagination with ascending ID tiebreaking:
- Ensure the ID column is indexed for optimal performance
- Consider composite indexes for complex multi-column ORDER BY clauses
- Monitor query execution plans to verify index usage
- Balance between deterministic ordering and query performance

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Connection timeouts: Increase pool size or adjust timeouts; check network connectivity.
- Deadlocks: Reduce lock scope; reorder operations consistently; add retries for transient errors.
- Slow queries: Analyze EXPLAIN output; add missing indexes; refactor queries.
- Data inconsistency: Ensure proper transaction boundaries; verify atomic updates.
- Migration failures: Roll back to last known good state; inspect migration logs.
- **Pagination inconsistencies**: When experiencing duplicate records in paginated results, ensure your ORDER BY clauses include a unique identifier as the final tiebreaker.

Error handling strategy:
- Normalize database errors into application-level exceptions.
- Log contextual information without leaking sensitive data.
- Return meaningful HTTP status codes from API routes.

[No sources needed since this section provides general guidance]

## Conclusion
The Smash or Pass application employs a clear repository pattern over Drizzle ORM to encapsulate data access. By organizing queries, transactions, and optimizations within dedicated repositories, the codebase remains maintainable and scalable. The recent enhancements to stable pagination with ascending ID tiebreaking ensure reliable and predictable data retrieval across all paginated endpoints. Following the recommended practices for indexing, caching, and concurrency will further improve performance and reliability.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Example Scenarios

#### Filtering, Sorting, and Pagination
- Filter lists by owner, visibility, and tags.
- Sort by created_at or popularity.
- Paginate using LIMIT/OFFSET or cursor-based approach.
- **Implement stable ordering** with ascending ID as final tiebreaker to prevent duplicate records.

**Stable Pagination Example:**
```typescript
// Recommended pattern for stable pagination
.orderBy(
    desc(primarySortColumn),
    desc(secondarySortColumn),
    asc(uniqueId) // Always include unique ID as final tiebreaker
)
```

[No sources needed since this section provides general guidance]

#### Aggregation Queries
- Count total reviews per list.
- Sum votes per card.
- Compute average ratings across lists.

[No sources needed since this section provides general guidance]

#### Concurrent Access and Locking
- Atomic increment for vote counters.
- Row-level locks for critical sections.
- Optimistic concurrency checks for conflicting updates.

[No sources needed since this section provides general guidance]