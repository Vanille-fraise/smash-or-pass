# Authentication API

<cite>
**Referenced Files in This Document**
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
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
This document provides comprehensive API documentation for authentication endpoints and flows in the Smash or Pass application. It covers Firebase Authentication integration, user session management, security protocols, login/logout behavior, token handling, session validation, error responses, authentication headers, JWT tokens, session cookies, guest user handling, account merging, and profile completion workflows. The goal is to enable both technical and non-technical users to understand how authentication works end-to-end across client and server components.

## Project Structure
Authentication spans multiple layers:
- Client-side SDK and context for managing Firebase Auth state and UI prompts
- Server-side Admin SDK for secure operations and token verification
- API routes for user data access and guest account merging
- UI modals for login, logout, and profile completion prompts

```mermaid
graph TB
subgraph "Client"
AC["AuthContext.tsx"]
AM["AuthModal.tsx"]
CPM["CompleteProfileModal.tsx"]
AF["authFetch.ts"]
end
subgraph "Libraries"
FB["firebase.ts"]
FBA["firebaseAdmin.ts"]
AUTH["auth.ts"]
end
subgraph "API Routes"
URoute["users/route.ts"]
UIDRoute["users/[uid]/route.ts"]
UAvatar["users/[uid]/avatar/route.ts"]
MergeGuest["users/merge-guest/route.ts"]
end
AC --> FB
AM --> AC
CPM --> AC
AF --> AUTH
AF --> FB
URoute --> FBA
UIDRoute --> FBA
UAvatar --> FBA
MergeGuest --> FBA
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [auth.ts](file://src/lib/auth.ts)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)

**Section sources**
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)

## Core Components
- Firebase client initialization and auth provider configuration
- Admin SDK setup for server-side token verification and privileged operations
- Centralized auth utilities for token retrieval and request augmentation
- React context for global auth state and actions (login, logout, refresh)
- API routes that enforce authentication and handle user data and merging

Key responsibilities:
- Client SDK manages sign-in/out, email/password, Google, and other providers
- Admin SDK verifies ID tokens and performs server-only tasks
- Context exposes current user, loading states, and triggers UI prompts
- API routes validate requests via ID tokens and return user-scoped data

**Section sources**
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

## Architecture Overview
The authentication architecture follows a standard pattern:
- Client uses Firebase Auth SDK to authenticate users and obtain ID tokens
- Requests to protected API routes include the ID token in an Authorization header
- Server validates the token using Firebase Admin SDK before processing
- Session state is maintained on the client; server remains stateless

```mermaid
sequenceDiagram
participant User as "User"
participant Client as "Client App"
participant FB as "Firebase Auth"
participant API as "Next.js API Route"
participant Admin as "Firebase Admin SDK"
User->>Client : "Initiate Login"
Client->>FB : "signInWithCredential(provider)"
FB-->>Client : "ID Token + User Profile"
Client->>API : "GET /api/users/me with Authorization : Bearer <token>"
API->>Admin : "verifyIdToken(token)"
Admin-->>API : "Decoded claims"
API-->>Client : "User data response"
```

**Diagram sources**
- [firebase.ts](file://src/lib/firebase.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts](file://src/app/api/users/route.ts)

## Detailed Component Analysis

### Firebase Client Integration
- Initializes Firebase app and auth instance
- Configures providers (email/password, Google, etc.)
- Exports auth instance for use across the app

Security considerations:
- Ensure environment variables are set securely
- Restrict sensitive operations to server-side via Admin SDK

**Section sources**
- [firebase.ts](file://src/lib/firebase.ts)

### Firebase Admin Integration
- Initializes Admin SDK with service account credentials
- Provides functions to verify ID tokens and manage users server-side

Security considerations:
- Keep service account keys secret
- Use minimal permissions for service accounts

**Section sources**
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

### Auth Utilities
- Retrieves current ID token from Firebase Auth
- Augments fetch calls with Authorization header
- Handles token refresh and network errors

Usage patterns:
- Wrap all authenticated API calls with the provided fetch wrapper
- Handle 401/403 by prompting re-authentication or redirecting to login

**Section sources**
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)

### Auth Context
- Maintains current user, loading state, and error state
- Provides login/logout methods and triggers UI prompts
- Integrates with modals for login and profile completion

State transitions:
- Unauthenticated -> Prompted -> Authenticated
- Authenticated -> Profile Incomplete -> Profile Complete

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

### Auth Modal
- Presents login options (email/password, Google)
- Handles credential submission and error display
- Redirects to dashboard upon successful login

Error handling:
- Displays Firebase-specific error messages
- Guides users through common issues (invalid credentials, network errors)

**Section sources**
- [AuthModal.tsx](file://src/components/AuthModal.tsx)

### Complete Profile Modal
- Prompts users to complete required profile fields
- Integrates with user update endpoints
- Ensures minimum profile completeness before granting full access

Workflow:
- Detect incomplete profile after login
- Show modal with form fields
- Update profile and proceed to dashboard

**Section sources**
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)

### Users API Routes

#### GET /api/users
- Purpose: Retrieve current user's profile data
- Authentication: Requires valid ID token in Authorization header
- Response: User profile object with basic fields
- Error Responses:
  - 401 Unauthorized: Missing or invalid token
  - 500 Internal Server Error: Server-side processing failure

#### GET /api/users/[uid]
- Purpose: Retrieve specific user's profile by UID
- Authentication: Requires admin privileges or self-access validation
- Response: User profile object
- Error Responses:
  - 401 Unauthorized: Invalid token
  - 403 Forbidden: Insufficient permissions
  - 404 Not Found: User not found

#### POST /api/users/[uid]/avatar
- Purpose: Upload/update user avatar image
- Authentication: Requires valid ID token and ownership validation
- Request Body: Multipart form with image file
- Response: Updated user profile with avatar URL
- Error Responses:
  - 400 Bad Request: Invalid file format or size
  - 401 Unauthorized: Missing or invalid token
  - 403 Forbidden: Not the owner
  - 500 Internal Server Error: Storage/upload failure

#### POST /api/users/merge-guest
- Purpose: Merge guest user data into authenticated account
- Authentication: Requires valid ID token
- Request Body: Guest user data to merge
- Response: Merged user profile with combined data
- Error Responses:
  - 400 Bad Request: Invalid merge payload
  - 401 Unauthorized: Missing or invalid token
  - 409 Conflict: Data conflicts during merge
  - 500 Internal Server Error: Merge operation failed

**Section sources**
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)

### Authentication Flow Sequence
```mermaid
sequenceDiagram
participant UI as "AuthModal"
participant FB as "Firebase Auth"
participant API as "Users API"
participant Admin as "Firebase Admin"
UI->>FB : "signInWithEmailAndPassword(email, password)"
FB-->>UI : "User + ID Token"
UI->>API : "GET /api/users with Authorization : Bearer <token>"
API->>Admin : "verifyIdToken(token)"
Admin-->>API : "Claims verified"
API-->>UI : "User profile data"
UI->>UI : "Update AuthContext state"
```

**Diagram sources**
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [firebase.ts](file://src/lib/firebase.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts](file://src/app/api/users/route.ts)

### Guest Account Merge Flow
```mermaid
flowchart TD
Start(["Start Merge Process"]) --> CheckAuth{"User Authenticated?"}
CheckAuth --> |No| RedirectLogin["Redirect to Login"]
CheckAuth --> |Yes| ValidatePayload["Validate Guest Data Payload"]
ValidatePayload --> Valid{"Valid Payload?"}
Valid --> |No| ReturnError["Return 400 Bad Request"]
Valid --> |Yes| VerifyToken["Verify ID Token"]
VerifyToken --> Verified{"Token Valid?"}
Verified --> |No| ReturnUnauthorized["Return 401 Unauthorized"]
Verified --> |Yes| PerformMerge["Perform Data Merge"]
PerformMerge --> Success{"Merge Successful?"}
Success --> |No| ReturnConflict["Return 409 Conflict"]
Success --> |Yes| ReturnSuccess["Return Merged Profile"]
RedirectLogin --> End(["End"])
ReturnError --> End
ReturnUnauthorized --> End
ReturnConflict --> End
ReturnSuccess --> End
```

**Diagram sources**
- [route.ts](file://src/app/api/users/merge-guest/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

## Dependency Analysis
Authentication components have clear separation of concerns:
- Client SDK handles user authentication and token management
- Admin SDK provides server-side token verification
- API routes enforce authentication and business logic
- UI components manage user interactions and state presentation

```mermaid
graph LR
FB["firebase.ts"] --> AC["AuthContext.tsx"]
FB --> AM["AuthModal.tsx"]
AUTH["auth.ts"] --> AF["authFetch.ts"]
FBA["firebaseAdmin.ts"] --> UR["users/route.ts"]
FBA --> UIDR["users/[uid]/route.ts"]
FBA --> UA["users/[uid]/avatar/route.ts"]
FBA --> MG["users/merge-guest/route.ts"]
AC --> AM
AC --> CPM["CompleteProfileModal.tsx"]
```

**Diagram sources**
- [firebase.ts](file://src/lib/firebase.ts)
- [auth.ts](file://src/lib/auth.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)

**Section sources**
- [firebase.ts](file://src/lib/firebase.ts)
- [auth.ts](file://src/lib/auth.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)

## Performance Considerations
- Token caching: Store ID tokens locally to avoid repeated authentication
- Lazy loading: Load authentication modules only when needed
- Connection pooling: Reuse database connections for user data queries
- Image optimization: Compress and resize avatar images before upload
- Rate limiting: Implement rate limiting on authentication endpoints to prevent brute force attacks

## Troubleshooting Guide
Common authentication issues and solutions:
- **401 Unauthorized**: Verify ID token is present and valid in Authorization header
- **403 Forbidden**: Check user permissions and ownership validation
- **Network Errors**: Ensure Firebase configuration is correct and network connectivity is stable
- **Invalid Credentials**: Guide users to reset passwords or check email addresses
- **Session Timeout**: Implement automatic token refresh mechanisms
- **Profile Completion**: Ensure all required fields are filled before granting full access

Error handling strategies:
- Display user-friendly error messages
- Log detailed error information for debugging
- Implement retry logic for transient failures
- Provide clear guidance for resolving authentication issues

**Section sources**
- [authFetch.ts](file://src/lib/authFetch.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [route.ts](file://src/app/api/users/route.ts)
- [route.ts](file://src/app/api/users/[uid]/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts](file://src/app/api/users/merge-guest/route.ts)

## Conclusion
The Smash or Pass authentication system provides a robust, secure foundation for user management. By leveraging Firebase Authentication for client-side identity and Firebase Admin SDK for server-side verification, the application maintains strong security while providing a seamless user experience. The modular architecture allows for easy extension and maintenance, while comprehensive error handling ensures reliable operation in various scenarios.

Key benefits:
- Secure token-based authentication
- Stateless server architecture
- Comprehensive error handling
- Flexible user profile management
- Guest account merging capabilities

For future enhancements, consider implementing:
- Multi-factor authentication support
- Advanced session management with refresh tokens
- Enhanced audit logging for security monitoring
- Additional social authentication providers
- Improved error reporting and analytics