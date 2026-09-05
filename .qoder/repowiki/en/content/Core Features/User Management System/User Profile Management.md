# User Profile Management

<cite>
**Referenced Files in This Document**
- [schema.ts](file://src/db/schema.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [index.ts](file://src/db/index.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [validators.ts](file://src/lib/validators.ts)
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

## Introduction
This document explains how user profiles are created, edited, and persisted using a repository pattern backed by Drizzle ORM. It covers the user data schema, validation rules, database operations, API endpoints for CRUD, integration with the EditProfileModal component, security and privacy considerations, and performance optimization techniques. The goal is to provide both technical depth and accessible guidance for implementing robust profile management.

## Project Structure
User profile functionality spans several layers:
- Database layer: Drizzle schema definitions and migrations
- Repository layer: Data access functions encapsulating queries and mutations
- API routes: Next.js App Router handlers for HTTP endpoints
- Frontend components: EditProfileModal for editing and updating profiles
- Authentication utilities: Auth context and helpers for identity and secure requests

```mermaid
graph TB
subgraph "Frontend"
EPM["EditProfileModal.tsx"]
AC["AuthContext.tsx"]
end
subgraph "API Routes (Next.js)"
UGET["/api/users/:uid"]
UPUT["/api/users/:uid"]
UPOST["/api/users"]
UA["/api/users/:uid/avatar"]
UM["/api/users/merge-guest"]
end
subgraph "Repository Layer"
UR["users.ts"]
end
subgraph "Database Layer"
SCHEMA["schema.ts"]
DBIDX["db/index.ts"]
end
EPM --> UGET
EPM --> UPUT
EPM --> UA
AC --> UGET
AC --> UPUT
AC --> UPOST
AC --> UA
AC --> UM
UGET --> UR
UPUT --> UR
UPOST --> UR
UA --> UR
UM --> UR
UR --> DBIDX
UR --> SCHEMA
```

**Diagram sources**
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [index.ts](file://src/db/index.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

## Core Components
- Database schema defines the users table and related fields used by Drizzle ORM.
- Repository functions encapsulate all database interactions for users (create, read, update, delete, avatar handling).
- API routes expose RESTful endpoints for profile CRUD and avatar upload, enforcing authentication and input validation.
- EditProfileModal provides the UI for viewing and editing profile data, calling API endpoints via authenticated fetch calls.
- Auth utilities ensure requests carry valid credentials and that server-side checks validate ownership and permissions.

Key responsibilities:
- Schema: Define columns, constraints, and relationships for user profiles.
- Repository: Implement typed queries and mutations; centralize error handling and transaction boundaries if needed.
- API: Validate payloads, enforce authorization, delegate to repository, return standardized responses.
- UI: Collect user input, perform client-side validation, show feedback, and trigger updates.

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [index.ts](file://src/db/index.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/rote.ts)
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

## Architecture Overview
The system follows a layered architecture:
- Client layer (EditProfileModal) interacts with API routes through authenticated fetch calls.
- API routes handle HTTP concerns: parsing, validation, authorization, and response formatting.
- Repository layer abstracts database operations using Drizzle ORM against the defined schema.
- Database layer persists user data with Drizzle-managed migrations.

```mermaid
sequenceDiagram
participant UI as "EditProfileModal"
participant API as "Users API Route"
participant Repo as "Users Repository"
participant DB as "Drizzle ORM"
participant Schema as "Schema Definition"
UI->>API : "PATCH /api/users/ : uid"
API->>API : "Validate request body"
API->>API : "Verify auth and ownership"
API->>Repo : "updateProfile(uid, data)"
Repo->>DB : "Execute update query"
DB-->>Repo : "Affected rows / result"
Repo-->>API : "Updated user object"
API-->>UI : "Success response"
```

**Diagram sources**
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

## Detailed Component Analysis

### User Data Schema and Persistence
- The users table schema defines core profile fields such as identifiers, display name, email, avatar URL, timestamps, and any additional metadata required for profiles.
- Drizzle ORM enforces types at compile time and generates SQL from schema definitions. Migrations under drizzle/ track schema evolution.
- The database index file exports the connection instance used by repositories.

Best practices:
- Use non-null constraints where appropriate to maintain data integrity.
- Add indexes on frequently queried fields (e.g., uid, email) to optimize lookups.
- Keep sensitive fields minimal; avoid storing secrets in plain text.

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

### Repository Pattern for Users
- The users repository encapsulates all database operations for user profiles: create, read by ID, update partial fields, and manage avatar URLs.
- Functions should accept typed inputs derived from the schema and return normalized results.
- Error handling should translate database errors into consistent messages or codes for API consumers.

Typical operations:
- getProfile(uid): Retrieve a single user profile by unique identifier.
- updateProfile(uid, data): Partially update profile fields with validation.
- createProfile(data): Create a new user profile record.
- setAvatarUrl(uid, url): Update only the avatar field.

**Section sources**
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

### API Endpoints for Profile CRUD
Endpoints exposed under /api/users:
- POST /api/users: Create a new user profile. Validates payload, ensures uniqueness constraints, returns created profile.
- GET /api/users/:uid: Retrieve a specific user profile. Enforces authorization; may restrict sensitive fields based on caller role.
- PATCH /api/users/:uid: Update profile fields. Validates allowed fields, enforces ownership, returns updated profile.
- DELETE /api/users/:uid: Delete a user profile. Requires strong authorization and possibly soft-delete semantics.
- POST /api/users/:uid/avatar: Upload or replace avatar image. Validates file type/size, stores securely, updates avatar URL.
- POST /api/users/merge-guest: Merge guest session data into an authenticated profile. Validates ownership and merges safely.

Validation and error handling:
- Input validation occurs at the route layer before repository calls.
- Return standardized error responses with status codes and messages.
- Enforce rate limiting and size limits for uploads.

**Section sources**
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)

### EditProfileModal Integration
- The modal collects user edits (e.g., display name, bio, avatar) and triggers API calls to update the profile.
- Client-side validation mirrors server-side rules to improve UX.
- On success, the modal refreshes local state and optionally notifies the user.

Integration points:
- Uses authenticated fetch helpers to attach tokens and handle errors.
- Calls PATCH endpoint for profile updates and avatar upload endpoint for images.
- Displays loading states, success messages, and error alerts.

**Section sources**
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

### Authentication and Authorization
- Auth context provides current user identity and token management.
- API routes verify tokens and ensure callers can only modify their own profiles unless they have elevated privileges.
- Identity utilities help map external IDs to internal user records and support merging guest sessions.

Security measures:
- Validate ownership before allowing updates.
- Reject unauthorized requests with clear error codes.
- Avoid leaking sensitive fields in responses unless explicitly requested and authorized.

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)

### Validation Rules
- Server-side validation enforces field formats, lengths, and constraints (e.g., email format, name length, avatar size/type).
- Client-side validation improves responsiveness but must not be relied upon for security.
- Centralized validators ensure consistency across API routes and UI.

Common rules:
- Display name: non-empty, max length, allowed characters.
- Email: valid format, unique constraint.
- Avatar: supported MIME types, maximum size, safe storage path.

**Section sources**
- [validators.ts](file://src/lib/validators.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

## Dependency Analysis
The following diagram shows how components depend on each other within the user profile feature:

```mermaid
graph LR
EPM["EditProfileModal.tsx"] --> AF["authFetch.ts"]
EPM --> AC["AuthContext.tsx"]
AF --> UGET["/api/users/:uid"]
AF --> UPUT["/api/users/:uid"]
AF --> UA["/api/users/:uid/avatar"]
UGET --> UR["users.ts"]
UPUT --> UR
UA --> UR
UR --> DBI["db/index.ts"]
UR --> SCH["schema.ts"]
```

**Diagram sources**
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [index.ts](file://src/db/index.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [index.ts](file://src/db/index.ts)
- [schema.ts](file://src/db/schema.ts)

## Performance Considerations
- Indexing: Add indexes on uid and email to speed up lookups and uniqueness checks.
- Selective fields: Only select necessary fields in queries to reduce payload sizes.
- Caching: Cache frequent reads (e.g., public profile info) with short TTLs where appropriate.
- Batch operations: When updating multiple fields, use a single update query to minimize round trips.
- Image handling: Resize and compress avatars server-side; store optimized versions and cache CDN URLs.
- Connection pooling: Ensure Drizzle database connections are pooled and reused efficiently.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Unauthorized or forbidden responses: Verify token validity and ownership checks in API routes.
- Validation errors: Check client and server validators for mismatches; ensure required fields are present.
- Avatar upload failures: Confirm file size/type limits and storage permissions; inspect error logs for upload service failures.
- Duplicate key errors: Ensure email uniqueness constraints are enforced and handled gracefully.
- Slow queries: Review indexes and query selection; add profiling to identify bottlenecks.

Operational tips:
- Log detailed error contexts without exposing sensitive data.
- Use structured logging for API requests and database operations.
- Monitor error rates and latency metrics for user profile endpoints.

**Section sources**
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [users.ts](file://src/db/repositories/users.ts)

## Conclusion
User profile management in this codebase leverages a clean separation of concerns: schema-driven persistence with Drizzle ORM, a repository layer for data access, robust API routes for HTTP interactions, and a responsive UI component for editing. By enforcing validation, authorization, and performance best practices, the system ensures secure, efficient, and maintainable profile operations. Integrating EditProfileModal with authenticated fetch calls completes the end-to-end workflow, enabling seamless creation, retrieval, and updates of user profiles.

[No sources needed since this section summarizes without analyzing specific files]