# User Management API

<cite>
**Referenced Files in This Document**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/dashboard/moderation-verify/route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
</cite>

## Update Summary
**Changes Made**
- Added documentation for inappropriate attempts tracking system
- Enhanced moderation workflow documentation with attempt counting
- Updated user repository section to include new decrement functionality
- Added security considerations for inappropriate content handling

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
This document provides comprehensive API documentation for user management endpoints, including:
- User profile operations (GET, POST, PUT, DELETE)
- Avatar upload and management
- Account upgrades and status management
- User data retrieval and merging guest accounts into authenticated users
- **Enhanced**: Inappropriate content moderation with attempt tracking and recovery mechanisms

It covers request/response schemas, validation rules, error handling, authentication requirements, rate limiting considerations, and data privacy guidance.

## Project Structure
User-related API routes are implemented as Next.js App Router handlers under src/app/api/users. Core logic is delegated to repository functions and shared utilities for authentication and image uploads. The system now includes enhanced moderation capabilities with safe attempt counting.

```mermaid
graph TB
subgraph "API Routes"
U["users/route.ts"]
UID["users/[uid]/route.ts"]
UA["users/[uid]/avatar/route.ts"]
UM["users/merge-guest/route.ts"]
MC["moderation/check-card/route.ts"]
ML["moderation/check-list/route.ts"]
MV["dashboard/moderation-verify/route.ts"]
end
subgraph "Libraries"
A["lib/auth.ts"]
IU["lib/imageUpload.ts"]
end
subgraph "Database"
R["db/repositories/users.ts"]
S["db/schema.ts"]
end
U --> R
UID --> R
UA --> IU
UM --> R
MC --> R
ML --> R
MV --> R
U --> A
UID --> A
UA --> A
UM --> A
MC --> A
ML --> A
MV --> A
R --> S
```

**Diagram sources**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/dashboard/moderation-verify/route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

**Section sources**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/dashboard/moderation-verify/route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

## Core Components
- Authentication middleware: Validates tokens and extracts the current user context for protected endpoints.
- User repository: Encapsulates database operations for creating, reading, updating, and deleting user records, **including safe attempt counting**.
- Image upload utility: Handles multipart form parsing, file validation, resizing/compression, and storage.
- Schema definitions: Define table structures and constraints used by the user repository.
- **Enhanced**: Moderation workflow with inappropriate content tracking and recovery mechanisms.

Key responsibilities:
- Enforce authentication on all user-modifying endpoints.
- Validate inputs and return consistent error responses.
- Manage avatar files securely with size/type checks and safe storage paths.
- Provide idempotent merge behavior when combining guest sessions with authenticated accounts.
- **New**: Safely track and manage inappropriate content attempts with protection against negative counters.

**Section sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

## Architecture Overview
The user management API follows a layered architecture with enhanced moderation capabilities:
- API layer: Route handlers parse requests, validate inputs, and orchestrate flows.
- Service layer: Repository functions perform DB operations; image upload utility handles media processing.
- Data layer: Database schema defines entities and relationships with attempt tracking.
- **Enhanced**: Moderation workflow with safe attempt counting using SQL greatest function.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Next.js Route Handler"
participant Auth as "Auth Middleware"
participant Repo as "User Repository"
participant Mod as "Moderation Logic"
participant Upload as "Image Upload Utility"
participant DB as "Database"
Client->>API : "HTTP Request"
API->>Auth : "Validate token / session"
Auth-->>API : "Authenticated user context"
alt Profile CRUD
API->>Repo : "CRUD operation"
Repo->>DB : "Query/Mutation"
DB-->>Repo : "Result"
Repo-->>API : "Normalized response"
else Content Moderation
API->>Mod : "Check content appropriateness"
Mod->>Repo : "incrementInappropriateAttempts()"
Repo->>DB : "Update attempts + 1"
DB-->>Repo : "Updated counter"
Repo-->>Mod : "Attempt incremented"
else Admin Verification
API->>Mod : "Verify previously rejected content"
Mod->>Repo : "decrementInappropriateAttempts()"
Repo->>DB : "UPDATE SET attempts = greatest(attempts - 1, 0)"
DB-->>Repo : "Safe decrement applied"
Repo-->>Mod : "Counter safely reduced"
end
else Avatar Upload
API->>Upload : "Parse multipart/form-data"
Upload->>Upload : "Validate type/size"
Upload->>DB : "Persist metadata (optional)"
Upload-->>API : "File URL/metadata"
else Merge Guest
API->>Repo : "Merge guest into authenticated user"
Repo->>DB : "Transactions"
DB-->>Repo : "Merged state"
Repo-->>API : "Updated user"
end
API-->>Client : "JSON Response"
```

**Diagram sources**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/dashboard/moderation-verify/route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

## Detailed Component Analysis

### User Profiles API
Endpoints:
- GET /api/users/:uid — Retrieve a user's public or private profile depending on permissions.
- POST /api/users — Create a new user account.
- PUT /api/users/:uid — Update an existing user's profile fields.
- DELETE /api/users/:uid — Delete a user account.

Authentication:
- All mutating endpoints require a valid authentication token.
- Read-only access may be restricted based on visibility settings.

Request/Response Schemas:
- Create User (POST /api/users)
  - Request body: name, email, password (if applicable), optional preferences.
  - Response: created user object with id, name, email, createdAt, updatedAt, and any default settings.
- Get User (GET /api/users/:uid)
  - Path parameter: uid (string).
  - Response: user profile object; sensitive fields omitted unless authorized.
- Update User (PUT /api/users/:uid)
  - Path parameter: uid (string).
  - Request body: partial update fields (name, email, preferences, etc.).
  - Response: updated user object.
- Delete User (DELETE /api/users/:uid)
  - Path parameter: uid (string).
  - Response: success confirmation and deletion timestamp.

Validation Rules:
- Email must be a valid format and unique across users.
- Name length constraints apply.
- Passwords must meet complexity requirements if provided.
- Partial updates must not include immutable fields.

Error Handling:
- 400 Bad Request: Invalid input or missing required fields.
- 401 Unauthorized: Missing or invalid authentication token.
- 403 Forbidden: Insufficient permissions to modify the target user.
- 404 Not Found: User does not exist.
- 409 Conflict: Duplicate email or resource conflict.
- 500 Internal Server Error: Unexpected server-side failures.

Example Flows:
- User creation: Submit a POST request with validated fields; receive a newly created user object.
- Profile update: Send a PUT request with only changed fields; receive the updated profile.
- Account deletion: Confirm identity via token; receive a deletion confirmation.

**Section sources**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

### Avatar Upload API
Endpoint:
- POST /api/users/:uid/avatar — Upload or replace a user's avatar.

Authentication:
- Requires a valid authentication token for the target user.

Request Schema:
- Content-Type: multipart/form-data
- Field: file (image)
- Constraints:
  - Allowed types: JPEG, PNG, WebP
  - Maximum size: e.g., 5 MB
  - Recommended dimensions: square aspect ratio

Processing Flow:
- Parse multipart form data.
- Validate file type and size.
- Resize/compress image to optimal dimensions.
- Store file in secure storage and record metadata.
- Return the avatar URL and metadata.

Response Schema:
- Success: { url, width, height, contentType, size }
- Errors: descriptive message and code

Error Handling:
- 400 Bad Request: Invalid file type or size exceeded.
- 401 Unauthorized: Missing or invalid token.
- 403 Forbidden: Token does not belong to the target user.
- 500 Internal Server Error: Storage or processing failure.

Example Flow:
- Client sends a multipart request with an image file.
- Server validates and processes the image.
- Server returns the new avatar URL and metadata.

**Section sources**
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)

### Account Upgrades and Status Management
Concept:
- Account upgrades adjust subscription tiers, feature flags, and usage quotas.
- Status management reflects active/inactive states and verification levels.

Implementation Notes:
- Upgrade operations should be idempotent and transactional.
- Status changes must be auditable and reversible where appropriate.
- Rate limit upgrade attempts to prevent abuse.

Request/Response Schemas:
- Upgrade Account (PATCH/PUT /api/users/:uid/account)
  - Request body: tier, features, quota adjustments.
  - Response: updated account status and effective date.
- Get Account Status (GET /api/users/:uid/account)
  - Response: current tier, features, quotas, and timestamps.

Validation Rules:
- Tier values must be from an allowed set.
- Feature toggles must be recognized keys.
- Quota adjustments must be non-negative and within bounds.

Error Handling:
- 400 Bad Request: Invalid tier or feature key.
- 401 Unauthorized: Missing or invalid token.
- 403 Forbidden: Insufficient permissions to upgrade.
- 409 Conflict: Incompatible state transition.
- 500 Internal Server Error: Unexpected failure during upgrade.

Example Flow:
- Client requests an upgrade with a valid tier.
- Server validates and applies changes atomically.
- Server returns the updated account status.

Note: If specific endpoints do not exist yet, implement them following the patterns above and integrate with the user repository and schema.

**Section sources**
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

### User Data Retrieval
Endpoints:
- GET /api/users/:uid — Retrieve user profile data.
- Optional: GET /api/users?email=... — Search by email (read-only, limited exposure).

Authentication:
- Public read may expose minimal fields; private reads require authentication.

Response Schema:
- Public: id, name, avatarUrl, createdAt
- Private: additional fields like email, preferences, accountStatus, inappropriateCardPublishAttempts

Validation Rules:
- uid must be a valid identifier.
- Email search must enforce rate limits and return limited results.

Error Handling:
- 400 Bad Request: Invalid uid or query parameters.
- 401 Unauthorized: Required for private fields.
- 404 Not Found: User does not exist.

Example Flow:
- Client requests a user profile with a valid uid.
- Server returns the appropriate fields based on authorization.

**Section sources**
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)

### Guest Account Merging
Endpoint:
- POST /api/users/merge-guest — Merge a guest session into an authenticated user.

Authentication:
- Requires a valid authentication token for the target user.
- Guest session identified via client-provided token or cookie.

Request Schema:
- guestToken: string identifying the guest session.
- Optional: conflict resolution strategy (e.g., keep authenticated fields).

Processing Logic:
- Validate both tokens/sessions.
- Resolve conflicts deterministically (authenticated user takes precedence).
- Transfer ownership of related resources (lists, reviews, votes).
- Commit changes in a transaction.

Response Schema:
- mergedUserId: string
- mergedAt: timestamp
- summary: number of items transferred

Error Handling:
- 400 Bad Request: Missing or invalid guestToken.
- 401 Unauthorized: Invalid or expired authentication token.
- 409 Conflict: Irreconcilable data conflicts.
- 500 Internal Server Error: Transaction failure.

Example Flow:
- Client submits a merge request with guestToken.
- Server merges data and returns a summary.

**Section sources**
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)

### Enhanced Moderation and Attempt Tracking
**New Feature**: The system now includes sophisticated moderation capabilities with safe attempt tracking to handle inappropriate content while protecting users from negative counters.

#### Inappropriate Content Detection
When content fails moderation checks, the system automatically:
- Logs the moderation event with detailed information
- Deletes inappropriate content (cards, lists)
- Increments the user's inappropriate attempt counter

#### Safe Attempt Counting
The system uses SQL's `greatest` function to ensure attempt counters never go below zero:
- `incrementInappropriateAttempts()`: Increases counter by 1
- `decrementInappropriateAttempts()`: Safely decreases counter using `greatest(attempts - 1, 0)`

#### Admin Recovery Workflow
Administrators can verify previously rejected content through the moderation dashboard:
- Review flagged content in moderation logs
- Manually verify acceptable content
- Automatically reduce inappropriate attempt count upon verification

Request/Response Schemas:
- Check Card Content (POST /api/moderation/check-card)
  - Request body: { cardId: string }
  - Response: { cardId, status, appropriate, cardsRemoved }
- Check List Content (POST /api/moderation/check-list)
  - Request body: { listId: string }
  - Response: { listId, status, cardsRemoved, hasErrors, nameVerified, thumbnailVerified, metadataFullyVerified }
- Verify Content (POST /api/dashboard/moderation-verify)
  - Request body: { entryId: string }
  - Response: { ok: boolean }

Validation Rules:
- All moderation endpoints require authentication
- Admin verification requires admin email verification
- Content IDs must be valid and exist
- Attempt counters are protected against negative values

Error Handling:
- 400 Bad Request: Invalid content ID or missing required fields
- 401 Unauthorized: Missing or invalid authentication token
- 403 Forbidden: Insufficient permissions for admin operations
- 404 Not Found: Content or moderation log entry not found
- 500 Internal Server Error: Unexpected server-side failures

Example Flows:
- Content moderation: Submit content for review; system automatically handles approval/rejection and attempt counting
- Admin verification: Review flagged content; approve acceptable content and reduce attempt counter
- Recovery process: Users can recover from false positives through admin verification

**Section sources**
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/dashboard/moderation-verify/route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

## Dependency Analysis
The user management system depends on:
- Authentication module for token validation and user context.
- Image upload utility for avatar processing and storage.
- User repository for database interactions with enhanced moderation support.
- Schema definitions for data integrity and attempt tracking.
- **Enhanced**: Moderation workflow integration with safe attempt counting.

```mermaid
graph LR
APIU["users/route.ts"] --> AUTH["auth.ts"]
APIUID["users/[uid]/route.ts"] --> AUTH
APIUA["users/[uid]/avatar/route.ts"] --> AUTH
APIUA --> UPLOAD["imageUpload.ts"]
APIUM["users/merge-guest/route.ts"] --> AUTH
APIUC["moderation/check-card/route.ts"] --> AUTH
APIUL["moderation/check-list/route.ts"] --> AUTH
APIUV["dashboard/moderation-verify/route.ts"] --> AUTH
APIU --> REPO["repositories/users.ts"]
APIUID --> REPO
APIUM --> REPO
APIUC --> REPO
APIUL --> REPO
APIUV --> REPO
REPO --> SCHEMA["schema.ts"]
```

**Diagram sources**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/dashboard/moderation-verify/route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

**Section sources**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/dashboard/moderation-verify/route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

## Performance Considerations
- Use pagination for list queries if exposed.
- Cache frequently accessed user profiles with short TTLs.
- Optimize image uploads with compression and CDN caching.
- Implement rate limiting on sensitive endpoints (authentication, avatar upload, merge).
- Batch database operations where possible to reduce round trips.
- **Enhanced**: Moderate content asynchronously to avoid blocking user operations.
- **Enhanced**: Use database-level atomic operations for attempt counting to prevent race conditions.

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures: Ensure tokens are present and valid; check expiration and scope.
- Validation errors: Verify field formats and constraints; review error messages for specifics.
- Upload failures: Check file size/type limits; ensure storage service is reachable.
- Merge conflicts: Review conflict resolution strategy; inspect logs for transaction details.
- Database errors: Inspect schema constraints and foreign key relationships.
- **New**: Moderation issues: Check Gemini API availability; review moderation logs for detailed rejection reasons.
- **New**: Attempt counter anomalies: Verify SQL greatest function usage; check for concurrent modification issues.

Recommended debugging steps:
- Enable detailed logging for API routes.
- Validate inputs early and log sanitized payloads.
- Monitor storage service health and quotas.
- Use transaction tracing for merge operations.
- **Enhanced**: Monitor moderation API performance and error rates.
- **Enhanced**: Track attempt counter changes in audit logs.

**Section sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)

## Conclusion
The User Management API provides robust endpoints for profile operations, avatar uploads, account upgrades, and guest merging, **now enhanced with sophisticated moderation capabilities and safe attempt tracking**. It enforces strong authentication, validates inputs rigorously, and handles errors consistently. The new inappropriate content moderation system with SQL-based safe decrementing ensures data integrity while providing administrators with tools to recover from false positives. By following the documented schemas and guidelines, clients can reliably interact with user data while maintaining security and performance.