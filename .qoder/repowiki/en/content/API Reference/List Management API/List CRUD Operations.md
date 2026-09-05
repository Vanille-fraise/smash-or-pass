# List CRUD Operations

<cite>
**Referenced Files in This Document**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [validators.ts](file://src/lib/validators.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [uuid.ts](file://src/lib/uuid.ts)
- [index.ts](file://src/db/index.ts)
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
This document provides detailed API documentation for list CRUD operations in the Smash or Pass application. It covers endpoints for creating, retrieving, updating, and deleting lists, including validation rules, required fields, response schemas, authentication requirements, error handling patterns, and data models. The focus is on the Next.js App Router API routes under the smash-lists namespace and their associated database interactions.

## Project Structure
The list-related API endpoints are implemented as Next.js Route Handlers:
- POST /api/smash-lists: Create a new list
- GET /api/smash-lists: Retrieve lists with optional filtering and pagination
- GET /api/smash-lists/[list]: Retrieve a specific list by ID or UUID
- PUT/PATCH /api/smash-lists/[list]: Update list metadata, content, and settings
- DELETE /api/smash-lists/[list]: Delete a list with ownership validation and cascade behavior

Database access is handled via Drizzle ORM using schema definitions and repository functions. Authentication is managed through Firebase Admin SDK integration.

```mermaid
graph TB
Client["Client Application"] --> API["Next.js API Routes<br/>/api/smash-lists/*"]
API --> Auth["Authentication Layer<br/>Firebase Admin"]
API --> Repo["Repository Layer<br/>lists.ts"]
Repo --> DB["Database Schema<br/>schema.ts"]
Repo --> DBConn["Database Connection<br/>db/index.ts"]
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [auth.ts](file://src/lib/auth.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)

## Core Components
The core components for list CRUD operations include:

### API Route Handlers
- **POST /api/smash-lists**: Creates new smash lists with validation
- **GET /api/smash-lists**: Retrieves lists with filtering and pagination support
- **GET /api/smash-lists/[list]**: Fetches individual lists by ID or UUID
- **PUT/PATCH /api/smash-lists/[list]**: Updates list properties and content
- **DELETE /api/smash-lists/[list]**: Removes lists with ownership validation

### Database Repository
- **lists.ts**: Contains all database operations for list management
- Implements CRUD operations with proper error handling
- Handles transaction management for complex operations

### Data Models
- **schema.ts**: Defines database table structures and relationships
- Includes list entities, cards, and user associations

### Authentication
- **auth.ts**: Manages Firebase authentication and authorization
- Validates user permissions for list operations

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)

## Architecture Overview
The list CRUD system follows a layered architecture pattern:

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "API Route Handler"
participant Auth as "Auth Service"
participant Repo as "List Repository"
participant DB as "Database"
Client->>API : HTTP Request (POST/GET/PUT/DELETE)
API->>Auth : Validate User Session
Auth-->>API : User Context
API->>Repo : Execute Business Logic
Repo->>DB : Query/Modify Data
DB-->>Repo : Result Data
Repo-->>API : Processed Response
API-->>Client : JSON Response
Note over API,Repo : Error handling at each layer
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [auth.ts](file://src/lib/auth.ts)

## Detailed Component Analysis

### POST /api/smash-lists - Create List
Creates a new smash list with comprehensive validation and security checks.

#### Request Schema
```json
{
  "title": "string (required, max 100 chars)",
  "description": "string (optional, max 500 chars)", 
  "visibility": "enum ['public', 'private', 'unlisted']",
  "cards": "array of card objects",
  "settings": "object with list configuration"
}
```

#### Validation Rules
- Title: Required, 3-100 characters, alphanumeric with spaces
- Description: Optional, maximum 500 characters
- Visibility: Must be one of predefined values
- Cards: Array with proper structure and validation
- Settings: Object with boolean and numeric constraints

#### Response Schema
```json
{
  "id": "string (UUID)",
  "title": "string",
  "description": "string", 
  "visibility": "string",
  "ownerId": "string",
  "createdAt": "timestamp",
  "updatedAt": "timestamp",
  "cardCount": "number",
  "status": "string"
}
```

#### Authentication Requirements
- Requires valid Firebase authentication token
- Owner field automatically set to authenticated user
- Public visibility requires additional moderation approval

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [validators.ts](file://src/lib/validators.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

### GET /api/smash-lists - List All Lists
Retrieves collections of lists with advanced filtering and pagination capabilities.

#### Query Parameters
| Parameter | Type | Required | Description | Example |
|-----------|------|----------|-------------|---------|
| page | number | No | Page number for pagination | ?page=1 |
| limit | number | No | Items per page (default: 20) | ?limit=50 |
| visibility | string | No | Filter by visibility | ?visibility=public |
| ownerId | string | No | Filter by owner | ?ownerId=user123 |
| search | string | No | Search in title/description | ?search=travel |
| sortBy | string | No | Sort field | ?sortBy=createdAt |
| sortOrder | string | No | Sort direction | ?sortOrder=desc |

#### Response Schema
```json
{
  "lists": "array of list objects",
  "pagination": {
    "page": "number",
    "limit": "number", 
    "total": "number",
    "hasMore": "boolean"
  },
  "filters": "applied filter parameters"
}
```

#### Filtering Logic
- Visibility-based access control
- Owner-based private list filtering  
- Full-text search across title and description
- Date range filtering for creation/update dates

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

### GET /api/smash-lists/[list] - Get Single List
Retrieves a specific list by ID or UUID with detailed information.

#### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| list | string | Yes | List ID or UUID |

#### Response Schema
```json
{
  "id": "string",
  "title": "string",
  "description": "string",
  "visibility": "string", 
  "owner": "user object",
  "cards": "array of card objects",
  "stats": {
    "totalCards": "number",
    "smashedCount": "number",
    "passedCount": "number"
  },
  "settings": "list configuration object",
  "metadata": {
    "createdAt": "timestamp",
    "updatedAt": "timestamp",
    "lastAccessedAt": "timestamp"
  }
}
```

#### Access Control
- Public lists: Available to all users
- Private lists: Owner-only access
- Unlisted lists: Share link required

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

### PUT/PATCH /api/smash-lists/[list] - Update List
Updates list metadata, content, and settings with comprehensive validation.

#### Supported Operations
- **PUT**: Full list replacement with complete validation
- **PATCH**: Partial updates with field-specific validation

#### Request Schema (Partial Update)
```json
{
  "title": "string (optional)",
  "description": "string (optional)",
  "visibility": "string (optional)",
  "settings": "object (optional)",
  "cards": "array (optional, full replacement)"
}
```

#### Validation Rules
- Field-level validation for each updated property
- Ownership verification for write operations
- Cascade updates for related data
- Audit logging for all modifications

#### Response Schema
```json
{
  "success": "boolean",
  "list": "updated list object",
  "changes": "object describing modified fields",
  "timestamp": "update timestamp"
}
```

#### Security Considerations
- Ownership validation prevents unauthorized modifications
- Rate limiting on update operations
- Input sanitization to prevent injection attacks

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [validators.ts](file://src/lib/validators.ts)

### DELETE /api/smash-lists/[list] - Delete List
Removes lists with strict ownership validation and cascade deletion.

#### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| list | string | Yes | List ID or UUID to delete |

#### Ownership Validation
- Only list owners can delete their lists
- Admin override capability for moderation
- Soft delete option for recovery scenarios

#### Cascade Behavior
- Associated cards are deleted
- Related statistics are purged
- Cache entries are invalidated
- Audit trail is maintained

#### Response Schema
```json
{
  "success": "boolean", 
  "message": "deletion confirmation message",
  "deletedAt": "timestamp",
  "cascadeDeleted": {
    "cards": "number",
    "statistics": "boolean",
    "cacheEntries": "number"
  }
}
```

#### Error Handling
- 404: List not found
- 403: Unauthorized deletion attempt
- 500: Database operation failure

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

### GET /api/smash-lists/[list]/stats - List Statistics
Retrieves analytics and usage statistics for a specific list.

#### Response Schema
```json
{
  "listId": "string",
  "totalViews": "number",
  "uniqueVisitors": "number", 
  "engagementMetrics": {
    "averageSessionDuration": "number",
    "cardsInteracted": "number",
    "completionRate": "number"
  },
  "timeSeriesData": "array of daily metrics",
  "lastUpdated": "timestamp"
}
```

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

## Dependency Analysis
The list CRUD system has clear dependency relationships between components:

```mermaid
classDiagram
class ListRepository {
+createList(data) Promise~List~
+getListById(id) Promise~List~
+updateList(id, data) Promise~List~
+deleteList(id) Promise~boolean~
+getLists(filters) Promise~List[]~
}
class AuthService {
+verifyToken(token) Promise~User~
+checkOwnership(userId, listId) Promise~boolean~
+authorizeAction(user, action) Promise~void~
}
class DatabaseSchema {
+lists : Table
+cards : Table
+users : Table
+relationships : Map~Table~
}
class Validators {
+validateListInput(data) boolean
+validateCardData(card) boolean
+sanitizeInput(input) string
}
ListRepository --> AuthService : "uses"
ListRepository --> DatabaseSchema : "queries"
ListRepository --> Validators : "validates"
AuthService --> DatabaseSchema : "verifies"
```

**Diagram sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [auth.ts](file://src/lib/auth.ts)
- [schema.ts](file://src/db/schema.ts)
- [validators.ts](file://src/lib/validators.ts)

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [auth.ts](file://src/lib/auth.ts)
- [schema.ts](file://src/db/schema.ts)
- [validators.ts](file://src/lib/validators.ts)

## Performance Considerations
Several optimization strategies are implemented for efficient list operations:

### Database Optimization
- Indexed queries on frequently accessed fields (id, ownerId, visibility)
- Connection pooling for concurrent request handling
- Batch operations for bulk card updates

### Caching Strategy
- Redis caching for frequently accessed public lists
- In-memory caching for authentication tokens
- CDN integration for static list assets

### Query Optimization
- Pagination limits to prevent large result sets
- Selective field retrieval to minimize data transfer
- Efficient filtering with proper database indexes

### Memory Management
- Stream processing for large list exports
- Garbage collection optimization for long-running processes
- Connection cleanup on request completion

## Troubleshooting Guide
Common issues and their resolution strategies:

### Authentication Errors
- **401 Unauthorized**: Invalid or expired Firebase token
- **403 Forbidden**: Insufficient permissions for requested operation
- **Solution**: Refresh authentication token and verify user roles

### Validation Failures
- **422 Unprocessable Entity**: Invalid input data structure
- **400 Bad Request**: Missing required fields or malformed JSON
- **Solution**: Validate client-side before sending requests

### Database Errors
- **500 Internal Server Error**: Database connection issues or query failures
- **404 Not Found**: Requested list does not exist
- **Solution**: Check database connectivity and verify resource IDs

### Rate Limiting
- **429 Too Many Requests**: Exceeded API rate limits
- **Solution**: Implement exponential backoff and request queuing

### Common Error Responses
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid list data provided",
    "details": ["Title is required", "Description exceeds maximum length"],
    "timestamp": "2024-01-01T00:00:00Z"
  }
}
```

**Section sources**
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

## Conclusion
The list CRUD operations provide a comprehensive API for managing smash lists in the application. The implementation follows best practices for authentication, validation, error handling, and performance optimization. The modular architecture allows for easy maintenance and extension while maintaining strong security boundaries and data integrity guarantees.

Key strengths include:
- Robust authentication and authorization mechanisms
- Comprehensive input validation and sanitization
- Efficient database operations with proper indexing
- Clear error responses and debugging information
- Scalable architecture supporting high concurrency

Future enhancements could include:
- GraphQL API support for more flexible querying
- Webhook notifications for list changes
- Advanced analytics and reporting features
- Enhanced caching strategies for improved performance