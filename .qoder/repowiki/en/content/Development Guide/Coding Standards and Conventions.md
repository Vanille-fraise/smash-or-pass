# Coding Standards and Conventions

<cite>
**Referenced Files in This Document**
- [eslint.config.mjs](file://eslint.config.mjs)
- [tsconfig.json](file://tsconfig.json)
- [package.json](file://package.json)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/Modal.tsx](file://src/components/Modal.tsx)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/utils/listUtils.ts](file://src/utils/listUtils.ts)
- [src/types.ts](file://src/types.ts)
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
This document defines the coding standards and conventions for the Smash or Pass application. It covers TypeScript usage, ESLint configuration, code formatting, component architecture, naming conventions, API route patterns, database schema definitions, error handling, logging, and security best practices. The goal is to ensure consistent, maintainable, and readable code across the codebase.

## Project Structure
The project follows a Next.js App Router structure with feature-based organization:
- src/app: Route segments and page components
- src/components: Reusable UI components
- src/context: Global state via React Context
- src/hooks: Custom React hooks
- src/lib: Shared utilities and integrations (auth, storage, validators)
- src/db: Database schema, client setup, and repository layer
- src/utils: Small utility functions
- drizzle: Database migrations managed by Drizzle ORM

```mermaid
graph TB
subgraph "App Router"
A["src/app"] --> B["[lang] routes"]
A --> C["api routes"]
end
subgraph "UI Layer"
D["src/components"]
E["src/context"]
F["src/hooks"]
end
subgraph "Data Layer"
G["src/db/schema.ts"]
H["src/db/index.ts"]
I["src/db/repositories/*"]
end
subgraph "Utilities"
J["src/lib/*"]
K["src/utils/*"]
end
B --> D
C --> I
D --> E
D --> F
I --> G
I --> H
J --> I
K --> D
```

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)

## Core Components
Key architectural patterns:
- Pages and layouts under src/app define routing and shared UI shells
- API routes under src/app/api implement server endpoints following a consistent request/response pattern
- Data access is abstracted through repositories that use Drizzle ORM against a typed schema
- UI components are functional, typed, and composed from smaller primitives
- Context provides global state (e.g., authentication), while hooks encapsulate reusable logic

Examples of established patterns:
- API route handlers validate inputs, enforce auth, perform DB operations, and return standardized responses
- Repository methods encapsulate queries and mutations with strong typing
- Components accept props with explicit interfaces and avoid inline styles where possible

**Section sources**
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)

## Architecture Overview
High-level data flow:
- Client requests hit Next.js API routes
- API routes authenticate and validate input
- Repositories execute typed queries using Drizzle
- Responses are returned as JSON with consistent error shapes

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "API Route"
participant Repo as "Repository"
participant DB as "Database"
Client->>API : HTTP Request
API->>API : Validate & Auth
API->>Repo : Call method
Repo->>DB : Query/Mutation
DB-->>Repo : Result
Repo-->>API : Typed result
API-->>Client : JSON Response
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

## Detailed Component Analysis

### TypeScript Conventions
- Use strict mode and enable type checking via tsconfig
- Prefer interfaces for object shapes and types for unions/literals
- Use generics for reusable utilities and hooks when appropriate
- Avoid any; use unknown and narrow types explicitly
- Centralize shared types in src/types.ts and db schema exports

Guidelines:
- Define clear prop interfaces for components
- Use discriminated unions for state machines
- Export only what is needed from modules
- Keep types co-located with their usage unless reused widely

**Section sources**
- [tsconfig.json](file://tsconfig.json)
- [src/types.ts](file://src/types.ts)

### ESLint Configuration and Formatting
- ESLint rules are defined in eslint.config.mjs
- Enforce consistent style, no unused variables, and safe async patterns
- Integrate with Prettier if configured in the project tooling
- Run linting in CI to prevent regressions

Practices:
- Fix warnings early; prefer zero-warn baseline
- Group related rules and add comments for exceptions
- Use IDE integration for real-time feedback

**Section sources**
- [eslint.config.mjs](file://eslint.config.mjs)

### Component Architecture Patterns
- Functional components with explicit prop interfaces
- Separate presentation and logic via custom hooks
- Compose small components into larger ones
- Use context sparingly for truly global concerns (e.g., auth)
- Avoid deep prop drilling by lifting state or using context

Example patterns:
- Modal wrapper with keyboard and focus management
- Swipe card with gesture handling and state transitions
- Image upload with progress and validation

```mermaid
classDiagram
class Modal {
+props : ModalProps
+render() JSX.Element
-handleClose() void
-onKeyDown(e) void
}
class SwipeCard {
+props : SwipeCardProps
+render() JSX.Element
-onSwipe(direction) void
-onTap() void
}
class ImageUpload {
+props : ImageUploadProps
+render() JSX.Element
-onSelect(files) void
-onProgress(percent) void
}
Modal <|-- ConfirmationModal
SwipeCard <|-- DeckRecap
ImageUpload <|-- MultiImageUpload
```

**Diagram sources**
- [src/components/Modal.tsx](file://src/components/Modal.tsx)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)

**Section sources**
- [src/components/Modal.tsx](file://src/components/Modal.tsx)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)

### Naming Conventions
- Files: PascalCase for components (.tsx), camelCase for utilities and hooks (.ts/.tsx)
- Variables: camelCase; constants: UPPER_SNAKE_CASE where applicable
- Types and Interfaces: PascalCase
- API routes: kebab-case directories, route.ts files
- Database tables/columns: snake_case per Drizzle conventions

Rationale:
- Consistency improves readability and navigation
- Aligns with language and framework idioms

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

### Code Organization Principles
- Feature-based grouping within app and api folders
- Co-locate related hooks and contexts near consumers
- Keep libraries generic and reusable
- Use repositories to isolate data access logic

**Section sources**
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)

### React Component Structure Guidelines
- Start with imports, then prop interface, then component definition
- Extract complex logic into hooks
- Use memoization (useMemo/useCallback) judiciously
- Handle side effects in useEffect with proper cleanup
- Provide default props via defaults or destructuring

**Section sources**
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/Modal.tsx](file://src/components/Modal.tsx)

### API Route Implementation Patterns
- Validate all inputs (query, params, body)
- Authenticate and authorize requests
- Perform DB operations via repositories
- Return consistent JSON responses with status codes
- Handle errors centrally and log appropriately

```mermaid
flowchart TD
Start(["Request"]) --> Parse["Parse & Validate Input"]
Parse --> Valid{"Valid?"}
Valid --> |No| ErrResp["Return 4xx Error"]
Valid --> |Yes| Auth["Authenticate & Authorize"]
Auth --> Ok{"Authorized?"}
Ok --> |No| Forbidden["Return 403"]
Ok --> |Yes| RepoCall["Call Repository"]
RepoCall --> Success{"Success?"}
Success --> |No| ServerErr["Return 5xx Error"]
Success --> |Yes| DataResp["Return 200 JSON"]
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)

### Database Schema Definitions
- Use Drizzle schema for type-safe models
- Define tables, relations, and indexes clearly
- Migrations live under drizzle with versioned SQL snapshots
- Access data via repositories to keep queries encapsulated

Schema relationships:
- Users, Reviews, Lists, and associated entities
- Foreign keys and constraints enforced at DB level

```mermaid
erDiagram
USERS {
uuid id PK
string email UK
string display_name
timestamp created_at
}
REVIEWS {
uuid id PK
uuid user_id FK
text content
timestamp created_at
}
LISTS {
uuid id PK
string title
uuid owner_id FK
timestamp created_at
}
USERS ||--o{ REVIEWS : creates
USERS ||--o{ LISTS : owns
```

**Diagram sources**
- [src/db/schema.ts](file://src/db/schema.ts)

**Section sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

### Error Handling Patterns
- Validate inputs early and return structured errors
- Use try/catch around async operations
- Normalize error responses with consistent shape
- Log errors with context (user ID, endpoint, payload hash)

Best practices:
- Never expose stack traces to clients
- Distinguish between client and server errors
- Retry transient failures where appropriate

**Section sources**
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)

### Logging Conventions
- Use structured logs with levels (info, warn, error)
- Include correlation IDs for request tracing
- Avoid logging sensitive data
- Centralize logger configuration

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)

### Security Best Practices
- Enforce authentication on protected routes
- Validate and sanitize all inputs
- Use least-privilege DB credentials
- Secure file uploads (size limits, MIME checks)
- Protect against common vulnerabilities (XSS, CSRF)

**Section sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)

## Dependency Analysis
Internal dependencies:
- API routes depend on repositories and lib utilities
- Components depend on context and hooks
- Repositories depend on db schema and client

External dependencies:
- Next.js runtime
- Drizzle ORM for database access
- Firebase for auth/storage (as indicated by lib files)

```mermaid
graph LR
API["API Routes"] --> Repo["Repositories"]
Repo --> Schema["DB Schema"]
Repo --> DBClient["DB Client"]
Comp["Components"] --> Hooks["Hooks"]
Comp --> Ctx["Context"]
Lib["Lib Utilities"] --> API
Lib --> Repo
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)

## Performance Considerations
- Minimize re-renders with memoization and stable references
- Paginate large datasets at the API layer
- Cache frequently accessed data (in-memory or CDN)
- Optimize images and static assets
- Use streaming and server-side rendering where beneficial

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Type errors: Ensure strict tsconfig and align types across layers
- API failures: Check validation, auth, and repository calls
- DB connection errors: Verify environment variables and migration status
- UI glitches: Inspect component props and context state

Debugging steps:
- Enable verbose logging for problematic endpoints
- Reproduce with minimal payloads
- Use browser dev tools and network tab for client-side issues

**Section sources**
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)

## Conclusion
Adhering to these coding standards ensures consistency, reliability, and scalability. Follow TypeScript and ESLint rules, maintain clear component architecture, and centralize data access through repositories. Prioritize security, performance, and maintainability in every change.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Appendix A: File and Variable Naming Examples
- Components: PascalCase (e.g., SwipeCard.tsx)
- Hooks: camelCase with use prefix (e.g., useAuthPrompt.ts)
- Utils: camelCase (e.g., listUtils.ts)
- Constants: UPPER_SNAKE_CASE where appropriate

**Section sources**
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/utils/listUtils.ts](file://src/utils/listUtils.ts)

### Appendix B: API Route Checklist
- Validate inputs
- Authenticate and authorize
- Execute repository call
- Handle errors consistently
- Return typed JSON response

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)

### Appendix C: Database Migration Workflow
- Define schema changes in Drizzle schema
- Generate migrations
- Apply migrations in deployment pipeline
- Rollback strategy documented

**Section sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/db/schema.ts](file://src/db/schema.ts)