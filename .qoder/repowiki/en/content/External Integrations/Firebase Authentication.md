# Firebase Authentication

<cite>
**Referenced Files in This Document**
- [firebase.ts](file://src/lib/firebase.ts)
- [auth.ts](file://src/lib/auth.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [firebaseAuthErrorMessage.ts](file://src/lib/firebaseAuthErrorMessage.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)
- [route.ts](file://src/api/reviews/route.ts)
- [route.ts](file://src/api/smash-lists/route.ts)
- [route.ts](file://src/api/users/route.ts)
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
10. [Appendices](#appendices)

## Introduction
This document explains how Firebase Authentication is integrated into the Smash or Pass application. It covers project setup, authentication providers (Google and Email/Password), security rules, client-side flows (registration, login, session management, token handling), global state via AuthContext, server-side operations with firebase-admin, protected routes, role-based access control, user profile synchronization, error handling, offline support, and debugging techniques.

## Project Structure
Firebase-related code is organized across client libraries, context/state, UI components, hooks, API routes, and utilities:
- Client initialization and provider configuration live under src/lib/firebase.ts
- Client auth helpers and prompts are in src/lib/auth.ts and src/lib/authPrompts.ts
- Global auth state is provided by src/context/AuthContext.tsx
- Server-side admin SDK usage is in src/lib/firebaseAdmin.ts
- Token-aware fetch wrapper is in src/lib/authFetch.ts
- Error message mapping is in src/lib/firebaseAuthErrorMessage.ts
- UI for authentication is in src/components/AuthModal.tsx
- Hook to trigger auth prompts is in src/hooks/useAuthPrompt.ts
- User identity and profile utilities are in src/lib/userIdentity.ts and src/lib/users.ts
- Protected API routes demonstrate server-side verification and RBAC

```mermaid
graph TB
subgraph "Client"
A["AuthContext.tsx"]
B["AuthModal.tsx"]
C["useAuthPrompt.ts"]
D["auth.ts"]
E["authPrompts.ts"]
F["authFetch.ts"]
G["firebase.ts"]
end
subgraph "Server"
H["firebaseAdmin.ts"]
I["API Routes"]
end
A --> D
B --> C
C --> D
D --> G
F --> H
I --> H
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts](file://src/api/reviews/route.ts)
- [route.ts](file://src/api/smash-lists/route.ts)
- [route.ts](file://src/api/users/route.ts)

**Section sources**
- [firebase.ts](file://src/lib/firebase.ts)
- [auth.ts](file://src/lib/auth.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [firebaseAuthErrorMessage.ts](file://src/lib/firebaseAuthErrorMessage.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)
- [route.ts](file://src/api/reviews/route.ts)
- [route.ts](file://src/api/smash-lists/route.ts)
- [route.ts](file://src/api/users/route.ts)

## Core Components
- Firebase client initialization and provider setup:
  - Initializes Firebase app and configures Google and Email/Password providers
  - Exports typed functions for sign-in, sign-up, sign-out, and token retrieval
- AuthContext:
  - Provides global auth state (user, loading, errors) and actions (login, register, logout)
  - Subscribes to auth state changes and persists session across navigation
- Client auth helpers:
  - Encapsulates provider-specific flows and prompt orchestration
  - Normalizes error messages and returns consistent results
- Token-aware fetch:
  - Attaches Firebase ID tokens to outgoing requests for server validation
- Server-side admin SDK:
  - Verifies ID tokens, reads user metadata, and performs privileged operations
- UI and hooks:
  - Modal-driven auth flows and a hook to trigger prompts from anywhere in the app

**Section sources**
- [firebase.ts](file://src/lib/firebase.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)

## Architecture Overview
The authentication architecture combines client-side Firebase Auth with Next.js API routes secured by firebase-admin. The flow ensures that sensitive operations are validated server-side while providing a responsive client experience.

```mermaid
sequenceDiagram
participant U as "User"
participant UI as "AuthModal.tsx"
participant AC as "AuthContext.tsx"
participant CL as "auth.ts / authPrompts.ts"
participant FB as "Firebase Client"
participant FE as "Next.js Pages/Components"
participant API as "API Routes"
participant SA as "firebaseAdmin.ts"
U->>UI : "Open Auth Modal"
UI->>AC : "Trigger login/register action"
AC->>CL : "Call provider-specific flow"
CL->>FB : "signInWithPopup / createUserWithEmailAndPassword"
FB-->>CL : "AuthResult { user, idToken }"
CL-->>AC : "Update state and persist session"
AC-->>FE : "Re-render with authenticated user"
FE->>API : "Protected request with token"
API->>SA : "Verify ID token"
SA-->>API : "Decoded claims"
API-->>FE : "Authorized response"
```

**Diagram sources**
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [route.ts](file://src/api/reviews/route.ts)
- [route.ts](file://src/api/smash-lists/route.ts)
- [route.ts](file://src/api/users/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

## Detailed Component Analysis

### Firebase Client Initialization and Providers
- Initializes the Firebase app using environment variables
- Configures Google and Email/Password providers
- Exports typed helper methods for common auth operations

```mermaid
flowchart TD
Start(["Init Firebase"]) --> LoadEnv["Load env vars"]
LoadEnv --> CreateApp["Create Firebase App"]
CreateApp --> ConfigureProviders["Configure Providers"]
ConfigureProviders --> ExportHelpers["Export Auth Helpers"]
ExportHelpers --> Ready(["Ready for use"])
```

**Diagram sources**
- [firebase.ts](file://src/lib/firebase.ts)

**Section sources**
- [firebase.ts](file://src/lib/firebase.ts)

### AuthContext: Global State Management
- Maintains current user, loading status, and error messages
- Subscribes to onAuthStateChanged to keep UI in sync
- Provides actions to sign in, sign up, and sign out
- Persists session across page reloads by reading local storage

```mermaid
classDiagram
class AuthContext {
+user
+loading
+error
+login(provider)
+register(email,password)
+logout()
+refreshSession()
}
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

### Client Auth Helpers and Prompts
- Encapsulates provider-specific flows (Google popup, email/password)
- Orchestrates prompts and handles edge cases (account exists, network errors)
- Normalizes error messages using a dedicated mapping utility

```mermaid
sequenceDiagram
participant UI as "AuthModal.tsx"
participant Hook as "useAuthPrompt.ts"
participant Helper as "auth.ts"
participant Prompts as "authPrompts.ts"
participant FB as "Firebase Client"
UI->>Hook : "onLoginClick()"
Hook->>Helper : "promptSignIn(provider)"
Helper->>Prompts : "buildPromptConfig()"
Prompts-->>Helper : "config { type, options }"
Helper->>FB : "execute provider flow"
FB-->>Helper : "result { user, idToken }"
Helper-->>Hook : "success/error"
Hook-->>UI : "update modal state"
```

**Diagram sources**
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [firebase.ts](file://src/lib/firebase.ts)

**Section sources**
- [auth.ts](file://src/lib/auth.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)

### Token-Aware Fetch Wrapper
- Retrieves the current ID token and attaches it to outgoing requests
- Handles token refresh and expiration gracefully
- Centralizes authorization headers for all authenticated calls

```mermaid
flowchart TD
ReqStart(["Request Start"]) --> GetToken["Get ID Token"]
GetToken --> TokenOK{"Token available?"}
TokenOK --> |No| Refresh["Refresh token if possible"]
Refresh --> TokenOK
TokenOK --> |Yes| Attach["Attach Authorization header"]
Attach --> Send["Send Request"]
Send --> Resp["Receive Response"]
Resp --> End(["Return Response"])
```

**Diagram sources**
- [authFetch.ts](file://src/lib/authFetch.ts)

**Section sources**
- [authFetch.ts](file://src/lib/authFetch.ts)

### Server-Side Admin SDK Usage
- Verifies incoming ID tokens in API routes
- Reads user metadata and custom claims for authorization decisions
- Performs privileged operations only after successful verification

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant API as "API Route"
participant Admin as "firebaseAdmin.ts"
FE->>API : "POST /api/resource with ID token"
API->>Admin : "verifyIdToken(token)"
Admin-->>API : "decodedClaims"
API->>API : "Check roles/permissions"
API-->>FE : "Authorized data or error"
```

**Diagram sources**
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts](file://src/api/reviews/route.ts)
- [route.ts](file://src/api/smash-lists/route.ts)
- [route.ts](file://src/api/users/route.ts)

**Section sources**
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts](file://src/api/reviews/route.ts)
- [route.ts](file://src/api/smash-lists/route.ts)
- [route.ts](file://src/api/users/route.ts)

### Protected Routes and Role-Based Access Control
- API routes verify tokens before processing requests
- Custom claims or user metadata can enforce roles (e.g., admin, moderator)
- Unauthorized or expired tokens result in explicit error responses

```mermaid
flowchart TD
In(["Incoming Request"]) --> Verify["Verify ID Token"]
Verify --> Valid{"Valid?"}
Valid --> |No| Deny["Return 401/403"]
Valid --> |Yes| CheckRole["Check Claims/Roles"]
CheckRole --> Allowed{"Allowed?"}
Allowed --> |No| Deny
Allowed --> |Yes| Process["Process Request"]
Process --> Out(["Response"])
```

**Diagram sources**
- [route.ts](file://src/api/reviews/route.ts)
- [route.ts](file://src/api/smash-lists/route.ts)
- [route.ts](file://src/api/users/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

**Section sources**
- [route.ts](file://src/api/reviews/route.ts)
- [route.ts](file://src/api/smash-lists/route.ts)
- [route.ts](file://src/api/users/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

### User Profile Synchronization
- On first login or profile update, synchronize Firestore fields with Firebase Auth metadata
- Maintain consistent display name, avatar URL, and custom attributes
- Handle conflicts between client updates and server writes

```mermaid
sequenceDiagram
participant UI as "Profile UI"
participant AC as "AuthContext.tsx"
participant Users as "users.ts"
participant FB as "Firebase Client"
UI->>AC : "Save profile changes"
AC->>Users : "syncUserProfile(user)"
Users->>FB : "Update Firestore document"
FB-->>Users : "Write success"
Users-->>AC : "Persist updated metadata"
AC-->>UI : "Render updated profile"
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [users.ts](file://src/lib/users.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [firebase.ts](file://src/lib/firebase.ts)

**Section sources**
- [users.ts](file://src/lib/users.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

## Dependency Analysis
- Client dependencies:
  - AuthContext depends on auth helpers and Firebase client
  - UI components depend on AuthContext and hooks
- Server dependencies:
  - API routes depend on firebase-admin for token verification
  - Token-aware fetch bridges client and server securely

```mermaid
graph LR
AC["AuthContext.tsx"] --> AUTH["auth.ts"]
AC --> PROMPTS["authPrompts.ts"]
AUTH --> FB["firebase.ts"]
UI["AuthModal.tsx"] --> AC
HOOK["useAuthPrompt.ts"] --> AUTH
FETCH["authFetch.ts"] --> ADMIN["firebaseAdmin.ts"]
API["API Routes"] --> ADMIN
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts](file://src/api/reviews/route.ts)
- [route.ts](file://src/api/smash-lists/route.ts)
- [route.ts](file://src/api/users/route.ts)

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts](file://src/api/reviews/route.ts)
- [route.ts](file://src/api/smash-lists/route.ts)
- [route.ts](file://src/api/users/route.ts)

## Performance Considerations
- Minimize re-renders by memoizing auth state and avoiding unnecessary subscriptions
- Batch profile updates to reduce Firestore write operations
- Cache ID tokens locally and refresh only when necessary
- Use server-side token verification once per request and avoid redundant checks
- Implement optimistic UI updates with rollback on failure

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and strategies:
- Invalid or expired tokens:
  - Ensure token refresh logic is invoked before making requests
  - Validate server-side token signatures and check expiration timestamps
- Provider configuration errors:
  - Verify allowed domains and redirect URIs in Firebase console
  - Confirm provider enablement and client IDs match environment variables
- Network and offline behavior:
  - Handle transient errors and retry with exponential backoff
  - Persist minimal session state to allow offline login attempts
- Error message normalization:
  - Map Firebase error codes to user-friendly messages
  - Log detailed error contexts for debugging without exposing sensitive data

**Section sources**
- [firebaseAuthErrorMessage.ts](file://src/lib/firebaseAuthErrorMessage.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

## Conclusion
Firebase Authentication in Smash or Pass is implemented with a clear separation between client and server responsibilities. The client manages user interactions and session state, while server-side verification enforces security and role-based access. By centralizing auth logic, normalizing errors, and synchronizing profiles consistently, the application delivers a robust and secure authentication experience.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Setup Checklist
- Create a Firebase project and enable Google and Email/Password providers
- Add required environment variables for client initialization
- Configure allowed domains and redirect URIs in the Firebase console
- Set up service account credentials for firebase-admin
- Define Firestore security rules aligned with your RBAC model

[No sources needed since this section provides general guidance]