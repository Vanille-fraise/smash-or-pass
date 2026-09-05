# User Profile Operations

<cite>
**Referenced Files in This Document**
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [validators.ts](file://src/lib/validators.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)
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
This document provides detailed API documentation for user profile operations, including creating, retrieving, and updating user profiles. It covers authentication requirements, request/response schemas, validation rules, error responses, and common use cases. The endpoints are implemented as Next.js App Router API routes with database access via Drizzle ORM and authentication handled through Firebase Admin SDK.

## Project Structure
User profile functionality is organized under the Next.js App Router API routes:
- Users list endpoint for creation and listing
- Individual user endpoints for retrieval and updates
- Avatar upload endpoint for profile images
- Guest merge endpoint for account consolidation

```mermaid
graph TB
subgraph "API Routes"
A["GET /api/users"]
B["POST /api/users"]
C["GET /api/users/:uid"]
D["PUT /api/users/:uid"]
E["POST /api/users/:uid/avatar"]
F["POST /api/users/merge-guest"]
end
subgraph "Services"
G["Auth Service"]
H["User Repository"]
I["Validators"]
end
subgraph "Database"
J["Users Table"]
end
A --> H
B --> G
B --> H
C --> H
D --> H
E --> H
F --> H
G --> |Validates JWT| B
G --> |Validates JWT| C
G --> |Validates JWT| D
G --> |Validates JWT| E
G --> |Validates JWT| F
H --> J
I --> B
I --> D
```

**Diagram sources**
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [auth.ts](file://src/lib/auth.ts)

**Section sources**
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)

## Core Components
The user profile system consists of several key components working together to provide comprehensive user management functionality.

### Authentication Layer
Authentication is handled through Firebase Admin SDK, validating JWT tokens for protected endpoints. The auth service ensures only authenticated users can perform sensitive operations like creating or updating profiles.

### User Repository
The repository layer abstracts database operations using Drizzle ORM, providing methods for CRUD operations on user profiles with proper error handling and data validation.

### Validation Layer
Input validation is performed using custom validators that check field types, formats, and business rules before processing requests.

**Section sources**
- [auth.ts](file://src/lib/auth.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [validators.ts](file://src/lib/validators.ts)

## Architecture Overview
The user profile API follows a layered architecture pattern with clear separation of concerns between routing, business logic, and data access layers.

```mermaid
sequenceDiagram
participant Client as "Client Application"
participant API as "Next.js API Route"
participant Auth as "Auth Service"
participant Repo as "User Repository"
participant DB as "Database"
Client->>API : POST /api/users (Create Profile)
API->>Auth : Validate JWT Token
Auth-->>API : Valid User Context
API->>Repo : Create UserProfile(data)
Repo->>DB : INSERT INTO users
DB-->>Repo : Created User Record
Repo-->>API : User Profile Object
API-->>Client : 201 Created + User Data
Note over Client,DB : Request Flow for Profile Creation
```

**Diagram sources**
- [route.ts](file://src/app/api/users/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [users.ts](file://src/db/repositories/users.ts)

## Detailed Component Analysis

### GET /api/users - List Users
Retrieves a paginated list of users with optional filtering capabilities.

#### Request
- **Method**: GET
- **Headers**: 
  - Authorization: Bearer {jwt_token}
- **Query Parameters**:
  - page: number (optional, default: 1)
  - limit: number (optional, default: 20)
  - search: string (optional, for username/email search)

#### Response
- **Status Code**: 200 OK
- **Body**:
```json
{
  "users": [
    {
      "id": "uuid-string",
      "username": "string",
      "email": "string",
      "displayName": "string",
      "avatarUrl": "string",
      "createdAt": "ISO timestamp",
      "updatedAt": "ISO timestamp"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "hasMore": true
  }
}
```

#### Error Responses
- **401 Unauthorized**: Missing or invalid authentication token
- **500 Internal Server Error**: Database connection issues

**Section sources**
- [route.ts](file://src/app/api/users/route.ts)

### POST /api/users - Create User Profile
Creates a new user profile with authentication required.

#### Request
- **Method**: POST
- **Headers**:
  - Authorization: Bearer {jwt_token}
  - Content-Type: application/json
- **Body**:
```json
{
  "username": "string (required, min 3 chars, max 30 chars)",
  "email": "string (required, valid email format)",
  "displayName": "string (optional, max 50 chars)",
  "bio": "string (optional, max 500 chars)"
}
```

#### Field Validation Rules
- **username**: Required, alphanumeric with underscores, 3-30 characters
- **email**: Required, valid email format, must be unique
- **displayName**: Optional, max 50 characters
- **bio**: Optional, max 500 characters

#### Response
- **Status Code**: 201 Created
- **Body**:
```json
{
  "user": {
    "id": "uuid-string",
    "username": "string",
    "email": "string",
    "displayName": "string",
    "avatarUrl": null,
    "createdAt": "ISO timestamp",
    "updatedAt": "ISO timestamp"
  }
}
```

#### Error Responses
- **400 Bad Request**: Invalid input data or validation errors
- **401 Unauthorized**: Missing or invalid authentication token
- **409 Conflict**: Username or email already exists
- **500 Internal Server Error**: Database operation failed

**Section sources**
- [route.ts](file://src/app/api/users/route.ts)
- [validators.ts](file://src/lib/validators.ts)

### GET /api/users/:uid - Get User Profile
Retrieves a specific user's profile by ID.

#### Request
- **Method**: GET
- **Headers**:
  - Authorization: Bearer {jwt_token}
- **Path Parameters**:
  - uid: string (required, valid UUID format)

#### Response
- **Status Code**: 200 OK
- **Body**:
```json
{
  "user": {
    "id": "uuid-string",
    "username": "string",
    "email": "string",
    "displayName": "string",
    "avatarUrl": "string",
    "bio": "string",
    "createdAt": "ISO timestamp",
    "updatedAt": "ISO timestamp"
  }
}
```

#### Error Responses
- **401 Unauthorized**: Missing or invalid authentication token
- **404 Not Found**: User not found
- **400 Bad Request**: Invalid user ID format

**Section sources**
- [route.ts](file://src/app/api/users/[uid]/route.ts)

### PUT /api/users/:uid - Update User Profile
Updates an existing user profile with partial update support.

#### Request
- **Method**: PUT
- **Headers**:
  - Authorization: Bearer {jwt_token}
  - Content-Type: application/json
- **Path Parameters**:
  - uid: string (required, valid UUID format)
- **Body** (partial updates supported):
```json
{
  "username": "string (optional, min 3 chars, max 30 chars)",
  "email": "string (optional, valid email format)",
  "displayName": "string (optional, max 50 chars)",
  "bio": "string (optional, max 500 chars)"
}
```

#### Partial Update Support
Only provided fields will be updated. Unspecified fields retain their current values.

#### Response
- **Status Code**: 200 OK
- **Body**:
```json
{
  "user": {
    "id": "uuid-string",
    "username": "string",
    "email": "string",
    "displayName": "string",
    "avatarUrl": "string",
    "bio": "string",
    "createdAt": "ISO timestamp",
    "updatedAt": "ISO timestamp"
  }
}
```

#### Error Responses
- **400 Bad Request**: Invalid input data or validation errors
- **401 Unauthorized**: Missing or invalid authentication token
- **403 Forbidden**: Attempting to update another user's profile
- **404 Not Found**: User not found
- **409 Conflict**: Username or email already exists

**Section sources**
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [validators.ts](file://src/lib/validators.ts)

### POST /api/users/:uid/avatar - Upload Profile Avatar
Uploads a new avatar image for a user profile.

#### Request
- **Method**: POST
- **Headers**:
  - Authorization: Bearer {jwt_token}
  - Content-Type: multipart/form-data
- **Path Parameters**:
  - uid: string (required, valid UUID format)
- **Form Data**:
  - file: File (required, image format, max 5MB)

#### Supported Image Formats
- JPEG (.jpg, .jpeg)
- PNG (.png)
- WebP (.webp)

#### Response
- **Status Code**: 200 OK
- **Body**:
```json
{
  "message": "Avatar uploaded successfully",
  "avatarUrl": "https://cdn.example.com/avatars/uuid.jpg"
}
```

#### Error Responses
- **400 Bad Request**: Invalid file format or size exceeds limit
- **401 Unauthorized**: Missing or invalid authentication token
- **403 Forbidden**: Attempting to update another user's avatar
- **404 Not Found**: User not found
- **500 Internal Server Error**: File upload failed

**Section sources**
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

### POST /api/users/merge-guest - Merge Guest Account
Merges guest user data into an authenticated user's profile.

#### Request
- **Method**: POST
- **Headers**:
  - Authorization: Bearer {jwt_token}
- **Body**:
```json
{
  "guestUserId": "string (required, UUID of guest user)"
}
```

#### Response
- **Status Code**: 200 OK
- **Body**:
```json
{
  "message": "Guest account merged successfully",
  "user": {
    "id": "uuid-string",
    "username": "string",
    "email": "string",
    "displayName": "string",
    "avatarUrl": "string",
    "createdAt": "ISO timestamp",
    "updatedAt": "ISO timestamp"
  }
}
```

#### Error Responses
- **400 Bad Request**: Invalid guest user ID format
- **401 Unauthorized**: Missing or invalid authentication token
- **404 Not Found**: Guest user not found
- **409 Conflict**: Accounts cannot be merged due to conflicts

**Section sources**
- [route.ts](file://src/app/api/users/merge-guest/route.ts)

## Dependency Analysis
The user profile system has well-defined dependencies between components with clear separation of concerns.

```mermaid
graph TD
subgraph "API Layer"
A["users/route.ts"]
B["users/[uid]/route.ts"]
C["users/[uid]/avatar/route.ts"]
D["users/merge-guest/route.ts"]
end
subgraph "Service Layer"
E["lib/auth.ts"]
F["lib/validators.ts"]
G["lib/userIdentity.ts"]
end
subgraph "Data Layer"
H["db/repositories/users.ts"]
I["db/schema.ts"]
end
A --> E
A --> F
A --> H
B --> E
B --> F
B --> H
C --> E
C --> H
D --> E
D --> H
H --> I
E --> G
```

**Diagram sources**
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [validators.ts](file://src/lib/validators.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)

## Performance Considerations
- **Database Indexing**: Ensure proper indexing on frequently queried fields like username and email
- **Pagination**: Implement cursor-based pagination for large user lists
- **Caching**: Consider caching user profile data with appropriate cache invalidation strategies
- **Image Optimization**: Resize and optimize uploaded avatars to reduce storage and bandwidth usage
- **Connection Pooling**: Configure optimal database connection pool settings for concurrent requests

## Troubleshooting Guide

### Common Authentication Issues
- **401 Unauthorized Errors**: Verify JWT token validity and expiration
- **Token Format**: Ensure proper Bearer token format in Authorization header
- **Firebase Configuration**: Check Firebase Admin SDK configuration

### Validation Errors
- **Field Length Limits**: Verify input strings don't exceed maximum lengths
- **Email Format**: Use proper email validation patterns
- **Username Constraints**: Ensure usernames meet alphanumeric and length requirements

### Database Errors
- **Connection Issues**: Check database connectivity and credentials
- **Unique Constraints**: Handle duplicate username/email conflicts appropriately
- **Transaction Rollbacks**: Implement proper error handling for failed transactions

**Section sources**
- [auth.ts](file://src/lib/auth.ts)
- [validators.ts](file://src/lib/validators.ts)
- [users.ts](file://src/db/repositories/users.ts)

## Conclusion
The user profile API provides comprehensive functionality for managing user accounts with robust authentication, validation, and error handling. The modular architecture ensures maintainability and scalability while providing a clean interface for client applications. Proper implementation of these endpoints enables complete user profile lifecycle management from creation through updates and avatar uploads.