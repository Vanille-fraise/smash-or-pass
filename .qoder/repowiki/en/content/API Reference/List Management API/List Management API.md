# List Management API

<cite>
**Referenced Files in This Document**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)
- [r2.ts](file://src/lib/r2.ts)
- [validators.ts](file://src/lib/validators.ts)
- [constants.ts](file://src/lib/constants.ts)
- [uuid.ts](file://src/lib/uuid.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
</cite>

## Update Summary
**Changes Made**
- Updated Create List endpoint documentation to include the new `creationStep` parameter
- Enhanced response format documentation to show creation progress information
- Added detailed explanation of guided list creation workflow with step tracking
- Updated data models to include creationStep field and its enum values
- Added examples of creation step progression through the guided workflow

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
This document provides comprehensive API documentation for list management endpoints focused on smash lists. It covers CRUD operations, sharing mechanisms, visibility controls, and statistics retrieval. It also details list structure, thumbnail handling, access permissions, authentication requirements, ownership validation, and collaborative features. Examples illustrate list creation with guided workflow support, editing, deletion, metadata updates, sharing workflows, and embedding capabilities.

## Project Structure
The list management functionality is implemented as Next.js App Router API routes under src/app/api/smash-lists with supporting database repositories and utilities:
- API routes:
  - POST /api/smash-lists (create list with optional creation step)
  - GET /api/smash-lists (list all accessible lists)
  - GET /api/smash-lists/[list] (get list by identifier)
  - PATCH /api/smash-lists/[list] (update list metadata including creation step)
  - DELETE /api/smash-lists/[list] (delete list)
  - GET /api/smash-lists/[list]/stats (retrieve list statistics)
- Data layer:
  - Repository: src/db/repositories/lists.ts
  - Schema: src/db/schema.ts
- Authentication and identity:
  - Auth helpers: src/lib/auth.ts
  - User identity: src/lib/userIdentity.ts
  - Users service: src/lib/users.ts
- Media and storage:
  - Upload route: src/app/api/upload/route.ts
  - R2 client: src/lib/r2.ts
  - Image processing: src/lib/imageUpload.ts
- Utilities:
  - Smash list helpers: src/lib/smashLists.ts
  - Validators: src/lib/validators.ts
  - Constants: src/lib/constants.ts
  - UUID generation: src/lib/uuid.ts
- Static asset serving:
  - Route: src/app/api/static/smash/[list]/[file]/route.ts

```mermaid
graph TB
Client["Client"] --> API["API Routes<br/>/api/smash-lists/*"]
API --> Repo["Repository<br/>src/db/repositories/lists.ts"]
Repo --> DB["Database Schema<br/>src/db/schema.ts"]
API --> Auth["Auth Helpers<br/>src/lib/auth.ts"]
API --> Identity["User Identity<br/>src/lib/userIdentity.ts"]
API --> ListsLib["Smash Lists Lib<br/>src/lib/smashLists.ts"]
API --> Upload["Upload Route<br/>/api/upload"]
Upload --> R2["R2 Storage<br/>src/lib/r2.ts"]
Upload --> ImgProc["Image Processing<br/>src/lib/imageUpload.ts"]
API --> Static["Static Serve<br/>/api/static/smash/:list/:file"]
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)
- [r2.ts](file://src/lib/r2.ts)
- [validators.ts](file://src/lib/validators.ts)
- [constants.ts](file://src/lib/constants.ts)
- [uuid.ts](file://src/lib/uuid.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)
- [r2.ts](file://src/lib/r2.ts)
- [validators.ts](file://src/lib/validators.ts)
- [constants.ts](file://src/lib/constants.ts)
- [uuid.ts](file://src/lib/uuid.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)

## Core Components
- API Layer:
  - Create list endpoint: validates input, authenticates user, creates list metadata with optional creation step, sets default visibility, returns created list with progress information.
  - Read list endpoint: resolves list by ID or slug, enforces visibility rules, returns list data including creation progress.
  - Update list endpoint: validates ownership or collaboration permissions, applies partial updates to metadata including creation step, persists changes.
  - Delete list endpoint: validates ownership, cascades deletions if needed, returns success status.
  - Stats endpoint: aggregates counts and metrics for a list based on stored data.
- Data Layer:
  - Repository functions encapsulate CRUD operations against the database schema.
  - Schema defines tables and relationships for lists, cards, users, and related entities with creation step tracking.
- Authentication and Authorization:
  - Auth helpers parse and verify tokens, extract user context.
  - Identity module maps authenticated sessions to user records.
  - Ownership checks ensure only owners or collaborators can modify lists.
- Media Handling:
  - Upload endpoint handles multipart form data, processes images, and stores them via R2.
  - Thumbnail generation and optimization are performed before storage.
  - Static serve endpoint serves media files securely behind list-scoped paths.

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [r2.ts](file://src/lib/r2.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)

## Architecture Overview
The list management system follows a layered architecture with enhanced guided creation workflow support:
- Presentation/API Layer: Next.js API routes handle HTTP requests, validate inputs, enforce auth, and delegate to services with creation step tracking.
- Service Layer: Utility modules provide business logic for list operations, sharing, visibility, stats aggregation, and guided creation workflow management.
- Data Access Layer: Repository functions abstract database interactions using Drizzle ORM and schema definitions with creation step persistence.
- Storage Layer: R2 client manages object storage for thumbnails and list assets; upload route orchestrates processing and persistence.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "API Route<br/>/api/smash-lists"
participant Auth as "Auth Helper"
participant Repo as "List Repository"
participant DB as "Database"
participant Storage as "R2 Storage"
Client->>API : "POST /api/smash-lists {name, privacy, creationStep}"
API->>Auth : "Verify token and extract user"
Auth-->>API : "Authenticated user context"
API->>Repo : "Create list with metadata and creation step"
Repo->>DB : "Insert into lists table with creation_step"
DB-->>Repo : "Created list record with creation step"
Repo-->>API : "List object with creation progress"
API-->>Client : "201 Created + list payload with creationStep"
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [r2.ts](file://src/lib/r2.ts)

## Detailed Component Analysis

### Create List Endpoint
- Method: POST
- Path: /api/smash-lists
- Authentication: Required (Bearer token)
- Request body fields:
  - name: string, required
  - privacy: enum ("private", "public", "unlisted"), defaults to "private"
  - creationStep: enum ("add_cards", "validate", "share") or null, optional
    - "add_cards": Parked during card addition phase
    - "validate": Parked during validation/moderation phase  
    - "share": Parked during sharing configuration phase
    - null: Normal/completed list without guided workflow
- Response:
  - 201 Created: list object including id, uuid, owner_id, visibility, creationStep, timestamps
  - 400 Bad Request: validation errors
  - 401 Unauthorized: missing or invalid token
  - 403 Forbidden: insufficient permissions or guest user
- Behavior:
  - Validates input using validators
  - Generates unique identifiers (uuid)
  - Sets default privacy if not provided
  - Persists list metadata with creation step via repository
  - Returns full list object with creation progress information

```mermaid
flowchart TD
Start(["Request Received"]) --> Validate["Validate Input Fields"]
Validate --> Valid{"Valid?"}
Valid --> |No| Error400["Return 400 Bad Request"]
Valid --> |Yes| Authenticate["Authenticate User"]
Authenticate --> AuthOK{"Auth OK & Not Guest?"}
AuthOK --> |No| Error403["Return 403 Forbidden"]
AuthOK --> |Yes| CreateList["Create List Record with creationStep"]
CreateList --> Persist["Persist to Database"]
Persist --> Success["Return 201 Created + List Object with creationStep"]
Error400 --> End(["End"])
Error403 --> End
Success --> End
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [validators.ts](file://src/lib/validators.ts)
- [auth.ts](file://src/lib/auth.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [uuid.ts](file://src/lib/uuid.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [validators.ts](file://src/lib/validators.ts)
- [auth.ts](file://src/lib/auth.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [uuid.ts](file://src/lib/uuid.ts)

### Guided Creation Workflow
The API supports a guided list creation workflow through the `creationStep` parameter:

- **Step 1 - Add Cards**: When creating a list with `creationStep: "add_cards"`, the list is parked at the card addition phase
- **Step 2 - Validate**: When updating to `creationStep: "validate"`, the list enters moderation/validation phase
- **Step 3 - Share**: When updating to `creationStep: "share"`, the list is ready for sharing configuration
- **Completion**: Setting `creationStep: null` completes the guided workflow

```mermaid
stateDiagram-v2
[*] --> AddCards : creationStep = "add_cards"
AddCards --> Validate : creationStep = "validate"
Validate --> Share : creationStep = "share"
Share --> [*] : creationStep = null
note right of AddCards : User adds cards to list
note right of Validate : List undergoes moderation
note right of Share : Configure sharing options
note right of [*] : Guided workflow complete
```

**Diagram sources**
- [smashLists.ts](file://src/lib/smashLists.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [smashLists.ts](file://src/lib/smashLists.ts)
- [schema.ts](file://src/db/schema.ts)

### Read List Endpoint
- Method: GET
- Path: /api/smash-lists/[list]
- Parameters:
  - list: string (UUID or slug)
- Authentication: Optional (required for private lists)
- Response:
  - 200 OK: list object with metadata, visibility-appropriate data, and creationStep
  - 404 Not Found: list does not exist
  - 403 Forbidden: access denied due to visibility rules
- Behavior:
  - Resolves list by UUID or slug
  - Enforces visibility rules:
    - public: accessible to all
    - unlisted: accessible with valid link
    - private: requires owner or collaborator
  - Returns sanitized list data including creation progress state

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "API Route<br/>/api/smash-lists/ : list"
participant Repo as "List Repository"
participant DB as "Database"
Client->>API : "GET /api/smash-lists/ : list"
API->>Repo : "Find list by identifier"
Repo->>DB : "Query lists table"
DB-->>Repo : "List record with creationStep"
Repo-->>API : "List object"
API->>API : "Apply visibility rules"
API-->>Client : "200 OK + list data with creationStep"
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)

### Update List Endpoint
- Method: PATCH
- Path: /api/smash-lists/[list]
- Authentication: Required
- Request body fields (partial update):
  - name: string, optional
  - description: string, optional
  - privacy: enum, optional
  - thumbnail_url: string, optional
  - creationStep: enum or null, optional
    - Updates guide the list through the creation workflow
    - Setting to null completes the guided workflow
- Response:
  - 200 OK: updated list object with creation progress
  - 403 Forbidden: not owner or collaborator
  - 404 Not Found: list does not exist
- Behavior:
  - Validates ownership or collaboration permissions
  - Applies partial updates to list metadata including creation step
  - Creation step updates do not reset verification status
  - Persists changes and returns updated object

```mermaid
flowchart TD
Start(["PATCH Request"]) --> AuthCheck["Authenticate & Authorize"]
AuthCheck --> Owner{"Owner or Collaborator?"}
Owner --> |No| Error403["Return 403 Forbidden"]
Owner --> |Yes| ValidateUpdate["Validate Partial Update"]
ValidateUpdate --> Valid{"Valid?"}
Valid --> |No| Error400["Return 400 Bad Request"]
Valid --> |Yes| UpdateDB["Update List Metadata & creationStep"]
UpdateDB --> Success["Return 200 OK + Updated List with creationStep"]
Error403 --> End(["End"])
Error400 --> End
Success --> End
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

### Delete List Endpoint
- Method: DELETE
- Path: /api/smash-lists/[list]
- Authentication: Required
- Response:
  - 204 No Content: successful deletion
  - 403 Forbidden: not owner
  - 404 Not Found: list does not exist
- Behavior:
  - Validates ownership
  - Deletes list and associated data
  - Returns success status

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "API Route<br/>/api/smash-lists/ : list"
participant Repo as "List Repository"
participant DB as "Database"
Client->>API : "DELETE /api/smash-lists/ : list"
API->>API : "Validate ownership"
API->>Repo : "Delete list and related data"
Repo->>DB : "Cascade delete"
DB-->>Repo : "Deletion confirmed"
Repo-->>API : "Success"
API-->>Client : "204 No Content"
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)

### List Statistics Endpoint
- Method: GET
- Path: /api/smash-lists/[list]/stats
- Authentication: Optional (depends on list visibility)
- Response:
  - 200 OK: statistics object including card counts, engagement metrics
  - 404 Not Found: list does not exist
  - 403 Forbidden: access denied
- Behavior:
  - Aggregates statistics from stored data
  - Applies visibility rules
  - Returns computed metrics

```mermaid
flowchart TD
Start(["GET /stats"]) --> ResolveList["Resolve List"]
ResolveList --> Visibility{"Visibility Check"}
Visibility --> |Denied| Error403["Return 403 Forbidden"]
Visibility --> |Allowed| Aggregate["Aggregate Statistics"]
Aggregate --> Compute["Compute Metrics"]
Compute --> Return["Return 200 OK + Stats"]
Error403 --> End(["End"])
Return --> End
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

### Upload and Thumbnail Handling
- Upload Endpoint:
  - Method: POST
  - Path: /api/upload
  - Authentication: Required
  - Request: multipart/form-data with image file
  - Response: uploaded file URL and metadata
- Thumbnail Generation:
  - Processes uploaded images to create optimized thumbnails
  - Stores thumbnails in R2 storage
  - Returns thumbnail URLs for list metadata
- Static Asset Serving:
  - Method: GET
  - Path: /api/static/smash/[list]/[file]
  - Serves list-specific media files with access control

```mermaid
sequenceDiagram
participant Client as "Client"
participant Upload as "Upload Route"
participant Proc as "Image Processor"
participant R2 as "R2 Storage"
Client->>Upload : "POST /api/upload {image_file}"
Upload->>Proc : "Process and generate thumbnail"
Proc->>R2 : "Store original and thumbnail"
R2-->>Proc : "Storage URLs"
Proc-->>Upload : "File metadata"
Upload-->>Client : "201 Created + URLs"
```

**Diagram sources**
- [route.ts](file://src/app/api/upload/route.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [r2.ts](file://src/lib/r2.ts)

**Section sources**
- [route.ts](file://src/app/api/upload/route.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [r2.ts](file://src/lib/r2.ts)
- [route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)

### Sharing and Collaboration
- Sharing Mechanisms:
  - Public lists: accessible to anyone
  - Unlisted lists: accessible via direct link
  - Private lists: restricted to owner and explicit collaborators
- Collaboration Features:
  - Owner can add/remove collaborators
  - Collaborators can edit list metadata and content
  - Permission inheritance ensures consistent access control
- Embedding Capabilities:
  - Public and unlisted lists can be embedded via iframe
  - Embed URLs follow pattern: /smash-list/[uuid]
  - Embedded views respect visibility settings

```mermaid
classDiagram
class List {
+string id
+string uuid
+string owner_id
+string visibility
+string title
+string description
+string thumbnail_url
+CreationStep creationStep
+datetime created_at
+datetime updated_at
}
class User {
+string id
+string email
+string name
+boolean is_owner
+boolean is_collaborator
}
class Collaboration {
+string list_id
+string user_id
+string role
+datetime granted_at
}
List ||--o{ Collaboration : "has many"
User ||--o{ Collaboration : "participates in"
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

## Dependency Analysis
The list management system has clear dependency boundaries with enhanced creation workflow support:
- API routes depend on authentication, validation, and repository layers with creation step handling
- Repository layer depends on database schema and ORM configuration with creation step persistence
- Media handling depends on upload processing and R2 storage
- Collaboration features depend on user identity and permission checks
- Creation workflow depends on step state management and progression logic

```mermaid
graph TB
API["API Routes"] --> Auth["Auth Layer"]
API --> Repo["Repository Layer"]
Repo --> Schema["Database Schema"]
API --> Utils["Utility Libraries"]
Utils --> Validators["Validators"]
Utils --> Constants["Constants"]
Utils --> UUID["UUID Generator"]
API --> Media["Media Services"]
Media --> Upload["Upload Handler"]
Media --> R2["R2 Storage"]
Media --> Static["Static Server"]
Utils --> CreationFlow["Creation Flow Logic"]
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [validators.ts](file://src/lib/validators.ts)
- [constants.ts](file://src/lib/constants.ts)
- [uuid.ts](file://src/lib/uuid.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [r2.ts](file://src/lib/r2.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [validators.ts](file://src/lib/validators.ts)
- [constants.ts](file://src/lib/constants.ts)
- [uuid.ts](file://src/lib/uuid.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [r2.ts](file://src/lib/r2.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

## Performance Considerations
- Database queries should use appropriate indexes for list lookups by UUID and slug
- Thumbnail generation should be asynchronous to avoid blocking API responses
- Caching strategies for frequently accessed public lists can reduce database load
- Pagination for list enumeration endpoints improves performance with large datasets
- Efficient media serving through CDN integration enhances delivery speed
- Creation step updates are lightweight operations that don't impact verification status

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures:
  - Verify token format and expiration
  - Check user session validity
  - Ensure proper header configuration
- Permission errors:
  - Validate ownership and collaboration assignments
  - Review visibility settings for lists
  - Check permission inheritance logic
- Upload failures:
  - Verify file size limits and MIME types
  - Check R2 storage permissions and quotas
  - Validate image processing pipeline
- Creation workflow issues:
  - Verify creationStep values are valid enum values
  - Check that guests cannot create lists
  - Ensure proper step progression order
- Data consistency:
  - Monitor database transaction integrity
  - Implement retry logic for transient failures
  - Use proper error handling and logging

**Section sources**
- [auth.ts](file://src/lib/auth.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [r2.ts](file://src/lib/r2.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

## Conclusion
The list management API provides comprehensive CRUD operations for smash lists with robust authentication, authorization, and media handling capabilities. The enhanced guided creation workflow through the `creationStep` parameter enables structured list building with progress tracking. The modular architecture ensures maintainability and scalability while supporting collaborative features and flexible visibility controls. Proper implementation of these endpoints enables secure and efficient list management for end users with guided workflow support.

## Appendices

### API Reference Summary
- Create List: POST /api/smash-lists (with optional creationStep)
- Get List: GET /api/smash-lists/[list]
- Update List: PATCH /api/smash-lists/[list] (supports creationStep updates)
- Delete List: DELETE /api/smash-lists/[list]
- Get Stats: GET /api/smash-lists/[list]/stats
- Upload File: POST /api/upload
- Serve Static: GET /api/static/smash/[list]/[file]

### Data Models
- List: Contains metadata, visibility settings, ownership information, and creationStep for guided workflow
- User: Represents authenticated users with roles and permissions
- Collaboration: Manages shared access between users and lists
- CreationStep: Enum type with values 'add_cards', 'validate', 'share' for guided workflow progression

### Security Considerations
- All write operations require authentication
- Guests cannot create lists (returns 403 error)
- Ownership validation prevents unauthorized modifications
- Visibility controls restrict data access appropriately
- Input validation protects against malicious payloads
- Secure storage practices for sensitive data
- Creation step updates don't affect verification status

### Creation Workflow Examples

#### Creating a List with Guided Workflow
```json
// Request
POST /api/smash-lists
{
  "name": "My Awesome List",
  "privacy": "private",
  "creationStep": "add_cards"
}

// Response
{
  "id": "uuid-here",
  "name": "My Awesome List",
  "privacy": "private",
  "creationStep": "add_cards",
  "createdAt": "2024-01-01T00:00:00Z",
  "updatedAt": "2024-01-01T00:00:00Z"
}
```

#### Progressing Through Creation Steps
```json
// Move to validation step
PATCH /api/smash-lists/{listId}
{
  "creationStep": "validate"
}

// Complete guided workflow
PATCH /api/smash-lists/{listId}
{
  "creationStep": null
}
```

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [schema.ts](file://src/db/schema.ts)