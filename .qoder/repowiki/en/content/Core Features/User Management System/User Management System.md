# User Management System

<cite>
**Referenced Files in This Document**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts](file://src/lib/users.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [firebaseAuthErrorMessage.ts](file://src/lib/firebaseAuthErrorMessage.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)
- [route.ts (users/[uid]/avatar)](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts (users/merge-guest)](file://src/app/api/users/merge-guest/route.ts)
- [schema.ts](file://src/db/schema.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)
- [index.ts (db)](file://src/db/index.ts)
- [TopNav.tsx](file://src/components/TopNav.tsx)
</cite>

## Update Summary
**Changes Made**
- Removed all references to emoji preference handling from user profiles and API endpoints
- Updated user schema documentation to reflect current preference fields (soundsEnabled, motionEnabled)
- Revised profile management sections to focus on active features
- Updated database schema documentation to show current user table structure
- Enhanced troubleshooting guide with current preference management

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
This document explains the User Management System with a focus on Firebase authentication, session management, profile creation and editing, avatar upload, and account upgrades. It covers the end-to-end flow from guest to authenticated users, user data persistence, security considerations, and performance optimizations. The system currently manages user preferences for sounds and motion effects, with emoji preferences having been removed as part of recent cleanup efforts.

## Project Structure
The User Management System is implemented as a Next.js application with:
- Client-side context providers for auth state and UI prompts
- API routes for secure server-side operations using Firebase Admin SDK
- Database schema and repositories for persistent user data
- Reusable components for auth modals, profile editing, and image uploads

```mermaid
graph TB
subgraph "Client"
AC["AuthContext Provider"]
AM["AuthModal"]
EPM["EditProfileModal"]
CPM["CompleteProfileModal"]
IA["ImageUpload / MultiImageUpload"]
UA["UserAvatar"]
TN["TopNav Settings"]
end
subgraph "Server"
UR["API: /api/users/*"]
DBI["DB Index"]
SCH["Schema"]
REPO["Users Repository"]
end
subgraph "Firebase"
FA["Firebase Auth (Client SDK)"]
FAS["Firebase Admin SDK"]
end
AC --> FA
AM --> FA
EPM --> UR
CPM --> UR
IA --> UR
UA --> UR
TN --> UR
UR --> FAS
UR --> DBI
DBI --> SCH
DBI --> REPO
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [index.ts (db)](file://src/db/index.ts)
- [schema.ts](file://src/db/schema.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts](file://src/lib/users.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [firebaseAuthErrorMessage.ts](file://src/lib/firebaseAuthErrorMessage.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)
- [route.ts (users/[uid]/avatar)](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts (users/merge-guest)](file://src/app/api/users/merge-guest/route.ts)
- [schema.ts](file://src/db/schema.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)
- [index.ts (db)](file://src/db/index.ts)

## Core Components
- AuthContext Provider: Centralizes Firebase auth state, token refresh, and user presence across the app.
- Auth utilities: Encapsulates Firebase client calls for sign-in, sign-up, password reset, and session handling.
- Server-side auth verification: Validates tokens via Firebase Admin SDK in API routes.
- Users repository and schema: Manages persistent user profiles and metadata including sound and motion preferences.
- Upload components: Handle avatar and image uploads through server endpoints.
- Profile modals: Provide guided flows for completing or editing user profiles.
- Account upgrades: Integrate upgrade logic and entitlements.
- Preference management: Handles user preferences for sounds and motion effects.

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts](file://src/lib/users.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [firebaseAuthErrorMessage.ts](file://src/lib/firebaseAuthErrorMessage.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)
- [route.ts (users/[uid]/avatar)](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts (users/merge-guest)](file://src/app/api/users/merge-guest/route.ts)
- [schema.ts](file://src/db/schema.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)
- [index.ts (db)](file://src/db/index.ts)

## Architecture Overview
The system uses Firebase Authentication on the client to manage sessions and tokens, while server-side API routes validate tokens using Firebase Admin SDK and persist user data through a database layer.

```mermaid
sequenceDiagram
participant U as "User"
participant C as "Client App"
participant AC as "AuthContext"
participant FA as "Firebase Auth (Client)"
participant API as "API Routes"
participant FAS as "Firebase Admin SDK"
participant DB as "Database"
U->>C : Open app
C->>AC : Initialize provider
AC->>FA : Listen to auth state
FA-->>AC : Auth state + ID token
C->>API : Request protected resource
API->>FAS : Verify ID token
FAS-->>API : Decoded claims
API->>DB : Read/Write user data
DB-->>API : Result
API-->>C : Response
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [index.ts (db)](file://src/db/index.ts)

## Detailed Component Analysis

### Authentication Flow (Guest to Authenticated)
- Client initializes Firebase Auth and listens to auth state changes.
- On sign-in/sign-up, an ID token is obtained and stored in context.
- Protected routes require a valid token; server verifies it via Admin SDK.
- Guest users are redirected to login when accessing protected features.

```mermaid
flowchart TD
Start(["App Init"]) --> CheckAuth["Check Auth State"]
CheckAuth --> |No Token| ShowLogin["Show Login Modal"]
CheckAuth --> |Has Token| Proceed["Proceed to App"]
ShowLogin --> SignIn["Sign In / Sign Up"]
SignIn --> TokenObtained{"Token Obtained?"}
TokenObtained --> |Yes| UpdateCtx["Update Auth Context"]
TokenObtained --> |No| HandleError["Handle Error"]
UpdateCtx --> Proceed
HandleError --> ShowLogin
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [authPrompts.ts](file://src/lib/authPrompts.ts)

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [authPrompts.ts](file://src/lib/authPrompts.ts)

### AuthContext Provider Pattern and User State Management
- Provides current user, loading state, and error messages globally.
- Subscribes to Firebase auth state and maintains a normalized user object.
- Exposes helper methods for token retrieval and logout.
- Integrates with UI prompts to guide users through incomplete profiles.
- Manages user preferences for sounds and motion effects.

```mermaid
classDiagram
class AuthContext {
+user
+loading
+error
+login()
+logout()
+getIdToken()
+updateUserProfile(data)
+toggleSound()
+toggleMotion()
}
class FirebaseClient {
+onAuthStateChanged()
+signInWithEmailAndPassword()
+createUserWithEmailAndPassword()
+signOut()
}
class AuthUtils {
+normalizeUser()
+validateClaims()
}
AuthContext --> FirebaseClient : "uses"
AuthContext --> AuthUtils : "uses"
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)

### User Registration and Login
- Registration creates a new Firebase user and initializes profile data.
- Login authenticates existing users and retrieves ID tokens.
- Errors are surfaced via localized messages and UI prompts.

```mermaid
sequenceDiagram
participant U as "User"
participant UI as "AuthModal"
participant AC as "AuthContext"
participant FA as "Firebase Auth"
participant API as "API : /api/users"
participant FAS as "Firebase Admin"
participant DB as "Database"
U->>UI : Enter credentials
UI->>AC : Call register/login
AC->>FA : Create or authenticate user
FA-->>AC : ID token
AC->>API : POST /api/users (profile init)
API->>FAS : Verify token
FAS-->>API : Claims
API->>DB : Upsert user profile
DB-->>API : Success
API-->>AC : OK
AC-->>UI : Redirect to app
```

**Diagram sources**
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

**Section sources**
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

### Logout Flow
- Clears local auth state and invalidates session on the client.
- Optionally revokes tokens server-side if required by policy.

```mermaid
sequenceDiagram
participant U as "User"
participant UI as "TopNav / Menu"
participant AC as "AuthContext"
participant FA as "Firebase Auth"
U->>UI : Click Logout
UI->>AC : Call logout()
AC->>FA : signOut()
FA-->>AC : Auth state cleared
AC-->>UI : Redirect to home
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)

### Profile Creation and Editing
- CompleteProfileModal guides first-time users to fill required fields.
- EditProfileModal allows updating display name, bio, and other attributes.
- Updates are persisted via API routes that verify tokens and write to the database.
- Profile updates include language preferences and media settings.

```mermaid
sequenceDiagram
participant U as "User"
participant UI as "EditProfileModal"
participant AC as "AuthContext"
participant API as "API : /api/users/[uid]"
participant FAS as "Firebase Admin"
participant DB as "Database"
U->>UI : Submit profile changes
UI->>AC : Get ID token
AC->>API : PATCH /api/users/[uid]
API->>FAS : Verify token
FAS-->>API : Claims
API->>DB : Update user profile
DB-->>API : Updated profile
API-->>UI : Success
UI-->>U : Show confirmation
```

**Diagram sources**
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

**Section sources**
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

### Avatar Upload Functionality
- ImageUpload and MultiImageUpload handle file selection, validation, and preview.
- Avatar endpoint accepts multipart/form-data, validates ownership, resizes/compresses images, and stores them securely.
- UserAvatar displays the latest avatar URL with fallbacks.

```mermaid
sequenceDiagram
participant U as "User"
participant UI as "ImageUpload"
participant AC as "AuthContext"
participant API as "API : /api/users/[uid]/avatar"
participant FAS as "Firebase Admin"
participant STORE as "Object Storage"
participant DB as "Database"
U->>UI : Select avatar image
UI->>AC : Get ID token
AC->>API : POST /api/users/[uid]/avatar (multipart)
API->>FAS : Verify token
FAS-->>API : Claims
API->>STORE : Save compressed image
STORE-->>API : Public URL
API->>DB : Update avatar URL
DB-->>API : Success
API-->>UI : Return updated URL
UI-->>U : Show new avatar
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts (users/[uid]/avatar)](file://src/app/api/users/[uid]/avatar/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

**Section sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts (users/[uid]/avatar)](file://src/app/api/users/[uid]/avatar/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

### Account Upgrade Features
- Account upgrades integrate with backend logic to update user tiers or entitlements.
- Upgrades can be triggered via UI flows and validated server-side before persisting changes.

```mermaid
sequenceDiagram
participant U as "User"
participant UI as "Upgrade UI"
participant AC as "AuthContext"
participant API as "API : /api/users/[uid]"
participant FAS as "Firebase Admin"
participant DB as "Database"
U->>UI : Choose upgrade plan
UI->>AC : Get ID token
AC->>API : PATCH /api/users/[uid] (upgrade payload)
API->>FAS : Verify token
FAS-->>API : Claims
API->>DB : Update user tier/entitlements
DB-->>API : Success
API-->>UI : Confirm upgrade
```

**Diagram sources**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

**Section sources**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts (users/[uid])](file://src/app/api/users/[uid]/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

### Guest Merge Flow
- When a guest becomes authenticated, their temporary data can be merged into the new account.
- The merge endpoint ensures no data loss and resolves conflicts deterministically.

```mermaid
sequenceDiagram
participant U as "User"
participant UI as "App"
participant AC as "AuthContext"
participant API as "API : /api/users/merge-guest"
participant FAS as "Firebase Admin"
participant DB as "Database"
U->>UI : Complete sign-in
UI->>AC : Detect guest -> auth transition
AC->>API : POST /api/users/merge-guest
API->>FAS : Verify token
FAS-->>API : Claims
API->>DB : Merge guest data into authenticated profile
DB-->>API : Merge result
API-->>AC : Success
AC-->>UI : Resume with merged state
```

**Diagram sources**
- [route.ts (users/merge-guest)](file://src/app/api/users/merge-guest/route.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

**Section sources**
- [route.ts (users/merge-guest)](file://src/app/api/users/merge-guest/route.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

### Data Models and Persistence
- Schema defines user entities, including identifiers, profile fields, and timestamps.
- Repository functions encapsulate CRUD operations and validations.
- DB index centralizes connection and transaction helpers.
- **Updated**: Current user schema includes sound and motion preferences, with emoji preferences removed.

```mermaid
erDiagram
USER {
uuid id PK
string email UK
string username
text photoURL
string language
boolean isGuest
integer inappropriateCardPublishAttempts
boolean soundsEnabled
boolean motionEnabled
timestamp createdAt
timestamp updatedAt
}
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)
- [index.ts (db)](file://src/db/index.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)
- [index.ts (db)](file://src/db/index.ts)

### User Preferences Management
- Sound preferences control audio feedback throughout the application.
- Motion preferences manage device tilt and motion-based interactions.
- Preferences are stored in the user profile and synchronized across sessions.
- **Updated**: Emoji preferences have been removed from the system.

```mermaid
sequenceDiagram
participant U as "User"
participant UI as "TopNav Settings"
participant AC as "AuthContext"
participant API as "API : /api/users"
participant DB as "Database"
U->>UI : Toggle sound/motion setting
UI->>AC : Call toggleSound()/toggleMotion()
AC->>API : PUT /api/users (preference update)
API->>DB : Update user preference
DB-->>API : Success
API-->>AC : Updated preference
AC-->>UI : Reflect change in UI
```

**Diagram sources**
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

**Section sources**
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

## Dependency Analysis
The following diagram shows key dependencies between client, server, and external services.

```mermaid
graph LR
AC["AuthContext.tsx"] --> FA["firebase.ts"]
AC --> AU["auth.ts"]
AM["AuthModal.tsx"] --> AC
EPM["EditProfileModal.tsx"] --> AC
IA["ImageUpload.tsx"] --> AC
UA["UserAvatar.tsx"] --> AC
TN["TopNav.tsx"] --> AC
APIU["/api/users/*"] --> FAS["firebaseAdmin.ts"]
APIU --> DBI["db/index.ts"]
DBI --> SCH["db/schema.ts"]
DBI --> REPO["db/repositories/users.ts"]
AC --> AF["authFetch.ts"]
AC --> AP["authPrompts.ts"]
AC --> FAE["firebaseAuthErrorMessage.ts"]
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [firebaseAuthErrorMessage.ts](file://src/lib/firebaseAuthErrorMessage.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [index.ts (db)](file://src/db/index.ts)
- [schema.ts](file://src/db/schema.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

**Section sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [firebaseAuthErrorMessage.ts](file://src/lib/firebaseAuthErrorMessage.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [index.ts (db)](file://src/db/index.ts)
- [schema.ts](file://src/db/schema.ts)
- [users.ts (repository)](file://src/db/repositories/users.ts)

## Performance Considerations
- Minimize re-renders by memoizing auth state and avoiding unnecessary context updates.
- Debounce rapid profile updates and batch multiple writes where possible.
- Use efficient image compression and caching strategies for avatars.
- Cache frequently accessed user data on the client with short TTLs.
- Validate inputs early to reduce server load and avoid expensive operations.
- Leverage Firebase's offline capabilities judiciously and reconcile state on reconnect.
- **Updated**: Preference toggles should be optimized to minimize network requests.

## Troubleshooting Guide
Common issues and resolutions:
- Invalid or expired tokens: Ensure token refresh logic is active and re-authenticate when necessary.
- Permission denied errors: Verify Admin SDK token verification and role-based checks in API routes.
- Upload failures: Check file size limits, MIME type validation, and storage permissions.
- Profile save errors: Inspect validation rules and ensure required fields are present.
- Localization of errors: Use centralized error message mapping for consistent UX.
- **Updated**: Preference sync issues: Verify that sound and motion preference updates are properly persisted and reflected across sessions.

**Section sources**
- [firebaseAuthErrorMessage.ts](file://src/lib/firebaseAuthErrorMessage.ts)
- [auth.ts](file://src/lib/auth.ts)
- [route.ts (users)](file://src/app/api/users/route.ts)
- [route.ts (users/[uid]/avatar)](file://src/app/api/users/[uid]/avatar/route.ts)

## Conclusion
The User Management System combines Firebase Authentication with robust server-side validation and persistent storage to deliver a secure, scalable experience. By leveraging the AuthContext provider pattern, clear API contracts, and modular components, the system supports seamless transitions from guest to authenticated users, reliable profile management, and extensible upgrade features. The removal of emoji preferences has streamlined the user preference system, focusing on essential features like sound and motion controls. Following the outlined best practices ensures maintainability, performance, and strong security posture.