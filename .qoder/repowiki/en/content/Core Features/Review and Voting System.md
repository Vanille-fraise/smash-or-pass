# Review and Voting System

<cite>
**Referenced Files in This Document**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/components/DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [src/components/recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [src/components/RecapShare.tsx](file://src/components/RecapShare.tsx)
- [src/app/api/reviews/[id]/recap/route.ts](file://src/app/api/reviews/[id]/recap/route.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [next.config.ts](file://next.config.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [src/app/[lang]/smashed/page.tsx](file://src/app/[lang]/smashed/page.tsx)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
</cite>

## Update Summary
**Changes Made**
- Enhanced privacy controls for list reviews with SQL-level filtering that automatically excludes reviews from private lists
- Updated review repository to implement security-focused data access patterns that prevent exposure of private list content
- Strengthened security model by ensuring reviews associated with private lists are never returned to clients
- Added comprehensive documentation for the enhanced privacy system and its implementation details

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Mobile Accessibility and Touch Device Support](#mobile-accessibility-and-touch-device-support)
9. [Community Engagement and Sharing Features](#community-engagement-and-sharing-features)
10. [Enhanced Privacy Controls](#enhanced-privacy-controls)
11. [Troubleshooting Guide](#troubleshooting-guide)
12. [Conclusion](#conclusion)
13. [Appendices](#appendices)

## Introduction
This document explains the Review and Voting System, covering how reviews are created, voted on, moderated, and aggregated into community insights. It details the data model for reviews, vote validation, anti-spam measures, moderation workflow, and integration with account upgrades. The system now includes comprehensive recap sharing capabilities that allow users to generate and share verified list reviews as PNG images through a modal interface with clipboard copy functionality. **Updated**: The sharing system now gates access based on verified cards rather than list verification status, ensuring only high-quality content with verified cards can be shared. It also documents relationships between reviews, users, and lists, permission systems, rate limiting, scoring algorithms, aggregation strategies, and performance considerations for high-traffic scenarios including image loading optimizations and mobile accessibility features. **New**: Enhanced privacy controls with SQL-level filtering that automatically excludes reviews from private lists, strengthening the security model.

## Project Structure
The review system spans API routes, database schema and repositories, utilities for validation and authentication, and UI pages that render list and review content. Key areas:
- API routes for creating, updating, voting, moderating, and sharing reviews
- Database schema and migrations defining entities and indexes
- Repository layer for data access with enhanced privacy controls
- Validation and constants for input sanitization and limits
- Moderation endpoints for automated checks
- Frontend pages for reviewing, browsing, and sharing lists with optimized image loading and mobile accessibility
- **Enhanced**: Recap sharing components with modal interface, clipboard functionality, and verified card-based access control

```mermaid
graph TB
subgraph "API Routes"
R1["reviews/route.ts"]
R2["reviews/[id]/route.ts"]
R3["reviews/[id]/cards/route.ts"]
R4["reviews/vote/route.ts"]
R5["reviews/[id]/recap/route.ts"]
M1["moderation/check-card/route.ts"]
M2["moderation/check-list/route.ts"]
S1["smash-lists/[list]/stats/route.ts"]
end
subgraph "Data Layer"
S["db/schema.ts"]
RS["db/repositories/reviews.ts"]
LS["db/repositories/lists.ts"]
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
R2["lib/r2.ts"]
end
subgraph "UI Components"
DR["components/DeckRecap.tsx"]
RB["components/recapButtonClasses.ts"]
RSB["components/RecapShare.tsx"]
end
subgraph "UI Pages"
P1["[lang]/list-reviews/[id]/page.tsx"]
P2["[lang]/smash-list/[uuid]/page.tsx"]
P3["[lang]/smashed/page.tsx"]
end
R1 --> RS
R2 --> RS
R3 --> RS
R4 --> RS
R5 --> RS
M1 --> RS
M2 --> RS
S1 --> RS
RS --> S
LS --> S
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
R5 --> A
M1 --> V
M2 --> V
P1 --> R1
P1 --> R2
P2 --> R1
P2 --> R3
DR --> R3
DR --> S1
DR --> RB
DR --> R2
DR --> RSB
RSB --> R5
P3 --> RSB
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/reviews/[id]/recap/route.ts](file://src/app/api/reviews/[id]/recap/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/smash-lists/[list]/stats/route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/components/DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [src/components/recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [src/components/RecapShare.tsx](file://src/components/RecapShare.tsx)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [src/app/[lang]/smashed/page.tsx](file://src/app/[lang]/smashed/page.tsx)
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
- [src/components/DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [src/components/recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [src/components/RecapShare.tsx](file://src/components/RecapShare.tsx)
- [src/app/api/reviews/[id]/recap/route.ts](file://src/app/api/reviews/[id]/recap/route.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [src/app/[lang]/smashed/page.tsx](file://src/app/[lang]/smashed/page.tsx)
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
- **Enhanced**: Recap sharing system with verified card-based access control:
  - Generate PNG images of verified list reviews through dedicated API endpoint
  - Modal interface for sharing with clipboard copy functionality
  - Privacy controls ensuring only authorized users can share private reviews
  - **New**: Verified card gating system - share button appears only when review contains at least one verified card
  - **New**: Generated recap PNGs include only verified cards for quality assurance
- Data model and storage:
  - Schema definitions and migrations for reviews, votes, and related entities
  - Repository functions encapsulating queries and transactions with enhanced privacy controls
- Integration points:
  - Authentication and authorization
  - Account upgrades influencing capabilities (e.g., higher vote quotas)
  - UI pages consuming APIs for listing, interacting with, and sharing reviews
  - Optimized image loading for deck recaps to prevent storage service throttling
  - Mobile accessibility with touch device support and click/tap interactions

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/reviews/[id]/recap/route.ts](file://src/app/api/reviews/[id]/recap/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/components/DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [src/components/RecapShare.tsx](file://src/components/RecapShare.tsx)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)

## Architecture Overview
The system follows a layered architecture:
- API layer handles HTTP requests, validates inputs, enforces permissions, and delegates to repository functions
- Repository layer abstracts database operations using Drizzle ORM and SQL migrations with enhanced privacy controls
- Libraries provide shared concerns: authentication, validation, constants, account upgrade logic, and R2 storage integration
- UI pages call APIs to create reviews, submit votes, display aggregated results, and generate/share recap images with optimized image loading and mobile accessibility

```mermaid
sequenceDiagram
participant Client as "Client App"
participant ReviewsAPI as "Reviews API"
participant Auth as "Auth Service"
participant Repo as "Reviews Repository"
participant DB as "Database"
participant Mods as "Moderation Checks"
participant R2 as "R2 Storage"
participant DeckRecap as "DeckRecap Component"
participant RecapShare as "RecapShare Component"
participant RecapAPI as "Recap API"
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
Client->>DeckRecap : "Load deck recap"
DeckRecap->>ReviewsAPI : "GET /api/reviews/{id}/cards"
ReviewsAPI-->>DeckRecap : "Card data with status"
DeckRecap->>ReviewsAPI : "GET /api/smash-lists/{listId}/stats"
ReviewsAPI-->>DeckRecap : "Aggregated statistics"
DeckRecap->>R2 : "Lazy-load images (optimized)"
R2-->>DeckRecap : "Images loaded without throttling"
Client->>RecapShare : "Click Share button"
RecapShare->>ReviewsAPI : "GET /api/reviews/{id} (verify hasVerifiedCards)"
ReviewsAPI-->>RecapShare : "Review data with hasVerifiedCards flag"
RecapShare->>RecapAPI : "GET /api/reviews/{id}/recap"
RecapAPI->>Auth : "Verify auth for private reviews"
Auth-->>RecapAPI : "Authentication result"
RecapAPI->>Repo : "Generate recap image with verified cards only"
Repo->>DB : "Fetch verified cards only"
DB-->>Repo : "Verified card data"
RecapAPI-->>RecapShare : "PNG image blob (verified cards only)"
RecapShare-->>Client : "Open modal with share options"
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/recap/route.ts](file://src/app/api/reviews/[id]/recap/route.ts)
- [src/app/api/smash-lists/[list]/stats/route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/components/DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [src/components/RecapShare.tsx](file://src/components/RecapShare.tsx)

## Detailed Component Analysis

### Review Creation Flow
- Input validation ensures required fields and constraints are met
- Authentication verifies the requester's identity and permissions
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
- **Enhanced**: Verification system adds `verifiedName` and `verifiedThumbnail` fields to lists for tracking moderation history, plus card-level verification status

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
text verified_name
text verified_thumbnail
}
CARD {
uuid id PK
uuid list_id FK
uuid creator_id FK
string name
text description
text image_url
enum verified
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
LIST ||--o{ CARD : "contains"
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
- **Enhanced**: Privacy controls for recap sharing - private reviews require owner authentication for sharing, with verified card-based access control

**Section sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/recap/route.ts](file://src/app/api/reviews/[id]/recap/route.ts)

### Community Engagement Features
- Voting enables community-driven scoring
- Aggregated scores highlight popular or controversial items
- Moderation flags help maintain quality and safety
- Upgrade-based features can expand engagement capacity (e.g., higher vote quotas)
- **Enhanced**: Recap sharing allows users to generate and share verified list reviews as PNG images with multiple export options, gated by verified card presence

**Section sources**
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/components/RecapShare.tsx](file://src/components/RecapShare.tsx)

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
- **Enhanced**: Card-level verification status determines sharing capability through individual card verification rather than list-wide verification

**Section sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)

### Image Loading Optimization for Deck Recaps
**Updated** Added lazy-loading optimization for review recap card images to prevent concurrent-request throttling from r2.dev storage service.

The DeckRecap component now implements optimized image loading strategies:
- **Lazy Loading**: Images use `loading="lazy"` attribute to defer loading until they're needed
- **Async Decoding**: Images use `decoding="async"` to prevent main thread blocking during decoding
- **Concurrent Request Prevention**: Lazy loading prevents overwhelming the r2.dev storage service with simultaneous requests
- **Performance Benefits**: Reduces initial page load time and prevents storage service throttling during deck recaps

```mermaid
flowchart TD
LoadDeck["Load Deck Recap"] --> FetchCards["Fetch Card Data"]
FetchCards --> RenderGrid["Render Card Grid"]
RenderGrid --> LazyLoadImages["Lazy Load Images"]
LazyLoadImages --> StaggeredLoading["Staggered Image Loading"]
StaggeredLoading --> NoThrottling["No R2 Throttling"]
NoThrottling --> OptimalPerformance["Optimal Performance"]
```

**Diagram sources**
- [src/components/DeckRecap.tsx:347-354](file://src/components/DeckRecap.tsx#L347-L354)
- [next.config.ts:11-24](file://next.config.ts#L11-L24)

**Section sources**
- [src/components/DeckRecap.tsx:347-354](file://src/components/DeckRecap.tsx#L347-L354)
- [next.config.ts:11-24](file://next.config.ts#L11-L24)
- [src/lib/r2.ts:14-38](file://src/lib/r2.ts#L14-L38)

## Mobile Accessibility and Touch Device Support

**New Section** The DeckRecap component has been enhanced with comprehensive mobile accessibility features, specifically designed to address the limitations of hover-based interactions on touch devices.

### Click/Tap Toggle Functionality
The component implements a sophisticated click/tap toggle system that allows users to pin card statistics overlays on touch devices:

- **Pinned State Management**: Uses a `Set<string>` to track which cards have their statistics pinned
- **Multiple Card Support**: Several cards can remain pinned simultaneously for comparison
- **Touch-Friendly Interaction**: Replaces hover-dependent behavior with reliable click/tap functionality
- **Visual Feedback**: Provides clear visual indication of pinned vs. unpinned states

```mermaid
flowchart TD
TapCard["User taps card"] --> TogglePinned["togglePinned(cardId)"]
TogglePinned --> CheckState{"Card already pinned?"}
CheckState --> |Yes| RemovePin["Remove from pinnedIds Set"]
CheckState --> |No| AddPin["Add to pinnedIds Set"]
RemovePin --> UpdateOverlay["Update overlay opacity"]
AddPin --> UpdateOverlay
UpdateOverlay --> ShowStats["Show statistics overlay"]
```

**Diagram sources**
- [src/components/DeckRecap.tsx:74-84](file://src/components/DeckRecap.tsx#L74-L84)
- [src/components/DeckRecap.tsx:311-343](file://src/components/DeckRecap.tsx#L311-L343)

### Touch Device Compatibility
The implementation addresses specific challenges with touch devices:

- **Hover Limitation Workaround**: Tailwind's `group-hover` is gated behind `@media (hover: hover)`, making it unavailable on touch devices
- **Alternative Interaction Pattern**: Click/tap provides consistent behavior across all device types
- **Accessibility Enhancement**: Improves usability for mobile users who cannot rely on hover states

### Implementation Details
The mobile accessibility features are implemented through:

1. **State Management**: 
   - `pinnedIds` state tracks which cards have active statistics overlays
   - `togglePinned` function manages the Set-based state updates

2. **Event Handling**:
   - `onClick` handlers on each card trigger the toggle functionality
   - Event propagation is properly managed to prevent conflicts

3. **Visual Styling**:
   - Conditional CSS classes apply different opacity levels based on pinned state
   - Smooth transitions provide visual feedback for state changes

4. **Performance Optimization**:
   - Efficient Set operations for O(1) lookup and modification
   - Minimal re-renders through proper React state management

**Section sources**
- [src/components/DeckRecap.tsx:68-84](file://src/components/DeckRecap.tsx#L68-L84)
- [src/components/DeckRecap.tsx:311-343](file://src/components/DeckRecap.tsx#L311-L343)

## Community Engagement and Sharing Features

**New Section** The system now includes comprehensive recap sharing capabilities that enhance community engagement by allowing users to generate and share verified list reviews as high-quality PNG images.

### Enhanced Recap Sharing System Architecture
The recap sharing feature consists of several integrated components with verified card-based access control:

- **RecapShare Button**: Floating action button that appears only when review contains at least one verified card
- **Modal Interface**: Glass-styled modal displaying the generated recap image
- **Clipboard Integration**: Native clipboard API for copying PNG images directly
- **Verified Card Gate**: Ensures only reviews with verified cards can be shared
- **Privacy Controls**: Respects review privacy settings and ownership
- **Quality Assurance**: Generated recap PNGs include only verified cards

```mermaid
flowchart TD
UserAction["User clicks Share button"] --> ProbeReview["Probe review for hasVerifiedCards"]
ProbeReview --> CheckAccess{"hasVerifiedCards?"}
CheckAccess --> |No| HideButton["Hide share button"]
CheckAccess --> |Yes| GenerateImage["Generate recap PNG with verified cards only"]
GenerateImage --> OpenModal["Open sharing modal"]
OpenModal --> UserChoice{"User chooses action"}
UserChoice --> |Copy Image| CopyPNG["Copy PNG to clipboard"]
UserChoice --> |Copy Link| CopyLink["Copy playing link"]
UserChoice --> |Download| DownloadPNG["Download PNG file"]
CopyPNG --> Success["Success feedback"]
CopyLink --> Success
DownloadPNG --> Success
```

**Diagram sources**
- [src/components/RecapShare.tsx:297-408](file://src/components/RecapShare.tsx#L297-L408)
- [src/app/api/reviews/[id]/recap/route.ts:54-141](file://src/app/api/reviews/[id]/recap/route.ts#L54-L141)

### Verified Card-Based Access Control
The sharing feature integrates with the verification system to ensure content quality:

- **Card-Level Verification**: Only reviews containing at least one verified card can be shared
- **Real-time Verification**: The system probes `/api/reviews/{id}` to determine `hasVerifiedCards` status
- **API Response Structure**: Changed from `listVerified` to `hasVerifiedCards` boolean field
- **Quality Filtering**: Generated recap PNGs include only verified cards for consistent quality
- **Persistent Verification**: Card verification status persists across moderation cycles

### Clipboard Copy Functionality
The modal provides multiple sharing options with native browser integration:

- **PNG Image Copy**: Uses `navigator.clipboard.write()` with `ClipboardItem` for direct image paste
- **Fallback Handling**: Automatically falls back to download if clipboard API is unavailable
- **Visual Feedback**: Shows success indicators ("Copied!") with automatic reset after 1.5 seconds
- **Cross-Platform Support**: Works with various paste targets (social media, messaging apps, etc.)

### Privacy and Security Controls
The sharing system implements robust security measures:

- **Private Review Protection**: Private reviews can only be shared by their owners
- **Authentication Verification**: Server-side authentication check for private content
- **List Ownership Validation**: Ensures users can only share reviews for lists they own or have access to
- **Error Handling**: Graceful degradation when sharing fails with user-friendly error messages

### User Experience Features
The sharing interface provides an intuitive and polished experience:

- **Glass Morphism Design**: Modern glass-styled modal with backdrop blur effects
- **Responsive Layout**: Adapts to different screen sizes with optimal viewing experience
- **Loading States**: Visual feedback during image generation with spinner animation
- **Multiple Export Options**: Copy image, copy link, and download functionality
- **Internationalization**: Full i18n support for all user-facing text

**Section sources**
- [src/components/RecapShare.tsx:1-409](file://src/components/RecapShare.tsx#L1-L409)
- [src/app/api/reviews/[id]/recap/route.ts:1-142](file://src/app/api/reviews/[id]/recap/route.ts#L1-L142)
- [src/app/api/reviews/[id]/route.ts:25-30](file://src/app/api/reviews/[id]/route.ts#L25-L30)
- [src/app/[lang]/smashed/page.tsx:352-356](file://src/app/[lang]/smashed/page.tsx#L352-L356)

## Enhanced Privacy Controls

**New Section** The system now implements enhanced privacy controls for list reviews with SQL-level filtering that automatically excludes reviews from private lists, significantly strengthening the security model.

### SQL-Level Privacy Filtering Implementation
The enhanced privacy system operates at the database level to ensure reviews associated with private lists are never exposed to clients:

- **Automatic Exclusion**: Reviews linked to private lists are filtered out at the SQL query level
- **Live Visibility Enforcement**: Reflects the current privacy status of lists, including lists made private after reviews were created
- **Security-First Approach**: Prevents any possibility of private list content being accidentally exposed through API responses
- **Performance Optimization**: Filtering occurs in the database layer, reducing application-level processing overhead

```mermaid
flowchart TD
GetReviews["getReviewsByUserId(userId)"] --> QueryPrivateLists["Query private list IDs"]
QueryPrivateLists --> BuildFilter["Build NOT IN filter"]
BuildFilter --> ExecuteQuery["Execute filtered query"]
ExecuteQuery --> ReturnResults["Return only public/unlisted list reviews"]
```

**Diagram sources**
- [src/db/repositories/reviews.ts:63-88](file://src/db/repositories/reviews.ts#L63-L88)

### Security Architecture
The privacy control system follows a defense-in-depth approach:

- **Database-Level Filtering**: Primary security boundary at the SQL query level
- **Application-Level Validation**: Additional checks in API routes for explicit access control
- **Ownership Verification**: List creators retain full access to their private list reviews
- **Audit Trail**: All privacy-related operations are logged for security monitoring

### Implementation Details
The enhanced privacy controls are implemented through the following mechanisms:

1. **Subquery-Based Filtering**: Uses a subquery to identify private list IDs and excludes them from review queries
2. **Dynamic Privacy Checking**: Evaluates list privacy status at query time, not just at review creation time
3. **Comprehensive Coverage**: Applies to all review retrieval methods that could expose user data
4. **Type Safety**: Leverages TypeScript types to ensure privacy enum consistency across the codebase

### Privacy Enum System
The system uses a three-tier privacy model:

- **Public**: Lists visible to all users
- **Private**: Lists visible only to the creator
- **Unlisted**: Lists with hidden URLs but accessible to anyone with the link

```mermaid
stateDiagram-v2
[*] --> Public : Default
Public --> Private : Creator sets privacy
Public --> Unlisted : Creator sets privacy
Private --> Public : Creator changes privacy
Private --> Unlisted : Creator changes privacy
Unlisted --> Public : Creator changes privacy
Unlisted --> Private : Creator changes privacy
```

**Diagram sources**
- [src/db/schema.ts:5](file://src/db/schema.ts#L5)
- [drizzle/0000_round_shaman.sql:1](file://drizzle/0000_round_shaman.sql#L1)

### Impact on Existing Features
The enhanced privacy controls affect several system components:

- **User Dashboard**: Only displays reviews for non-private lists
- **Review Statistics**: Aggregations exclude private list data
- **Search and Discovery**: Private list reviews are not included in search results
- **API Responses**: All review-related endpoints respect privacy filters

**Section sources**
- [src/db/repositories/reviews.ts:63-88](file://src/db/repositories/reviews.ts#L63-L88)
- [src/db/schema.ts:5](file://src/db/schema.ts#L5)
- [drizzle/0000_round_shaman.sql:1](file://drizzle/0000_round_shaman.sql#L1)

## Dependency Analysis
The review system depends on authentication, validation, constants, and account upgrades. The repository layer abstracts database interactions defined by schema and migrations. Image loading integrates with R2 storage service through Next.js configuration. Mobile accessibility features enhance the user experience across all device types. **Enhanced**: Recap sharing adds dependencies on clipboard API, modal components, verification system integration, and verified card-based access control. **New**: Enhanced privacy controls add dependencies on SQL-level filtering and privacy enum validation.

```mermaid
graph LR
ReviewsAPI["Reviews API"] --> Auth["Auth"]
ReviewsAPI --> Validators["Validators"]
ReviewsAPI --> Constants["Constants"]
ReviewsAPI --> Repo["Reviews Repository"]
Repo --> Schema["Schema"]
Schema --> Migrations["Drizzle Migrations"]
Repo --> PrivacyFilter["Privacy Filter"]
PrivacyFilter --> Lists["Lists Repository"]
VoteAPI["Vote API"] --> Auth
VoteAPI --> Validators
VoteAPI --> Constants
VoteAPI --> Upgrades["Account Upgrades"]
VoteAPI --> Repo
DeckRecap["DeckRecap Component"] --> R2Storage["R2 Storage"]
DeckRecap --> MobileFeatures["Mobile Accessibility"]
DeckRecap --> RecapShare["RecapShare Component"]
RecapShare --> ClipboardAPI["Clipboard API"]
RecapShare --> ModalComponent["Modal Component"]
RecapShare --> VerificationSystem["Verification System"]
RecapShare --> CardVerification["Card Verification"]
R2Storage --> NextConfig["Next.js Config"]
MobileFeatures --> TouchDevices["Touch Devices"]
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/lib/accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [src/components/DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [src/components/RecapShare.tsx](file://src/components/RecapShare.tsx)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [next.config.ts](file://next.config.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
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
- [src/components/DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [src/components/RecapShare.tsx](file://src/components/RecapShare.tsx)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [next.config.ts](file://next.config.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

## Performance Considerations
**Updated** Enhanced with image loading optimization details, mobile accessibility improvements, recap sharing performance considerations with verified card filtering, and SQL-level privacy filtering performance benefits.

- Use efficient queries and indexes to minimize latency for review listings and aggregations
- Batch operations where possible to reduce round-trips
- Cache frequently accessed aggregates and static content
- Implement rate limiting to protect against spikes and abuse
- Optimize vote upserts to avoid contention under high concurrency
- **Image Loading Optimization**: 
  - Implement lazy loading for deck recap images using `loading="lazy"` attribute
  - Use async decoding (`decoding="async"`) to prevent main thread blocking
  - Prevent concurrent-request throttling from r2.dev storage service
  - Configure Next.js remotePatterns for r2.cloudflarestorage.com and r2.dev domains
  - Stagger image loading to improve perceived performance and reduce server load
- **Mobile Performance**: 
  - Efficient Set operations for pinned state management
  - Minimal re-renders through proper React state management
  - Touch-friendly interactions that don't require hover states
- **Enhanced Recap Sharing Performance**:
  - Client-side caching of generated recap images using `URL.createObjectURL()`
  - Memory management with proper cleanup of object URLs
  - Concurrent request limiting for image processing (FETCH_CONCURRENCY = 8)
  - Efficient blob handling for large PNG files
  - Optimized modal rendering with conditional display based on availability
  - **New**: Verified card filtering reduces image processing overhead by only rendering verified cards
  - **New**: Real-time verification checking prevents unnecessary image generation for unverified content
- **Enhanced Privacy Controls Performance**:
  - SQL-level filtering eliminates application-level privacy checks
  - Subquery optimization for private list identification
  - Reduced memory footprint by excluding private data at database level
  - Improved query performance through indexed privacy column lookups

## Troubleshooting Guide
- Validation errors: Ensure payloads conform to expected schemas and constraints
- Authentication failures: Verify session tokens and user context propagation
- Permission denials: Confirm ownership and role-based access rules
- Rate limit rejections: Check request frequency and upgrade tier allowances
- Moderation flags: Investigate automated checks and manual review outcomes
- **Image Loading Issues**: 
  - Verify lazy loading is properly configured in image elements
  - Check R2 storage service configuration and CORS settings
  - Monitor for concurrent request throttling during deck recaps
  - Ensure Next.js remotePatterns include r2.dev domains
- **Mobile Accessibility Issues**:
  - Verify click/tap toggle functionality works on touch devices
  - Check that pinned state persists correctly across interactions
  - Ensure visual feedback is visible for pinned vs. unpinned states
  - Test hover-independent behavior on various device types
- **Enhanced Recap Sharing Issues**:
  - Verify hasVerifiedCards field is properly returned in API responses
  - Check that share button appears only when hasVerifiedCards is true
  - Verify clipboard API availability and browser compatibility
  - Ensure proper error handling for failed image generation
  - Verify privacy controls work correctly for private reviews
  - Check memory management for generated recap images
  - **New**: Verify card-level verification status is properly checked before showing share button
  - **New**: Ensure generated recap PNGs include only verified cards as intended
- **Enhanced Privacy Controls Issues**:
  - Verify SQL-level filtering is properly excluding private list reviews
  - Check that privacy enum values are correctly set in database
  - Ensure subquery performance for private list identification
  - Verify that list privacy changes are reflected immediately in review queries
  - Check that user dashboards only display appropriate reviews

**Section sources**
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/components/DeckRecap.tsx:68-84](file://src/components/DeckRecap.tsx#L68-L84)
- [src/components/DeckRecap.tsx:311-343](file://src/components/DeckRecap.tsx#L311-L343)
- [src/components/RecapShare.tsx:306-343](file://src/components/RecapShare.tsx#L306-L343)
- [src/app/api/reviews/[id]/recap/route.ts:65-71](file://src/app/api/reviews/[id]/recap/route.ts#L65-L71)
- [src/app/api/reviews/[id]/route.ts:25-30](file://src/app/api/reviews/[id]/route.ts#L25-L30)
- [src/db/repositories/reviews.ts:63-88](file://src/db/repositories/reviews.ts#L63-L88)
- [next.config.ts:11-24](file://next.config.ts#L11-L24)

## Conclusion
The Review and Voting System provides robust mechanisms for creating reviews, submitting votes, and engaging communities while maintaining quality through moderation and anti-spam measures. Its layered architecture, clear data model, and integration with authentication and account upgrades enable scalable and secure interactions. Proper indexing, caching, rate limiting, and image loading optimizations ensure performance under high traffic. The recent enhancements include comprehensive mobile accessibility features with click/tap toggle functionality for card statistics display, significantly improving the user experience on touch devices while maintaining optimal performance through lazy loading and efficient state management. **Most importantly**, the enhanced recap sharing system provides users with powerful tools to generate and share verified list reviews as high-quality PNG images, complete with native clipboard integration, privacy controls, and a polished glass-styled modal interface. **Key improvement**: The system now gates sharing access based on verified cards rather than list verification status, ensuring only high-quality content with verified cards can be shared, and generated recap PNGs include only verified cards for consistent quality assurance. **Critical enhancement**: The enhanced privacy controls with SQL-level filtering automatically exclude reviews from private lists, providing a stronger security model that prevents any exposure of private content while maintaining optimal performance through database-level filtering.

## Appendices
- Example flows:
  - Review submission: Create a review with validated payload, authenticate user, persist via repository, return created entity
  - Voting logic: Validate vote value, prevent duplicates, apply rate limits and upgrade quotas, upsert vote, update aggregates
  - Moderation: Run automated checks, flag content if necessary, await manual review
  - **Image loading**: Implement lazy loading for deck recap images, configure R2 storage integration, prevent concurrent request throttling
  - **Mobile interactions**: Handle click/tap events for card statistics toggle, manage pinned state with Set operations, provide visual feedback for state changes
  - **Enhanced recap sharing**: Generate PNG images for reviews with verified cards, implement modal interface with clipboard copy functionality, handle privacy controls and verified card requirements
  - **Enhanced privacy controls**: Implement SQL-level filtering to exclude private list reviews, use subqueries for private list identification, ensure live privacy enforcement
- Community guidelines enforcement:
  - Content filters and automated checks
  - Escalation to manual moderation when flagged
  - Transparent status updates to users
- **Performance optimization patterns**:
  - Lazy loading implementation with `loading="lazy"` and `decoding="async"`
  - R2 storage service integration with proper domain configuration
  - Concurrent request throttling prevention strategies
  - Efficient Set-based state management for mobile interactions
  - Client-side caching for generated recap images with proper memory management
  - **New**: Verified card filtering to reduce image processing overhead
  - **New**: SQL-level privacy filtering for enhanced security and performance
- **Mobile accessibility patterns**:
  - Touch-friendly click/tap interactions replacing hover-dependent behavior
  - Pinned state management for multiple simultaneous selections
  - Visual feedback systems for state changes
  - Cross-device compatibility ensuring consistent user experience
- **Enhanced recap sharing patterns**:
  - Verified card-gated sharing with real-time verification checking
  - Native clipboard API integration with fallback handling
  - Privacy-aware sharing with authentication verification
  - Glass-styled modal interfaces with responsive design
  - Error handling and user feedback for sharing operations
  - **New**: Card-level verification status checking instead of list-wide verification
  - **New**: Quality-controlled recap generation including only verified cards
- **Enhanced privacy control patterns**:
  - SQL-level filtering with subquery-based private list exclusion
  - Live privacy enforcement reflecting current list status
  - Defense-in-depth security architecture
  - Performance-optimized privacy checks at database level
  - Comprehensive coverage across all review retrieval methods