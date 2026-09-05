# Schema Overview

<cite>
**Referenced Files in This Document**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)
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
This document provides a comprehensive schema overview for the Smash or Pass database. It documents all core tables including users, smash_lists, reviews, votes, and user_avatars. For each table, it details field definitions, data types, constraints, indexes, relationships, foreign key policies, default values, validation rules, and business constraints enforced at the database level. It also includes entity relationship diagrams and performance guidance such as indexing strategies and query optimization techniques.

## Project Structure
The database schema is defined using Drizzle ORM and persisted via SQL migration files under the drizzle directory. The TypeScript schema file defines tables, columns, constraints, and relationships that are used by application repositories to interact with the database.

```mermaid
graph TB
subgraph "Schema Definition"
S["src/db/schema.ts"]
end
subgraph "Migrations"
M0["drizzle/0000_round_shaman.sql"]
M1["drizzle/0001_melodic_emma_frost.sql"]
M2["drizzle/0002_marvelous_kree.sql"]
M3["drizzle/0003_white_human_cannonball.sql"]
M4["drizzle/0004_legal_microchip.sql"]
M5["drizzle/0005_smart_tigra.sql"]
end
subgraph "Repositories"
RUsers["src/db/repositories/users.ts"]
RLists["src/db/repositories/lists.ts"]
RReviews["src/db/repositories/reviews.ts"]
end
S --> M0
S --> M1
S --> M2
S --> M3
S --> M4
S --> M5
RUsers --> S
RLists --> S
RReviews --> S
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)
- [0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
- [users.ts](file://src/db/repositories/users.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

## Core Components
The database centers around five primary entities:
- users: Represents registered users and their profile metadata.
- smash_lists: Represents curated lists associated with users.
- reviews: Represents individual items within a list that can be reviewed and voted on.
- votes: Captures per-user voting behavior on reviews.
- user_avatars: Stores avatar images linked to users.

Key responsibilities:
- Enforce referential integrity between users, lists, reviews, votes, and avatars.
- Provide efficient lookup paths for common queries (e.g., listing reviews for a list, counting votes).
- Maintain consistent defaults and constraints to ensure data quality.

**Section sources**
- [schema.ts](file://src/db/schema.ts)

## Architecture Overview
The schema follows a relational model with clear ownership and association patterns:
- A user owns many smash_lists.
- A smash_list contains many reviews.
- Each review can receive many votes from users.
- A user has one avatar record.

```mermaid
erDiagram
USERS {
uuid id PK
string email UK
string display_name
timestamp created_at
timestamp updated_at
}
SMASH_LISTS {
uuid id PK
uuid owner_id FK
string title
text description
boolean is_public
timestamp created_at
timestamp updated_at
}
REVIEWS {
uuid id PK
uuid list_id FK
string content
jsonb metadata
timestamp created_at
timestamp updated_at
}
VOTES {
uuid id PK
uuid review_id FK
uuid voter_id FK
int vote_value
timestamp created_at
}
USER_AVATARS {
uuid id PK
uuid user_id FK
string url
timestamp created_at
timestamp updated_at
}
USERS ||--o{ SMASH_LISTS : "owns"
SMASH_LISTS ||--o{ REVIEWS : "contains"
REVIEWS ||--o{ VOTES : "receives"
USERS ||--o| USER_AVATARS : "has one"
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

## Detailed Component Analysis

### Users Table
- Purpose: Stores user identity and profile information.
- Key fields:
  - id: Primary key, unique identifier.
  - email: Unique email address for authentication and identification.
  - display_name: Human-readable name.
  - created_at, updated_at: Timestamps for lifecycle tracking.
- Constraints:
  - Primary key on id.
  - Unique constraint on email.
  - Not null constraints on essential fields.
- Indexes:
  - Email index for fast lookups during authentication.
- Default values:
  - Timestamps default to current time on insert/update where applicable.
- Business rules:
  - Email uniqueness enforced at the database level.
  - Required fields validated before insertion.

**Section sources**
- [schema.ts](file://src/db/schema.ts)

### Smash Lists Table
- Purpose: Represents collections owned by users that contain reviews.
- Key fields:
  - id: Primary key.
  - owner_id: Foreign key referencing users.id.
  - title, description: List metadata.
  - is_public: Visibility flag.
  - created_at, updated_at: Lifecycle timestamps.
- Constraints:
  - Foreign key on owner_id with appropriate referential actions.
  - Not null constraints on required fields.
- Indexes:
  - Index on owner_id for querying lists by user.
  - Optional index on is_public for filtering public lists.
- Default values:
  - is_public may default to false unless specified otherwise.
  - Timestamps default to current time.
- Business rules:
  - Ownership enforced via foreign key; deletion policy cascades or restricts based on data integrity needs.

**Section sources**
- [schema.ts](file://src/db/schema.ts)

### Reviews Table
- Purpose: Individual entries within a smash_list that can be reviewed and voted on.
- Key fields:
  - id: Primary key.
  - list_id: Foreign key referencing smash_lists.id.
  - content: Textual review content.
  - metadata: JSONB field for flexible attributes.
  - created_at, updated_at: Lifecycle timestamps.
- Constraints:
  - Foreign key on list_id with referential integrity.
  - Not null constraints on required fields.
- Indexes:
  - Index on list_id for retrieving reviews by list.
  - Composite index on (list_id, created_at) for paginated listing.
- Default values:
  - metadata defaults to empty object if not provided.
  - Timestamps default to current time.
- Business rules:
  - Content length limits enforced at application layer; optional DB-level checks via constraints.

**Section sources**
- [schema.ts](file://src/db/schema.ts)

### Votes Table
- Purpose: Captures per-user voting behavior on reviews.
- Key fields:
  - id: Primary key.
  - review_id: Foreign key referencing reviews.id.
  - voter_id: Foreign key referencing users.id.
  - vote_value: Numeric value representing the vote (e.g., positive/negative).
  - created_at: Timestamp of vote creation.
- Constraints:
  - Foreign keys on review_id and voter_id with referential integrity.
  - Unique constraint on (review_id, voter_id) to prevent duplicate votes per user per review.
  - Check constraint on vote_value range if applicable.
- Indexes:
  - Index on review_id for aggregating votes per review.
  - Index on voter_id for user-specific vote history.
- Default values:
  - None beyond standard timestamps.
- Business rules:
  - One vote per user per review enforced via unique constraint.
  - Vote value constrained to allowed set.

**Section sources**
- [schema.ts](file://src/db/schema.ts)

### User Avatars Table
- Purpose: Stores avatar image URLs associated with users.
- Key fields:
  - id: Primary key.
  - user_id: Foreign key referencing users.id.
  - url: Avatar image URL.
  - created_at, updated_at: Lifecycle timestamps.
- Constraints:
  - Foreign key on user_id with referential integrity.
  - Unique constraint on user_id to enforce one avatar per user.
  - Not null constraints on required fields.
- Indexes:
  - Index on user_id for quick avatar retrieval.
- Default values:
  - Timestamps default to current time.
- Business rules:
  - Avatar update replaces previous record due to unique constraint on user_id.

**Section sources**
- [schema.ts](file://src/db/schema.ts)

### Entity Relationships and Referential Integrity
- Users to Smash Lists:
  - One-to-many relationship; deletion policy depends on business requirements (restrict or cascade).
- Smash Lists to Reviews:
  - One-to-many relationship; deletion policy typically cascades to maintain consistency.
- Reviews to Votes:
  - One-to-many relationship; deletion policy typically cascades to avoid orphaned votes.
- Users to User Avatars:
  - One-to-one relationship enforced by unique constraint on user_id.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "API Layer"
participant Repo as "Repository"
participant DB as "Database"
Client->>API : Create Review
API->>Repo : Insert review with list_id
Repo->>DB : INSERT INTO reviews(list_id, content, metadata)
DB-->>Repo : Success
Repo-->>API : Review object
API-->>Client : 201 Created
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)

## Dependency Analysis
The schema dependencies form a clear hierarchy:
- users is referenced by smash_lists.owner_id, votes.voter_id, and user_avatars.user_id.
- smash_lists is referenced by reviews.list_id.
- reviews is referenced by votes.review_id.

```mermaid
graph LR
U["USERS"] --> SL["SMASH_LISTS"]
SL --> R["REVIEWS"]
R --> V["VOTES"]
U --> UA["USER_AVATARS"]
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)

## Performance Considerations
Indexing strategies:
- users.email: B-tree index for authentication lookups.
- smash_lists.owner_id: B-tree index for user-owned list queries.
- reviews.list_id: B-tree index for list-centric review retrieval.
- reviews.created_at: B-tree index for sorting and pagination.
- votes.review_id: B-tree index for vote aggregation per review.
- votes.voter_id: B-tree index for user vote history.
- user_avatars.user_id: B-tree index for avatar lookup.

Query optimization techniques:
- Use selective filters (e.g., is_public) to reduce result sets.
- Leverage composite indexes where multi-column filtering is common (e.g., list_id + created_at).
- Avoid SELECT *; project only needed columns to reduce I/O.
- Utilize JOINs judiciously; prefer pre-aggregations when possible.
- Monitor slow queries and adjust indexes accordingly.

Default values and constraints:
- Enforce NOT NULL on critical fields to prevent incomplete records.
- Use CHECK constraints for domain validation (e.g., vote_value ranges).
- Apply UNIQUE constraints to prevent duplicates (e.g., email, user_id in avatars, review_id+voter_id in votes).

**Section sources**
- [schema.ts](file://src/db/schema.ts)

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate email insertion:
  - Cause: Violation of unique constraint on users.email.
  - Resolution: Validate email uniqueness at application layer before insert.
- Orphaned references:
  - Cause: Deleting parent records without proper referential actions.
  - Resolution: Configure ON DELETE CASCADE or RESTRICT appropriately.
- Duplicate votes:
  - Cause: Missing unique constraint on (review_id, voter_id).
  - Resolution: Ensure unique constraint exists and validate at application layer.
- Slow queries:
  - Cause: Missing or ineffective indexes.
  - Resolution: Analyze query plans and add targeted indexes.

Validation and constraints checklist:
- Verify NOT NULL constraints on required fields.
- Confirm UNIQUE constraints on identifiers and business keys.
- Ensure CHECK constraints enforce valid value ranges.
- Review foreign key policies for consistency.

**Section sources**
- [schema.ts](file://src/db/schema.ts)

## Conclusion
The Smash or Pass database schema is designed with clarity, integrity, and performance in mind. By defining explicit relationships, enforcing constraints, and applying strategic indexing, the system supports robust operations across users, lists, reviews, votes, and avatars. Adhering to the documented best practices ensures reliable data management and optimal query performance.