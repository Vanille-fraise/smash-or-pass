# Database Design

<cite>
**Referenced Files in This Document**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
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
- [0007_breezy_bedlam.sql](file://drizzle/0007_breezy_bedlam.sql)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive documentation for the new `card_images` table that stores processed parallax assets
- Updated entity relationship diagrams to include the card_images table and its foreign key relationships
- Enhanced data model section with detailed field definitions for card image processing pipeline
- Added new section covering the card image processing workflow and pipeline architecture
- Updated repository patterns to show how card images are integrated into list queries
- Added performance considerations for the new image processing pipeline

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Card Image Processing Pipeline](#card-image-processing-pipeline)
7. [Dependency Analysis](#dependency-analysis)
8. [Performance Considerations](#performance-considerations)
9. [Troubleshooting Guide](#troubleshooting-guide)
10. [Conclusion](#conclusion)
11. [Appendices](#appendices)

## Introduction
This document provides comprehensive data model documentation for the Smash or Pass application database. It focuses on entity relationships among users, smash lists, reviews, votes, avatars, and the new card image processing system; field definitions and constraints; indexes and referential integrity; data access patterns via repository classes; caching strategies; query optimization techniques; data lifecycle and retention policies; and security and privacy considerations. The schema is defined using Drizzle ORM and migrations are managed through Drizzle Kit.

## Project Structure
The database layer is organized under src/db with:
- Schema definitions (Drizzle tables and relations)
- Database connection configuration
- Repository modules encapsulating data access logic for lists, reviews, users, and card images
- API routes that orchestrate requests and delegate to repositories
- Card image processing pipeline for parallax asset generation

```mermaid
graph TB
subgraph "App Layer"
API["API Routes"]
end
subgraph "Data Access Layer"
RepoLists["Repository: Lists"]
RepoReviews["Repository: Reviews"]
RepoUsers["Repository: Users"]
RepoCardImages["Repository: Card Images"]
end
subgraph "Processing Layer"
Pipeline["Card Image Pipeline"]
Modal["Modal GPU Service"]
end
subgraph "Persistence"
DB["Database (PostgreSQL)"]
R2["R2 Storage"]
end
API --> RepoLists
API --> RepoReviews
API --> RepoUsers
API --> RepoCardImages
RepoLists --> DB
RepoReviews --> DB
RepoUsers --> DB
RepoCardImages --> DB
Pipeline --> Modal
Pipeline --> R2
Pipeline --> DB
```

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

## Core Components
The core data model centers around these entities:
- User: Represents an authenticated user profile and account state
- Avatar: Stores avatar image metadata and references per user
- Smash List: A curated collection of items (e.g., cards) associated with a user
- Card: Individual items within a list with optional processed image assets
- Review: A review entry tied to a specific list and item
- Vote: A vote record linked to a review and optionally a user
- Card Image: Processed parallax assets including foreground URLs, depth maps, and precomputed statistics

Key responsibilities:
- Enforce referential integrity between users, lists, reviews, votes, avatars, and card images
- Provide typed queries and mutations via Drizzle ORM
- Centralize validation and business rules within repositories and API routes
- Manage the card image processing pipeline for parallax effects

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

## Architecture Overview
The data architecture follows a layered approach with enhanced card image processing capabilities:
- API routes handle HTTP requests, validate inputs, and call repositories
- Repositories implement CRUD operations and complex queries using Drizzle ORM
- Card image pipeline processes raw images into parallax assets via Modal GPU service
- The database enforces constraints and indexes for performance and integrity

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "API Route"
participant Repo as "Repository"
participant Pipeline as "Card Image Pipeline"
participant Modal as "Modal GPU Service"
participant DB as "Database"
Client->>API : "HTTP Request"
API->>API : "Validate Input"
API->>Repo : "Call Repository Method"
Repo->>DB : "Execute Query/Mutation"
Note over Repo,Pipeline : Optional : Trigger card image processing
Repo->>Pipeline : "Process card images if needed"
Pipeline->>Modal : "Send batch for processing"
Modal-->>Pipeline : "Return processed assets"
Pipeline->>DB : "Update card_images with results"
DB-->>Repo : "Result"
Repo-->>API : "Transformed Result"
API-->>Client : "HTTP Response"
```

**Diagram sources**
- [route.ts](file://src/app/api/reviews/route.ts)
- [route.ts](file://src/app/api/reviews/vote/route.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

## Detailed Component Analysis

### Data Model Entities and Relationships
The following diagram outlines the primary entities and their relationships, including the new card image processing system:

```mermaid
erDiagram
USERS {
uuid id PK
string username
string email
text photo_url
string language
boolean is_guest
integer inappropriate_card_publish_attempts
boolean sounds_enabled
boolean emojis_enabled
timestamp created_at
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
string name
text description
enum privacy
text thumbnail
text verified_name
text verified_thumbnail
text colors
enum verified
timestamp created_at
timestamp updated_at
integer version
}
CARDS {
uuid id PK
uuid list_id FK
uuid creator_id FK
string name
text description
string image_url
uuid card_image_id FK
integer position
enum verified
timestamp created_at
}
CARD_IMAGES {
uuid id PK
string original_url
string foreground_url
string depth_url
string kind
integer width
integer height
jsonb color_stats
real depth_min
real depth_range
string status
string error
string pipeline_version
timestamp created_at
timestamp updated_at
}
REVIEWS {
uuid id PK
uuid list_id FK
uuid user_id FK
enum privacy
timestamp created_at
}
VOTES {
uuid id PK
uuid review_id FK
uuid card_id FK
boolean smashed
timestamp created_at
}
MODERATION_LOG {
uuid id PK
uuid card_id
string card_name
string card_description
string image_url
uuid list_id
string list_name
uuid creator_id FK
string creator_username
string reason
string moderation_type
boolean manually_verified
timestamp created_at
}
USERS ||--o{ AVATARS : "has many"
USERS ||--o{ SMASH_LISTS : "owns"
USERS ||--o{ REVIEWS : "creates"
USERS ||--o{ CARDS : "creates"
USERS ||--o{ MODERATION_LOG : "generates"
SMASH_LISTS ||--o{ REVIEWS : "contains"
SMASH_LISTS ||--o{ CARDS : "contains"
CARDS ||--o{ VOTES : "receives"
CARDS ||--|| CARD_IMAGES : "has processed"
REVIEWS ||--o{ VOTES : "receives"
```

Notes:
- Primary keys are UUIDs for all entities
- Foreign keys enforce referential integrity across related entities
- Enums and JSON fields capture structured and flexible data where appropriate
- Card images store processed parallax assets with status tracking for the processing pipeline

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)

### Field Definitions, Types, Keys, Indexes, and Constraints
- Users
  - Fields: id (UUID PK), username, email, photo_url, language, is_guest, inappropriate_card_publish_attempts, sounds_enabled, emojis_enabled, created_at
  - Indexes: none defined at schema level
  - Constraints: NOT NULL on required fields; enums for privacy and verification status

- Avatars
  - Fields: id (UUID PK), user_id (FK to users.id), url, filename, created_at
  - Indexes: index on user_id for fast lookup by user
  - Constraints: foreign key to users; filename uniqueness may be enforced at storage level

- Smash Lists
  - Fields: id (UUID PK), creator_id (FK to users.id), name, description, privacy, thumbnail, verified_name, verified_thumbnail, colors, verified, created_at, updated_at, version
  - Indexes: index on creator_id; optional index on privacy for filtering
  - Constraints: foreign key to users; privacy enum restricts values

- Cards
  - Fields: id (UUID PK), list_id (FK to smash_lists.id), creator_id (FK to users.id), name, description, image_url, card_image_id (FK to card_images.id), position, verified, created_at
  - Indexes: index on list_id; index on card_image_id for joins
  - Constraints: foreign keys to lists, users, and card_images; cascade delete for list deletion

- **Card Images (New)**
  - Fields: id (UUID PK), original_url, foreground_url, depth_url, kind, width, height, color_stats (JSONB), depth_min, depth_range, status, error, pipeline_version, created_at, updated_at
  - Indexes: index on status for processing queue management; index on original_url for deduplication
  - Constraints: status enum ('queued' | 'processing' | 'ready' | 'failed'); kind enum ('transparent' | 'cutout' | 'scene')

- Reviews
  - Fields: id (UUID PK), list_id (FK to smash_lists.id), user_id (FK to users.id), privacy, created_at
  - Indexes: index on list_id; composite unique constraint on (list_id, user_id)
  - Constraints: foreign keys to lists and users; unique constraint prevents duplicate reviews per user per list

- Votes
  - Fields: id (UUID PK), review_id (FK to reviews.id), card_id (FK to cards.id), smashed, created_at
  - Indexes: index on review_id; index on card_id for aggregation queries
  - Constraints: foreign keys to reviews and cards; cascade delete when parent records are deleted

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [0007_breezy_bedlam.sql](file://drizzle/0007_breezy_bedlam.sql)

### Data Validation Rules and Business Constraints
- Email uniqueness enforced at the database level for users
- Ownership constraints: only the list owner can modify list metadata
- Review ownership: reviews belong to a specific list; deletion cascades appropriately
- Voting rules:
  - Each user can create one review per list (enforced via unique constraint)
  - Vote type must be boolean (smashed/not smashed)
- Visibility policy:
  - Public lists are discoverable; private lists restrict access to owner and authorized users
- **Card Image Processing Rules:**
  - Status transitions: queued → processing → ready/failed
  - Idempotent processing: already ready cards are skipped unless force flag is set
  - Pipeline versioning: tracks which pipeline version processed each card
  - Error handling: failed processing records error messages for retry logic

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [route.ts](file://src/app/api/reviews/vote/route.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

### Referential Integrity Policies
- On delete cascade for reviews and cards when a list is deleted
- On delete set null for card_image_id when card_images are deleted (preserves card data)
- On delete restrict for users to prevent accidental deletion while dependent records exist
- Cascade deletes ensure data consistency across related entities

**Section sources**
- [schema.ts](file://src/db/schema.ts)

### Data Access Patterns via Repository Classes
- Lists Repository
  - Methods: createList, getListById, updateList, deleteList, getStats
  - Queries: filtered by owner_id and visibility; aggregated stats for public metrics
  - **Enhanced**: Now includes card image joins for parallax asset retrieval

- Reviews Repository
  - Methods: createReview, getReviewsByListId, updateReview, deleteReview
  - Queries: paginated listing; metadata filtering via JSONB functions

- Users Repository
  - Methods: createUser, getUserById, updateUserProfile, mergeGuestAccount
  - Queries: profile updates; avatar management; account merging logic

- **Card Image Pipeline Integration**
  - Methods: processCards, markAllFailed, getCardImageStatus
  - Operations: batch processing, status tracking, error handling, result persistence

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

### Caching Strategies
- Cache frequently accessed list metadata and stats
- Cache user profiles and avatars with short TTLs
- Use Redis or in-memory cache for hot paths like voting and review counts
- **Enhanced**: Cache card image processing status to avoid redundant processing calls

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

### Query Optimization Techniques
- Use indexed columns for frequent filters (owner_id, list_id, review_id, card_image_id)
- Leverage JSONB indexing for metadata and color_stats queries
- Apply pagination and limit clauses to avoid large result sets
- Precompute aggregates for stats endpoints
- **Enhanced**: Use LEFT JOINs to efficiently retrieve card images with cards; optimize for common query patterns

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

### Data Lifecycle Management, Retention Policies, and Archival Procedures
- User accounts: soft delete via active flag; hard delete after retention period
- Lists and reviews: retain for audit purposes; archive inactive lists after threshold
- Avatars: cleanup orphaned files when users or lists are deleted
- **Card Images**: 
  - Processing lifecycle: queued → processing → ready/failed
  - Failed images can be retried with error context
  - Ready images persist indefinitely for display
  - Orphaned card images cleaned up when associated cards are deleted
- Migrations: use Drizzle migrations to evolve schema safely

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

### Security Measures, Privacy Compliance, and Access Control
- Authentication via Firebase Admin SDK; JWT-based session handling
- Authorization checks in API routes to ensure ownership and permissions
- Input validation and sanitization before database writes
- Secure storage of sensitive data; encryption at rest for PII where required
- **Enhanced**: Secure presigned URLs for card image uploads; rate limiting for processing pipeline

**Section sources**
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

## Card Image Processing Pipeline

### Overview
The card image processing pipeline transforms raw card images into parallax-ready assets through a sophisticated GPU-accelerated workflow. This system enables dynamic 3D-like effects in the swipe interface by generating foreground cutouts, depth maps, and precomputed visual statistics.

### Processing Workflow
```mermaid
flowchart TD
A["Original Card Image"] --> B["Create card_images row<br/>status: 'queued'"]
B --> C["Generate presigned R2 upload URLs"]
C --> D["Send batch to Modal GPU service"]
D --> E{"Processing Complete?"}
E --> |Success| F["Update card_images:<br/>foreground_url, depth_url,<br/>color_stats, dimensions,<br/>depth statistics, status: 'ready'"]
E --> |Failure| G["Update card_images:<br/>error message,<br/>status: 'failed'"]
F --> H["Card ready for parallax rendering"]
G --> I["Retry logic available"]
```

### Key Components
- **Status Management**: Tracks processing state through queued → processing → ready/failed transitions
- **Batch Processing**: Groups multiple cards for efficient GPU utilization
- **Error Handling**: Robust error recovery with retry capabilities
- **Asset Generation**: Creates foreground cutouts, depth maps, and visual statistics
- **Storage Integration**: Uses R2 for temporary upload and permanent asset storage

### Technical Implementation
The pipeline operates through several coordinated steps:

1. **Claim Phase**: Creates card_images rows with 'processing' status to prevent concurrent processing
2. **Upload Preparation**: Generates presigned URLs for secure file uploads to R2 storage
3. **GPU Processing**: Sends batches to Modal's GPU-accelerated service for intensive image processing
4. **Result Persistence**: Updates card_images with processed assets and computed statistics
5. **Error Recovery**: Handles failures gracefully with detailed error information

**Section sources**
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

### Performance Optimizations
- **Idempotent Processing**: Already processed cards are skipped unless forced
- **Batch Operations**: Multiple cards processed in single GPU invocation
- **Connection Pooling**: Efficient database connections for high-throughput scenarios
- **Timeout Management**: Configurable timeouts for long-running GPU operations
- **Cold Start Handling**: Automatic retry mechanism for Modal service cold starts

**Section sources**
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

## Dependency Analysis
The following diagram shows dependencies between API routes, repositories, and the new card image processing pipeline:

```mermaid
graph TB
subgraph "API Routes"
R_Reviews["/api/reviews"]
R_Vote["/api/reviews/vote"]
R_Lists["/api/smash-lists"]
R_User["/api/users"]
R_Moderation["/api/moderation"]
end
subgraph "Repositories"
Repo_Reviews["reviews.ts"]
Repo_Lists["lists.ts"]
Repo_Users["users.ts"]
Repo_CardImages["cardImagePipeline.ts"]
end
subgraph "External Services"
Modal["Modal GPU Service"]
R2["R2 Storage"]
Firebase["Firebase Auth"]
end
R_Reviews --> Repo_Reviews
R_Vote --> Repo_Reviews
R_Lists --> Repo_Lists
R_User --> Repo_Users
R_Moderation --> Repo_CardImages
Repo_Reviews --> R2
Repo_Lists --> R2
Repo_CardImages --> Modal
Repo_CardImages --> R2
Repo_Users --> Firebase
```

**Diagram sources**
- [route.ts](file://src/app/api/reviews/route.ts)
- [route.ts](file://src/app/api/reviews/vote/route.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/moderation/check-card/route.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

**Section sources**
- [route.ts](file://src/app/api/reviews/route.ts)
- [route.ts](file://src/app/api/reviews/vote/route.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

## Performance Considerations
- Indexing strategy: prioritize foreign keys and filter columns including card_image_id
- Pagination: implement cursor-based pagination for large datasets
- Aggregations: precompute stats and cache results
- Connection pooling: tune database connections for high concurrency
- Query batching: reduce round-trips by batching related operations
- **Enhanced**: 
  - Batch GPU processing for optimal Modal resource utilization
  - Cache card image processing status to avoid redundant work
  - Implement exponential backoff for failed processing attempts
  - Use streaming for large image uploads to prevent memory issues

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate votes: check unique constraints and application-level guards
- Missing references: verify foreign key constraints and cascade policies
- Slow queries: analyze execution plans and add missing indexes
- Permission errors: ensure authorization checks align with ownership models
- **Enhanced**:
  - Stuck processing: check card_images.status for 'processing' timeout
  - Failed processing: examine error field for diagnostic information
  - GPU service unavailability: verify Modal endpoint connectivity and authentication
  - Storage issues: validate R2 bucket permissions and presigned URL expiration

**Section sources**
- [route.ts](file://src/app/api/reviews/vote/route.ts)
- [schema.ts](file://src/db/schema.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

## Conclusion
The Smash or Pass database design emphasizes strong referential integrity, clear separation of concerns, and efficient data access patterns. The addition of the card image processing pipeline significantly enhances the application's capability to deliver rich, interactive parallax experiences. By leveraging Drizzle ORM, indexed queries, robust validation, and GPU-accelerated processing, the system supports scalable and secure operations. Continuous monitoring and optimization will further enhance performance and reliability.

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
- **Enhanced**: Card Image Processing
  - Batch processing endpoints for parallax asset generation
  - Status monitoring and error reporting
  - Retry mechanisms for failed processing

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
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

### Migration History
- **Migration 0007**: Added card_images table and foreign key relationship to cards
  - Created card_images table with processing pipeline fields
  - Added card_image_id column to cards table
  - Established foreign key constraint with ON DELETE SET NULL
  - Supports idempotent processing and error recovery

**Section sources**
- [0007_breezy_bedlam.sql](file://drizzle/0007_breezy_bedlam.sql)