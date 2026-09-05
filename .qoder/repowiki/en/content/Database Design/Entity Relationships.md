# Entity Relationships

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
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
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
This document provides a comprehensive entity relationship model for the Smash or Pass application, focusing on Users, Smash Lists, Reviews, Votes, and Avatars. It explains cardinality constraints (one-to-one, one-to-many, many-to-many), self-referential relationships, foreign keys, junction tables, cascade behaviors, and update propagation. It also includes practical Drizzle ORM join examples and performance guidance to help you traverse relationships efficiently.

## Project Structure
The data model is defined in the database schema and used by repositories and API routes. The key files are:
- Database schema definitions and relations
- Repository modules that encapsulate queries and joins
- API routes that expose endpoints for CRUD and voting operations

```mermaid
graph TB
subgraph "Data Layer"
S["Schema<br/>Users, Lists, Reviews, Votes, Avatars"]
RLists["Repository: Lists"]
RReviews["Repository: Reviews"]
RUsers["Repository: Users"]
end
subgraph "API Layer"
AReviews["API: /api/reviews"]
AVote["API: /api/reviews/vote"]
ACards["API: /api/reviews/[id]/cards"]
ALists["API: /api/smash-lists"]
AListDetail["API: /api/smash-lists/[list]"]
AUsers["API: /api/users"]
AAvatar["API: /api/users/[uid]/avatar"]
end
AReviews --> RReviews
AVote --> RReviews
ACards --> RReviews
ALists --> RLists
AListDetail --> RLists
AUsers --> RUsers
AAvatar --> RUsers
RReviews --> S
RLists --> S
RUsers --> S
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [route.ts](file://src/app/api/reviews/route.ts)
- [route.ts](file://src/app/api/reviews/vote/route.ts)
- [route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

## Core Components
This section outlines the core entities and their relationships as implemented in the schema and repositories.

- Users
  - Represents an authenticated user with profile information.
  - One-to-one relationship with Avatar (each user has at most one avatar).
  - One-to-many relationship with Reviews (a user can author multiple reviews).
  - Self-referential relationship via a “friend” or “follower” pattern if implemented through a junction table.

- Avatars
  - Stores avatar metadata and file paths for a user.
  - One-to-one with Users; deletion typically cascades when the owning user is removed.

- Smash Lists
  - Represents a curated list of items (e.g., cards) that users can share and review.
  - One-to-many with Reviews (a list can have many reviews).
  - Optional many-to-many with Users via a junction table if lists are owned or favorited by users.

- Reviews
  - Captures a user’s evaluation of a specific Smash List.
  - Many-to-one with Users (author).
  - Many-to-one with Smash Lists (target).
  - One-to-many with Votes (a review can receive many votes).

- Votes
  - Records a user’s vote on a review.
  - Many-to-one with Reviews (voted item).
  - Many-to-one with Users (voter).
  - Unique constraint per (reviewId, userId) to prevent duplicate votes.

- Junction Tables
  - ReviewVotes: Enforces many-to-many between Reviews and Users through review_id and user_id.
  - ListOwners or ListFavorites: If present, connects Users and Lists for ownership or favorites.

Cardinality Summary
- User 1 — N Review
- User 1 — 1 Avatar
- List 1 — N Review
- Review 1 — N Vote
- Review N — M User (via ReviewVotes)
- User N — M List (optional, via ListOwners/ListFavorites)

Foreign Keys and Constraints
- Reviews.user_id references Users.id
- Reviews.list_id references Lists.id
- Votes.review_id references Reviews.id
- Votes.user_id references Users.id
- Avatars.user_id references Users.id
- Unique indexes on Votes(review_id, user_id) to enforce single vote per reviewer per review

Cascade Behaviors
- Deleting a User may cascade to Avatars and Reviews depending on schema configuration.
- Deleting a List may cascade to Reviews.
- Deleting a Review may cascade to Votes.
- Update propagation follows ON UPDATE CASCADE where applicable.

Drizzle ORM Join Patterns
- Fetching a Review with Author and List:
  - Use innerJoin(Users, reviews.userId.eq(users.id))
  - Use innerJoin(Lists, reviews.listId.eq(lists.id))
- Fetching all Votes for a Review:
  - Use select(reviews, votes).from(reviews).leftJoin(votes, eq(reviews.id, votes.reviewId)).where(eq(reviews.id, reviewId))
- Preventing Duplicate Votes:
  - Insert with unique constraint enforcement on (reviewId, userId)

Practical Examples
- Get a list with its reviews and authors:
  - Select from Lists, leftJoin Reviews, innerJoin Users
- Get a review with votes and voters:
  - Select from Reviews, leftJoin Votes, innerJoin Users as voters
- Count votes per review:
  - Group by review id and count votes rows

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)

## Architecture Overview
The system layers separate concerns between API handlers, repositories, and the database schema. Repositories encapsulate complex joins and transactions, while API routes handle request validation and response formatting.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Reviews API"
participant Repo as "Reviews Repository"
participant DB as "Database Schema"
Client->>API : "POST /api/reviews/vote"
API->>Repo : "recordVote(reviewId, userId)"
Repo->>DB : "INSERT INTO votes (review_id, user_id)"
DB-->>Repo : "success or unique violation"
Repo-->>API : "vote recorded or error"
API-->>Client : "200 OK or 409 Conflict"
```

**Diagram sources**
- [route.ts](file://src/app/api/reviews/vote/route.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [schema.ts](file://src/db/schema.ts)

## Detailed Component Analysis

### Users and Avatars
- Relationship: One-to-One
- Foreign Key: Avatars.user_id -> Users.id
- Cascade: On delete, remove avatar when user is deleted (if configured)
- Query Example:
  - Select users with avatar: join avatars on user id
  - Update avatar path: update avatars set path = new_path where user_id = uid

```mermaid
erDiagram
USERS {
uuid id PK
string email UK
string name
timestamp created_at
}
AVATARS {
uuid id PK
uuid user_id FK
string path
timestamp updated_at
}
USERS ||--o{ AVATARS : "has one"
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

### Users and Reviews
- Relationship: One-to-Many
- Foreign Key: Reviews.user_id -> Users.id
- Cascade: Deleting a user may cascade to reviews (depending on schema)
- Query Example:
  - Get all reviews by a user: select from reviews where user_id = uid
  - Include user details: join users on reviews.user_id

```mermaid
erDiagram
USERS {
uuid id PK
string email UK
string name
}
REVIEWS {
uuid id PK
uuid user_id FK
uuid list_id FK
text content
timestamp created_at
}
USERS ||--o{ REVIEWS : "authors"
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [route.ts](file://src/app/api/reviews/route.ts)

### Lists and Reviews
- Relationship: One-to-Many
- Foreign Key: Reviews.list_id -> Lists.id
- Cascade: Deleting a list may cascade to reviews
- Query Example:
  - Get all reviews for a list: select from reviews where list_id = lid
  - Include list details: join lists on reviews.list_id

```mermaid
erDiagram
LISTS {
uuid id PK
string title
string description
timestamp created_at
}
REVIEWS {
uuid id PK
uuid user_id FK
uuid list_id FK
text content
timestamp created_at
}
LISTS ||--o{ REVIEWS : "has many"
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)

### Reviews and Votes
- Relationship: One-to-Many
- Foreign Key: Votes.review_id -> Reviews.id
- Unique Constraint: (review_id, user_id) prevents duplicate votes
- Cascade: Deleting a review cascades to votes
- Query Example:
  - Get votes for a review: select votes where review_id = rid
  - Count votes: group by review_id and count

```mermaid
erDiagram
REVIEWS {
uuid id PK
uuid user_id FK
uuid list_id FK
text content
}
VOTES {
uuid id PK
uuid review_id FK
uuid user_id FK
enum type
timestamp created_at
}
REVIEWS ||--o{ VOTES : "receives many"
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [route.ts](file://src/app/api/reviews/vote/route.ts)

### Reviews and Users (Junction Table)
- Relationship: Many-to-Many via ReviewVotes
- Foreign Keys: ReviewVotes.review_id -> Reviews.id; ReviewVotes.user_id -> Users.id
- Unique Constraint: (review_id, user_id) ensures each user votes once per review
- Query Example:
  - Get voters for a review: select users where exists in review_votes
  - Check if a user voted: select from review_votes where review_id = rid and user_id = uid

```mermaid
erDiagram
REVIEWS {
uuid id PK
}
USERS {
uuid id PK
}
REVIEW_VOTES {
uuid review_id FK
uuid user_id FK
}
REVIEWS }o--o{ USERS : "voted by"
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

### Self-Referential Relationships (Optional)
- If implemented, Users may have a self-referential relationship (e.g., followers/friends) via a junction table like UserFollows(user_id, follower_id).
- Cardinality: Many-to-Many within Users
- Query Example:
  - Get followers: select users where exists in user_follows where follower_id = uid

[No sources needed since this section describes optional patterns without analyzing specific files]

## Dependency Analysis
Relationships and dependencies across components:

```mermaid
graph LR
Users["Users"] --> |1:N| Reviews["Reviews"]
Users --> |1:1| Avatars["Avatars"]
Lists["Lists"] --> |1:N| Reviews
Reviews --> |1:N| Votes["Votes"]
Reviews ---|N:M| UsersViaJV["ReviewVotes (junction)"]
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)

## Performance Considerations
- Indexes
  - Ensure indexes on foreign keys: reviews.user_id, reviews.list_id, votes.review_id, votes.user_id
  - Unique index on votes(review_id, user_id) to enforce constraints and speed up lookups
- Joins
  - Prefer selective joins; avoid fetching unnecessary columns
  - Use pagination for large result sets (e.g., reviews per list)
- Caching
  - Cache frequently accessed aggregates like vote counts per review
- Transactions
  - Wrap vote recording in transactions to maintain consistency
- Denormalization
  - Consider storing vote_count on reviews if read-heavy and write frequency is low

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate Vote Errors
  - Cause: Insert violates unique constraint on (review_id, user_id)
  - Resolution: Check existing votes before insert; return conflict status
- Missing Related Data
  - Cause: Not joining required tables
  - Resolution: Add appropriate joins in repository queries
- Cascade Deletion Unexpectedly Removing Data
  - Cause: ON DELETE CASCADE configured on foreign keys
  - Resolution: Verify schema constraints; adjust cascade rules if necessary
- Slow Queries
  - Cause: Lack of indexes or inefficient joins
  - Resolution: Add indexes on foreign keys; optimize query shapes

**Section sources**
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [route.ts](file://src/app/api/reviews/vote/route.ts)

## Conclusion
The Smash or Pass application models clear relationships among Users, Avatars, Lists, Reviews, and Votes. By leveraging foreign keys, unique constraints, and junction tables, the system enforces data integrity and supports rich traversal patterns using Drizzle ORM. Proper indexing, careful joins, and transactional writes ensure reliable and performant operations.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Common Relationship Traversals with Drizzle ORM
- Fetch a review with author and list:
  - Select from reviews, innerJoin users, innerJoin lists
- Fetch votes for a review:
  - Select from reviews, leftJoin votes
- Count votes per review:
  - Group by review id and count votes rows
- Check if a user voted on a review:
  - Select from review_votes where review_id and user_id match

[No sources needed since this section provides general guidance]