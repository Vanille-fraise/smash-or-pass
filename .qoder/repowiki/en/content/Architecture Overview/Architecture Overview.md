# Architecture Overview

<cite>
**Referenced Files in This Document**
- [next.config.ts](file://next.config.ts)
- [package.json](file://package.json)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/app/[lang]/page.tsx](file://src/app/[lang]/page.tsx)
- [src/app/[lang]/dashboard/page.tsx](file://src/app/[lang]/dashboard/page.tsx)
- [src/app/[lang]/home/page.tsx](file://src/app/[lang]/home/page.tsx)
- [src/app/[lang]/edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/app/[lang]/smashed/page.tsx](file://src/app/[lang]/smashed/page.tsx)
- [src/app/[lang]/sound-test/page.tsx](file://src/app/[lang]/sound-test/page.tsx)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/smash-lists/[list]/stats/route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/dashboard/drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [src/app/api/contact-report/route.ts](file://src/app/api/contact-report/route.ts)
- [src/app/api/migrate-images-v2/route.ts](file://src/app/api/migrate-images-v2/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/smashLists.ts](file://src/lib/smashLists.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/dictionaries/en.json](file://src/dictionaries/en.json)
- [src/dictionaries/fr.json](file://src/dictionaries/fr.json)
- [src/dictionaries/sp.json](file://src/dictionaries/sp.json)
- [src/dictionaries/pt.json](file://src/dictionaries/pt.json)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)
- [src/context/NotificationContext.tsx](file://src/context/NotificationContext.tsx)
- [src/context/SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)
- [src/components/DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/Deck.tsx](file://src/components/Deck.tsx)
- [src/components/TopNav.tsx](file://src/components/TopNav.tsx)
- [src/components/layout/DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/hooks/useDeck.ts](file://src/hooks/useDeck.ts)
- [src/hooks/useSoundEffects.ts](file://src/hooks/useSoundEffects.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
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
This document provides a comprehensive architectural overview of the Smash or Pass application built with Next.js App Router and server-side rendering (SSR). It explains the layered architecture separating presentation, business logic, data access, and external integrations. The system uses a component-based UI pattern, repository pattern for database operations via Drizzle ORM, and context-based state management. Internationalization is supported through language-specific routes and dictionary files. External services include Firebase for authentication, Cloudflare R2 for object storage, and Google Gemini for moderation.

## Project Structure
The application follows Next.js App Router conventions:
- src/app contains route segments, layouts, and API routes
- src/components holds React components
- src/context provides global state via React Context
- src/lib contains business logic and service integrations
- src/db defines schema and repositories using Drizzle ORM
- src/dictionaries stores i18n translations
- drizzle/ contains database migrations

```mermaid
graph TB
subgraph "Next.js App Router"
APP["App Layout"]
LANG["Language Routes [lang]"]
PAGES["Page Components"]
API["API Routes"]
end
subgraph "Presentation Layer"
COMPONENTS["React Components"]
CONTEXT["Context Providers"]
HOOKS["Custom Hooks"]
end
subgraph "Business Logic Layer"
LIB["Utility Functions"]
SERVICES["Service Integrations"]
end
subgraph "Data Access Layer"
REPOS["Repository Pattern"]
DRIZZLE["Drizzle ORM"]
SCHEMA["Database Schema"]
end
subgraph "External Services"
FIREBASE["Firebase Auth"]
R2["Cloudflare R2"]
GEMINI["Google Gemini"]
end
APP --> LANG --> PAGES
PAGES --> COMPONENTS
COMPONENTS --> CONTEXT
COMPONENTS --> HOOKS
HOOKS --> LIB
LIB --> SERVICES
SERVICES --> REPOS
REPOS --> DRIZZLE
DRIZZLE --> SCHEMA
SERVICES --> FIREBASE
SERVICES --> R2
SERVICES --> GEMINI
```

**Diagram sources**
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/components/DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

**Section sources**
- [next.config.ts](file://next.config.ts)
- [package.json](file://package.json)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)

## Core Components
The application implements a layered architecture with clear separation of concerns:

### Presentation Layer (React Components)
- Component-based architecture with reusable UI elements
- Context providers for global state management
- Custom hooks for complex logic encapsulation
- Responsive design with CSS modules

### Business Logic Layer (lib/)
- Utility functions for common operations
- Service integrations for external APIs
- Authentication handling and user management
- Image processing and validation

### Data Access Layer (db/)
- Repository pattern implementation
- Drizzle ORM for type-safe database queries
- Schema definitions and migrations
- Separation of data access from business logic

### External Integrations
- Firebase for authentication and real-time features
- Cloudflare R2 for scalable object storage
- Google Gemini for AI-powered content moderation

**Section sources**
- [src/components/DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

## Architecture Overview
The system follows a modern Next.js architecture with SSR capabilities and client-side interactivity:

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant NextJS as "Next.js Server"
participant AppRouter as "App Router"
participant Page as "Page Component"
participant Context as "Context Provider"
participant API as "API Route"
participant Repo as "Repository"
participant DB as "Database"
Browser->>NextJS : HTTP Request
NextJS->>AppRouter : Route Matching
AppRouter->>Page : Render Page (SSR)
Page->>Context : Initialize State
Context-->>Page : Global State
Page->>API : Fetch Data (Client-side)
API->>Repo : Database Query
Repo->>DB : Execute Query
DB-->>Repo : Results
Repo-->>API : Processed Data
API-->>Page : JSON Response
Page-->>Browser : Updated UI
```

**Diagram sources**
- [src/app/[lang]/page.tsx](file://src/app/[lang]/page.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

## Detailed Component Analysis

### Authentication Flow
The authentication system integrates Firebase with custom context management:

```mermaid
classDiagram
class AuthContext {
+user : User | null
+isLoading : boolean
+login(credentials) : Promise<void>
+logout() : Promise<void>
+register(credentials) : Promise<void>
}
class FirebaseService {
+auth : FirebaseAuth
+currentUser : User | null
+signInWithCredential(credential) : Promise<UserCredential>
+signOut() : Promise<void>
+createUserWithEmailAndPassword(email, password) : Promise<UserCredential>
}
class AuthModal {
+showLoginModal() : void
+showRegisterModal() : void
+handleLogin(credentials) : Promise<void>
+handleRegister(credentials) : Promise<void>
}
AuthContext --> FirebaseService : "uses"
AuthModal --> AuthContext : "consumes"
```

**Diagram sources**
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)

### Database Repository Pattern
The repository pattern provides clean abstraction over database operations:

```mermaid
flowchart TD
Start([API Request]) --> Validate["Validate Input"]
Validate --> CheckAuth{"Authenticated?"}
CheckAuth --> |No| ReturnError["Return 401 Error"]
CheckAuth --> |Yes| CallRepo["Call Repository Method"]
CallRepo --> ExecuteQuery["Execute Database Query"]
ExecuteQuery --> QuerySuccess{"Query Success?"}
QuerySuccess --> |No| HandleError["Handle Database Error"]
QuerySuccess --> |Yes| TransformData["Transform Results"]
TransformData --> CacheResult["Cache if Applicable"]
CacheResult --> ReturnData["Return JSON Response"]
HandleError --> ReturnError
ReturnData --> End([Response Sent])
ReturnError --> End
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

### Image Upload and Processing Pipeline
The image handling system integrates multiple services:

```mermaid
sequenceDiagram
participant Client as "Client"
participant Component as "ImageUpload Component"
participant API as "Upload API"
participant R2 as "Cloudflare R2"
participant Gemini as "Google Gemini"
participant DB as "Database"
Client->>Component : Select Images
Component->>API : POST /api/upload
API->>R2 : Upload to Storage
R2-->>API : File URL
API->>Gemini : Moderate Content
Gemini-->>API : Moderation Result
API->>DB : Save Metadata
DB-->>API : Confirmation
API-->>Component : Upload Response
Component-->>Client : Display Thumbnails
```

**Diagram sources**
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)

### Internationalization System
Multi-language support through Next.js App Router:

```mermaid
flowchart TD
Request["HTTP Request"] --> DetectLang["Detect Language"]
DetectLang --> SetLocale["Set Locale Context"]
SetLocale --> LoadDict["Load Dictionary"]
LoadDict --> RenderPage["Render Page"]
RenderPage --> ApplyTranslations["Apply Translations"]
ApplyTranslations --> DisplayContent["Display Localized Content"]
subgraph "Language Detection"
Path["URL Path [/en/, /fr/]"]
Cookie["Cookie Value"]
Header["Accept-Language Header"]
end
Path --> DetectLang
Cookie --> DetectLang
Header --> DetectLang
```

**Diagram sources**
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)

**Section sources**
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)

## Dependency Analysis
The application maintains clear dependency boundaries between layers:

```mermaid
graph LR
subgraph "UI Layer"
UI_Components["React Components"]
UI_Contexts["Context Providers"]
UI_Hooks["Custom Hooks"]
end
subgraph "Business Layer"
Lib_Utils["Utility Functions"]
Lib_Services["Service Integrations"]
end
subgraph "Data Layer"
Repositories["Repository Classes"]
Drizzle["Drizzle ORM"]
Schema["Schema Definitions"]
end
subgraph "External"
Firebase["Firebase"]
R2["Cloudflare R2"]
Gemini["Google Gemini"]
end
UI_Components --> UI_Contexts
UI_Components --> UI_Hooks
UI_Contexts --> Lib_Utils
UI_Hooks --> Lib_Services
Lib_Services --> Repositories
Repositories --> Drizzle
Drizzle --> Schema
Lib_Services --> Firebase
Lib_Services --> R2
Lib_Services --> Gemini
```

**Diagram sources**
- [src/components/DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

**Section sources**
- [src/components/DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

## Performance Considerations
Key performance optimizations implemented in the application:

### Server-Side Rendering (SSR)
- Initial page loads are rendered on the server for faster first paint
- Static generation for pages that don't require dynamic data
- Incremental static regeneration for frequently updated content

### Database Optimization
- Repository pattern reduces query complexity
- Proper indexing strategies for frequently accessed data
- Connection pooling for efficient database connections

### Caching Strategies
- Client-side caching for API responses
- CDN caching for static assets
- In-memory caching for frequently accessed data

### Bundle Optimization
- Code splitting by route segments
- Lazy loading of heavy components
- Tree shaking for unused dependencies

## Troubleshooting Guide
Common issues and their solutions:

### Authentication Issues
- Verify Firebase configuration in environment variables
- Check browser console for authentication errors
- Ensure proper session handling across page reloads

### Database Connection Problems
- Verify database connection string and credentials
- Check network connectivity to database server
- Monitor database connection pool utilization

### Image Upload Failures
- Validate file size and format restrictions
- Check Cloudflare R2 bucket permissions
- Verify Google Gemini API rate limits

### Internationalization Problems
- Ensure dictionary files are properly formatted
- Check language detection logic in routing
- Verify translation keys exist in all language files

**Section sources**
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/i18n-config.ts](file://src/i18n-config.ts)

## Conclusion
The Smash or Pass application demonstrates a well-architected modern web application using Next.js App Router with SSR capabilities. The layered architecture provides clear separation of concerns, making the codebase maintainable and scalable. The repository pattern ensures clean data access, while context-based state management provides efficient global state handling. Integration with Firebase, Cloudflare R2, and Google Gemini creates a robust backend infrastructure. The internationalization support enables global reach, and the component-based architecture promotes code reusability. Future enhancements could include additional caching strategies, performance monitoring, and expanded API endpoints for mobile applications.