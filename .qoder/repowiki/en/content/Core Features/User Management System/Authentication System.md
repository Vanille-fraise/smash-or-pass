# Authentication System

<cite>
**Referenced Files in This Document**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [route.ts (merge-guest)](file://src/app/api/users/merge-guest/route.ts)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)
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
This document explains the authentication system implemented with Firebase and Next.js. It covers client-side Firebase authentication, global state management via a React Context provider, server-side operations using the Firebase Admin SDK, session handling, guest user support, and integration points with API routes and UI components such as the authentication modal and prompt hooks. The goal is to provide both conceptual understanding and practical guidance for developers working with or extending the authentication flows.

## Project Structure
The authentication logic spans several layers:
- Client-side context and hooks for global auth state and prompts
- Firebase initialization and helper utilities
- Server-side Admin SDK configuration and API route handlers
- UI components for authentication interactions

```mermaid
graph TB
subgraph "Client"
AC["AuthContext.tsx"]
UAP["useAuthPrompt.ts"]
AM["AuthModal.tsx"]
AF["authFetch.ts"]
end
subgraph "Lib"
F["firebase.ts"]
A["auth.ts"]
AP["authPrompts.ts"]
end
subgraph "Server"
FA["firebaseAdmin.ts"]
R1["api/users/route.ts"]
R2["api/users/merge-guest/route.ts"]
R3["api/users/[uid]/route.ts"]
end
AC --> A
AC --> F
UAP --> AP
AM --> UAP
AF --> A
R1 --> FA
R2 --> FA
R3 --> FA
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [route.ts (merge-guest)](file://src/app/api/users/merge-guest/route.ts)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [route.ts (merge-guest)](file://src/app/api/users/merge-guest/route.ts)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)

## Core Components
- AuthContext Provider: Centralizes authentication state (current user, loading, errors), exposes login/logout/register methods, and manages session persistence across navigation.
- Firebase helpers: Encapsulate Firebase client initialization and common auth operations.
- Admin SDK integration: Validates tokens and performs privileged server-side operations within API routes.
- Prompt system: Hooks and utilities to trigger contextual prompts (e.g., sign-in required).
- API routes: Enforce authentication, handle user data operations, and merge guest sessions when appropriate.

Key responsibilities:
- Maintain consistent auth state between client and server
- Provide secure token validation on the server
- Offer reusable prompts for protected actions
- Support guest users until they choose to sign in

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)

## Architecture Overview
The authentication architecture follows a clear separation of concerns:
- Client layer uses Firebase client SDK through helpers and maintains state via a React Context provider.
- UI components interact with the context and prompt system to guide users through sign-in flows.
- Server layer validates Firebase ID tokens using the Admin SDK and executes protected operations.

```mermaid
sequenceDiagram
participant UI as "UI Components"
participant AC as "AuthContext"
participant Lib as "auth.ts / firebase.ts"
participant FB as "Firebase Auth"
participant API as "Next.js API Routes"
participant Admin as "Firebase Admin SDK"
UI->>AC : "Request protected action"
AC->>AC : "Check current user/session"
alt "No authenticated user"
AC-->>UI : "Trigger prompt/modal"
UI->>FB : "Sign in / Register"
FB-->>AC : "User object + ID token"
AC->>API : "Call protected endpoint with token"
API->>Admin : "Verify ID token"
Admin-->>API : "Claims / User info"
API-->>AC : "Success response"
else "Authenticated"
AC->>API : "Call protected endpoint with token"
API->>Admin : "Verify ID token"
Admin-->>API : "Claims / User info"
API-->>AC : "Success response"
end
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)

## Detailed Component Analysis

### AuthContext Provider Pattern
Responsibilities:
- Initialize and track Firebase auth state
- Expose functions for registration, login, logout, and session refresh
- Persist session state across page reloads
- Coordinate with API calls to keep server and client in sync

```mermaid
classDiagram
class AuthContext {
+currentUser
+loading
+error
+login(credentials)
+register(data)
+logout()
+refreshSession()
+onAuthStateChanged(callback)
}
class FirebaseHelpers {
+initializeApp()
+getAuth()
+signInAnonymously()
+signInWithEmailAndPassword()
+createUserWithEmailAndPassword()
+signOut()
}
class AdminSDK {
+verifyIdToken(token)
+getUser(uid)
}
AuthContext --> FirebaseHelpers : "uses"
AuthContext --> AdminSDK : "server-side verification"
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

### Firebase Integration and Helpers
- Client initialization: Configure Firebase app instance and auth module.
- Auth operations: Wrapper functions for anonymous sign-in, email/password sign-in, and account creation.
- Token retrieval: Obtain ID tokens for server verification.

Best practices:
- Centralize configuration to avoid duplication
- Handle network errors and Firebase-specific error codes
- Ensure tokens are refreshed before expiration

**Section sources**
- [firebase.ts](file://src/lib/firebase.ts)
- [auth.ts](file://src/lib/auth.ts)

### Server-Side Admin SDK Integration
- Token verification: Validate incoming ID tokens in API routes.
- User lookup: Retrieve user metadata by UID after successful verification.
- Security: Reject requests without valid tokens; enforce role-based access if needed.

Security considerations:
- Never trust client-provided claims without verification
- Use minimal permissions for Admin SDK service accounts
- Log security events appropriately

**Section sources**
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)

### Session Management and Persistence
- Client-side persistence: Leverage Firebase’s built-in persistence to maintain sessions across reloads.
- Context synchronization: Update global state whenever auth state changes.
- Server-side validation: Always verify tokens on each request to ensure validity.

Flow from guest to authenticated:
- Guest mode: Anonymous sign-in for unauthenticated users.
- Upgrade flow: When a guest signs up/logs in, migrate guest data to the new account.
- Post-auth: Redirect to protected pages and update UI accordingly.

```mermaid
flowchart TD
Start(["App Load"]) --> CheckAuth["Check Auth State"]
CheckAuth --> |No User| Guest["Start Guest Session"]
CheckAuth --> |User Exists| Ready["Ready"]
Guest --> Action["Protected Action Triggered"]
Action --> Prompt{"Signed In?"}
Prompt --> |No| ShowModal["Show Auth Modal"]
ShowModal --> Login["Login/Register Flow"]
Login --> MergeGuest{"Merge Guest Data?"}
MergeGuest --> |Yes| MergeAPI["POST /api/users/merge-guest"]
MergeAPI --> Success["Authenticated"]
MergeGuest --> |No| Success
Prompt --> |Yes| CallAPI["Call Protected API"]
CallAPI --> Verify["Verify Token Server-Side"]
Verify --> Result["Return Response"]
Success --> Ready
Ready --> End(["Use App"])
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts (merge-guest)](file://src/app/api/users/merge-guest/route.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts (merge-guest)](file://src/app/api/users/merge-guest/route.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)

### Authentication Modal and Prompt System
- AuthModal component: Presents sign-in/register forms and handles user input.
- useAuthPrompt hook: Provides a declarative way to trigger prompts for protected actions.
- authPrompts utility: Defines prompt types and messages.

Integration pattern:
- Components call the prompt hook when accessing protected features.
- If not authenticated, the modal appears; upon success, the original action proceeds.

```mermaid
sequenceDiagram
participant C as "Component"
participant H as "useAuthPrompt"
participant M as "AuthModal"
participant AC as "AuthContext"
C->>H : "requireAuth(action)"
H->>AC : "Check currentUser"
alt "Not authenticated"
H-->>M : "Open modal"
M->>AC : "Perform login/register"
AC-->>H : "Auth state updated"
H-->>C : "Invoke action"
else "Authenticated"
H-->>C : "Invoke action immediately"
end
```

**Diagram sources**
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

**Section sources**
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)

### API Route Integration and Security
- Token verification: Each protected route verifies the Firebase ID token using Admin SDK.
- Error handling: Return standardized error responses for invalid or expired tokens.
- User operations: Create, read, update, and delete user-related data based on verified claims.

Example endpoints:
- Users management: CRUD operations for user profiles.
- Merge guest: Consolidate guest session data into an authenticated account.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Next.js API Route"
participant Admin as "Firebase Admin SDK"
participant DB as "Database"
Client->>API : "HTTP Request with Authorization header"
API->>Admin : "Verify ID token"
Admin-->>API : "Decoded claims"
alt "Valid token"
API->>DB : "Execute operation"
DB-->>API : "Result"
API-->>Client : "Success response"
else "Invalid token"
API-->>Client : "401 Unauthorized"
end
```

**Diagram sources**
- [route.ts (users)](file://src/app/api/users/route.ts)
- [route.ts (merge-guest)](file://src/app/api/users/merge-guest/route.ts)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

**Section sources**
- [route.ts (users)](file://src/app/api/users/route.ts)
- [route.ts (merge-guest)](file://src/app/api/users/merge-guest/route.ts)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

### Error Handling Strategies
- Client-side: Display user-friendly messages based on Firebase error codes.
- Server-side: Log detailed errors while returning safe messages to clients.
- Network resilience: Retry failed requests with backoff where appropriate.

Common scenarios:
- Invalid credentials: Prompt re-entry or password reset.
- Expired tokens: Refresh token silently or redirect to login.
- Rate limits: Inform users and delay retries.

**Section sources**
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)

## Dependency Analysis
Authentication dependencies form a layered structure:
- UI depends on context and prompts
- Context depends on Firebase helpers
- API routes depend on Admin SDK for verification

```mermaid
graph LR
UI["UI Components"] --> AC["AuthContext"]
AC --> A["auth.ts"]
AC --> F["firebase.ts"]
API["API Routes"] --> FA["firebaseAdmin.ts"]
AC --> API
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)

## Performance Considerations
- Minimize re-renders: Memoize auth state consumers and avoid unnecessary updates.
- Batch operations: Combine multiple API calls when possible.
- Token caching: Cache decoded tokens locally only when safe; always verify on server.
- Lazy loading: Defer heavy UI components until authentication is resolved.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Token verification failures: Ensure correct environment variables and secret keys for Admin SDK.
- Session not persisting: Check browser storage settings and Firebase persistence configuration.
- Modal not appearing: Verify prompt hook usage and conditional rendering logic.
- API 401 errors: Confirm Authorization header format and token validity.

Debugging tips:
- Log auth state transitions in development.
- Inspect network requests for missing or malformed headers.
- Use Firebase console to validate user accounts and rules.

**Section sources**
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)

## Conclusion
The authentication system combines Firebase client SDK for seamless user experiences with Firebase Admin SDK for secure server-side operations. The AuthContext provider centralizes state management, while the prompt system and modal component offer intuitive user interactions. By enforcing token verification at the API layer and supporting guest-to-authenticated migration, the application ensures both usability and security. Following the patterns and best practices outlined here will help maintain a robust and scalable authentication experience.