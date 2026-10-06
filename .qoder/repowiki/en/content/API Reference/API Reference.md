# API Reference

<cite>
**Referenced Files in This Document**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/smash-lists/[list]/stats/route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/dashboard/drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [src/app/api/contact-report/route.ts](file://src/app/api/contact-report/route.ts)
- [src/app/api/migrate-images-v2/route.ts](file://src/app/api/migrate-images-v2/route.ts)
- [src/app/api/events/route.ts](file://src/app/api/events/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/analytics/events.ts](file://src/lib/analytics/events.ts)
- [src/lib/analytics/tracker.ts](file://src/lib/analytics/tracker.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/analytics.ts](file://src/db/repositories/analytics.ts)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive documentation for the new `/api/events` endpoint for authenticated analytics event ingestion
- Updated project structure diagram to include the events endpoint
- Added detailed specifications for analytics event validation, authentication, and data storage
- Included client-side tracker integration details and batch processing capabilities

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
This document provides a comprehensive API reference for the Smash or Pass application. It covers all RESTful endpoints exposed under the Next.js App Router's /api routes, including user management, list management, reviews and voting, file uploads, moderation, dashboard analytics, static asset serving, utility endpoints, and **newly added analytics event ingestion**. For each endpoint, you will find HTTP methods, URL patterns, request/response schemas, authentication requirements, error formats, and example calls.

Authentication is primarily handled via Firebase ID tokens. Endpoints that require an authenticated user expect a valid Authorization header with a Bearer token. Some endpoints may allow anonymous access or guest sessions; these are explicitly noted per endpoint.

## Project Structure
The API surface is organized by feature into route handlers under src/app/api. Each directory corresponds to a resource or domain (users, smash-lists, reviews, upload, moderation, dashboard, static assets, and **analytics events**). Route parameters are defined using Next.js dynamic segments (e.g., [uid], [list], [id]).

```mermaid
graph TB
subgraph "API Routes"
users["/api/users"]
uid["/api/users/[uid]"]
avatar["/api/users/[uid]/avatar"]
mergeGuest["/api/users/merge-guest"]
lists["/api/smash-lists"]
listItem["/api/smash-lists/[list]"]
stats["/api/smash-lists/[list]/stats"]
reviews["/api/reviews"]
reviewItem["/api/reviews/[id]"]
cards["/api/reviews/[id]/cards"]
vote["/api/reviews/vote"]
upload["/api/upload"]
modCard["/api/moderation/check-card"]
modList["/api/moderation/check-list"]
staticImages["/api/static/images/[filename]"]
staticSmash["/api/static/smash/[list]/[file]"]
dashboard["/api/dashboard"]
drilldown["/api/dashboard/drilldown"]
contactReport["/api/contact-report"]
migrateImages["/api/migrate-images-v2"]
events["/api/events"]
end
users --> uid
uid --> avatar
users --> mergeGuest
lists --> listItem
listItem --> stats
reviews --> reviewItem
reviewItem --> cards
reviews --> vote
upload
modCard
modList
staticImages
staticSmash
dashboard --> drilldown
contactReport
migrateImages
events
```

**Diagram sources**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/smash-lists/[list]/stats/route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/dashboard/drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [src/app/api/contact-report/route.ts](file://src/app/api/contact-report/route.ts)
- [src/app/api/migrate-images-v2/route.ts](file://src/app/api/migrate-images-v2/route.ts)
- [src/app/api/events/route.ts](file://src/app/api/events/route.ts)

**Section sources**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/dashboard/drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [src/app/api/contact-report/route.ts](file://src/app/api/contact-report/route.ts)
- [src/app/api/migrate-images-v2/route.ts](file://src/app/api/migrate-images-v2/route.ts)
- [src/app/api/events/route.ts](file://src/app/api/events/route.ts)

## Core Components
- Authentication: Firebase Admin SDK validates ID tokens passed in the Authorization header. See auth utilities for token verification and session handling.
- Storage: Image uploads are processed and stored via Cloudflare R2 through dedicated storage helpers.
- Database: Drizzle ORM schema defines entities for users, lists, reviews, and related data, **including comprehensive analytics tables for event tracking**.
- Analytics: Centralized event tracking system with client-side tracker and server-side ingestion pipeline.

Key implementation references:
- Token validation and auth context: [src/lib/auth.ts](file://src/lib/auth.ts), [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- Upload processing and storage: [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts), [src/lib/r2.ts](file://src/lib/r2.ts)
- Data models: [src/db/schema.ts](file://src/db/schema.ts)
- Analytics system: [src/lib/analytics/events.ts](file://src/lib/analytics/events.ts), [src/lib/analytics/tracker.ts](file://src/lib/analytics/tracker.ts), [src/db/repositories/analytics.ts](file://src/db/repositories/analytics.ts)

**Section sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/lib/analytics/events.ts](file://src/lib/analytics/events.ts)
- [src/lib/analytics/tracker.ts](file://src/lib/analytics/tracker.ts)
- [src/db/repositories/analytics.ts](file://src/db/repositories/analytics.ts)

## Architecture Overview
The API follows a standard Next.js App Router pattern where each route handler processes HTTP requests, enforces authentication, validates inputs, interacts with storage and database layers, and returns JSON responses. **The analytics system includes a sophisticated client-server architecture with batched event ingestion and comprehensive input validation.**

```mermaid
sequenceDiagram
participant Client as "Client"
participant Tracker as "Analytics Tracker"
participant Route as "Next.js Route Handler"
participant Auth as "Auth Validator"
participant DB as "Database Layer"
participant Store as "Storage (R2)"
Client->>Tracker : trackEvent()
Tracker->>Route : POST /api/events (batched)
Route->>Auth : Verify Firebase ID token
Auth-->>Route : User identity or error
alt Authorized
Route->>DB : Dictionary encoding & insert
DB-->>Route : Success
opt File operations
Route->>Store : Upload/Download media
Store-->>Route : URLs or metadata
end
Route-->>Client : 204 No Content
else Unauthorized
Route-->>Client : 204 No Content (silent drop)
end
```

**Diagram sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/app/api/events/route.ts](file://src/app/api/events/route.ts)
- [src/lib/analytics/tracker.ts](file://src/lib/analytics/tracker.ts)

## Detailed Component Analysis

### Users API
Endpoints:
- POST /api/users
- GET /api/users
- GET /api/users/[uid]
- PATCH /api/users/[uid]
- DELETE /api/users/[uid]
- PUT /api/users/[uid]/avatar
- POST /api/users/merge-guest

Authentication:
- Most endpoints require a valid Firebase ID token in Authorization: Bearer <token>.
- Merge guest may accept anonymous context depending on implementation.

Request/Response Schemas:
- Create user: body includes profile fields such as display name, email, and optional preferences.
- Update user: partial profile update fields.
- Avatar upload: multipart/form-data with image file; response includes public URL and metadata.
- Merge guest: merges temporary guest state into authenticated account; payload includes guest identifiers and data to merge.

Error Responses:
- 400 Bad Request: invalid input or missing required fields.
- 401 Unauthorized: missing or invalid token.
- 403 Forbidden: insufficient permissions.
- 409 Conflict: duplicate email or conflicting state.
- 500 Internal Server Error: unexpected failures.

Example Calls:
- Create user:
  - Method: POST
  - Headers: Authorization: Bearer <token>, Content-Type: application/json
  - Body: { "displayName": "...", "email": "...", "preferences": {} }
  - Response: { "id": "...", "displayName": "...", "email": "...", "createdAt": "..." }
- Upload avatar:
  - Method: PUT
  - Headers: Authorization: Bearer <token>, Content-Type: multipart/form-data
  - Body: file field named "avatar"
  - Response: { "url": "...", "width": 120, "height": 120 }

Security Considerations:
- Enforce email uniqueness and validate format.
- Limit avatar size and allowed MIME types.
- Sanitize profile fields to prevent injection.

Rate Limiting:
- Apply per-user rate limits for write operations (create/update/delete) and uploads.

Backward Compatibility:
- Maintain deprecation headers for any changed fields; prefer additive changes.

**Section sources**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

### Smash Lists API
Endpoints:
- GET /api/smash-lists
- POST /api/smash-lists
- GET /api/smash-lists/[list]
- PATCH /api/smash-lists/[list]
- DELETE /api/smash-lists/[list]
- GET /api/smash-lists/[list]/stats

Authentication:
- List creation and updates require authorization.
- Read-only endpoints may be public depending on list visibility settings.

Request/Response Schemas:
- Create list: title, description, visibility, thumbnail URL, and initial items.
- Update list: partial fields.
- Stats: aggregated metrics like total views, votes, and engagement over time.

Error Responses:
- 400 Bad Request: invalid list data.
- 401/403: unauthorized or forbidden.
- 404 Not Found: list does not exist.
- 409 Conflict: duplicate slug or ownership conflict.
- 500 Internal Server Error.

Example Calls:
- Create list:
  - Method: POST
  - Headers: Authorization: Bearer <token>, Content-Type: application/json
  - Body: { "title": "...", "description": "...", "visibility": "public", "thumbnailUrl": "..." }
  - Response: { "id": "...", "slug": "...", "ownerId": "...", "createdAt": "..." }
- Get stats:
  - Method: GET
  - Path: /api/smash-lists/{list}/stats
  - Response: { "totalViews": 1234, "totalVotes": 567, "smashRate": 0.45 }

Security Considerations:
- Validate ownership for mutations.
- Enforce visibility rules for read access.

Rate Limiting:
- Throttle list creation and bulk updates.

**Section sources**
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/smash-lists/[list]/stats/route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)

### Reviews and Voting API
Endpoints:
- GET /api/reviews
- POST /api/reviews
- GET /api/reviews/[id]
- PATCH /api/reviews/[id]
- DELETE /api/reviews/[id]
- GET /api/reviews/[id]/cards
- POST /api/reviews/vote

Authentication:
- Review creation and modifications require authorization.
- Voting typically requires an authenticated user to prevent spam.

Request/Response Schemas:
- Create review: associated list id, reviewer info, content, and optional tags.
- Cards: paginated list of cards within a review; supports sorting and filtering.
- Vote: card id, action (smash/pass), timestamp, and voter id.

Error Responses:
- 400 Bad Request: invalid review or vote payload.
- 401/403: unauthorized or forbidden.
- 404 Not Found: review or card not found.
- 409 Conflict: duplicate vote or ownership conflict.
- 500 Internal Server Error.

Example Calls:
- Submit vote:
  - Method: POST
  - Headers: Authorization: Bearer <token>, Content-Type: application/json
  - Body: { "reviewId": "...", "cardId": "...", "action": "smash" }
  - Response: { "voteId": "...", "timestamp": "..." }

Security Considerations:
- Prevent double voting per user per card.
- Validate ownership and permissions.

Rate Limiting:
- Enforce per-user vote rate limits.

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)

### Upload API
Endpoint:
- POST /api/upload

Authentication:
- Requires a valid Firebase ID token.

Request/Response Schemas:
- Multipart form with file field(s); supported types include images and videos.
- Response includes uploaded file URLs, sizes, and metadata.

Error Responses:
- 400 Bad Request: unsupported type or oversized file.
- 401/403: unauthorized.
- 500 Internal Server Error: storage failure.

Example Call:
- Upload image:
  - Method: POST
  - Headers: Authorization: Bearer <token>, Content-Type: multipart/form-data
  - Body: file field named "file"
  - Response: { "url": "...", "size": 12345, "mimeType": "image/jpeg" }

Security Considerations:
- Validate MIME types and file sizes.
- Sanitize filenames and store securely.

Rate Limiting:
- Limit concurrent uploads and bytes per user per minute.

**Section sources**
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)

### Moderation API
Endpoints:
- POST /api/moderation/check-card
- POST /api/moderation/check-list

Authentication:
- Requires administrative privileges or moderator role; validated via Firebase custom claims or server-side checks.

Request/Response Schemas:
- Check card: payload includes card content and metadata; response includes moderation status and flags.
- Check list: payload includes list details; response includes moderation decision and reasons.

Error Responses:
- 400 Bad Request: invalid payload.
- 401/403: unauthorized or insufficient role.
- 500 Internal Server Error.

Example Call:
- Check card:
  - Method: POST
  - Headers: Authorization: Bearer <admin-token>, Content-Type: application/json
  - Body: { "content": "...", "metadata": {} }
  - Response: { "status": "approved", "flags": [] }

Security Considerations:
- Restrict access to moderators/admins.
- Log moderation actions for auditability.

**Section sources**
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)

### Static Assets API
Endpoints:
- GET /api/static/images/[filename]
- GET /api/static/smash/[list]/[file]

Authentication:
- Public read access; may enforce referer or CORS policies.

Request/Response Schemas:
- Returns binary content with appropriate Content-Type and caching headers.

Error Responses:
- 404 Not Found: asset missing.
- 403 Forbidden: restricted access based on policy.

Example Call:
- Fetch image:
  - Method: GET
  - Path: /api/static/images/{filename}
  - Response: Binary image data

Security Considerations:
- Validate filename to prevent path traversal.
- Enforce CORS and referer restrictions if needed.

**Section sources**
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)

### Dashboard and Analytics API
Endpoints:
- GET /api/dashboard
- GET /api/dashboard/drilldown

Authentication:
- Requires admin or owner role; validated via Firebase token claims.

Request/Response Schemas:
- Dashboard: aggregated metrics across lists and reviews.
- Drilldown: detailed breakdown by date range, category, or user segment.

Error Responses:
- 401/403: unauthorized.
- 400 Bad Request: invalid query parameters.
- 500 Internal Server Error.

Example Call:
- Dashboard metrics:
  - Method: GET
  - Headers: Authorization: Bearer <admin-token>
  - Query: ?from=2024-01-01&to=2024-12-31
  - Response: { "totalUsers": 1234, "activeLists": 56, "avgEngagement": 0.78 }

Security Considerations:
- Ensure role-based access control.
- Paginate large datasets.

**Section sources**
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/dashboard/drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)

### Contact Report API
Endpoint:
- POST /api/contact-report

Authentication:
- May be public or require minimal validation; consider CAPTCHA for abuse prevention.

Request/Response Schemas:
- Body includes reporter info, subject, message, and attachments if supported.
- Response acknowledges receipt and provides ticket id.

Error Responses:
- 400 Bad Request: missing required fields.
- 429 Too Many Requests: rate limited.
- 500 Internal Server Error.

Example Call:
- Submit report:
  - Method: POST
  - Headers: Content-Type: application/json
  - Body: { "name": "...", "email": "...", "subject": "...", "message": "..." }
  - Response: { "ticketId": "...", "status": "received" }

Security Considerations:
- Validate and sanitize inputs.
- Rate limit submissions.

**Section sources**
- [src/app/api/contact-report/route.ts](file://src/app/api/contact-report/route.ts)

### Migration Utility API
Endpoint:
- POST /api/migrate-images-v2

Authentication:
- Requires administrative privileges.

Purpose:
- Migrates existing image references to new storage paths or formats.

Request/Response Schemas:
- Body includes migration options (dry-run vs apply).
- Response includes progress and summary.

Error Responses:
- 401/403: unauthorized.
- 400 Bad Request: invalid options.
- 500 Internal Server Error.

Example Call:
- Dry run migration:
  - Method: POST
  - Headers: Authorization: Bearer <admin-token>, Content-Type: application/json
  - Body: { "mode": "dry-run" }
  - Response: { "status": "completed", "summary": { "processed": 123, "errors": 0 } }

Security Considerations:
- Restrict to admins.
- Log all migration actions.

**Section sources**
- [src/app/api/migrate-images-v2/route.ts](file://src/app/api/migrate-images-v2/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)

### Analytics Events API
**New Endpoint**
- POST /api/events

Authentication:
- Requires a valid Firebase ID token in Authorization: Bearer <token>.
- Anonymous/guest users are supported through Firebase authentication.

Request Schema:
- Content-Type: application/json
- Body structure:
  ```json
  {
    "sessionId": "uuid-string",
    "events": [
      {
        "name": "page_view",
        "route": "/home",
        "value": 123,
        "refId": "uuid-string",
        "meta": 1,
        "isMobile": true,
        "props": {"key": "value"}
      }
    ]
  }
  ```

Validation Rules:
- `sessionId`: Required UUID string, validated against UUID pattern
- `events`: Array of event objects, max 100 events per batch
- Event names: Must be from predefined whitelist (page_view, nav.*, deck.*, home.*, etc.)
- Route: Normalized path, max 200 characters
- Value: Numeric value only, must be finite
- refId: Optional UUID string for entity references
- meta: Integer bitmask for categorical data
- isMobile: Boolean flag
- props: JSON object, max 2KB when serialized

Response:
- Status: 204 No Content (success)
- Status: 204 No Content (silently dropped events due to auth/validation failures)
- No error responses returned to client (failures are logged server-side)

Example Call:
- Track page view:
  - Method: POST
  - Headers: Authorization: Bearer <token>, Content-Type: application/json
  - Body: { "sessionId": "uuid", "events": [{"name": "page_view", "route": "/home"}] }
  - Response: 204 No Content

Security Considerations:
- Comprehensive input validation prevents injection attacks
- Event name whitelist prevents arbitrary event creation
- Batch size limits prevent abuse
- Silent failure mode ensures analytics never breaks client functionality
- Firebase authentication ensures user attribution

Rate Limiting:
- Batch size capped at 100 events per request
- Individual field size limits enforced
- Best-effort collection with graceful degradation

**Updated** Added comprehensive analytics event ingestion endpoint with robust validation and Firebase authentication

**Section sources**
- [src/app/api/events/route.ts](file://src/app/api/events/route.ts)
- [src/lib/analytics/events.ts](file://src/lib/analytics/events.ts)
- [src/db/repositories/analytics.ts](file://src/db/repositories/analytics.ts)
- [src/lib/analytics/tracker.ts](file://src/lib/analytics/tracker.ts)

## Dependency Analysis
The API depends on:
- Authentication via Firebase Admin SDK for token verification.
- Storage via Cloudflare R2 for media handling.
- Database via Drizzle ORM for persistent data, **including specialized analytics tables for high-volume event tracking**.
- **Centralized analytics system with client-side tracker and server-side ingestion pipeline.**

```mermaid
graph TB
Auth["Auth Validator<br/>Firebase Admin"]
DB["Database<br/>Drizzle ORM"]
Store["Storage<br/>Cloudflare R2"]
Analytics["Analytics System<br/>Event Tracking"]
Routes["API Routes"]
Routes --> Auth
Routes --> DB
Routes --> Store
Routes --> Analytics
Analytics --> DB
```

**Diagram sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/lib/analytics/events.ts](file://src/lib/analytics/events.ts)
- [src/lib/analytics/tracker.ts](file://src/lib/analytics/tracker.ts)
- [src/db/repositories/analytics.ts](file://src/db/repositories/analytics.ts)

**Section sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/lib/analytics/events.ts](file://src/lib/analytics/events.ts)
- [src/lib/analytics/tracker.ts](file://src/lib/analytics/tracker.ts)
- [src/db/repositories/analytics.ts](file://src/db/repositories/analytics.ts)

## Performance Considerations
- Use pagination for large collections (reviews, cards).
- Cache frequently accessed static assets and dashboard metrics.
- Implement efficient queries and indexes in the database layer.
- Stream large file uploads/downloads when possible.
- Apply rate limiting to protect against abuse and ensure fair usage.
- **Analytics system optimized for high-volume event ingestion with dictionary encoding, batch processing, and append-only storage design.**
- **Client-side batching reduces network overhead and improves reliability.**

## Troubleshooting Guide
Common issues and resolutions:
- 401 Unauthorized: verify Firebase ID token validity and expiration; ensure Authorization header is present.
- 403 Forbidden: check user roles and permissions; confirm ownership for resource mutations.
- 400 Bad Request: validate request payloads; ensure required fields and constraints are met.
- 404 Not Found: verify resource IDs and slugs; ensure correct routing parameters.
- 409 Conflict: handle duplicates (emails, votes) and resolve conflicts before retry.
- 429 Too Many Requests: implement exponential backoff and respect rate limits.
- 500 Internal Server Error: inspect server logs; check database connectivity and storage service health.
- **Analytics events silently dropped**: Check event name whitelist, route normalization, and input validation rules.

Debugging tips:
- Enable verbose logging for failed requests.
- Validate tokens using Firebase Admin SDK locally.
- Test upload flows with small files first.
- Use dry-run modes for migrations and destructive operations.
- **Monitor analytics ingestion errors in server logs without affecting client functionality.**

**Section sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/app/api/events/route.ts](file://src/app/api/events/route.ts)

## Conclusion
The Smash or Pass API provides a robust set of endpoints for user management, list operations, reviews and voting, file uploads, moderation, analytics, utilities, and **comprehensive analytics event ingestion**. Authentication is enforced via Firebase ID tokens, and security best practices should be applied across all endpoints. The **new analytics system enables sophisticated user behavior tracking with enterprise-grade validation and performance optimization**. Follow the provided schemas, error formats, and examples to integrate effectively. Adopt rate limiting, caching, and pagination to optimize performance and reliability.

## Appendices

### Authentication Flow
```mermaid
sequenceDiagram
participant Client as "Client"
participant Auth as "Firebase Admin"
participant Route as "Route Handler"
Client->>Route : Request with Authorization : Bearer <token>
Route->>Auth : Verify ID token
Auth-->>Route : Decoded user claims
alt Valid token
Route-->>Client : Success response
else Invalid token
Route-->>Client : 401 Unauthorized
end
```

**Diagram sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

### Analytics Event Ingestion Flow
```mermaid
sequenceDiagram
participant Client as "Client App"
participant Tracker as "Analytics Tracker"
participant API as "/api/events"
participant DB as "Analytics DB"
Client->>Tracker : trackEvent(name, payload)
Tracker->>Tracker : Queue event + auto-enrich
Note right of Tracker : Batch events (max 50)
Tracker->>API : POST /api/events (batched)
API->>API : Validate & sanitize events
API->>DB : Dictionary encode & insert
DB-->>API : Success
API-->>Tracker : 204 No Content
Tracker-->>Client : Fire-and-forget success
```

**Diagram sources**
- [src/lib/analytics/tracker.ts](file://src/lib/analytics/tracker.ts)
- [src/app/api/events/route.ts](file://src/app/api/events/route.ts)
- [src/db/repositories/analytics.ts](file://src/db/repositories/analytics.ts)

### Error Response Format
All endpoints return consistent error structures:
- status: numeric HTTP status code
- message: human-readable error description
- code: machine-readable error code
- details: additional context (optional)

Example:
- { "status": 400, "message": "Invalid input", "code": "BAD_REQUEST", "details": { "field": "email" } }

### API Versioning and Backward Compatibility
- Prefer additive changes to avoid breaking clients.
- Deprecate endpoints gradually with clear timelines and migration guides.
- Use versioned paths or headers when necessary (e.g., /api/v1/...).
- Provide migration scripts and utilities where applicable.

### Security Considerations
- Enforce HTTPS everywhere.
- Validate and sanitize all inputs.
- Apply least privilege principles for roles and claims.
- Monitor and log suspicious activity.
- Securely manage secrets and credentials.
- **Analytics system implements defense-in-depth with input validation, event whitelisting, and silent failure modes.**