# List CRUD Operations

<cite>
**Referenced Files in This Document**
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [validators.ts](file://src/lib/validators.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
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
This document provides comprehensive documentation for List CRUD operations across the application. It covers the full lifecycle of creating, reading, updating, and deleting lists, including API endpoints, database operations, repository pattern implementation, validation rules, authentication and authorization, ownership checks, error handling strategies, and performance considerations for large datasets. Practical examples are included to demonstrate metadata usage, property updates, soft vs hard deletes, and batch operations.

## Project Structure
The list feature spans several layers:
- API routes under src/app/api/smash-lists handle HTTP requests and orchestrate business logic.
- The repository layer under src/db/repositories implements data access patterns for lists and related entities.
- Database schema and migrations define the structure of lists and associated tables.
- Utility libraries provide authentication, user identity resolution, validation, and helper functions.

```mermaid
graph TB
Client["Client"] --> API["API Routes<br/>src/app/api/smash-lists/*"]
API --> Repo["Repository Layer<br/>src/db/repositories/lists.ts"]
Repo --> DB["Database Schema & Migrations<br/>src/db/schema.ts<br/>drizzle/*"]
API --> Auth["Auth & Identity<br/>src/lib/auth.ts<br/>src/lib/userIdentity.ts"]
API --> Validators["Validation<br/>src/lib/validators.ts"]
Repo --> UsersRepo["Users Repository<br/>src/db/repositories/users.ts"]
Repo --> ReviewsRepo["Reviews Repository<br/>src/db/repositories/reviews.ts"]
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [validators.ts](file://src/lib/validators.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

## Core Components
- API Endpoints:
  - Create list: POST /api/smash-lists
  - Read list by UUID: GET /api/smash-lists/:list
  - Update list: PATCH/PUT /api/smash-lists/:list
  - Delete list: DELETE /api/smash-lists/:list
  - Stats endpoint: GET /api/smash-lists/:list/stats
- Repository Pattern:
  - Centralized data access for lists with methods for create, read, update, delete, and batch operations.
- Validation:
  - Input validation for list creation and updates using shared validators.
- Authentication and Authorization:
  - JWT-based authentication and ownership checks to ensure users can only modify their own lists.
- Error Handling:
  - Consistent error responses for validation failures, unauthorized access, and database errors.

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [validators.ts](file://src/lib/validators.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)

## Architecture Overview
The system follows a layered architecture:
- API routes receive HTTP requests, validate inputs, authenticate users, and delegate to repositories.
- Repositories encapsulate database interactions using Drizzle ORM.
- Business logic includes ownership validation, permission checks, and optional soft deletes.
- Responses are standardized with appropriate status codes and error messages.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "API Route<br/>/api/smash-lists"
participant Auth as "Auth Service<br/>auth.ts"
participant Repo as "List Repository<br/>lists.ts"
participant DB as "Database<br/>schema.ts"
Client->>API : "POST /api/smash-lists {title, description, metadata}"
API->>Auth : "Verify JWT token"
Auth-->>API : "Authenticated user"
API->>API : "Validate input via validators.ts"
API->>Repo : "createList(userId, payload)"
Repo->>DB : "Insert into lists table"
DB-->>Repo : "Created list record"
Repo-->>API : "List object"
API-->>Client : "201 Created {list}"
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [validators.ts](file://src/lib/validators.ts)

## Detailed Component Analysis

### API Endpoints
- Create List (POST /api/smash-lists):
  - Validates request body using shared validators.
  - Authenticates user and extracts userId.
  - Calls repository method to create list with metadata.
  - Returns created list with 201 status.
- Read List (GET /api/smash-lists/:list):
  - Validates UUID format.
  - Fetches list from repository.
  - Returns list or 404 if not found.
- Update List (PATCH/PUT /api/smash-lists/:list):
  - Validates partial update payload.
  - Checks ownership before allowing updates.
  - Updates fields and returns updated list.
- Delete List (DELETE /api/smash-lists/:list):
  - Supports both soft delete (mark as deleted) and hard delete (permanent removal).
  - Ownership validation required.
  - Returns success or error response.
- Stats Endpoint (GET /api/smash-lists/:list/stats):
  - Aggregates statistics for a list (e.g., card counts, review metrics).
  - Requires authentication and ownership or public visibility.

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)

### Repository Pattern Implementation
The repository layer in lists.ts provides:
- createList(userId, payload): Inserts new list with validation and default values.
- getListById(id): Retrieves list by ID with optional include options.
- updateList(id, updates): Applies partial updates with ownership checks.
- deleteList(id, softDelete): Supports soft and hard deletion strategies.
- batchUpdate(ids, updates): Efficiently updates multiple lists in a single operation.
- findListsByUser(userId): Queries lists owned by a specific user.

Data structures include:
- List model with fields like id, title, description, metadata, ownerId, createdAt, updatedAt, isDeleted.
- Metadata stored as JSON for flexible key-value pairs.

Complexity analysis:
- CRUD operations are O(1) for single records.
- Batch operations use bulk SQL queries for O(n) efficiency.
- Indexing on ownerId and id ensures fast lookups.

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)

### Data Validation Rules
Input validation is handled through validators.ts:
- Required fields: title (string, min length), description (optional string).
- Metadata validation: JSON structure with allowed keys and value types.
- UUID validation for list identifiers.
- Custom validators for business rules like title uniqueness per user.

Error responses include:
- 400 Bad Request for validation failures.
- 401 Unauthorized for missing/invalid tokens.
- 403 Forbidden for insufficient permissions.
- 404 Not Found for non-existent resources.
- 500 Internal Server Error for unexpected database issues.

**Section sources**
- [validators.ts](file://src/lib/validators.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)

### Authentication and Authorization
Authentication flow:
- JWT tokens are validated using auth.ts.
- User identity is extracted and cached for request duration.
- Ownership validation ensures users can only modify their own lists.

Permission checks:
- Owner-only operations: update, delete require matching ownerId.
- Public reads: lists can be marked as public for non-authenticated access.
- Admin overrides: administrative roles bypass ownership checks.

**Section sources**
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)

### Soft Deletes vs Hard Deletes
Soft delete strategy:
- Sets isDeleted flag to true instead of removing records.
- Preserves historical data and relationships.
- Filters out soft-deleted records from default queries.

Hard delete strategy:
- Permanently removes list and related records.
- Cascades deletions to dependent tables (cards, reviews).
- Used for compliance or cleanup operations.

Implementation details:
- Repository methods accept softDelete parameter.
- Database triggers maintain referential integrity.
- Audit logging tracks deletion events.

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)

### Batch Operations
Batch update functionality:
- Updates multiple lists with same changes efficiently.
- Validates all IDs exist and user has ownership.
- Uses transactional updates for consistency.

Batch delete operations:
- Removes multiple lists in single database call.
- Supports both soft and hard delete modes.
- Returns count of affected records.

Performance considerations:
- Limits batch size to prevent resource exhaustion.
- Implements retry logic for transient failures.
- Logs batch operation metrics for monitoring.

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)

## Dependency Analysis
The list system has clear dependency boundaries:
- API routes depend on authentication, validation, and repository layers.
- Repository layer depends on database schema and utility functions.
- External dependencies include JWT library, database driver, and caching layer.

```mermaid
graph LR
API["API Routes"] --> Auth["Auth Library"]
API --> Validators["Validation Library"]
API --> Repo["List Repository"]
Repo --> DB["Database Schema"]
Repo --> Utils["Utility Functions"]
Auth --> JWT["JWT Library"]
Repo --> Cache["Caching Layer"]
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [validators.ts](file://src/lib/validators.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [auth.ts](file://src/lib/auth.ts)

## Performance Considerations
For large datasets:
- Implement pagination for list queries with cursor-based navigation.
- Use database indexing on frequently queried fields (ownerId, createdAt).
- Optimize N+1 queries by joining related data when needed.
- Cache frequently accessed list data with TTL expiration.

Caching strategies:
- Redis cache for list metadata and statistics.
- In-memory caching for authenticated user sessions.
- CDN caching for static list assets (images, thumbnails).

Query optimization:
- Select only required fields to reduce payload size.
- Use database-level filtering and sorting.
- Implement connection pooling for database efficiency.

Monitoring:
- Track query execution times and error rates.
- Alert on slow queries exceeding thresholds.
- Monitor memory usage and cache hit ratios.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and solutions:
- Authentication failures: Verify JWT token validity and expiration.
- Permission errors: Check user ownership and role assignments.
- Database connection errors: Ensure proper configuration and network connectivity.
- Validation errors: Review input data against schema requirements.
- Performance issues: Analyze slow queries and optimize database indexes.

Debugging utilities:
- Enable detailed logging for API requests and database queries.
- Use development mode to inspect request/response payloads.
- Implement health check endpoints for service monitoring.

Error response formats:
- Standardized error objects with code, message, and details.
- Human-readable messages for client applications.
- Structured logging for production debugging.

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [auth.ts](file://src/lib/auth.ts)

## Conclusion
The List CRUD operations implement a robust, scalable architecture with clear separation of concerns. The repository pattern ensures maintainable data access, while comprehensive validation and authentication provide security. Performance optimizations and caching strategies support large-scale deployments. The system handles both soft and hard deletes appropriately, with batch operations for efficient bulk processing. Proper error handling and monitoring ensure reliability in production environments.

[No sources needed since this section summarizes without analyzing specific files]