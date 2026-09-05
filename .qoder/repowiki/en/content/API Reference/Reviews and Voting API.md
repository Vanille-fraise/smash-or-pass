# Reviews and Voting API

<cite>
**Referenced Files in This Document**
- [reviews route](file://src/app/api/reviews/route.ts)
- [review by id route](file://src/app/api/reviews/[id]/route.ts)
- [review cards route](file://src/app/api/reviews/[id]/cards/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)
- [database schema](file://src/db/schema.ts)
- [account upgrades](file://src/lib/accountUpgrades.ts)
- [auth utilities](file://src/lib/auth.ts)
- [validators](file://src/lib/validators.ts)
- [moderation check card route](file://src/app/api/moderation/check-card/route.ts)
- [moderation check list route](file://src/app/api/moderation/check-list/route.ts)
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
This document provides comprehensive API documentation for review creation, submission, management, and voting endpoints. It explains the review data model, voting logic, validation rules, moderation integration, rate limiting, spam prevention, and quality control measures. It also covers account upgrade restrictions that may affect certain operations.

## Project Structure
The reviews and voting functionality is implemented as Next.js App Router API routes under src/app/api/reviews. Data access is centralized through a repository layer (src/db/repositories/reviews.ts) backed by a Drizzle schema (src/db/schema.ts). Authentication and authorization are handled via shared auth utilities. Moderation checks are exposed under src/app/api/moderation.

```mermaid
graph TB
subgraph "API Routes"
A["/api/reviews"] --> B["POST create review"]
A --> C["GET list reviews"]
D["/api/reviews/[id]"] --> E["GET review details"]
D --> F["PUT/PATCH update review"]
D --> G["DELETE remove review"]
H["/api/reviews/[id]/cards"] --> I["GET cards for review"]
J["/api/reviews/vote"] --> K["POST submit vote"]
end
subgraph "Data Layer"
L["reviews repository"]
M["Drizzle schema"]
end
subgraph "Auth & Moderation"
N["Auth utilities"]
O["Moderation: check-card"]
P["Moderation: check-list"]
end
B --> L
C --> L
E --> L
F --> L
G --> L
I --> L
K --> L
L --> M
B --> N
K --> N
B --> O
B --> P
```

**Diagram sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [review by id route](file://src/app/api/reviews/[id]/route.ts)
- [review cards route](file://src/app/api/reviews/[id]/cards/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)
- [database schema](file://src/db/schema.ts)
- [auth utilities](file://src/lib/auth.ts)
- [moderation check card route](file://src/app/api/moderation/check-card/route.ts)
- [moderation check list route](file://src/app/api/moderation/check-list/route.ts)

**Section sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [review by id route](file://src/app/api/reviews/[id]/route.ts)
- [review cards route](file://src/app/api/reviews/[id]/cards/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)
- [database schema](file://src/db/schema.ts)
- [auth utilities](file://src/lib/auth.ts)
- [moderation check card route](file://src/app/api/moderation/check-card/route.ts)
- [moderation check list route](file://src/app/api/moderation/check-list/route.ts)

## Core Components
- Review CRUD endpoints: Create, read, update, delete reviews with input validation and ownership checks.
- Vote endpoint: Submit votes on reviews with validation, deduplication, and anti-spam controls.
- Cards endpoint: Retrieve associated cards or media items for a given review.
- Repository layer: Encapsulates database queries and transactions for consistency.
- Auth integration: Validates user identity and permissions before mutating state.
- Moderation hooks: Optional pre/post checks to ensure content safety.

Key responsibilities:
- Input validation and sanitization
- Ownership and permission enforcement
- Rate limiting and throttling
- Spam detection and abuse prevention
- Quality scoring and moderation flags

**Section sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [review by id route](file://src/app/api/reviews/[id]/route.ts)
- [review cards route](file://src/app/api/reviews/[id]/cards/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)
- [auth utilities](file://src/lib/auth.ts)

## Architecture Overview
The API follows a layered architecture:
- Route handlers receive HTTP requests, parse and validate inputs, enforce authentication, and delegate to the repository.
- The repository performs database operations using Drizzle ORM against the schema-defined tables.
- Moderation services can be invoked to assess content quality and safety.
- Responses are standardized with consistent error codes and messages.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "Review/Vote Route"
participant Auth as "Auth Utilities"
participant Repo as "Reviews Repository"
participant DB as "Database"
participant Mod as "Moderation Service"
Client->>Route : "POST /api/reviews"
Route->>Auth : "Validate session/token"
Auth-->>Route : "User context"
Route->>Mod : "Optional pre-check"
Mod-->>Route : "Result"
Route->>Repo : "Create review"
Repo->>DB : "Insert row(s)"
DB-->>Repo : "Success"
Repo-->>Route : "Created review"
Route-->>Client : "201 Created + review"
Client->>Route : "POST /api/reviews/vote"
Route->>Auth : "Validate session/token"
Auth-->>Route : "User context"
Route->>Repo : "Submit vote"
Repo->>DB : "Upsert vote"
DB-->>Repo : "Vote recorded"
Repo-->>Route : "Vote result"
Route-->>Client : "200 OK + vote status"
```

**Diagram sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)
- [database schema](file://src/db/schema.ts)
- [auth utilities](file://src/lib/auth.ts)

## Detailed Component Analysis

### Review Creation Endpoint
- Method: POST
- Path: /api/reviews
- Purpose: Create a new review with validated fields and optional moderation checks.
- Authentication: Required; validates user identity and permissions.
- Validation: Enforces required fields, length limits, and allowed values.
- Business Logic:
  - Prevents duplicate submissions within a time window.
  - Applies rate limiting per user/IP.
  - Invokes moderation checks if enabled.
- Response: Returns created review object with metadata.

```mermaid
flowchart TD
Start(["Request Received"]) --> Validate["Validate Request Body"]
Validate --> Valid{"Valid?"}
Valid --> |No| Err400["Return 400 Bad Request"]
Valid --> |Yes| AuthCheck["Authenticate User"]
AuthCheck --> AuthOK{"Authenticated?"}
AuthOK --> |No| Err401["Return 401 Unauthorized"]
AuthOK --> |Yes| RateLimit["Apply Rate Limiting"]
RateLimit --> Allowed{"Allowed?"}
Allowed --> |No| Err429["Return 429 Too Many Requests"]
Allowed --> |Yes| Moderation["Run Moderation Checks"]
Moderation --> ModOK{"Passed?"}
ModOK --> |No| Err403["Return 403 Forbidden"]
ModOK --> |Yes| Persist["Persist Review"]
Persist --> Success["Return 201 Created"]
```

**Diagram sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [validators](file://src/lib/validators.ts)
- [auth utilities](file://src/lib/auth.ts)
- [moderation check card route](file://src/app/api/moderation/check-card/route.ts)
- [moderation check list route](file://src/app/api/moderation/check-list/route.ts)

**Section sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [validators](file://src/lib/validators.ts)
- [auth utilities](file://src/lib/auth.ts)

### Review Management Endpoints
- GET /api/reviews/[id]: Retrieve a specific review by ID with ownership-based visibility.
- PUT/PATCH /api/reviews/[id]: Update an existing review; enforces ownership and field constraints.
- DELETE /api/reviews/[id]: Remove a review; requires owner or moderator privileges.

Validation and security:
- Ownership verification prevents unauthorized modifications.
- Field-level validation ensures data integrity.
- Soft deletes may be used to preserve audit trails.

**Section sources**
- [review by id route](file://src/app/api/reviews/[id]/route.ts)

### Review Cards Endpoint
- GET /api/reviews/[id]/cards: Fetch associated cards/media for a review.
- Use cases: Display images, attachments, or related assets tied to a review.
- Access control: Respects review visibility settings and user permissions.

**Section sources**
- [review cards route](file://src/app/api/reviews/[id]/cards/route.ts)

### Voting Endpoint
- Method: POST
- Path: /api/reviews/vote
- Purpose: Submit a vote on a review with validation and anti-spam safeguards.
- Authentication: Required; ties votes to user accounts.
- Validation: Ensures valid review ID, vote type, and user eligibility.
- Business Logic:
  - Deduplicates votes per user per review.
  - Enforces cooldowns and daily caps.
  - Updates aggregate scores and flags suspicious patterns.
- Response: Returns vote confirmation and updated score metrics.

```mermaid
sequenceDiagram
participant Client as "Client"
participant VoteRoute as "Vote Route"
participant Auth as "Auth Utilities"
participant Repo as "Reviews Repository"
participant DB as "Database"
Client->>VoteRoute : "POST /api/reviews/vote {reviewId, voteType}"
VoteRoute->>Auth : "Validate user"
Auth-->>VoteRoute : "User context"
VoteRoute->>Repo : "Submit vote"
Repo->>DB : "Upsert vote record"
DB-->>Repo : "Success"
Repo-->>VoteRoute : "Vote result"
VoteRoute-->>Client : "200 OK + vote status"
```

**Diagram sources**
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)
- [database schema](file://src/db/schema.ts)
- [auth utilities](file://src/lib/auth.ts)

**Section sources**
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)

### Account Upgrade Restrictions
Certain actions may be gated based on account tier or upgrade status:
- Elevated permissions for moderators or premium users.
- Increased rate limits or higher submission quotas.
- Feature toggles controlled by account attributes.

Integration points:
- Check account tier during request processing.
- Return appropriate errors when restricted features are accessed.

**Section sources**
- [account upgrades](file://src/lib/accountUpgrades.ts)

## Dependency Analysis
The reviews and voting system depends on:
- Authentication utilities for identity verification.
- Validators for input sanitization and constraint enforcement.
- Repository layer for database interactions.
- Moderation services for content safety.
- Database schema for data modeling and constraints.

```mermaid
graph LR
Route["Review/Vote Routes"] --> Auth["Auth Utilities"]
Route --> Validators["Validators"]
Route --> Repo["Reviews Repository"]
Repo --> Schema["Database Schema"]
Route --> Moderation["Moderation Services"]
```

**Diagram sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)
- [database schema](file://src/db/schema.ts)
- [auth utilities](file://src/lib/auth.ts)
- [validators](file://src/lib/validators.ts)
- [moderation check card route](file://src/app/api/moderation/check-card/route.ts)
- [moderation check list route](file://src/app/api/moderation/check-list/route.ts)

**Section sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)
- [database schema](file://src/db/schema.ts)
- [auth utilities](file://src/lib/auth.ts)
- [validators](file://src/lib/validators.ts)

## Performance Considerations
- Indexing: Ensure indexes on frequently queried fields such as review IDs, user IDs, and timestamps.
- Pagination: Implement cursor-based pagination for large lists to reduce payload size.
- Caching: Cache read-heavy endpoints where appropriate, with invalidation strategies for updates.
- Concurrency: Use optimistic locking or versioning to prevent race conditions on concurrent updates.
- Batch operations: Aggregate multiple writes into transactions to minimize round trips.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures: Verify token validity and session state; ensure proper headers.
- Validation errors: Inspect request payloads against expected schemas; check field constraints.
- Rate limiting: Monitor request frequency; implement backoff strategies on client side.
- Moderation blocks: Review moderation logs; adjust thresholds or appeal decisions.
- Duplicate votes: Confirm deduplication logic; clear stale caches if necessary.

Error response conventions:
- 400 Bad Request: Invalid input or missing required fields.
- 401 Unauthorized: Missing or invalid authentication credentials.
- 403 Forbidden: Insufficient permissions or account restrictions.
- 404 Not Found: Resource does not exist.
- 429 Too Many Requests: Exceeded rate limits; retry after delay.
- 500 Internal Server Error: Unexpected server-side failure.

**Section sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [review by id route](file://src/app/api/reviews/[id]/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)

## Conclusion
The Reviews and Voting API provides robust endpoints for creating, managing, and interacting with reviews and votes. It integrates authentication, validation, moderation, and rate limiting to ensure secure and high-quality community interactions. By following the documented workflows and constraints, clients can reliably implement review submission, voting, and moderation workflows while respecting account upgrade restrictions and quality controls.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Review Data Model
- Fields include identifiers, author information, content, timestamps, and moderation flags.
- Relationships link reviews to users and associated cards/media.

```mermaid
erDiagram
REVIEW {
uuid id PK
uuid author_id FK
text content
timestamp created_at
timestamp updated_at
enum status
}
VOTE {
uuid id PK
uuid review_id FK
uuid voter_id FK
enum vote_type
timestamp created_at
}
CARD {
uuid id PK
uuid review_id FK
string url
enum type
timestamp created_at
}
USER {
uuid id PK
string username
enum tier
timestamp created_at
}
USER ||--o{ REVIEW : "author"
REVIEW ||--o{ VOTE : "receives"
REVIEW ||--o{ CARD : "contains"
```

**Diagram sources**
- [database schema](file://src/db/schema.ts)

### Example Workflows
- Review creation workflow:
  - Client submits review with validated content.
  - Server authenticates user and runs moderation checks.
  - On success, returns created review with metadata.
- Voting workflow:
  - Client submits vote with review ID and vote type.
  - Server validates eligibility and applies deduplication.
  - Server updates vote counts and returns confirmation.

[No sources needed since this section provides conceptual examples]