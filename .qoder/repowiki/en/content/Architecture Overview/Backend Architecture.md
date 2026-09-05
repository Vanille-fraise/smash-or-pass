# Backend Architecture

<cite>
**Referenced Files in This Document**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/smash-lists/[list]/stats/route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/app/api/contact-report/route.ts](file://src/app/api/contact-report/route.ts)
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/dashboard/drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/lib/smashLists.ts](file://src/lib/smashLists.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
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
This document describes the backend architecture of the Smash or Pass application, focusing on Next.js API Routes organized by feature modules, a service layer encapsulating business logic, and a repository layer providing type-safe database operations via Drizzle ORM. It also covers authentication middleware patterns, request validation and sanitization, error handling strategies, caching approaches, rate limiting considerations, and testing recommendations for backend components.

## Project Structure
The backend is implemented using Next.js App Router with file-based routing under src/app/api/. Each feature area (users, reviews, smash-lists, moderation, upload, static assets, dashboard, contact-report) has its own directory containing route handlers that follow RESTful conventions. Business logic is centralized in src/lib/, while data access is abstracted through repositories in src/db/repositories/ backed by Drizzle ORM.

```mermaid
graph TB
subgraph "API Routes"
A["reviews/*"]
B["smash-lists/*"]
C["users/*"]
D["moderation/*"]
E["upload"]
F["static/*"]
G["dashboard/*"]
H["contact-report"]
end
subgraph "Service Layer"
S1["auth.ts"]
S2["imageProcessing.ts"]
S3["imageUpload.ts"]
S4["users.ts"]
S5["smashLists.ts"]
S6["gemini.ts"]
S7["r2.ts"]
S8["firebaseAdmin.ts"]
end
subgraph "Repository Layer"
R1["db/index.ts"]
R2["db/schema.ts"]
R3["repositories/users.ts"]
R4["repositories/reviews.ts"]
R5["repositories/lists.ts"]
end
A --> S4
A --> R4
B --> S5
B --> R5
C --> S1
C --> S4
C --> R3
D --> S6
D --> S8
E --> S2
E --> S3
E --> S7
F --> S7
G --> R3
G --> R4
G --> R5
H --> S8
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/contact-report/route.ts](file://src/app/api/contact-report/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/lib/smashLists.ts](file://src/lib/smashLists.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/contact-report/route.ts](file://src/app/api/contact-report/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/lib/smashLists.ts](file://src/lib/smashLists.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)

## Core Components
- API Routes: Feature-scoped handlers implementing REST endpoints for users, reviews, smash-lists, moderation, uploads, static asset serving, dashboard analytics, and contact reporting.
- Service Layer: Encapsulates business logic including authentication flows, image processing and uploads, user management, smash-list operations, external integrations (Gemini, Firebase Admin), and object storage interactions (R2).
- Repository Layer: Type-safe data access using Drizzle ORM with schema definitions and per-domain repositories for users, reviews, and lists.

Key responsibilities:
- Authentication and session handling via Firebase Admin tokens and custom utilities.
- Input validation and sanitization before business processing.
- Consistent error responses and status codes across routes.
- Efficient data retrieval and mutations through repositories.

**Section sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/lib/smashLists.ts](file://src/lib/smashLists.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)

## Architecture Overview
The backend follows a layered architecture:
- API Routes receive HTTP requests, parse and validate inputs, invoke services, and return standardized JSON responses.
- Services orchestrate business logic, coordinate multiple repositories and external APIs, and handle domain-specific rules.
- Repositories provide typed queries and mutations over Drizzle-managed schemas.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "API Route Handler"
participant Service as "Business Service"
participant Repo as "Drizzle Repository"
participant DB as "Database"
participant External as "External API"
Client->>Route : "HTTP Request"
Route->>Route : "Validate & Sanitize"
Route->>Service : "Invoke business method"
Service->>Repo : "Query/Mutation"
Repo->>DB : "SQL via Drizzle"
DB-->>Repo : "Rows"
Repo-->>Service : "Typed Data"
Service->>External : "Optional integration call"
External-->>Service : "Response"
Service-->>Route : "Domain Result"
Route-->>Client : "JSON Response"
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)

## Detailed Component Analysis

### Reviews Module
REST endpoints for managing reviews and votes:
- GET /api/reviews: List reviews with filtering and pagination.
- POST /api/reviews: Create a new review.
- GET /api/reviews/:id: Retrieve a single review.
- PATCH /api/reviews/:id: Update review fields.
- DELETE /api/reviews/:id: Remove a review.
- POST /api/reviews/vote: Submit a vote for a review.

Data flow:
- Route handlers parse and validate payloads, enforce authorization, then delegate to review services.
- Services perform business checks and interact with the reviews repository.
- The repository executes Drizzle queries against the database schema.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "reviews/route.ts"
participant Service as "Review Service"
participant Repo as "reviews repository"
participant DB as "Database"
Client->>Route : "POST /api/reviews"
Route->>Route : "Validate payload"
Route->>Service : "createReview(data)"
Service->>Repo : "insert review"
Repo->>DB : "INSERT"
DB-->>Repo : "Inserted row"
Repo-->>Service : "Review entity"
Service-->>Route : "Created review"
Route-->>Client : "201 Created + review"
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

### Smash-Lists Module
Endpoints for managing user-created lists and statistics:
- GET /api/smash-lists: List all lists with filters.
- POST /api/smash-lists: Create a new list.
- GET /api/smash-lists/:list: Get list details.
- PATCH /api/smash-lists/:list: Update list metadata.
- DELETE /api/smash-lists/:list: Delete a list.
- GET /api/smash-lists/:list/stats: Aggregate stats for a list.

Flow:
- Route handlers validate parameters and body, check ownership/permissions, and call list services.
- Services coordinate with the lists repository and may integrate with external moderation or analytics.

```mermaid
flowchart TD
Start(["Request to /api/smash-lists"]) --> Validate["Validate path/body"]
Validate --> AuthCheck{"Authorized?"}
AuthCheck --> |No| Err401["Return 401 Unauthorized"]
AuthCheck --> |Yes| Action{"Action"}
Action --> |Create| CreateList["Create list via service"]
Action --> |Read| ReadList["Read list via repository"]
Action --> |Update| UpdateList["Update list via repository"]
Action --> |Delete| DeleteList["Delete list via repository"]
Action --> |Stats| Stats["Aggregate stats"]
CreateList --> Success["Return 201 Created"]
ReadList --> Success
UpdateList --> Success
DeleteList --> Success
Stats --> Success
Err401 --> End(["End"])
Success --> End
```

**Diagram sources**
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/smash-lists/[list]/stats/route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)

**Section sources**
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/smash-lists/[list]/stats/route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)

### Users Module
Endpoints for user profile management, avatar handling, and guest merging:
- GET /api/users: List users (admin-only).
- POST /api/users: Create a user.
- GET /api/users/:uid: Fetch user by ID.
- PATCH /api/users/:uid: Update user profile.
- POST /api/users/:uid/avatar: Upload/update avatar.
- POST /api/users/merge-guest: Merge guest session into an authenticated account.

Security and validation:
- Enforce authentication and role-based access where applicable.
- Validate and sanitize inputs; reject malformed requests early.
- Handle errors consistently with appropriate HTTP status codes.

```mermaid
classDiagram
class UserRepository {
+getUserById(id) User
+updateUser(id, data) User
+createUser(data) User
+listUsers(filters) User[]
}
class UserService {
+getProfile(uid) User
+updateProfile(uid, data) User
+mergeGuestSession() User
}
class AuthMiddleware {
+verifyToken(token) boolean
+extractUser(request) User
}
class UsersRoute {
+GET() Response
+POST() Response
+PATCH() Response
+POST_avatar() Response
+POST_merge_guest() Response
}
UsersRoute --> AuthMiddleware : "validates auth"
UsersRoute --> UserService : "delegates"
UserService --> UserRepository : "data access"
```

**Diagram sources**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)

**Section sources**
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)

### Moderation Module
Endpoints for content moderation checks:
- POST /api/moderation/check-card: Analyze a card image/text for policy compliance.
- POST /api/moderation/check-list: Analyze a list’s contents for violations.

Integration:
- Uses Gemini for AI-assisted moderation and Firebase Admin for identity verification when needed.
- Returns structured moderation results and actions.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "moderation/check-card"
participant Service as "Moderation Service"
participant Gemini as "Gemini API"
participant Firebase as "Firebase Admin"
Client->>Route : "POST check-card"
Route->>Service : "validate input"
Service->>Firebase : "verify token/context"
Firebase-->>Service : "Authenticated context"
Service->>Gemini : "Analyze content"
Gemini-->>Service : "Moderation result"
Service-->>Route : "Result"
Route-->>Client : "200 OK + decision"
```

**Diagram sources**
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

**Section sources**
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

### Upload and Static Assets
- Upload endpoint handles multipart/form-data, validates file types/sizes, processes images, and stores them via R2.
- Static endpoints serve cached images and list-related files efficiently.

```mermaid
flowchart TD
Start(["POST /api/upload"]) --> Parse["Parse multipart"]
Parse --> Validate["Validate file type/size"]
Validate --> Process["Process image"]
Process --> Store["Store in R2"]
Store --> Return["Return URL/metadata"]
Validate --> |Invalid| Error["Return 400 Bad Request"]
Process --> |Error| Error
Store --> |Error| Error
Return --> End(["End"])
Error --> End
```

**Diagram sources**
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

**Section sources**
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

### Dashboard and Analytics
- Provides aggregated metrics and drill-down data for administrative insights.
- Queries multiple repositories to compute statistics and returns formatted responses.

**Section sources**
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/dashboard/drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)

### Contact Report
- Accepts user-submitted reports and forwards them to external systems (e.g., Firebase services).
- Validates input and ensures secure transmission.

**Section sources**
- [src/app/api/contact-report/route.ts](file://src/app/api/contact-report/route.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

## Dependency Analysis
The system exhibits clear separation of concerns:
- API routes depend on services for business logic.
- Services depend on repositories for data access and on external libraries for integrations.
- Repositories depend on Drizzle ORM configuration and schema definitions.

```mermaid
graph LR
Route_Reviews["reviews routes"] --> Service_Users["users service"]
Route_Reviews --> Repo_Reviews["reviews repository"]
Route_Smash["smash-lists routes"] --> Service_Lists["lists service"]
Route_Smash --> Repo_Lists["lists repository"]
Route_Users["users routes"] --> Service_Auth["auth service"]
Route_Users --> Repo_Users["users repository"]
Repo_Users --> DB_Index["db/index.ts"]
Repo_Reviews --> DB_Index
Repo_Lists --> DB_Index
DB_Index --> Schema["db/schema.ts"]
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)

## Performance Considerations
- Database optimization: Use indexed columns in Drizzle schema, minimize N+1 queries, and leverage efficient joins in repositories.
- Caching strategies: Implement response caching for read-heavy endpoints (e.g., list stats, static assets) using in-memory caches or CDN-level caching headers.
- Rate limiting: Apply per-user and per-IP rate limits at the API layer to protect moderation and upload endpoints from abuse.
- I/O efficiency: Stream large uploads, compress responses where appropriate, and avoid blocking operations in hot paths.
- Connection pooling: Ensure Drizzle client uses connection pooling for high-throughput scenarios.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures: Verify Firebase Admin token parsing and expiration handling; ensure correct header formats.
- Validation errors: Check input sanitization and schema constraints; return consistent 400 responses with detailed messages.
- Storage errors: Inspect R2 credentials and permissions; handle network retries and timeouts gracefully.
- External API errors: Implement retry policies and fallbacks for Gemini calls; log errors without exposing sensitive details.
- Database errors: Monitor query performance, use proper indexes, and handle transaction rollbacks on partial failures.

**Section sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)

## Conclusion
The Smash or Pass backend employs a clean, layered architecture with feature-scoped API routes, a robust service layer, and type-safe repositories powered by Drizzle ORM. Security is enforced through authentication and validation, while performance is optimized via caching, rate limiting, and efficient data access patterns. The modular design supports scalability and maintainability across users, reviews, smash-lists, moderation, uploads, and analytics features.

[No sources needed since this section summarizes without analyzing specific files]