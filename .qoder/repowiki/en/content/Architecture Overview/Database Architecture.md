# Database Architecture

<cite>
**Referenced Files in This Document**
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
- [drizzle/0009_modern_true_believers.sql](file://drizzle/0009_modern_true_believers.sql)
- [drizzle/0012_free_master_mold.sql](file://drizzle/0012_free_master_mold.sql)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
</cite>

## Update Summary
**Changes Made**
- Updated documentation to reflect removal of `emojis_enabled` column from users table via migration 0012_free_master_mold.sql
- Removed references to emoji functionality from user preferences section
- Updated schema diagrams to reflect current user table structure
- Revised user profile fields documentation to exclude emojis_enabled field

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
This document describes the database architecture for the Smash or Pass application. It focuses on the Drizzle ORM schema design, migration strategy, connection configuration, query optimization, indexing, data modeling principles, constraints, validation rules, backup and recovery procedures, data retention policies, scalability considerations, security measures, access control patterns, and monitoring approaches for production environments.

## Project Structure
The database layer is organized under src/db with a clear separation between schema definitions, database client initialization, and repository modules that encapsulate queries:
- Schema definitions live in src/db/schema.ts and define entities such as users, smash lists, reviews, votes, and relationships.
- The database client is initialized in src/db/index.ts using Drizzle's PostgreSQL client.
- Repository modules under src/db/repositories implement typed queries for users, lists, and reviews.
- Migrations are versioned SQL files under drizzle/, managed by Drizzle Kit.

```mermaid
graph TB
subgraph "Database Layer"
A["src/db/schema.ts"] --> B["src/db/index.ts"]
B --> C["src/db/repositories/users.ts"]
B --> D["src/db/repositories/lists.ts"]
B --> E["src/db/repositories/reviews.ts"]
end
subgraph "Migrations"
F["drizzle/0000_round_shaman.sql"]
G["drizzle/0001_melodic_emma_frost.sql"]
H["drizzle/0002_marvelous_kree.sql"]
I["drizzle/0003_white_human_cannonball.sql"]
J["drizzle/0004_legal_microchip.sql"]
K["drizzle/0005_smart_tigra.sql"]
L["drizzle/0009_modern_true_believers.sql"]
M["drizzle/0012_free_master_mold.sql"]
end
N["drizzle.config.ts"] --> F
N --> G
N --> H
N --> I
N --> J
N --> K
N --> L
N --> M
```

**Diagram sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
- [drizzle/0009_modern_true_believers.sql](file://drizzle/0009_modern_true_believers.sql)
- [drizzle/0012_free_master_mold.sql](file://drizzle/0012_free_master_mold.sql)

**Section sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Core Components
- Schema (src/db/schema.ts): Defines tables for users, smash lists, reviews, votes, and their relationships. Uses Drizzle's table definitions to enforce types and constraints at build time.
- Database Client (src/db/index.ts): Initializes the Drizzle instance connected to PostgreSQL via environment variables. Exposes typed db instance used across repositories.
- Repositories:
  - users.ts: User CRUD, profile updates, avatar handling, and user-scoped operations including motion preferences.
  - lists.ts: Smash list creation, updates, visibility toggles, and list-level statistics.
  - reviews.ts: Review lifecycle, card interactions, voting logic, and moderation hooks.

Key responsibilities:
- Enforce referential integrity through foreign keys.
- Provide type-safe queries via Drizzle's generated types.
- Centralize business logic around data access.
- Persist user preferences including device motion settings.

**Section sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

## Architecture Overview
The database architecture follows a layered approach:
- API routes call repository functions.
- Repositories use the Drizzle client to execute queries against PostgreSQL.
- Schema ensures consistent entity definitions and relationships.
- Migrations evolve the schema safely over time.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant API as "API Route"
participant Repo as "Repository"
participant DB as "Drizzle Client"
participant PG as "PostgreSQL"
Client->>API : "HTTP Request"
API->>Repo : "Call repository method"
Repo->>DB : "Execute typed query"
DB->>PG : "SQL statement"
PG-->>DB : "Result set"
DB-->>Repo : "Typed rows"
Repo-->>API : "Domain object(s)"
API-->>Client : "JSON Response"
```

**Diagram sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

## Detailed Component Analysis

### Data Model and Relationships
Entities and relationships:
- Users: Identity, profile, and account metadata including device motion preferences.
- Smash Lists: Owned by users; contain multiple reviews/cards.
- Reviews: Represent individual items within a list; may have status and ordering.
- Votes: Associated with reviews and users; track user preferences.

Relationships:
- One-to-many: User -> Smash Lists
- One-to-many: Smash List -> Reviews
- Many-to-many or one-to-many: Reviews <-> Votes (depending on normalization)

Constraints and validation:
- Primary keys ensure uniqueness.
- Foreign keys enforce referential integrity.
- Not-null and unique constraints protect critical fields.
- Enumerated values for statuses where applicable.

**Updated** Removed emojis_enabled boolean field from users table via migration 0012_free_master_mold.sql, simplifying user preferences to focus on core functionality like motion and sound controls.

```mermaid
erDiagram
USERS {
uuid id PK
string email UK
string display_name
boolean motion_enabled
boolean sounds_enabled
timestamp created_at
timestamp updated_at
}
SMASH_LISTS {
uuid id PK
uuid owner_id FK
string title
text description
enum status
timestamp created_at
timestamp updated_at
}
REVIEWS {
uuid id PK
uuid list_id FK
string content
enum status
int sort_order
timestamp created_at
timestamp updated_at
}
VOTES {
uuid id PK
uuid review_id FK
uuid voter_id FK
enum vote_type
timestamp created_at
}
USERS ||--o{ SMASH_LISTS : "owns"
SMASH_LISTS ||--o{ REVIEWS : "contains"
REVIEWS ||--o{ VOTES : "receives"
USERS ||--o{ VOTES : "casts"
```

**Diagram sources**
- [src/db/schema.ts](file://src/db/schema.ts)

**Section sources**
- [src/db/schema.ts](file://src/db/schema.ts)

### Migration Strategy
- Versioned SQL migrations under drizzle/ represent incremental changes.
- Each file corresponds to a specific schema evolution step.
- Drizzle Kit manages applying and rolling back migrations.

Upgrade procedure:
- Generate new migration when schema changes.
- Apply migration to development, staging, then production.
- Validate data integrity post-migration.

Rollback procedure:
- Use Drizzle Kit rollback commands to revert to previous state.
- Ensure backward compatibility during partial rollouts.

**Updated** Added migration 0012_free_master_mold.sql which drops the emojis_enabled column from the users table, streamlining the user preference system.

```mermaid
flowchart TD
Start(["Start"]) --> Dev["Develop schema change"]
Dev --> Gen["Generate migration"]
Gen --> TestDev["Apply to dev DB"]
TestDev --> Validate{"Validated?"}
Validate --> |No| Fix["Fix migration"]
Fix --> Gen
Validate --> |Yes| Stage["Promote to staging"]
Stage --> ApplyStage["Apply migration"]
ApplyStage --> SmokeTest["Smoke tests pass?"]
SmokeTest --> |No| Rollback["Rollback staging"]
SmokeTest --> |Yes| Prod["Promote to production"]
Prod --> ApplyProd["Apply migration"]
ApplyProd --> Monitor["Monitor metrics"]
Monitor --> End(["Done"])
```

**Diagram sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
- [drizzle/0009_modern_true_believers.sql](file://drizzle/0009_modern_true_believers.sql)
- [drizzle/0012_free_master_mold.sql](file://drizzle/0012_free_master_mold.sql)

**Section sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
- [drizzle/0009_modern_true_believers.sql](file://drizzle/0009_modern_true_believers.sql)
- [drizzle/0012_free_master_mold.sql](file://drizzle/0012_free_master_mold.sql)

### Database Connection Configuration
- Connection parameters are configured via environment variables (host, port, database name, user, password).
- Drizzle client initializes a connection pool sized appropriately for concurrency.
- SSL/TLS is recommended for production connections.
- Connection timeouts and retries should be tuned per environment.

Best practices:
- Use separate databases for dev, staging, and prod.
- Rotate credentials regularly and store securely.
- Enable connection pooling and monitor pool utilization.

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

### Query Optimization Techniques
- Prefer selective column projection to reduce payload size.
- Use joins efficiently; avoid N+1 queries by batching or eager loading.
- Leverage indexes on frequently filtered/sorted columns.
- Use pagination for large result sets.
- Avoid heavy computations in queries; offload to application layer when appropriate.

Indexing strategies:
- Primary keys automatically indexed.
- Foreign key columns indexed for join performance.
- Composite indexes for common filter combinations.
- Unique indexes for constraints like email or list slugs.

Example index recommendations:
- Indexes on reviews.list_id, votes.review_id, votes.voter_id.
- Indexes on users.email for lookups.
- Indexes on smash_lists.owner_id for ownership queries.

**Section sources**
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

### Data Modeling Principles
- Normalize to third normal form where possible to minimize redundancy.
- Use surrogate primary keys (UUIDs) for stable references.
- Separate immutable audit fields (created_at, updated_at) from mutable data.
- Keep enums for constrained states to improve clarity and validation.

Validation rules:
- Enforce not-null constraints on required fields.
- Use unique constraints for identifiers like emails and slugs.
- Validate foreign key relationships at the database level.

**Updated** User preferences now focus on essential functionality with motion_enabled and sounds_enabled boolean fields, removing the deprecated emojis_enabled field to streamline the user experience and reduce database complexity.

**Section sources**
- [src/db/schema.ts](file://src/db/schema.ts)

### Backup and Recovery Procedures
- Schedule regular full backups and incremental backups.
- Store backups in secure, geographically distributed storage.
- Test restore procedures periodically.
- Define RPO (Recovery Point Objective) and RTO (Recovery Time Objective).
- Automate backup verification and alerting.

Data retention policies:
- Retain active data indefinitely.
- Archive or purge old logs and temporary data according to policy.
- Implement soft deletes where necessary to preserve history.

**Section sources**
- [drizzle.config.ts](file://drizzle.config.ts)

### Scalability Considerations
- Horizontal scaling via read replicas for read-heavy workloads.
- Partitioning large tables (e.g., votes, reviews) by time or list_id.
- Caching hot reads at the application layer.
- Connection pooling and query caching to reduce load.
- Sharding strategies if dataset grows beyond single-node capacity.

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)

### Security Measures and Access Control
- Use least-privilege database accounts for application roles.
- Encrypt sensitive data at rest and in transit.
- Parameterize all queries to prevent SQL injection.
- Restrict network access to database endpoints.
- Audit and log database access patterns.

Access control patterns:
- Row-level security for multi-tenant scenarios.
- Role-based permissions for admin vs. user operations.
- Validate ownership before mutations (e.g., only list owners can edit).

Monitoring approaches:
- Track slow queries and lock contention.
- Monitor connection pool usage and error rates.
- Alert on anomalies in query latency and throughput.

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

### User Preferences Management
**Updated Section** The application implements streamlined user preference management focused on core interactive features.

User preferences include:
- **motion_enabled**: Controls device tilt/motion interaction for cards
- **sounds_enabled**: Manages audio feedback and sound effects

Preference persistence:
- All preferences are stored in the users table with boolean data types
- Default values ensure consistent behavior across devices
- Real-time synchronization between client and server states
- Graceful fallbacks when preferences are unavailable

Implementation details:
- Preferences are included in user profile responses
- Toggle functions update both local state and database
- Session-scoped permissions combine with persisted preferences
- Cross-platform compatibility across iOS, Android, and desktop

**Updated** Removed emoji overlay functionality (emojis_enabled) to simplify the user interface and focus on core swipe interactions.

**Section sources**
- [src/db/schema.ts:19-20](file://src/db/schema.ts#L19-L20)
- [src/lib/users.ts:18-19](file://src/lib/users.ts#L18-L19)
- [src/context/AuthContext.tsx:37-42](file://src/context/AuthContext.tsx#L37-L42)
- [src/context/AuthContext.tsx:393-403](file://src/context/AuthContext.tsx#L393-L403)

## Dependency Analysis
The database layer depends on:
- Drizzle ORM for type-safe queries.
- PostgreSQL driver for connection management.
- Environment configuration for connection parameters.
- Repository modules encapsulating domain-specific queries.

```mermaid
graph TB
Schema["src/db/schema.ts"] --> Client["src/db/index.ts"]
Client --> RepoUsers["src/db/repositories/users.ts"]
Client --> RepoLists["src/db/repositories/lists.ts"]
Client --> RepoReviews["src/db/repositories/reviews.ts"]
Config["drizzle.config.ts"] --> Client
```

**Diagram sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

**Section sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Performance Considerations
- Use EXPLAIN ANALYZE to identify slow queries.
- Optimize joins and filters; add targeted indexes.
- Batch writes where possible to reduce round trips.
- Cache frequent reads at the application layer.
- Monitor and tune connection pool sizes.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues:
- Connection failures due to misconfigured environment variables.
- Deadlocks from long-running transactions or improper locking order.
- Slow queries caused by missing indexes or inefficient joins.
- Migration conflicts due to out-of-order deployments.
- Preference synchronization issues between client and server.

Debugging steps:
- Verify database connectivity and credentials.
- Inspect query plans for performance bottlenecks.
- Review transaction boundaries and isolation levels.
- Check migration journal for inconsistencies.
- Validate user preference consistency across sessions.

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Conclusion
The Smash or Pass database architecture leverages Drizzle ORM for type safety, structured migrations for safe evolution, and repository modules for clean separation of concerns. With careful indexing, connection tuning, and robust backup and security practices, the system can scale reliably in production. The removal of emoji functionality through migration 0012_free_master_mold.sql streamlines the user experience while maintaining data consistency. Continuous monitoring and disciplined migration workflows ensure stability and performance.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Migration Files Reference
- 0000_round_shaman.sql
- 0001_melodic_emma_frost.sql
- 0002_marvelous_kree.sql
- 0003_white_human_cannonball.sql
- 0004_legal_microchip.sql
- 0005_smart_tigra.sql
- 0009_modern_true_believers.sql
- 0012_free_master_mold.sql

**Updated** Added reference to migration 0012_free_master_mold.sql which removes the emojis_enabled column from the users table, completing the deprecation of emoji overlay functionality.

**Section sources**
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
- [drizzle/0009_modern_true_believers.sql](file://drizzle/0009_modern_true_believers.sql)
- [drizzle/0012_free_master_mold.sql](file://drizzle/0012_free_master_mold.sql)

### User Profile Fields
**Updated Section** Comprehensive overview of user profile fields with streamlined preferences.

Core user fields:
- **id**: Primary identifier (UUID)
- **username**: Display name with validation
- **email**: Optional email address
- **photoURL**: Profile image URL
- **language**: Preferred language code
- **isGuest**: Guest account flag
- **inappropriateCardPublishAttempts**: Moderation tracking counter

Preference fields:
- **soundsEnabled**: Audio feedback toggle (default: true)
- **motionEnabled**: Device motion/tilt toggle (default: true)

**Removed** The emojis_enabled field has been removed via migration 0012_free_master_mold.sql, eliminating emoji overlay functionality from the user preference system.

Timestamps:
- **createdAt**: Account creation timestamp
- **updatedAt**: Last modification timestamp (for lists)

**Section sources**
- [src/db/schema.ts:11-22](file://src/db/schema.ts#L11-L22)
- [src/lib/users.ts:11-21](file://src/lib/users.ts#L11-L21)