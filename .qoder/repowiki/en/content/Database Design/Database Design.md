Now I have a comprehensive understanding of the changes. Let me update the database design documentation to reflect the new `creation_step` field for tracking guided list creation progress.

# Database Design

<cite>
**Referenced Files in This Document**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [analytics.ts](file://src/db/repositories/analytics.ts)
- [events.ts](file://src/lib/analytics/events.ts)
- [route.ts](file://src/app/api/events/route.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [page.tsx](file://src/app/[lang]/list-creation/page.tsx)
- [StepsSidebar.tsx](file://src/components/list-creation/StepsSidebar.tsx)
- [CreateListStep.tsx](file://src/components/list-creation/CreateListStep.tsx)
- [ShareStep.tsx](file://src/components/list-creation/ShareStep.tsx)
- [0014_puzzling_rachel_grey.sql](file://drizzle/0014_puzzling_rachel_grey.sql)
</cite>

## Update Summary
**Changes Made**
- Added new `creation_step` field to the lists table for tracking guided list creation progress
- Implemented four-step guided list creation workflow: Create List → Add Cards → Validate → Share
- Enhanced list creation and update operations to support step progression tracking
- Updated data model to include CreationStep type with values 'add_cards', 'validate', and 'share'
- Integrated guided creation flow with moderation and validation processes

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Guided List Creation Workflow](#guided-list-creation-workflow)
7. [Analytics Star Schema](#analytics-star-schema)
8. [Enhanced Card Image Processing Pipeline](#enhanced-card-image-processing-pipeline)
9. [Deferred Card Creation Workflow](#deferred-card-creation-workflow)
10. [Dependency Analysis](#dependency-analysis)
11. [Performance Considerations](#performance-considerations)
12. [Troubleshooting Guide](#troubleshooting-guide)
13. [Conclusion](#conclusion)
14. [Appendices](#appendices)

## Introduction
This document provides comprehensive data model documentation for the Smash or Pass application database. It focuses on entity relationships among users, smash lists, reviews, votes, avatars, card images, and the new analytics star schema; field definitions and constraints; indexes and referential integrity; data access patterns via repository classes; caching strategies; query optimization techniques; data lifecycle and retention policies; and security and privacy considerations. The schema is defined using Drizzle ORM and migrations are managed through Drizzle Kit. **Updated** to include the enhanced card image pipeline with deferred card creation capability that ensures data integrity by preventing cards from appearing in lists before their parallax assets are fully processed, as well as the new guided list creation workflow with step progression tracking.

## Project Structure
The database layer is organized under src/db with:
- Schema definitions (Drizzle tables and relations)
- Database connection configuration
- Repository modules encapsulating data access logic for lists, reviews, users, card images, and analytics
- API routes that orchestrate requests and delegate to repositories
- Enhanced card image processing pipeline with deferred card creation
- Manual verification system leveraging deferred card creation
- Analytics event tracking system with dictionary encoding
- Guided list creation workflow with step progression tracking

```mermaid
graph TB
subgraph "App Layer"
API["API Routes"]
GuidedCreation["Guided List Creation UI"]
end
subgraph "Data Access Layer"
RepoLists["Repository: Lists"]
RepoReviews["Repository: Reviews"]
RepoUsers["Repository: Users"]
RepoCardImages["Repository: Card Images"]
RepoAnalytics["Repository: Analytics"]
end
subgraph "Processing Layer"
Pipeline["Enhanced Card Image Pipeline"]
ManualVerify["Manual Verification"]
Modal["Modal GPU Service"]
Tracker["Event Tracker"]
end
subgraph "Persistence"
DB["Database (PostgreSQL)"]
R2["R2 Storage"]
end
API --> RepoLists
API --> RepoReviews
API --> RepoUsers
API --> RepoCardImages
API --> RepoAnalytics
GuidedCreation --> RepoLists
RepoLists --> DB
RepoReviews --> DB
RepoUsers --> DB
RepoCardImages --> DB
RepoAnalytics --> DB
Pipeline --> Modal
Pipeline --> R2
Pipeline --> DB
ManualVerify --> Pipeline
ManualVerify --> DB
Tracker --> API
```

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [analytics.ts](file://src/db/repositories/analytics.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)
- [page.tsx](file://src/app/[lang]/list-creation/page.tsx)

## Core Components
The core data model centers around these entities:
- User: Represents an authenticated user profile and account state
- Avatar: Stores avatar image metadata and references per user
- Smash List: A curated collection of items (e.g., cards) associated with a user, now including guided creation progress tracking
- Card: Individual items within a list with optional processed image assets
- Review: A review entry tied to a specific list and item
- Vote: A vote record linked to a review and optionally a user
- Card Image: Processed parallax assets including foreground URLs, depth maps, and precomputed statistics
- Moderation Log: Tracks moderation actions and manual verification status
- Analytics Events: High-volume event tracking with dictionary-encoded dimensions for storage optimization

Key responsibilities:
- Enforce referential integrity between users, lists, reviews, votes, avatars, and card images
- Provide typed queries and mutations via Drizzle ORM
- Centralize validation and business rules within repositories and API routes
- Manage the enhanced card image processing pipeline with deferred card creation
- Support manual verification workflows with deferred card insertion
- Track user interactions and system events with optimized storage
- **New**: Track guided list creation progress through the creation_step field

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

## Architecture Overview
The data architecture follows a layered approach with enhanced card image processing, analytics capabilities, and guided list creation:
- API routes handle HTTP requests, validate inputs, and call repositories
- Repositories implement CRUD operations and complex queries using Drizzle ORM
- Enhanced card image pipeline processes raw images into parallax assets via Modal GPU service with deferred card creation
- Manual verification system leverages deferred card creation for improved data integrity
- Analytics system tracks user interactions with dictionary-encoded dimensions for storage efficiency
- Guided list creation workflow manages multi-step list creation with progress persistence
- The database enforces constraints and indexes for performance and integrity

```mermaid
sequenceDiagram
participant Client as "Client"
participant GuidedUI as "Guided List Creation UI"
participant API as "API Route"
participant Repo as "Repository"
participant ManualVerify as "Manual Verification"
participant Pipeline as "Enhanced Card Image Pipeline"
participant Analytics as "Analytics System"
participant Modal as "Modal GPU Service"
participant DB as "Database"
Client->>GuidedUI : "Start Guided Creation"
GuidedUI->>API : "Create List with Step Progress"
API->>Repo : "Call Repository Method"
Repo->>DB : "Execute Query/Mutation"
Note over Repo,Pipeline : Optional : Trigger card image processing
Repo->>Pipeline : "Process card images if needed"
Note over Repo,ManualVerify : Optional : Schedule manual verification
Repo->>ManualVerify : "Schedule deferred card creation"
ManualVerify->>Pipeline : "Queue deferred card creation"
Pipeline->>Modal : "Send batch for processing"
Modal-->>Pipeline : "Return processed assets"
Pipeline->>DB : "Update card_images with results"
Note over Pipeline,DB : Deferred Card Creation : Create card row only when assets are ready
Pipeline->>DB : "Insert card row with verified status"
Note over Repo,Analytics : Optional : Track analytics events
Repo->>Analytics : "Log analytics event"
Analytics->>DB : "Insert event with dictionary encoding"
DB-->>Repo : "Result"
Repo-->>API : "Transformed Result"
API-->>GuidedUI : "HTTP Response with Step Progress"
GuidedUI-->>Client : "Updated UI State"
```

**Diagram sources**
- [route.ts](file://src/app/api/events/route.ts)
- [analytics.ts](file://src/db/repositories/analytics.ts)
- [schema.ts](file://src/db/schema.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)
- [page.tsx](file://src/app/[lang]/list-creation/page.tsx)

## Detailed Component Analysis

### Data Model Entities and Relationships
The following diagram outlines the primary entities and their relationships, including the new analytics star schema, enhanced card image processing, and guided list creation tracking:

```mermaid
erDiagram
USERS {
text id PK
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
text creation_step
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
timestamp verified_at
timestamp created_at
}
ANALYTICS_EVENT_TYPES {
smallserial event_type_id PK
string name
}
ANALYTICS_ROUTES {
smallserial route_id PK
string route
}
ANALYTICS_USERS {
bigserial user_key PK
string uid
timestamp first_seen
}
ANALYTICS_EVENTS {
bigserial event_id PK
smallint event_type_id
bigint user_key
uuid session_id
smallint route_id
timestamp ts
real value
uuid ref_id
smallint meta
boolean is_mobile
jsonb props
}
USERS ||--o{ AVATARS : "has many"
USERS ||--o{ SMASH_LISTS : "owns"
USERS ||--o{ REVIEWS : "creates"
USERS ||--o{ CARDS : "creates"
USERS ||--o{ MODERATION_LOG : "generates"
USERS ||--o{ ANALYTICS_USERS : "tracked by"
SMASH_LISTS ||--o{ REVIEWS : "contains"
SMASH_LISTS ||--o{ CARDS : "contains"
CARDS ||--o{ VOTES : "receives"
CARDS ||--|| CARD_IMAGES : "has processed"
REVIEWS ||--o{ VOTES : "receives"
MODERATION_LOG ||--|| CARDS : "references"
ANALYTICS_EVENT_TYPES ||--o{ ANALYTICS_EVENTS : "categorizes"
ANALYTICS_ROUTES ||--o{ ANALYTICS_EVENTS : "routes"
ANALYTICS_USERS ||--o{ ANALYTICS_EVENTS : "users"
```

Notes:
- Primary keys are UUIDs for most entities, with analytics using specialized types for optimization
- Foreign keys enforce referential integrity across related entities where applicable
- Enums and JSON fields capture structured and flexible data where appropriate
- Card images store processed parallax assets with status tracking for the processing pipeline
- Moderation log tracks manual verification status and supports deferred card creation
- **New**: Lists now include creation_step field for tracking guided list creation progress ('add_cards', 'validate', 'share')
- Analytics uses dictionary encoding to optimize storage of high-volume event data

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)

### Field Definitions, Types, Keys, Indexes, and Constraints
- Users
  - Fields: id (UUID PK), username, email, photo_url, language, is_guest, inappropriate_card_publish_attempts, sounds_enabled, emojis_enabled, motion_enabled, created_at
  - Indexes: none defined at schema level
  - Constraints: NOT NULL on required fields; enums for privacy and verification status

- Avatars
  - Fields: id (UUID PK), user_id (FK to users.id), url, filename, created_at
  - Indexes: index on user_id for fast lookup by user
  - Constraints: foreign key to users; filename uniqueness may be enforced at storage level

- **Smash Lists (Enhanced)**
  - Fields: id (UUID PK), creator_id (FK to users.id), name, description, privacy, thumbnail, verified_name, verified_thumbnail, colors, verified, **creation_step**, created_at, updated_at, version
  - Indexes: index on creator_id; optional index on privacy for filtering
  - Constraints: foreign key to users; privacy enum restricts values; **creation_step tracks guided creation progress**

- Cards
  - Fields: id (UUID PK), list_id (FK to smash_lists.id), creator_id (FK to users.id), name, description, image_url, card_image_id (FK to card_images.id), position, verified, created_at
  - Indexes: index on list_id; index on card_image_id for joins
  - Constraints: foreign keys to lists, users, and card_images; cascade delete for list deletion

- **Card Images**
  - Fields: id (UUID PK), original_url, foreground_url, depth_url, kind, width, height, color_stats (JSONB), depth_min, depth_range, edge_jump, status, error, pipeline_version, created_at, updated_at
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

- **Moderation Log**
  - Fields: id (UUID PK), card_id, card_name, card_description, image_url, list_id, list_name, creator_id (FK to users.id), creator_username, reason, moderation_type, manually_verified, verified_at, created_at
  - Purpose: Tracks moderation actions and manual verification status
  - Constraints: foreign key to users; supports deferred card creation workflow

- **Analytics Event Types (Dictionary)**
  - Fields: event_type_id (smallserial PK), name (unique text)
  - Purpose: Dictionary encoding for event names to reduce storage space
  - Constraints: unique constraint on name; bounded to ~100 distinct event types

- **Analytics Routes (Dictionary)**
  - Fields: route_id (smallserial PK), route (unique text)
  - Purpose: Dictionary encoding for normalized routes to prevent UUID bloat
  - Constraints: unique constraint on route; bounded to ~20 distinct routes

- **Analytics Users (Dictionary)**
  - Fields: user_key (bigserial PK), uid (unique text), first_seen (timestamp)
  - Purpose: Surrogate key for Firebase uids to avoid storing repeated 36-char strings
  - Constraints: unique constraint on uid; one row per user regardless of event count

- **Analytics Events (Fact Table)**
  - Fields: event_id (bigserial PK), event_type_id (smallint FK), user_key (bigint FK), session_id (uuid), route_id (smallint FK), ts (timestamp), value (real), ref_id (uuid), meta (smallint), is_mobile (boolean), props (jsonb)
  - Indexes: BRIN index on ts for time-series queries; B-tree index on (event_type_id, ts) for type-based queries
  - Constraints: No foreign keys for insert performance; append-only design with client-order preservation

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [0014_puzzling_rachel_grey.sql](file://drizzle/0014_puzzling_rachel_grey.sql)

### Data Validation Rules and Business Constraints
- Email uniqueness enforced at the database level for users
- Ownership constraints: only the list owner can modify list metadata
- Review ownership: reviews belong to a specific list; deletion cascades appropriately
- Voting rules:
  - Each user can create one review per list (enforced via unique constraint)
  - Vote type must be boolean (smashed/not smashed)
- Visibility policy:
  - Public lists are discoverable; private lists restrict access to owner and authorized users
- **Guided List Creation Rules:**
  - creation_step values: null (completed/normal list), 'add_cards' (adding cards), 'validate' (validation phase), 'share' (sharing phase)
  - Step progression: add_cards → validate → share → null (completion)
  - Step persistence: creation_step is stored in database to resume interrupted flows
  - Step validation: certain steps require prerequisites (e.g., cards must exist before validation)
- Card Image Processing Rules:
  - Status transitions: queued → processing → ready/failed
  - Idempotent processing: already ready cards are skipped unless force flag is set
  - Pipeline versioning: tracks which pipeline version processed each card
  - Error handling: failed processing records error messages for retry logic
- **Enhanced Card Creation Rules:**
  - Deferred card creation: cards are only inserted into the database after all image assets are processed and marked as ready
  - Manual verification restore: supports creating card rows with verified status during manual verification workflow
  - Position calculation: automatically calculates next available position for deferred card creation
  - Idempotent card insertion: prevents duplicate card creation during re-publish scenarios
- **Analytics Event Rules:**
  - Event names must be from predefined whitelist (bounded to ~64 characters)
  - Routes are normalized to prevent UUID bloat in dictionary
  - Props limited to 2KB to prevent excessive storage usage
  - Batch size limited to 100 events per request
  - Dictionary encoding ensures efficient storage of repeated values

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [page.tsx](file://src/app/[lang]/list-creation/page.tsx)
- [route.ts](file://src/app/api/events/route.ts)
- [events.ts](file://src/lib/analytics/events.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)

### Referential Integrity Policies
- On delete cascade for reviews and cards when a list is deleted
- On delete set null for card_image_id when card_images are deleted (preserves card data)
- On delete restrict for users to prevent accidental deletion while dependent records exist
- Cascade deletes ensure data consistency across related entities
- **Enhanced Card Lifecycle:**
  - Card rows are created only after card_images reach 'ready' status
  - Moderation log entries support deferred card creation without immediate database insertion
  - Verified status is automatically set for cards created through manual verification workflow
- **Guided Creation Lifecycle:**
  - creation_step persists across page reloads to support interrupted flows
  - Step progression is validated against business rules
  - Null creation_step indicates completed or normal list operation
- **Analytics**: No foreign keys on analytics_events for maximum insert performance; relationships maintained through surrogate keys

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

### Data Access Patterns via Repository Classes
- Lists Repository
  - Methods: createList, getListById, updateList, deleteList, getStats
  - Queries: filtered by owner_id and visibility; aggregated stats for public metrics
  - Enhanced: Now includes card image joins for parallax asset retrieval
  - **New**: Supports creation_step field in create/update operations

- Reviews Repository
  - Methods: createReview, getReviewsByListId, updateReview, deleteReview
  - Queries: paginated listing; metadata filtering via JSONB functions

- Users Repository
  - Methods: createUser, getUserById, updateUserProfile, mergeGuestAccount
  - Queries: profile updates; avatar management; account merging logic

- **Enhanced Card Image Pipeline Integration**
  - Methods: processCards, markAllFailed, getCardImageStatus
  - Operations: batch processing, status tracking, error handling, result persistence
  - **New Feature**: Deferred card creation support via optional card parameter in ProcessCardInput

- **Manual Verification Integration**
  - Methods: scheduleManualVerificationBatch, runManualVerificationBatch
  - Operations: debounced batch processing, deferred card creation, position calculation
  - Integration with moderation log for audit trail

- **Analytics Repository**
  - Methods: insertEvents, resolveUserKey, logEventServer
  - Operations: dictionary encoding, batch processing, event validation, server-side logging
  - Performance: Optimized for high-volume inserts with minimal round trips

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [analytics.ts](file://src/db/repositories/analytics.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)

### Caching Strategies
- Cache frequently accessed list metadata and stats
- Cache user profiles and avatars with short TTLs
- Use Redis or in-memory cache for hot paths like voting and review counts
- Enhanced: Cache card image processing status to avoid redundant processing calls
- **Enhanced**: Cache manual verification pending entries to optimize batch processing
- **Enhanced**: Analytics events are designed for direct insertion without caching due to append-only nature
- **New**: Cache guided creation state to support resume functionality

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [analytics.ts](file://src/db/repositories/analytics.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)

### Query Optimization Techniques
- Use indexed columns for frequent filters (owner_id, list_id, review_id, card_image_id)
- Leverage JSONB indexing for metadata and color_stats queries
- Apply pagination and limit clauses to avoid large result sets
- Precompute aggregates for stats endpoints
- Enhanced: Use LEFT JOINs to efficiently retrieve card images with cards; optimize for common query patterns
- **Enhanced Analytics Optimizations:**
  - BRIN indexing on timestamp column for time-range queries
  - Dictionary encoding reduces storage by eliminating repeated string values
  - Reporting view (analytics_events_v) simplifies complex joins for analysis
  - Small integer types (smallint, bigint) minimize storage footprint
  - Append-only design eliminates update overhead
- **New**: Filter queries by creation_step for guided creation workflows

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [analytics.ts](file://src/db/repositories/analytics.ts)

### Data Lifecycle Management, Retention Policies, and Archival Procedures
- User accounts: soft delete via active flag; hard delete after retention period
- Lists and reviews: retain for audit purposes; archive inactive lists after threshold
- Avatars: cleanup orphaned files when users or lists are deleted
- Card Images: 
  - Processing lifecycle: queued → processing → ready/failed
  - Failed images can be retried with error context
  - Ready images persist indefinitely for display
  - Orphaned card images cleaned up when associated cards are deleted
- **Enhanced Card Lifecycle:**
  - Deferred card creation ensures cards never appear in lists before full processing
  - Manual verification workflow maintains audit trail while deferring actual card insertion
  - Position calculation ensures proper ordering for deferred card creation
  - Idempotent card insertion prevents duplicates during re-publish scenarios
- **Guided Creation Lifecycle:**
  - creation_step persists throughout the guided flow
  - Steps can be resumed from any point
  - completion clears creation_step to null
  - Incomplete flows remain trackable until explicitly cleared
- **Analytics Data:**
  - Append-only design preserves complete event history
  - Dictionary tables grow monotonically but remain bounded (~100 event types, ~20 routes)
  - Event facts accumulate indefinitely for historical analysis
  - Consider partitioning by date for very large datasets
- Migrations: use Drizzle migrations to evolve schema safely

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [0014_puzzling_rachel_grey.sql](file://drizzle/0014_puzzling_rachel_grey.sql)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

### Security Measures, Privacy Compliance, and Access Control
- Authentication via Firebase Admin SDK; JWT-based session handling
- Authorization checks in API routes to ensure ownership and permissions
- Input validation and sanitization before database writes
- Secure storage of sensitive data; encryption at rest for PII where required
- Enhanced: Secure presigned URLs for card image uploads; rate limiting for processing pipeline
- **Enhanced Analytics Security:**
  - Event ingestion validates all input fields against strict schemas
  - Batch size limits prevent abuse and resource exhaustion
  - Property size limits (2KB max) prevent storage attacks
  - Anonymous guest tracking supported without exposing user identity
  - Server-side mutation events logged with authoritative timestamps
- **Enhanced Card Security:**
  - Deferred card creation prevents exposure of incomplete card data
  - Manual verification workflow maintains security audit trail
  - Verified status ensures only fully processed cards are displayed
- **Guided Creation Security:**
  - creation_step validation prevents unauthorized step progression
  - Ownership verification ensures only list creators can modify creation progress
  - Step transitions follow business rules to maintain data integrity

**Section sources**
- [route.ts](file://src/app/api/events/route.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)
- [page.tsx](file://src/app/[lang]/list-creation/page.tsx)

## Guided List Creation Workflow

### Overview
The guided list creation workflow provides a structured, step-by-step interface for creating new lists. It tracks progress through the creation_step field, supporting resumption of interrupted flows and ensuring proper validation at each stage.

### Four-Step Creation Process
```mermaid
flowchart TD
A["Step 0: Create List"] --> B{"Has Name?"}
B --> |No| A
B --> |Yes| C["Step 1: Add Cards"]
C --> D{"Has Cards?"}
D --> |No| C
D --> |Yes| E["Step 2: Validate"]
E --> F{"Validation Passed?"}
F --> |No| E
F --> |Yes| G["Step 3: Share"]
G --> H["Completion: Clear creation_step"]
```

### Key Features
- **Progress Persistence**: creation_step stored in database enables resume functionality
- **Step Validation**: Each step has prerequisite requirements (name, cards, etc.)
- **Resume Capability**: Users can return to interrupted flows and continue from saved progress
- **Business Rule Enforcement**: Certain steps require specific conditions to proceed
- **Integration with Moderation**: Validation step triggers content moderation pipeline

### Implementation Details
The guided creation workflow consists of several coordinated components:

1. **Step Navigation**: UI controls guide users through the creation process
2. **State Management**: creation_step tracks current progress and enables resume functionality
3. **Validation Logic**: Each step validates prerequisites before allowing progression
4. **Moderation Integration**: Validation step triggers content checking and approval workflow
5. **Completion Handling**: Final step clears creation_step and returns to normal list operations

**Section sources**
- [page.tsx](file://src/app/[lang]/list-creation/page.tsx)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [StepsSidebar.tsx](file://src/components/list-creation/StepsSidebar.tsx)

### Benefits
- **Improved UX**: Structured guidance helps users create lists correctly
- **Resilience**: Interrupted flows can be resumed without data loss
- **Quality Assurance**: Built-in validation ensures proper list setup
- **Audit Trail**: creation_step provides insight into user behavior and flow completion rates

## Analytics Star Schema

### Overview
The analytics star schema implements a high-performance event tracking system optimized for Neon's storage costs. It uses dictionary encoding to eliminate repeated string values from the high-volume fact table, significantly reducing storage requirements while maintaining query flexibility.

### Schema Architecture
```mermaid
flowchart TD
A["Client Events"] --> B["Dictionary Encoding<br/>Event Types & Routes"]
B --> C["Surrogate Key Resolution<br/>User Keys"]
C --> D["Fact Table Insert<br/>analytics_events"]
D --> E["Reporting View<br/>analytics_events_v"]
E --> F["Analysis & Reporting"]
subgraph "Dimension Tables"
DT1["analytics_event_types<br/>~100 rows"]
DT2["analytics_routes<br/>~20 rows"]
DT3["analytics_users<br/>per user"]
end
subgraph "Fact Table"
FT["analytics_events<br/>millions of rows"]
end
B --> DT1
B --> DT2
C --> DT3
DT1 --> FT
DT2 --> FT
DT3 --> FT
```

### Key Components

#### Dimension Tables (Dictionary Encoding)
- **analytics_event_types**: Maps event names to small integers (event_type_id)
  - Bounded to ~100 distinct event types
  - Unique constraint prevents duplicates
  - Reduces storage from 36+ bytes per event to 2 bytes

- **analytics_routes**: Normalizes route paths to prevent UUID bloat
  - Collapses locale segments and UUIDs to placeholders
  - Bounded to ~20 distinct routes
  - Prevents one row per list UUID in dictionary

- **analytics_users**: Surrogate keys for Firebase UIDs
  - One row per user regardless of event count
  - Eliminates repeated 36-character UID storage
  - Tracks first_seen timestamp for user lifecycle

#### Fact Table (analytics_events)
- **Design Principles**:
  - Append-only with no foreign keys for maximum insert performance
  - Client-order preservation via event_id (monotonic ordering proxy)
  - Server-authoritative timestamps via ts column
  - Native UUID type (16 bytes) instead of text (36 bytes) for IDs

- **Optimized Fields**:
  - event_type_id, route_id: Small integers from dictionary tables
  - user_key: Big integer surrogate key for users
  - session_id: Native UUID for session tracking
  - value: Single numeric payload (durationMs, velocity, count, etc.)
  - ref_id: Target entity reference (cardId/listId) as native UUID
  - meta: Bitmask for categorical data (swipe method, direction, etc.)
  - props: JSONB for variable payloads (limited to 2KB)

#### Performance Optimizations
- **BRIN Indexing**: Time-ordered inserts make BRIN indexes highly efficient
  - analytics_events_ts_brin: Compact index for time-range queries
  - Stays few KB even at millions of rows
- **B-tree Indexing**: analytics_events_type_ts for type-based temporal queries
- **Dictionary Encoding**: Eliminates repeated string storage overhead
- **Batch Processing**: Multi-row inserts with parallel dictionary resolution

### Event Tracking Pipeline
```mermaid
sequenceDiagram
participant Client as "Client App"
participant Tracker as "Event Tracker"
participant API as "Events API"
participant Repo as "Analytics Repo"
participant Dict as "Dictionary Tables"
participant Fact as "Fact Table"
Client->>Tracker : trackEvent(name, payload)
Tracker->>Tracker : Validate & Queue Event
Tracker->>API : POST /api/events (batch)
API->>API : Sanitize & Validate Input
API->>Repo : insertEvents(uid, events)
Repo->>Dict : Resolve User Key (UPSERT)
Repo->>Dict : Resolve Event Types (parallel)
Repo->>Dict : Resolve Routes (parallel)
Repo->>Fact : Batch Insert Events
Fact-->>Repo : Success/Failure
Repo-->>API : Count of inserted events
API-->>Tracker : 204 No Content
```

### Reporting View
The analytics_events_v view provides a simplified interface for analysis by joining dictionary tables:

```sql
CREATE VIEW analytics_events_v AS
SELECT
    e.event_id,
    t.name,
    r.route,
    u.uid,
    e.session_id,
    e.ts,
    e.value,
    e.ref_id,
    e.meta,
    e.is_mobile,
    e.props
FROM analytics_events e
JOIN analytics_event_types t ON t.event_type_id = e.event_type_id
JOIN analytics_routes r ON r.route_id = e.route_id
LEFT JOIN analytics_users u ON u.user_key = e.user_key;
```

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [analytics.ts](file://src/db/repositories/analytics.ts)
- [0010_illegal_vivisector.sql](file://drizzle/0010_illegal_vivisector.sql)

## Enhanced Card Image Processing Pipeline

### Overview
The enhanced card image processing pipeline transforms raw card images into parallax-ready assets through a sophisticated GPU-accelerated workflow. This system enables dynamic 3D-like effects in the swipe interface by generating foreground cutouts, depth maps, and precomputed visual statistics. **Updated** to include deferred card creation capability that ensures data integrity by preventing cards from appearing in lists before their parallax assets are fully processed.

### Enhanced Processing Workflow
```mermaid
flowchart TD
A["Original Card Image"] --> B{"Has Deferred Card Info?"}
B --> |Yes| C["Create card_images row<br/>status: 'queued'"]
B --> |No| D["Use existing card_images"]
C --> E["Generate presigned R2 upload URLs"]
D --> E
E --> F["Send batch to Modal GPU service"]
F --> G{"Processing Complete?"}
G --> |Success| H["Update card_images:<br/>foreground_url, depth_url,<br/>color_stats, dimensions,<br/>depth statistics, status: 'ready'"]
G --> |Failure| I["Update card_images:<br/>error message,<br/>status: 'failed'"]
H --> J{"Has Deferred Card Info?"}
J --> |Yes| K["Create card row with verified status"]
J --> |No| L["Card ready for parallax rendering"]
K --> L
I --> M["Retry logic available"]
```

### Key Components
- **Status Management**: Tracks processing state through queued → processing → ready/failed transitions
- **Batch Processing**: Groups multiple cards for efficient GPU utilization
- **Error Handling**: Robust error recovery with retry capabilities
- **Asset Generation**: Creates foreground cutouts, depth maps, and visual statistics
- **Storage Integration**: Uses R2 for temporary upload and permanent asset storage
- **Enhanced**: Deferred card creation support via optional card parameter in ProcessCardInput type
- **Enhanced**: Automatic position calculation for deferred card creation
- **Enhanced**: Idempotent card insertion to prevent duplicates during re-publish scenarios

### Technical Implementation
The enhanced pipeline operates through several coordinated steps:

1. **Claim Phase**: Creates card_images rows with 'processing' status to prevent concurrent processing
2. **Upload Preparation**: Generates presigned URLs for secure file uploads to R2 storage
3. **GPU Processing**: Sends batches to Modal's GPU-accelerated service for intensive image processing
4. **Result Persistence**: Updates card_images with processed assets and computed statistics
5. **Enhanced**: Deferred Card Creation: Creates card database rows only after all image assets are processed and marked as ready
6. **Error Recovery**: Handles failures gracefully with detailed error information

### ProcessCardInput Enhancement
The `ProcessCardInput` type now supports an optional `card` parameter for deferred card creation:

```typescript
export type ProcessCardInput = {
    id: string;
    imageURL: string;
    /**
     * Set only by the manual-verification restore, where the `cards` row does
     * NOT exist yet: insert it as `verified` once this card's assets are `ready`
     * (see the persistence step). Normal callers (check-list, backfill) omit it
     * because their card rows already exist and only need `cardImageId` linked.
     */
    card?: {
        listId: string;
        creatorId: string;
        name: string;
        description: string | null;
        position: number;
    };
};
```

**Section sources**
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

### Performance Optimizations
- **Idempotent Processing**: Already processed cards are skipped unless forced
- **Batch Operations**: Multiple cards processed in single GPU invocation
- **Connection Pooling**: Efficient database connections for high-throughput scenarios
- **Timeout Management**: Configurable timeouts for long-running GPU operations
- **Cold Start Handling**: Automatic retry mechanism for Modal service cold starts
- **Enhanced**: Deferred card creation reduces database write operations during initial processing
- **Enhanced**: Position calculation optimization for bulk deferred card creation

**Section sources**
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

## Deferred Card Creation Workflow

### Overview
The deferred card creation workflow ensures that cards never appear in lists before their parallax assets are fully processed. This enhances data integrity by preventing partial or incomplete card data from being exposed to users.

### Manual Verification Integration
The manual verification system leverages deferred card creation to maintain audit trails while deferring actual card insertion:

```mermaid
sequenceDiagram
participant Admin as "Admin Dashboard"
participant VerifyRoute as "Verify Route"
participant ManualVerify as "Manual Verification"
participant Pipeline as "Card Image Pipeline"
participant DB as "Database"
Admin->>VerifyRoute : "Manually verify censored card"
VerifyRoute->>VerifyRoute : "Validate and claim entry"
VerifyRoute->>ManualVerify : "Schedule deferred creation"
ManualVerify->>ManualVerify : "Debounce batch processing"
ManualVerify->>Pipeline : "Queue deferred card creation"
Pipeline->>Pipeline : "Process card images"
Pipeline->>DB : "Update card_images to 'ready'"
Pipeline->>DB : "Insert card row with verified status"
DB-->>Admin : "Card successfully restored"
```

### Key Features
- **Audit Trail Maintenance**: Moderation log entries track verification attempts and outcomes
- **Debounced Processing**: Batches multiple verifications for efficient GPU utilization
- **Position Calculation**: Automatically determines correct positioning for restored cards
- **Idempotent Operations**: Prevents duplicate card creation during re-publish scenarios
- **Error Handling**: Maintains failed card_images rows for diagnosis and retry logic

### Implementation Details
The manual verification workflow consists of several coordinated components:

1. **Entry Claiming**: Moderation log entries are atomically claimed to prevent concurrent processing
2. **Batch Scheduling**: Debounced timer ensures efficient batch processing of multiple verifications
3. **Position Calculation**: Calculates next available position for each list being restored
4. **Deferred Processing**: Card rows are created only after successful image processing
5. **Status Management**: Clears verification timestamps while maintaining audit trail

**Section sources**
- [manualVerification.ts](file://src/lib/manualVerification.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

### Benefits
- **Data Integrity**: Cards never appear in lists before full processing completion
- **Improved UX**: Users see only fully functional cards with parallax effects
- **Audit Compliance**: Complete audit trail of manual verification actions
- **Operational Efficiency**: Batch processing reduces GPU resource consumption
- **Error Resilience**: Failed processing maintains diagnostic information for troubleshooting

## Dependency Analysis
The following diagram shows dependencies between API routes, repositories, and the enhanced card image processing and manual verification systems:

```mermaid
graph TB
subgraph "API Routes"
R_Events["/api/events"]
R_Reviews["/api/reviews"]
R_Lists["/api/smash-lists"]
R_User["/api/users"]
R_Moderation["/api/moderation"]
R_Dashboard["/api/dashboard/moderation-verify"]
end
subgraph "Repositories"
Repo_Analytics["analytics.ts"]
Repo_Reviews["reviews.ts"]
Repo_Lists["lists.ts"]
Repo_Users["users.ts"]
Repo_CardImages["cardImagePipeline.ts"]
Repo_ManualVerify["manualVerification.ts"]
end
subgraph "External Services"
Modal["Modal GPU Service"]
R2["R2 Storage"]
Firebase["Firebase Auth"]
end
R_Events --> Repo_Analytics
R_Reviews --> Repo_Reviews
R_Lists --> Repo_Lists
R_User --> Repo_Users
R_Moderation --> Repo_CardImages
R_Dashboard --> Repo_ManualVerify
Repo_Analytics --> Firebase
Repo_Reviews --> R2
Repo_Lists --> R2
Repo_CardImages --> Modal
Repo_CardImages --> R2
Repo_ManualVerify --> Repo_CardImages
Repo_ManualVerify --> R2
Repo_Users --> Firebase
```

**Diagram sources**
- [route.ts](file://src/app/api/events/route.ts)
- [route.ts](file://src/app/api/reviews/route.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/moderation/check-card/route.ts)
- [route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [analytics.ts](file://src/db/repositories/analytics.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)

**Section sources**
- [route.ts](file://src/app/api/events/route.ts)
- [route.ts](file://src/app/api/reviews/route.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [analytics.ts](file://src/db/repositories/analytics.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)

## Performance Considerations
- Indexing strategy: prioritize foreign keys and filter columns including card_image_id
- Pagination: implement cursor-based pagination for large datasets
- Aggregations: precompute stats and cache results
- Connection pooling: tune database connections for high concurrency
- Query batching: reduce round-trips by batching related operations
- **Enhanced Analytics Optimizations:**
  - Dictionary encoding reduces storage by 80-90% for repeated values
  - BRIN indexing provides near-zero maintenance overhead for time-series data
  - Append-only design eliminates update conflicts and locking
  - Batch processing minimizes database round trips
  - Reporting view abstracts complex joins for analysis tools
- **Enhanced Card Image Optimizations:**
  - Batch GPU processing for optimal Modal resource utilization
  - Cache card image processing status to avoid redundant work
  - Implement exponential backoff for failed processing attempts
  - Use streaming for large image uploads to prevent memory issues
  - **New**: Deferred card creation reduces initial database write operations
  - **New**: Position calculation optimization for bulk deferred card creation
- **Enhanced Manual Verification Optimizations:**
  - Debounced batch processing reduces GPU container startup overhead
  - Audit trail maintenance without blocking card restoration
  - Idempotent operations prevent duplicate processing
- **New**: Guided creation optimizations:
  - creation_step queries optimized for resume functionality
  - Step progression validation cached for performance
  - Resume state persisted efficiently to minimize database load

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate votes: check unique constraints and application-level guards
- Missing references: verify foreign key constraints and cascade policies
- Slow queries: analyze execution plans and add missing indexes
- Permission errors: ensure authorization checks align with ownership models
- **Enhanced Analytics Issues:**
  - Event ingestion failures: check input validation and batch size limits
  - Dictionary bloat: monitor event type and route growth
  - Storage pressure: implement analytics data archival strategies
  - Performance degradation: analyze BRIN index effectiveness and consider partitioning
- **Enhanced Card Image Issues:**
  - Stuck processing: check card_images.status for 'processing' timeout
  - Failed processing: examine error field for diagnostic information
  - GPU service unavailability: verify Modal endpoint connectivity and authentication
  - Storage issues: validate R2 bucket permissions and presigned URL expiration
  - **New**: Deferred card creation failures: check moderation_log entries and manual verification status
  - **New**: Position calculation errors: verify list card ordering and position assignment logic
- **Enhanced Manual Verification Issues:**
  - Verification not triggering: check debounce timer and scheduled batch processing
  - Duplicate card creation: verify idempotent card insertion logic
  - Audit trail gaps: ensure moderation_log entries are properly maintained
  - Performance bottlenecks: monitor batch processing efficiency and GPU utilization
- **New**: Guided Creation Issues:
  - Resume not working: verify creation_step persistence and database connectivity
  - Step progression blocked: check business rule validation and prerequisite requirements
  - Flow interruption: investigate network errors and browser storage issues
  - State inconsistency: verify creation_step matches expected workflow state

**Section sources**
- [route.ts](file://src/app/api/events/route.ts)
- [schema.ts](file://src/db/schema.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)
- [page.tsx](file://src/app/[lang]/list-creation/page.tsx)

## Conclusion
The Smash or Pass database design emphasizes strong referential integrity, clear separation of concerns, and efficient data access patterns. The addition of the analytics star schema significantly enhances the application's capability to track user interactions with optimized storage and query performance. The enhanced card image processing pipeline with deferred card creation delivers rich, interactive parallax experiences while ensuring data integrity by preventing cards from appearing in lists before full processing completion. The manual verification system leverages deferred card creation to maintain audit trails while providing seamless card restoration workflows. **Updated** to include the new guided list creation workflow with creation_step tracking, which provides structured user guidance and resilient flow management. By leveraging Drizzle ORM, dictionary encoding, BRIN indexing, robust validation, optimized processing pipelines, deferred card creation capabilities, and guided creation workflows, the system supports scalable and secure operations. Continuous monitoring and optimization will further enhance performance and reliability.

## Appendices

### API Endpoints and Data Flows
- Reviews
  - Create/Update/Delete reviews tied to lists
  - Vote endpoint enforces single vote per user per review
- Smash Lists
  - CRUD operations with visibility controls
  - Stats aggregation for public metrics
  - **New**: Guided creation support with creation_step tracking
- Users
  - Profile management and avatar uploads
  - Guest account merging workflow
- **Enhanced Analytics:**
  - Event ingestion endpoint (/api/events) with batch processing
  - Server-side mutation event logging for authoritative tracking
  - Dictionary encoding for efficient storage of repeated values
  - Reporting view for simplified analysis queries
- **Enhanced Card Image Processing:**
  - Batch processing endpoints for parallax asset generation
  - Status monitoring and error reporting
  - Retry mechanisms for failed processing
  - **New**: Deferred card creation support via optional card parameter
- **Enhanced Manual Verification:**
  - Moderation verification endpoints with deferred card creation
  - Audit trail maintenance for compliance requirements
  - Debounced batch processing for operational efficiency
- **New**: Guided List Creation:
  - List creation with step progression tracking
  - Resume functionality for interrupted flows
  - Step validation and business rule enforcement

**Section sources**
- [route.ts](file://src/app/api/events/route.ts)
- [route.ts](file://src/app/api/reviews/route.ts)
- [route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [analytics.ts](file://src/db/repositories/analytics.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)
- [page.tsx](file://src/app/[lang]/list-creation/page.tsx)

### Migration History
- **Migration 0010**: Added analytics star schema with dictionary encoding
  - Created analytics_event_types, analytics_routes, analytics_users dimension tables
  - Created analytics_events fact table with optimized data types
  - Added BRIN and B-tree indexes for performance
  - Created analytics_events_v reporting view for simplified querying
  - Implemented dictionary encoding for storage optimization
- **Migration 0011**: Removed analytics_daily table (deprecated)
  - Cleaned up unused daily aggregation table
  - Simplified schema to focus on real-time event tracking
- **Migration 0014**: Added guided list creation support
  - Added creation_step column to lists table
  - Supports tracking of guided creation workflow progress
  - Enables resume functionality for interrupted flows
- **Enhanced Card Image Pipeline**: Added deferred card creation capability
  - Enhanced ProcessCardInput type with optional card parameter
  - Updated card creation logic to support deferred insertion
  - Added manual verification integration with deferred card creation
  - Improved data integrity by preventing premature card exposure

**Section sources**
- [0010_illegal_vivisector.sql](file://drizzle/0010_illegal_vivisector.sql)
- [0011_workable_brother_voodoo.sql](file://drizzle/0011_workable_brother_voodoo.sql)
- [0014_puzzling_rachel_grey.sql](file://drizzle/0014_puzzling_rachel_grey.sql)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [manualVerification.ts](file://src/lib/manualVerification.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)