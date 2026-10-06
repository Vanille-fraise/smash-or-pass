# Reviews and Voting API

<cite>
**Referenced Files in This Document**
- [reviews route](file://src/app/api/reviews/route.ts)
- [review by id route](file://src/app/api/reviews/[id]/route.ts)
- [review cards route](file://src/app/api/reviews/[id]/cards/route.ts)
- [review recap route](file://src/app/api/reviews/[id]/recap/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)
- [database schema](file://src/db/schema.ts)
- [account upgrades](file://src/lib/accountUpgrades.ts)
- [auth utilities](file://src/lib/auth.ts)
- [validators](file://src/lib/validators.ts)
- [moderation check card route](file://src/app/api/moderation/check-card/route.ts)
- [moderation check list route](file://src/app/api/moderation/check-list/route.ts)
- [smashed page](file://src/app/[lang]/smashed/page.tsx)
</cite>

## Update Summary
**Changes Made**
- Updated review data exposure to include enhanced privacy filtering at database level
- Added comprehensive documentation for automatic exclusion of reviews from private lists
- Enhanced security model documentation with real-time privacy enforcement
- Updated examples to reflect new privacy-aware review retrieval behavior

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
This document provides comprehensive API documentation for review creation, submission, management, and voting endpoints. It explains the review data model, voting logic, validation rules, moderation integration, rate limiting, spam prevention, and quality control measures. It also covers account upgrade restrictions that may affect certain operations. The API includes enhanced privacy controls with automatic database-level filtering that excludes reviews from private lists, ensuring real-time privacy enforcement and secure data access patterns.

## Project Structure
The reviews and voting functionality is implemented as Next.js App Router API routes under src/app/api/reviews. Data access is centralized through a repository layer (src/db/repositories/reviews.ts) backed by a Drizzle schema (src/db/schema.ts). Authentication and authorization are handled via shared auth utilities. Moderation checks are exposed under src/app/api/moderation. The system now includes enhanced privacy controls with automatic database-level filtering for private list protection.

```mermaid
graph TB
subgraph "API Routes"
A["/api/reviews"] --> B["POST create review"]
A --> C["GET list reviews + privacy filter"]
D["/api/reviews/[id]"] --> E["GET review details"]
D --> F["PUT/PATCH update review"]
D --> G["DELETE remove review"]
H["/api/reviews/[id]/cards"] --> I["GET cards for review"]
J["/api/reviews/[id]/recap"] --> K["GET generate recap PNG"]
L["/api/reviews/vote"] --> M["POST submit vote"]
end
subgraph "Data Layer"
N["reviews repository + privacy filter"]
O["Drizzle schema"]
P["Private list exclusion"]
end
subgraph "Auth & Moderation"
Q["Auth utilities"]
R["Moderation: check-card"]
S["Moderation: check-list"]
end
B --> N
C --> N
E --> N
F --> N
G --> N
I --> N
K --> N
M --> N
N --> O
N --> P
B --> Q
M --> Q
B --> R
B --> S
```

**Diagram sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [review by id route](file://src/app/api/reviews/[id]/route.ts)
- [review cards route](file://src/app/api/reviews/[id]/cards/route.ts)
- [review recap route](file://src/app/api/reviews/[id]/recap/route.ts)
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
- [review recap route](file://src/app/api/reviews/[id]/recap/route.ts)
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
- Recap image generation endpoint: Generate 1080x1080 PNG images of user reviews with branding and statistics.
- Repository layer: Encapsulates database queries and transactions for consistency with enhanced privacy filtering.
- Auth integration: Validates user identity and permissions before mutating state.
- Moderation hooks: Optional pre/post checks to ensure content safety.
- **NEW** Privacy-aware data access: Automatic database-level exclusion of reviews from private lists.

Key responsibilities:
- Input validation and sanitization
- Ownership and permission enforcement
- Rate limiting and throttling
- Spam detection and abuse prevention
- Quality scoring and moderation flags
- Visual recap generation with brand customization
- **NEW** Real-time privacy enforcement with automatic list privacy filtering

**Section sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [review by id route](file://src/app/api/reviews/[id]/route.ts)
- [review cards route](file://src/app/api/reviews/[id]/cards/route.ts)
- [review recap route](file://src/app/api/reviews/[id]/recap/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)
- [auth utilities](file://src/lib/auth.ts)

## Architecture Overview
The API follows a layered architecture with enhanced privacy controls:
- Route handlers receive HTTP requests, parse and validate inputs, enforce authentication, and delegate to the repository.
- The repository performs database operations using Drizzle ORM against the schema-defined tables with automatic privacy filtering.
- Moderation services can be invoked to assess content quality and safety.
- Recap image generation service renders visual summaries with brand customization.
- Responses are standardized with consistent error codes and messages.
- **NEW** Privacy enforcement occurs at the database level, automatically excluding reviews from private lists in all user-facing queries.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "Review/Vote Route"
participant Auth as "Auth Utilities"
participant Repo as "Reviews Repository"
participant DB as "Database"
participant Mod as "Moderation Service"
participant Privacy as "Privacy Filter"
Client->>Route : "GET /api/reviews?userId=..."
Route->>Auth : "Validate session/token"
Auth-->>Route : "User context"
Route->>Repo : "Get reviews by user"
Repo->>Privacy : "Apply privacy filter"
Privacy->>DB : "Query with private list exclusion"
DB-->>Privacy : "Filtered results"
Privacy-->>Repo : "Reviews not from private lists"
Repo-->>Route : "Privacy-safe reviews"
Route-->>Client : "200 OK + filtered reviews"
```

**Diagram sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [review by id route](file://src/app/api/reviews/[id]/route.ts)
- [review recap route](file://src/app/api/reviews/[id]/recap/route.ts)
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

### **UPDATED** Review Listing with Privacy Filtering
- GET /api/reviews: Retrieve reviews for a specific user with automatic privacy filtering.
- **Enhanced** Database-level privacy enforcement automatically excludes reviews from private lists.
- Security: Uses SQL subquery to identify private lists and exclude their reviews at query time.
- Performance: Efficient filtering occurs at database level rather than application level.
- Real-time privacy: Reflects current list privacy status, including lists made private after review creation.

```mermaid
flowchart TD
Start(["GET /api/reviews?userId=..."]) --> GetPrivateLists["Query Private List IDs"]
GetPrivateLists --> BuildFilter["Build NOT IN Filter"]
BuildFilter --> QueryReviews["Query Reviews with Privacy Filter"]
QueryReviews --> SortResults["Sort by Most Recent Vote"]
SortResults --> ReturnData["Return Privacy-Safe Reviews"]
```

**Diagram sources**
- [reviews repository](file://src/db/repositories/reviews.ts)

**Section sources**
- [reviews repository](file://src/db/repositories/reviews.ts)

### Review Cards Endpoint
- GET /api/reviews/[id]/cards: Fetch associated cards/media for a review.
- Use cases: Display images, attachments, or related assets tied to a review.
- Access control: Respects review visibility settings and user permissions.

**Section sources**
- [review cards route](file://src/app/api/reviews/[id]/cards/route.ts)

### Review Recap Image Generation Endpoint
- Method: GET
- Path: /api/reviews/[id]/recap
- Purpose: Generate a 1080x1080 PNG image summarizing a user's review with branding and statistics.
- Authentication: Required for private reviews; public reviews accessible without auth.
- Security: 
  - Privacy checks enforced (private reviews require owner authentication)
  - List must have been verified at some point (`verifiedName` must exist)
  - Same access rules as review cards endpoint
- Features:
  - Generates branded recap images with custom accent colors from list configuration
  - Includes player avatar, creator avatar, and card statistics
  - Supports concurrent image processing with configurable concurrency limits
  - Returns inline PNG image with appropriate Content-Disposition headers
- Response: Binary PNG image data with cache-control headers set to no-store.

```mermaid
flowchart TD
Start(["GET /api/reviews/[id]/recap"]) --> GetReview["Fetch Review Data"]
GetReview --> ReviewFound{"Review Found?"}
ReviewFound --> |No| NotFound["404 Not Found"]
ReviewFound --> |Yes| PrivacyCheck["Privacy Check"]
PrivacyCheck --> Private{"Private Review?"}
Private --> |Yes| AuthRequired["Require Authentication"]
AuthRequired --> AuthValid{"Owner Authenticated?"}
AuthValid --> |No| NotFound
AuthValid --> |Yes| FetchData["Fetch List, User, Card Data"]
Private --> |No| FetchData
FetchData --> ListVerified{"List Verified?"}
ListVerified --> |No| NotFound
ListVerified --> |Yes| ProcessCards["Process Cards with Branding"]
ProcessCards --> RenderImage["Render 1080x1080 PNG"]
RenderImage --> SetHeaders["Set Cache-Control Headers"]
SetHeaders --> ReturnImage["Return PNG Image"]
```

**Diagram sources**
- [review recap route](file://src/app/api/reviews/[id]/recap/route.ts)

**Section sources**
- [review recap route](file://src/app/api/reviews/[id]/recap/route.ts)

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
- Repository layer for database interactions with enhanced privacy filtering.
- Moderation services for content safety.
- Database schema for data modeling and constraints.
- Recap image generation service for visual summary creation.

```mermaid
graph LR
Route["Review/Vote Routes"] --> Auth["Auth Utilities"]
Route --> Validators["Validators"]
Route --> Repo["Reviews Repository + Privacy Filter"]
Repo --> Schema["Database Schema"]
Route --> Moderation["Moderation Services"]
Route --> RecapGen["Recap Image Generator"]
Repo --> Privacy["Privacy Filter"]
```

**Diagram sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [review recap route](file://src/app/api/reviews/[id]/recap/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)
- [database schema](file://src/db/schema.ts)
- [auth utilities](file://src/lib/auth.ts)
- [validators](file://src/lib/validators.ts)
- [moderation check card route](file://src/app/api/moderation/check-card/route.ts)
- [moderation check list route](file://src/app/api/moderation/check-list/route.ts)

**Section sources**
- [reviews route](file://src/app/api/reviews/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [review recap route](file://src/app/api/reviews/[id]/recap/route.ts)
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
- Image generation optimization:
  - Concurrent card image processing with configurable limits (default: 8 concurrent fetches)
  - Memory-efficient image processing pipeline
  - No-store caching for generated images to ensure fresh content
  - Optimized SVG fallback generation for missing images
- **NEW** Privacy filtering performance:
  - Database-level filtering reduces application memory usage
  - Subquery optimization for private list identification
  - Efficient NOT IN clause for review exclusion

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures: Verify token validity and session state; ensure proper headers.
- Validation errors: Inspect request payloads against expected schemas; check field constraints.
- Rate limiting: Monitor request frequency; implement backoff strategies on client side.
- Moderation blocks: Review moderation logs; adjust thresholds or appeal decisions.
- Duplicate votes: Confirm deduplication logic; clear stale caches if necessary.
- Recap generation issues:
  - Verify list has been verified (check `verifiedName` field exists)
  - Ensure private review owner authentication when accessing private reviews
  - Check image processing pipeline availability for card image rendering
  - Monitor memory usage during high-concurrency image generation
- **NEW** Privacy-related issues:
  - Reviews disappearing from user lists: Check if parent list was changed to private
  - Inconsistent review visibility: Verify list privacy status in database
  - Performance issues with privacy filtering: Monitor database query execution plans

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
- [review recap route](file://src/app/api/reviews/[id]/recap/route.ts)
- [vote route](file://src/app/api/reviews/vote/route.ts)
- [reviews repository](file://src/db/repositories/reviews.ts)

## Conclusion
The Reviews and Voting API provides robust endpoints for creating, managing, and interacting with reviews and votes. It integrates authentication, validation, moderation, and rate limiting to ensure secure and high-quality community interactions. The enhanced privacy controls now automatically exclude reviews from private lists at the database level, providing real-time privacy enforcement and improved security. By following the documented workflows and constraints, clients can reliably implement review submission, voting, visual recap generation, and moderation workflows while respecting account upgrade restrictions, privacy settings, and quality controls.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Review Data Model
- Fields include identifiers, author information, content, timestamps, and moderation flags.
- Relationships link reviews to users and associated cards/media.
- Enhanced data exposure includes privacy-aware filtering for secure data access.

```mermaid
erDiagram
REVIEW {
uuid id PK
uuid author_id FK
uuid list_id FK
text content
timestamp created_at
timestamp updated_at
enum status
enum privacy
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
LIST {
uuid id PK
string name
text verified_name
enum verified
enum privacy
timestamp created_at
}
USER ||--o{ REVIEW : "author"
REVIEW ||--o{ VOTE : "receives"
REVIEW ||--o{ CARD : "contains"
LIST ||--o{ REVIEW : "associated"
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
- Recap generation workflow:
  - Client requests recap image for a review.
  - Server validates access permissions and list verification status.
  - Server processes cards concurrently with brand customization.
  - Server generates and returns 1080x1080 PNG image with branding.
- **NEW** Privacy-aware review listing workflow:
  - Client requests user reviews via /api/reviews?userId=...
  - Server identifies private lists via database subquery.
  - Server filters out reviews from private lists at database level.
  - Server returns only reviews from non-private lists.

[No sources needed since this section provides conceptual examples]