# Review and Voting System

<cite>
**Referenced Files in This Document**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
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
This document explains the Review and Voting System, covering how reviews are created, voted on, moderated, and aggregated into community insights. It details the data model for reviews, vote validation, anti-spam measures, moderation workflow, and integration with account upgrades. It also documents relationships between reviews, users, and lists, permission systems, rate limiting, scoring algorithms, aggregation strategies, and performance considerations for high-traffic scenarios.

## Project Structure
The review system spans API routes, database schema and repositories, utilities for validation and authentication, and UI pages that render list and review content. Key areas:
- API routes for creating, updating, voting, and moderating reviews
- Database schema and migrations defining entities and indexes
- Repository layer for data access
- Validation and constants for input sanitization and limits
- Moderation endpoints for automated checks
- Frontend pages for reviewing and browsing lists

```mermaid
graph TB
subgraph "API Routes"
R1["reviews/route.ts"]
R2["reviews/[id]/route.ts"]
R3["reviews/[id]/cards/route.ts"]
R4["reviews/vote/route.ts"]
M1["moderation/check-card/route.ts"]
M2["moderation/check-list/route.ts"]
end
subgraph "Data Layer"
S["db/schema.ts"]
RS["db/repositories/reviews.ts"]
D1["drizzle/0000_round_shaman.sql"]
D2["drizzle/0001_melodic_emma_frost.sql"]
D3["drizzle/0002_marvelous_kree.sql"]
D4["drizzle/0003_white_human_cannonball.sql"]
D5["drizzle/0004_legal_microchip.sql"]
D6["drizzle/0005_smart_tigra.sql"]
end
subgraph "Libraries"
A["lib/auth.ts"]
V["lib/validators.ts"]
C["lib/constants.ts"]
U["lib/accountUpgrades.ts"]
end
subgraph "UI Pages"
P1["[lang]/list-reviews/[id]/page.tsx"]
P2["[lang]/smash-list/[uuid]/page.tsx"]
end
R1 --> RS
R2 --> RS
R3 --> RS
R4 --> RS
M1 --> RS
M2 --> RS
RS --> S
S --> D1
S --> D2
S --> D3
S --> D4
S --> D5
S --> D6
R1 --> A
R1 --> V
R1 --> C
R4 --> A
R4 --> V
R4 --> C
R4 --> U
M1 --> V
M2 --> V
P1 --> R1
P1 --> R2
P2 --> R1
P2 --> R3
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

## Core Components
- Review creation and management:
  - Create/update/delete reviews via dedicated routes
  - Validate inputs and enforce permissions before persistence
- Voting mechanism:
  - Submit votes tied to a user and review
  - Prevent duplicate or invalid votes
  - Enforce rate limits and upgrade-based quotas where applicable
- Moderation:
  - Automated checks for cards and lists
  - Flagging and status transitions
- Data model and storage:
  - Schema definitions and migrations for reviews, votes, and related entities
  - Repository functions encapsulating queries and transactions
- Integration points:
  - Authentication and authorization
  - Account upgrades influencing capabilities (e.g., higher vote quotas)
  - UI pages consuming APIs for listing and interacting with reviews

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)

## Architecture Overview
The system follows a layered architecture:
- API layer handles HTTP requests, validates inputs, enforces permissions, and delegates to repository functions
- Repository layer abstracts database operations using Drizzle ORM and SQL migrations
- Libraries provide shared concerns: authentication, validation, constants, and account upgrade logic
- UI pages call APIs to create reviews, submit votes, and display aggregated results

```mermaid
sequenceDiagram
participant Client as "Client App"
participant ReviewsAPI as "Reviews API"
participant Auth as "Auth Service"
participant Repo as "Reviews Repository"
participant DB as "Database"
participant Mods as "Moderation Checks"
Client->>ReviewsAPI : "POST /api/reviews"
ReviewsAPI->>Auth : "Validate session/user"
Auth-->>ReviewsAPI : "User context"
ReviewsAPI->>Repo : "Create review"
Repo->>DB : "Insert review row"
DB-->>Repo : "Created review"
Repo-->>ReviewsAPI : "Review object"
ReviewsAPI-->>Client : "201 Created + review"
Client->>ReviewsAPI : "POST /api/reviews/vote"
ReviewsAPI->>Auth : "Validate session/user"
ReviewsAPI->>Mods : "Optional spam/limits check"
Mods-->>ReviewsAPI : "OK or block"
ReviewsAPI->>Repo : "Submit vote"
Repo->>DB : "Upsert vote"
DB-->>Repo : "Vote persisted"
Repo-->>ReviewsAPI : "Updated stats"
ReviewsAPI-->>Client : "200 OK + updated score"
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)

## Detailed Component Analysis

### Review Creation Flow
- Input validation ensures required fields and constraints are met
- Authentication verifies the requester’s identity and permissions
- Repository creates the review record and returns the new entity
- Optional moderation triggers can flag content for review

```mermaid
flowchart TD
Start(["Create Review"]) --> Validate["Validate payload"]
Validate --> Valid{"Valid?"}
Valid --> |No| Err["Return validation error"]
Valid --> |Yes| AuthCheck["Authenticate user"]
AuthCheck --> Perms{"Has permission?"}
Perms --> |No| Deny["Return 403 Forbidden"]
Perms --> |Yes| Persist["Persist review via repository"]
Persist --> Done(["Return created review"])
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

### Vote Submission and Validation
- Votes are validated against allowed values and user eligibility
- Duplicate vote prevention ensures one vote per user per review
- Rate limiting and upgrade-based quotas control abuse
- Aggregation updates reflect vote changes efficiently

```mermaid
sequenceDiagram
participant Client as "Client"
participant VoteAPI as "Vote API"
participant Auth as "Auth"
participant Limits as "Limits & Upgrades"
participant Repo as "Repository"
participant DB as "Database"
Client->>VoteAPI : "POST /api/reviews/vote {reviewId, value}"
VoteAPI->>Auth : "Verify user"
Auth-->>VoteAPI : "User context"
VoteAPI->>Limits : "Check rate limit & upgrade quota"
Limits-->>VoteAPI : "Allow or reject"
VoteAPI->>Repo : "Upsert vote"
Repo->>DB : "Insert or update vote"
DB-->>Repo : "Success"
Repo-->>VoteAPI : "Updated aggregate"
VoteAPI-->>Client : "200 OK + new score"
```

**Diagram sources**
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

**Section sources**
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

### Moderation Workflow
- Automated checks evaluate card and list content
- Results influence visibility and approval states
- Manual moderation may follow based on flags

```mermaid
flowchart TD
StartM["Moderation Trigger"] --> CheckCard["Check card content"]
CheckCard --> ResultCard{"Flagged?"}
ResultCard --> |Yes| FlagCard["Mark as flagged"]
ResultCard --> |No| PassCard["Pass"]
PassCard --> CheckList["Check list content"]
FlagCard --> CheckList
CheckList --> ResultList{"Flagged?"}
ResultList --> |Yes| FlagList["Mark as flagged"]
ResultList --> |No| PassList["Pass"]
FlagList --> EndM["Await manual review"]
PassList --> EndM
```

**Diagram sources**
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)

**Section sources**
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)

### Data Model and Relationships
- Reviews are linked to users and lists
- Votes are associated with both users and reviews
- Moderation statuses and timestamps support auditing
- Indexes optimize common queries for listing and aggregations

```mermaid
erDiagram
USER {
uuid id PK
string email UK
timestamp created_at
timestamp updated_at
}
LIST {
uuid id PK
string title
text description
uuid owner_id FK
timestamp created_at
timestamp updated_at
enum status
}
REVIEW {
uuid id PK
uuid user_id FK
uuid list_id FK
text content
int score
timestamp created_at
timestamp updated_at
enum status
}
VOTE {
uuid id PK
uuid user_id FK
uuid review_id FK
int value
timestamp created_at
}
USER ||--o{ REVIEW : "creates"
LIST ||--o{ REVIEW : "contains"
USER ||--o{ VOTE : "submits"
REVIEW ||--o{ VOTE : "receives"
```

**Diagram sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

**Section sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

### Permission Systems and Access Control
- Authentication is enforced at API boundaries
- Authorization checks ensure users can only modify their own reviews
- List ownership controls who can manage reviews within a list
- Moderation roles may override certain restrictions

**Section sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)

### Community Engagement Features
- Voting enables community-driven scoring
- Aggregated scores highlight popular or controversial items
- Moderation flags help maintain quality and safety
- Upgrade-based features can expand engagement capacity (e.g., higher vote quotas)

**Section sources**
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)

### Scoring Algorithms and Aggregation
- Scores are derived from votes, potentially weighted by user reputation or recency
- Aggregations compute averages, counts, and distributions for display
- Updates are optimized to avoid full table scans and reduce contention

**Section sources**
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)

### Anti-Spam Measures and Rate Limiting
- Input validation prevents malformed submissions
- Duplicate vote detection avoids manipulation
- Rate limiting restricts excessive requests per user/IP
- Upgrade tiers may increase limits for trusted users

**Section sources**
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)

### Relationship Between Reviews, Users, and Lists
- Users create reviews; reviews belong to lists
- Votes link users to reviews, enabling community scoring
- Ownership and permissions govern editing and moderation actions

**Section sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)

## Dependency Analysis
The review system depends on authentication, validation, constants, and account upgrades. The repository layer abstracts database interactions defined by schema and migrations.

```mermaid
graph LR
ReviewsAPI["Reviews API"] --> Auth["Auth"]
ReviewsAPI --> Validators["Validators"]
ReviewsAPI --> Constants["Constants"]
ReviewsAPI --> Repo["Reviews Repository"]
Repo --> Schema["Schema"]
Schema --> Migrations["Drizzle Migrations"]
VoteAPI["Vote API"] --> Auth
VoteAPI --> Validators
VoteAPI --> Constants
VoteAPI --> Upgrades["Account Upgrades"]
VoteAPI --> Repo
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

## Performance Considerations
- Use efficient queries and indexes to minimize latency for review listings and aggregations
- Batch operations where possible to reduce round-trips
- Cache frequently accessed aggregates and static content
- Implement rate limiting to protect against spikes and abuse
- Optimize vote upserts to avoid contention under high concurrency

## Troubleshooting Guide
- Validation errors: Ensure payloads conform to expected schemas and constraints
- Authentication failures: Verify session tokens and user context propagation
- Permission denials: Confirm ownership and role-based access rules
- Rate limit rejections: Check request frequency and upgrade tier allowances
- Moderation flags: Investigate automated checks and manual review outcomes

**Section sources**
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)

## Conclusion
The Review and Voting System provides robust mechanisms for creating reviews, submitting votes, and engaging communities while maintaining quality through moderation and anti-spam measures. Its layered architecture, clear data model, and integration with authentication and account upgrades enable scalable and secure interactions. Proper indexing, caching, and rate limiting ensure performance under high traffic.

## Appendices
- Example flows:
  - Review submission: Create a review with validated payload, authenticate user, persist via repository, return created entity
  - Voting logic: Validate vote value, prevent duplicates, apply rate limits and upgrade quotas, upsert vote, update aggregates
  - Moderation: Run automated checks, flag content if necessary, await manual review
- Community guidelines enforcement:
  - Content filters and automated checks
  - Escalation to manual moderation when flagged
  - Transparent status updates to users