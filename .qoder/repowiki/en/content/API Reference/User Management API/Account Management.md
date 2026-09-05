# Account Management

<cite>
**Referenced Files in This Document**
- [merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [users/route.ts](file://src/app/api/users/route.ts)
- [users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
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
This document provides detailed API documentation for account management operations, focusing on:
- Guest-to-authenticated user merging process
- Account upgrade workflows and permission changes
- Identity management features during transitions
- Session handling and data migration safeguards
- Error handling and rollback procedures
- Security implications and user experience considerations

The merge endpoint combines guest sessions with authenticated accounts while preserving user data and preferences. It also supports account status changes, permission upgrades, and safe session transitions.

## Project Structure
Account management functionality is implemented across Next.js API routes and supporting libraries:
- API endpoints under src/app/api/users handle user operations and merging
- Core logic resides in src/lib for authentication, identity, and account upgrades
- Database schema and access are defined in src/db

```mermaid
graph TB
subgraph "API Routes"
A["/api/users/merge-guest"]
B["/api/users"]
C["/api/users/[uid]"]
end
subgraph "Libraries"
D["auth.ts"]
E["userIdentity.ts"]
F["accountUpgrades.ts"]
G["users.ts"]
end
subgraph "Database"
H["schema.ts"]
I["index.ts"]
end
A --> F
A --> E
A --> G
B --> G
C --> G
G --> H
G --> I
D --> E
F --> E
```

**Diagram sources**
- [merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [users/route.ts](file://src/app/api/users/route.ts)
- [users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [users.ts](file://src/lib/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

**Section sources**
- [merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [users/route.ts](file://src/app/api/users/route.ts)
- [users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

## Core Components
Key components involved in account management:
- Merge endpoint: Handles guest-to-authenticated user merging
- Authentication utilities: Manages session validation and token handling
- Identity management: Tracks user identities and relationships
- Account upgrades: Processes permission and status changes
- User repository: Provides database operations for user data

**Section sources**
- [merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [users.ts](file://src/lib/users.ts)

## Architecture Overview
The account management system follows a layered architecture:

```mermaid
sequenceDiagram
participant Client as "Client Application"
participant API as "Merge Endpoint"
participant Auth as "Authentication Service"
participant Identity as "Identity Manager"
participant Upgrades as "Account Upgrades"
participant DB as "Database"
Client->>API : POST /api/users/merge-guest
API->>Auth : Validate session tokens
Auth-->>API : Session validated
API->>Identity : Resolve guest and authenticated identities
Identity-->>API : Identity mapping
API->>Upgrades : Process account upgrade
Upgrades->>DB : Execute transaction
DB-->>Upgrades : Migration complete
Upgrades-->>API : Upgrade successful
API-->>Client : Merge result with updated session
Note over Client,DB : Complete merge workflow with error handling
```

**Diagram sources**
- [merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [users.ts](file://src/lib/users.ts)

## Detailed Component Analysis

### Merge Endpoint (/api/users/merge-guest)
The merge endpoint orchestrates the guest-to-authenticated user merging process:

```mermaid
flowchart TD
Start([Request Received]) --> ValidateInput["Validate Request Input"]
ValidateInput --> CheckAuth{"Valid Authentication?"}
CheckAuth --> |No| ReturnError["Return 401 Unauthorized"]
CheckAuth --> |Yes| LoadGuestData["Load Guest Session Data"]
LoadGuestData --> LoadUserData["Load Authenticated User Data"]
LoadUserData --> CheckConflicts{"Data Conflicts?"}
CheckConflicts --> |Yes| HandleConflict["Handle Data Conflicts"]
CheckConflicts --> |No| BeginTransaction["Begin Database Transaction"]
HandleConflict --> ResolveStrategy["Apply Resolution Strategy"]
ResolveStrategy --> BeginTransaction
BeginTransaction --> MigrateData["Migrate Guest Data to User Account"]
MigrateData --> UpdatePermissions["Update User Permissions"]
UpdatePermissions --> CreateSession["Create New Session"]
CreateSession --> CommitTx["Commit Transaction"]
CommitTx --> ReturnSuccess["Return Success Response"]
HandleError["Handle Errors"] --> Rollback["Rollback Transaction"]
Rollback --> ReturnError
ReturnSuccess --> End([Complete])
```

**Diagram sources**
- [merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [users.ts](file://src/lib/users.ts)

**Section sources**
- [merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)

### Authentication and Session Management
Authentication utilities provide secure session validation and token management:

```mermaid
classDiagram
class AuthService {
+validateToken(token) boolean
+getSession(userId) Session
+createSession(user) Session
+destroySession(sessionId) void
-verifySignature(token) boolean
-extractClaims(token) Claims
}
class SessionManager {
+getActiveSessions(userId) Session[]
+invalidateAllSessions(userId) void
+extendSession(sessionId) boolean
-cleanupExpiredSessions() void
}
class TokenValidator {
+validateFormat(token) boolean
+checkExpiration(token) boolean
+verifyIssuer(token) boolean
-decodePayload(token) Payload
}
AuthService --> SessionManager : "manages"
AuthService --> TokenValidator : "uses"
```

**Diagram sources**
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)

**Section sources**
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)

### Identity Management System
Identity management handles user identity resolution and relationship mapping:

```mermaid
erDiagram
USER {
uuid id PK
string email UK
string display_name
timestamp created_at
timestamp updated_at
enum status
}
GUEST_SESSION {
uuid id PK
string session_token
jsonb preferences
jsonb temporary_data
timestamp expires_at
}
IDENTITY_LINK {
uuid id PK
uuid guest_session_id FK
uuid user_id FK
timestamp linked_at
enum link_status
}
USER ||--o{ IDENTITY_LINK : has
GUEST_SESSION ||--o{ IDENTITY_LINK : links_to
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)

**Section sources**
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [schema.ts](file://src/db/schema.ts)

### Account Upgrade Workflow
Account upgrades process permission changes and status updates:

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Upgrade API"
participant Upgrades as "Upgrade Service"
participant DB as "Database"
participant Cache as "Cache Layer"
Client->>API : PUT /api/users/{uid}/upgrade
API->>Upgrades : Request upgrade processing
Upgrades->>DB : Check current permissions
DB-->>Upgrades : Current state
Upgrades->>Upgrades : Validate upgrade eligibility
Upgrades->>DB : Begin transaction
Upgrades->>DB : Update permissions
Upgrades->>DB : Log audit trail
Upgrades->>Cache : Invalidate user cache
Cache-->>Upgrades : Cache invalidated
Upgrades->>DB : Commit transaction
Upgrades-->>API : Upgrade successful
API-->>Client : Updated user state
Note over Client,Cache : Permission upgrade with caching
```

**Diagram sources**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [users.ts](file://src/lib/users.ts)
- [users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)

**Section sources**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)

## Dependency Analysis
The account management system has clear dependency relationships:

```mermaid
graph TB
subgraph "API Layer"
MergeAPI["merge-guest/route.ts"]
UsersAPI["users/route.ts"]
UserDetailAPI["users/[uid]/route.ts"]
end
subgraph "Business Logic"
AuthLib["auth.ts"]
IdentityLib["userIdentity.ts"]
UpgradeLib["accountUpgrades.ts"]
UsersLib["users.ts"]
end
subgraph "Data Layer"
Schema["schema.ts"]
DBIndex["index.ts"]
end
MergeAPI --> UpgradeLib
MergeAPI --> IdentityLib
MergeAPI --> AuthLib
UsersAPI --> UsersLib
UserDetailAPI --> UsersLib
UpgradeLib --> IdentityLib
UsersLib --> Schema
UsersLib --> DBIndex
IdentityLib --> Schema
AuthLib --> IdentityLib
```

**Diagram sources**
- [merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [users/route.ts](file://src/app/api/users/route.ts)
- [users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [users.ts](file://src/lib/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

**Section sources**
- [merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [users/route.ts](file://src/app/api/users/route.ts)
- [users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [users.ts](file://src/lib/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [index.ts](file://src/db/index.ts)

## Performance Considerations
- Database transactions should be kept minimal to reduce lock contention
- Cache invalidation should be targeted to avoid unnecessary cache misses
- Batch operations for large data migrations improve performance
- Connection pooling should be configured for optimal database throughput
- Asynchronous processing for non-critical operations reduces request latency

## Troubleshooting Guide
Common issues and their resolutions:

### Merge Failures
- **Data conflicts**: Review conflict resolution strategies and implement appropriate merge rules
- **Permission errors**: Verify user roles and authorization levels
- **Session inconsistencies**: Ensure proper session cleanup and recreation

### Authentication Issues
- **Token validation failures**: Check token expiration and signature verification
- **Session timeouts**: Implement proper session renewal mechanisms
- **Cross-origin issues**: Configure CORS policies appropriately

### Database Errors
- **Constraint violations**: Validate data integrity before migration
- **Deadlocks**: Implement retry logic with exponential backoff
- **Connection limits**: Monitor and adjust connection pool settings

**Section sources**
- [merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)

## Conclusion
The account management system provides robust guest-to-authenticated user merging capabilities with comprehensive error handling and security measures. The modular architecture allows for easy maintenance and scaling while ensuring data integrity throughout the migration process. Proper session management and identity resolution ensure seamless user experiences during account transitions.