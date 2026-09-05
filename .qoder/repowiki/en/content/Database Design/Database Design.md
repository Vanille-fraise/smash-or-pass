# Database Design

<cite>
**Referenced Files in This Document**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [route.ts](file://src/app/api/reviews/route.ts)
- [route.ts](file://src/app/api/reviews/vote/route.ts)
- [route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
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
This document provides comprehensive data model documentation for the Smash or Pass application database. It focuses on entity relationships among users, smash lists, reviews, votes, and avatars; field definitions and constraints; indexes and referential integrity; data access patterns via repository classes; caching strategies; query optimization techniques; data lifecycle and retention policies; and security and privacy considerations. The schema is defined using Drizzle ORM and migrations are managed through Drizzle Kit.

## Project Structure
The database layer is organized under src/db with:
- Schema definitions (Drizzle tables and relations)
- Database connection configuration
- Repository modules encapsulating data access logic for lists, reviews, and users
- API routes that orchestrate requests and delegate to repositories

```mermaid
graph TB
subgraph "App Layer"
API["API Routes"]
end
subgraph "Data Access Layer"
RepoLists["Repository: Lists"]
RepoReviews["Repository: Reviews"]
RepoUsers["Repository: Users"]
end
subgraph "Persistence"
DB["Database (PostgreSQL)"]
end
API --> RepoLists
API --> RepoReviews
API --> RepoUsers
RepoLists --> DB
RepoReviews --> DB
RepoUsers --> DB
```

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)

## Core Components
The core data model centers around these entities:
- User: Represents an authenticated user profile and account state
- Avatar: Stores avatar image metadata and references per user
- Smash List: A curated collection of items (e.g., cards) associated with a user
- Review: A review entry tied to a specific list and item
- Vote: A vote record linked to a review and optionally a user

Key responsibilities:
- Enforce referential integrity between users, lists, reviews, votes, and avatars
- Provide typed queries and mutations via Drizzle ORM
- Centralize validation and business rules within repositories and API routes

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

## Architecture Overview
The data architecture follows a layered approach:
- API routes handle HTTP requests, validate inputs, and call repositories
- Repositories implement CRUD operations and complex queries using Drizzle ORM
- The database enforces constraints and indexes for performance and integrity

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "API Route"
participant Repo as "Repository"
participant DB as "Database"
Client->>API : "HTTP Request"
API->>API : "Validate Input"
API->>Repo : "Call Repository Method"
Repo->>DB : "Execute Query/Mutation"
DB-->>Repo : "Result"
Repo-->>API : "Transformed Result"
API-->>Client : "HTTP Response"
```

**Diagram sources**
- [route.ts](file://src/app/api/reviews/route.ts)
- [route.ts](file://src/app/api/reviews/vote/route.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

## Detailed Component Analysis

### Data Model Entities and Relationships
The following diagram outlines the primary entities and their relationships:

```mermaid
erDiagram
USERS {
uuid id PK
string email UK
string display_name
timestamp created_at
timestamp updated_at
boolean active
}
AVATARS {
uuid id PK
uuid user_id FK
string url
string filename
timestamp created_at
}
SMASH_LISTS {
uuid id PK
uuid owner_id FK
string title
text description
enum visibility
timestamp created_at
timestamp updated_at
}
REVIEWS {
uuid id PK
uuid list_id FK
string item_title
text item_description
jsonb metadata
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
USERS ||--o{ AVATARS : "has many"
USERS ||--o{ SMASH_LISTS : "owns"
SMASH_LISTS ||--o{ REVIEWS : "contains"
REVIEWS ||--o{ VOTES : "receives"
USERS ||--o{ VOTES : "casts"
```

Notes:
- Primary keys are UUIDs for all entities
- Foreign keys enforce referential integrity across related entities
- Enums and JSON fields capture structured and flexible data where appropriate

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)

### Field Definitions, Types, Keys, Indexes, and Constraints
- Users
  - Fields: id (UUID PK), email (unique), display_name, created_at, updated_at, active
  - Indexes: unique on email
  - Constraints: NOT NULL on required fields; active flag controls account status

- Avatars
  - Fields: id (UUID PK), user_id (FK to users.id), url, filename, created_at
  - Indexes: index on user_id for fast lookup by user
  - Constraints: foreign key to users; filename uniqueness may be enforced at storage level

- Smash Lists
  - Fields: id (UUID PK), owner_id (FK to users.id), title, description, visibility, created_at, updated_at
  - Indexes: index on owner_id; optional index on visibility for filtering
  - Constraints: foreign key to users; visibility enum restricts values

- Reviews
  - Fields: id (UUID PK), list_id (FK to smash_lists.id), item_title, item_description, metadata (JSONB), created_at, updated_at
  - Indexes: index on list_id; optional GIN index on metadata for JSON queries
  - Constraints: foreign key to smash_lists; metadata validated by application logic

- Votes
  - Fields: id (UUID PK), review_id (FK to reviews.id), voter_id (FK to users.id), vote_type (enum), created_at
  - Indexes: index on review_id; composite index on (review_id, voter_id) to prevent duplicate votes
  - Constraints: foreign keys to reviews and users; vote_type restricted to allowed values

**Section sources**
- [schema.ts](file://src/db/schema.ts)

### Data Validation Rules and Business Constraints
- Email uniqueness enforced at the database level for users
- Ownership constraints: only the list owner can modify list metadata
- Review ownership: reviews belong to a specific list; deletion cascades appropriately
- Voting rules:
  - Each user can vote once per review (enforced via unique constraint or application logic)
  - Vote type must be one of allowed values (e.g., smash/pass)
- Visibility policy:
  - Public lists are discoverable; private lists restrict access to owner and authorized users

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [route.ts](file://src/app/api/reviews/vote/route.ts)

### Referential Integrity Policies
- On delete cascade for reviews when a list is deleted
- On delete restrict for users to prevent accidental deletion while dependent records exist
- On update cascade for user ID changes if applicable

**Section sources**
- [schema.ts](file://src/db/schema.ts)

### Data Access Patterns via Repository Classes
- Lists Repository
  - Methods: createList, getListById, updateList, deleteList, getStats
  - Queries: filtered by owner_id and visibility; aggregated stats for public metrics

- Reviews Repository
  - Methods: createReview, getReviewsByListId, updateReview, deleteReview
  - Queries: paginated listing; metadata filtering via JSONB functions

- Users Repository
  - Methods: createUser, getUserById, updateUserProfile, mergeGuestAccount
  - Queries: profile updates; avatar management; account merging logic

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)

### Caching Strategies
- Cache frequently accessed list metadata and stats
- Cache user profiles and avatars with short TTLs
- Use Redis or in-memory cache for hot paths like voting and review counts

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)

### Query Optimization Techniques
- Use indexed columns for frequent filters (owner_id, list_id, review_id)
- Leverage JSONB indexing for metadata queries
- Apply pagination and limit clauses to avoid large result sets
- Precompute aggregates for stats endpoints

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

### Data Lifecycle Management, Retention Policies, and Archival Procedures
- User accounts: soft delete via active flag; hard delete after retention period
- Lists and reviews: retain for audit purposes; archive inactive lists after threshold
- Avatars: cleanup orphaned files when users or lists are deleted
- Migrations: use Drizzle migrations to evolve schema safely

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

### Security Measures, Privacy Compliance, and Access Control
- Authentication via Firebase Admin SDK; JWT-based session handling
- Authorization checks in API routes to ensure ownership and permissions
- Input validation and sanitization before database writes
- Secure storage of sensitive data; encryption at rest for PII where required

**Section sources**
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)

## Dependency Analysis
The following diagram shows dependencies between API routes and repositories:

```mermaid
graph TB
subgraph "API Routes"
R_Reviews["/api/reviews"]
R_Vote["/api/reviews/vote"]
R_Lists["/api/smash-lists"]
R_User["/api/users"]
end
subgraph "Repositories"
Repo_Reviews["reviews.ts"]
Repo_Lists["lists.ts"]
Repo_Users["users.ts"]
end
R_Reviews --> Repo_Reviews
R_Vote --> Repo_Reviews
R_Lists --> Repo_Lists
R_User --> Repo_Users
```

**Diagram sources**
- [route.ts](file://src/app/api/reviews/route.ts)
- [route.ts](file://src/app/api/reviews/vote/route.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)

**Section sources**
- [route.ts](file://src/app/api/reviews/route.ts)
- [route.ts](file://src/app/api/reviews/vote/route.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)

## Performance Considerations
- Indexing strategy: prioritize foreign keys and filter columns
- Pagination: implement cursor-based pagination for large datasets
- Aggregations: precompute stats and cache results
- Connection pooling: tune database connections for high concurrency
- Query batching: reduce round-trips by batching related operations

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate votes: check unique constraints and application-level guards
- Missing references: verify foreign key constraints and cascade policies
- Slow queries: analyze execution plans and add missing indexes
- Permission errors: ensure authorization checks align with ownership models

**Section sources**
- [route.ts](file://src/app/api/reviews/vote/route.ts)
- [schema.ts](file://src/db/schema.ts)

## Conclusion
The Smash or Pass database design emphasizes strong referential integrity, clear separation of concerns, and efficient data access patterns. By leveraging Drizzle ORM, indexed queries, and robust validation, the system supports scalable and secure operations. Continuous monitoring and optimization will further enhance performance and reliability.

## Appendices

### API Endpoints and Data Flows
- Reviews
  - Create/Update/Delete reviews tied to lists
  - Vote endpoint enforces single vote per user per review

- Smash Lists
  - CRUD operations with visibility controls
  - Stats aggregation for public metrics

- Users
  - Profile management and avatar uploads
  - Guest account merging workflow

**Section sources**
- [route.ts](file://src/app/api/reviews/route.ts)
- [route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)