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
- [deviceMotion.ts](file://src/lib/deviceMotion.ts)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [useMotionPermission.ts](file://src/hooks/useMotionPermission.ts)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive documentation for the new `motionEnabled` preference field throughout the user profile system
- Updated database schema section to include device motion feature control
- Enhanced API endpoints documentation with motionEnabled field support
- Expanded AuthContext documentation to cover motion permission management
- Added integration examples for device motion feature control
- Updated repository pattern documentation to include motionEnabled field handling

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Device Motion Feature Integration](#device-motion-feature-integration)
7. [Dependency Analysis](#dependency-analysis)
8. [Performance Considerations](#performance-considerations)
9. [Troubleshooting Guide](#troubleshooting-guide)
10. [Conclusion](#conclusion)

## Introduction
This document explains how user profiles are created, edited, and persisted using a repository pattern backed by Drizzle ORM. It covers the user data schema, validation rules, database operations, API endpoints for CRUD, integration with the EditProfileModal component, security and privacy considerations, and performance optimization techniques. The system now includes enhanced device motion feature control through the `motionEnabled` preference field, allowing users to enable or disable device tilt functionality for improved accessibility and performance.

## Project Structure
User profile functionality spans several layers:
- Database layer: Drizzle schema definitions and migrations including device motion preferences
- Repository layer: Data access functions encapsulating queries and mutations for all user preferences
- API routes: Next.js App Router handlers for HTTP endpoints supporting motion-enabled updates
- Frontend components: EditProfileModal for editing and updating profiles, plus motion control components
- Authentication utilities: Auth context and helpers for identity and secure requests with motion state management

```mermaid
graph TB
subgraph "Frontend"
EPM["EditProfileModal.tsx"]
AC["AuthContext.tsx"]
TC["TopNav.tsx"]
SC["SwipeCard.tsx"]
MP["useMotionPermission.ts"]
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
DM["deviceMotion.ts"]
end
EPM --> UGET
EPM --> UPUT
EPM --> UA
AC --> UGET
AC --> UPUT
AC --> UPOST
AC --> UA
AC --> UM
TC --> AC
SC --> AC
MP --> DM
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
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useMotionPermission.ts](file://src/hooks/useMotionPermission.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [deviceMotion.ts](file://src/lib/deviceMotion.ts)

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
- Database schema defines the users table with core profile fields and device motion preferences including `motionEnabled`, `soundsEnabled`, and `emojisEnabled`.
- Repository functions encapsulate all database interactions for users (create, read, update, delete, avatar handling) with support for motion preferences.
- API routes expose RESTful endpoints for profile CRUD and avatar upload, enforcing authentication and input validation including motion preference updates.
- EditProfileModal provides the UI for viewing and editing profile data, calling API endpoints via authenticated fetch calls.
- Auth utilities ensure requests carry valid credentials and that server-side checks validate ownership and permissions, with integrated motion state management.

Key responsibilities:
- Schema: Define columns, constraints, and relationships for user profiles including device motion preferences.
- Repository: Implement typed queries and mutations; centralize error handling and transaction boundaries if needed.
- API: Validate payloads, enforce authorization, delegate to repository, return standardized responses.
- UI: Collect user input, perform client-side validation, show feedback, and trigger updates including motion preference toggles.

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

## Architecture Overview
The system follows a layered architecture with integrated device motion feature control:
- Client layer (EditProfileModal, TopNav, SwipeCard) interacts with API routes through authenticated fetch calls.
- API routes handle HTTP concerns: parsing, validation, authorization, and response formatting.
- Repository layer abstracts database operations using Drizzle ORM against the defined schema.
- Database layer persists user data with Drizzle-managed migrations including motion preferences.
- Device motion layer manages browser permissions and session state for device orientation features.

```mermaid
sequenceDiagram
participant UI as "EditProfileModal"
participant TC as "TopNav"
participant API as "Users API Route"
participant Repo as "Users Repository"
participant DB as "Drizzle ORM"
participant Schema as "Schema Definition"
participant DM as "Device Motion"
UI->>API : "PATCH /api/users (motionEnabled)"
TC->>API : "PUT /api/users (motionEnabled toggle)"
API->>API : "Validate request body"
API->>API : "Verify auth and ownership"
API->>Repo : "updateProfile(uid, {motionEnabled})"
Repo->>DB : "Execute update query"
DB-->>Repo : "Affected rows / result"
Repo-->>API : "Updated user object"
API-->>UI : "Success response"
API-->>TC : "Success response"
Note over DM : Session-based motion permission management
```

**Diagram sources**
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [route.ts](file://src/app/api/users/route.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [deviceMotion.ts](file://src/lib/deviceMotion.ts)

## Detailed Component Analysis

### User Data Schema and Persistence
- The users table schema defines core profile fields such as identifiers, display name, email, avatar URL, timestamps, and user preferences including `motionEnabled`, `soundsEnabled`, and `emojisEnabled`.
- Drizzle ORM enforces types at compile time and generates SQL from schema definitions. Migrations under drizzle/ track schema evolution including the addition of the `motion_enabled` column.
- The database index file exports the connection instance used by repositories.

**Updated** Added device motion preference field (`motionEnabled`) with default value of `true` and NOT NULL constraint for consistent behavior across all users.

Best practices:
- Use non-null constraints where appropriate to maintain data integrity.
- Add indexes on frequently queried fields (e.g., uid, email) to optimize lookups.
- Keep sensitive fields minimal; avoid storing secrets in plain text.
- Default boolean preferences to sensible values to ensure consistent UX.

**Section sources**
- [schema.ts:11-23](file://src/db/schema.ts#L11-L23)
- [index.ts](file://src/db/index.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [0009_modern_true_believers.sql:1](file://drizzle/0009_modern_true_believers.sql#L1)

### Repository Pattern for Users
- The users repository encapsulates all database operations for user profiles: create, read by ID, update partial fields, and manage avatar URLs and preferences.
- Functions should accept typed inputs derived from the schema and return normalized results.
- Error handling should translate database errors into consistent messages or codes for API consumers.

**Updated** Enhanced upsertUser function to include `motionEnabled` field in conflict resolution, ensuring preference persistence during user creation or updates.

Typical operations:
- getProfile(uid): Retrieve a single user profile by unique identifier.
- updateProfile(uid, data): Partially update profile fields with validation including motion preferences.
- createProfile(data): Create a new user profile record with default preferences.
- setAvatarUrl(uid, url): Update only the avatar field.

**Section sources**
- [users.ts:18-36](file://src/db/repositories/users.ts#L18-L36)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

### API Endpoints for Profile CRUD
Endpoints exposed under /api/users:
- POST /api/users: Create a new user profile. Validates payload, ensures uniqueness constraints, returns created profile with default preferences.
- GET /api/users/:uid: Retrieve a specific user profile. Enforces authorization; may restrict sensitive fields based on caller role.
- PATCH /api/users/:uid: Update profile fields. Validates allowed fields, enforces ownership, returns updated profile including motion preferences.
- DELETE /api/users/:uid: Delete a user profile. Requires strong authorization and possibly soft-delete semantics.
- POST /api/users/:uid/avatar: Upload or replace avatar image. Validates file type/size, stores securely, updates avatar URL.
- POST /api/users/merge-guest: Merge guest session data into an authenticated profile. Validates ownership and merges safely.

**Updated** Enhanced PUT endpoint to support `motionEnabled` field updates alongside existing preferences like `soundsEnabled` and `emojisEnabled`.

Validation and error handling:
- Input validation occurs at the route layer before repository calls.
- Return standardized error responses with status codes and messages.
- Enforce rate limiting and size limits for uploads.
- Validate boolean preference fields to ensure proper data types.

**Section sources**
- [route.ts:41-84](file://src/app/api/users/route.ts#L41-L84)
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

**Note**: While the current EditProfileModal doesn't directly expose motion preference controls, the underlying infrastructure supports it through the AuthContext and API endpoints.

**Section sources**
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

### Authentication and Authorization
- Auth context provides current user identity and token management with integrated motion preference state.
- API routes verify tokens and ensure callers can only modify their own profiles unless they have elevated privileges.
- Identity utilities help map external IDs to internal user records and support merging guest sessions.

**Updated** Enhanced AuthContext with `motionEnabled` state management, including `toggleMotion()` function for real-time preference updates and automatic synchronization with backend.

Security measures:
- Validate ownership before allowing updates.
- Reject unauthorized requests with clear error codes.
- Avoid leaking sensitive fields in responses unless explicitly requested and authorized.
- Handle motion permission state separately from user preferences for better security isolation.

**Section sources**
- [AuthContext.tsx:29-53](file://src/context/AuthContext.tsx#L29-L53)
- [AuthContext.tsx:393-403](file://src/context/AuthContext.tsx#L393-L403)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)

### Validation Rules
- Server-side validation enforces field formats, lengths, and constraints (e.g., email format, name length, avatar size/type).
- Client-side validation improves responsiveness but must not be relied upon for security.
- Centralized validators ensure consistency across API routes and UI.

**Updated** Added validation for boolean preference fields including `motionEnabled`, `soundsEnabled`, and `emojisEnabled` to ensure proper data types and prevent invalid states.

Common rules:
- Display name: non-empty, max length, allowed characters.
- Email: valid format, unique constraint.
- Avatar: supported MIME types, maximum size, safe storage path.
- Boolean preferences: strict type validation for preference toggles.

**Section sources**
- [validators.ts](file://src/lib/validators.ts)
- [route.ts:49-72](file://src/app/api/users/route.ts#L49-L72)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

## Device Motion Feature Integration

### Motion Permission Management
The system implements a sophisticated device motion permission management system that works alongside user preferences:

- **Session-based permissions**: Device orientation permissions are managed per browser session, separate from persistent user preferences.
- **Platform-specific handling**: Different behavior across iOS 13+, Android, and desktop platforms.
- **User preference control**: The `motionEnabled` field allows users to globally enable/disable motion features regardless of browser permissions.

```mermaid
sequenceDiagram
participant UI as "TopNav/SwipeCard"
participant MP as "useMotionPermission"
participant DM as "deviceMotion.ts"
participant AC as "AuthContext"
participant API as "Users API"
UI->>MP : Check motion permission
MP->>DM : isMotionPermitted()
DM-->>MP : Permission state
UI->>AC : toggleMotion()
AC->>API : PUT /api/users (motionEnabled)
API-->>AC : Updated preference
AC-->>UI : New motionEnabled state
```

**Diagram sources**
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useMotionPermission.ts](file://src/hooks/useMotionPermission.ts)
- [deviceMotion.ts](file://src/lib/deviceMotion.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts](file://src/app/api/users/route.ts)

### Integration Points
- **TopNav component**: Provides UI toggle for motion features with visual feedback based on both user preference and browser permission state.
- **SwipeCard component**: Respects motion preferences when determining whether to use device tilt for card interactions.
- **useMotionPermission hook**: Manages session-based device orientation permissions independently from user preferences.
- **deviceMotion utility**: Handles platform-specific permission logic and state management.

**Section sources**
- [deviceMotion.ts:1-116](file://src/lib/deviceMotion.ts#L1-L116)
- [useMotionPermission.ts:1-28](file://src/hooks/useMotionPermission.ts#L1-L28)
- [TopNav.tsx:316-348](file://src/components/TopNav.tsx#L316-L348)
- [SwipeCard.tsx:138-168](file://src/components/SwipeCard.tsx#L138-L168)

### User Preference Flow
When users toggle motion features:
1. Local state updates immediately for responsive UI feedback
2. Background API call persists the preference to the database
3. All components consuming the AuthContext receive the updated state
4. Device motion features respect both user preference and browser permissions

**Section sources**
- [AuthContext.tsx:393-403](file://src/context/AuthContext.tsx#L393-L403)
- [AuthContext.tsx:469](file://src/context/AuthContext.tsx#L469)

## Dependency Analysis
The following diagram shows how components depend on each other within the user profile feature, including motion preference dependencies:

```mermaid
graph LR
EPM["EditProfileModal.tsx"] --> AF["authFetch.ts"]
EPM --> AC["AuthContext.tsx"]
TC["TopNav.tsx"] --> AC
SC["SwipeCard.tsx"] --> AC
MP["useMotionPermission.ts"] --> DM["deviceMotion.ts"]
AF --> UGET["/api/users/:uid"]
AF --> UPUT["/api/users/:uid"]
AF --> UA["/api/users/:uid/avatar"]
UGET --> UR["users.ts"]
UPUT --> UR
UA --> UR
UR --> DBI["db/index.ts"]
UR --> SCH["schema.ts"]
AC --> DM
```

**Diagram sources**
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useMotionPermission.ts](file://src/hooks/useMotionPermission.ts)
- [deviceMotion.ts](file://src/lib/deviceMotion.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [index.ts](file://src/db/index.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useMotionPermission.ts](file://src/hooks/useMotionPermission.ts)
- [deviceMotion.ts](file://src/lib/deviceMotion.ts)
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
- **Motion preference caching**: Store motion preferences in local state to avoid unnecessary API calls for preference toggles.
- **Permission state management**: Use session-scoped permission state to minimize browser API calls and improve responsiveness.

## Troubleshooting Guide
Common issues and resolutions:
- Unauthorized or forbidden responses: Verify token validity and ownership checks in API routes.
- Validation errors: Check client and server validators for mismatches; ensure required fields are present.
- Avatar upload failures: Confirm file size/type limits and storage permissions; inspect error logs for upload service failures.
- Duplicate key errors: Ensure email uniqueness constraints are enforced and handled gracefully.
- Slow queries: Review indexes and query selection; add profiling to identify bottlenecks.
- **Motion preference sync issues**: Verify that both user preference and browser permission states are properly synchronized.
- **Device orientation permission errors**: Check platform-specific permission handling and ensure prompts are triggered in user gesture contexts.

Operational tips:
- Log detailed error contexts without exposing sensitive data.
- Use structured logging for API requests and database operations.
- Monitor error rates and latency metrics for user profile endpoints.
- Track motion permission usage patterns to identify potential UX improvements.

**Section sources**
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [deviceMotion.ts](file://src/lib/deviceMotion.ts)

## Conclusion
User profile management in this codebase leverages a clean separation of concerns: schema-driven persistence with Drizzle ORM, a repository layer for data access, robust API routes for HTTP interactions, and a responsive UI component for editing. The enhanced device motion feature integration provides users with granular control over motion-related functionality while maintaining optimal performance and accessibility. By enforcing validation, authorization, and performance best practices, the system ensures secure, efficient, and maintainable profile operations. The integration of motion preferences with the existing preference system demonstrates a scalable approach to adding new user-controlled features without disrupting established patterns. Integrating EditProfileModal with authenticated fetch calls completes the end-to-end workflow, enabling seamless creation, retrieval, and updates of user profiles with comprehensive preference management.