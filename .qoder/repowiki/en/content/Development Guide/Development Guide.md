# Development Guide

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [eslint.config.mjs](file://eslint.config.mjs)
- [postcss.config.mjs](file://postcss.config.mjs)
- [tsconfig.json](file://tsconfig.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/dictionaries/en.json](file://src/dictionaries/en.json)
- [src/dictionaries/fr.json](file://src/dictionaries/fr.json)
- [src/dictionaries/pt.json](file://src/dictionaries/pt.json)
- [src/dictionaries/sp.json](file://src/dictionaries/sp.json)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)
- [src/components/LanguageRedirectGuard.tsx](file://src/components/LanguageRedirectGuard.tsx)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/smashLists.ts](file://src/lib/smashLists.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/app/api/contact-report/route.ts](file://src/app/api/contact-report/route.ts)
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/dashboard/drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/migrate-images-v2/route.ts](file://src/app/api/migrate-images-v2/route.ts)
- [src/hooks/useSoundEffects.ts](file://src/hooks/useSoundEffects.ts)
- [src/hooks/useDeck.ts](file://src/hooks/useDeck.ts)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [src/components/DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [src/utils/storage.ts](file://src/utils/storage.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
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
This guide provides comprehensive development documentation for contributing to the Smash or Pass application. It covers coding standards, ESLint configuration, PostCSS setup, TypeScript conventions, and the end-to-end development workflow including local setup, testing strategies, debugging techniques, and performance optimization practices. It also details internationalization using dictionaries and i18n configuration, component development guidelines, API endpoint creation, and database migration procedures. Finally, it outlines code review processes, commit message conventions, branching strategies, troubleshooting guides, and performance profiling techniques.

## Project Structure
The project follows a Next.js App Router structure with feature-based organization under src/app, shared components under src/components, context providers under src/context, data access via Drizzle ORM under src/db, and utility libraries under src/lib and src/utils. Internationalization is implemented through language-specific routes and dictionary files.

```mermaid
graph TB
A["Next.js App Router<br/>src/app"] --> B["API Routes<br/>src/app/api/*"]
A --> C["Pages & Layouts<br/>src/app/[lang]/*"]
D["Components<br/>src/components/*"] --> C
E["Context Providers<br/>src/context/*"] --> C
F["Data Access<br/>src/db/*"] --> B
G["Utilities<br/>src/lib/*, src/utils/*"] --> B
H["i18n Config<br/>src/i18n-config.ts, src/get-dictionary.ts"] --> C
I["Dictionaries<br/>src/dictionaries/*.json"] --> H
```

**Diagram sources**
- [next.config.ts](file://next.config.ts)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/dictionaries/en.json](file://src/dictionaries/en.json)
- [src/dictionaries/fr.json](file://src/dictionaries/fr.json)
- [src/dictionaries/pt.json](file://src/dictionaries/pt.json)
- [src/dictionaries/sp.json](file://src/dictionaries/sp.json)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)

## Core Components
Key areas that drive the application:
- Internationalization (i18n): Language routing, dictionary loading, and context management.
- Data layer: Drizzle schema and repositories for users, reviews, and lists.
- Authentication: Firebase Admin integration and client-side auth utilities.
- Media handling: Image upload, processing, and storage via R2.
- UI components: Swipe interactions, image uploads, dynamic backgrounds, and modals.

**Section sources**
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [src/components/DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)

## Architecture Overview
The app uses Next.js App Router for server-side rendering and API routes. Client components interact with API endpoints that perform business logic and data operations via Drizzle ORM. Authentication is handled through Firebase Admin on the server and client-side helpers. Media assets are uploaded and served through dedicated API routes backed by R2 storage.

```mermaid
sequenceDiagram
participant U as "User"
participant FE as "Next.js Pages/Components"
participant API as "API Routes"
participant DB as "Drizzle ORM"
participant AUTH as "Firebase Admin"
participant STORAGE as "R2 Storage"
U->>FE : Interact (e.g., swipe, upload)
FE->>API : HTTP request (e.g., POST /api/reviews/vote)
API->>AUTH : Verify session/token
API->>DB : Query/Update (e.g., insert vote)
DB-->>API : Result
API-->>FE : JSON response
U->>FE : Upload image
FE->>API : POST /api/upload
API->>STORAGE : Upload file
STORAGE-->>API : URL
API-->>FE : {url}
```

**Diagram sources**
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/db/index.ts](file://src/db/index.ts)

## Detailed Component Analysis

### Internationalization (i18n)
- Language routing is provided by Next.js dynamic segments under src/app/[lang].
- Dictionary files live under src/dictionaries for each supported locale.
- The i18n configuration centralizes locale metadata and resolution.
- get-dictionary loads the appropriate dictionary based on the requested language.
- LanguageContext provides current language state and switching across the app.
- LanguageRedirectGuard ensures users land in the correct language route.

```mermaid
flowchart TD
Start(["Request to /[lang]"]) --> ResolveLang["Resolve language from URL"]
ResolveLang --> LoadDict["Load dictionary via get-dictionary"]
LoadDict --> ProvideCtx["Provide LanguageContext"]
ProvideCtx --> RenderPage["Render page with localized content"]
RenderPage --> End(["Response"])
```

**Diagram sources**
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)
- [src/components/LanguageRedirectGuard.tsx](file://src/components/LanguageRedirectGuard.tsx)
- [src/dictionaries/en.json](file://src/dictionaries/en.json)
- [src/dictionaries/fr.json](file://src/dictionaries/fr.json)
- [src/dictionaries/pt.json](file://src/dictionaries/pt.json)
- [src/dictionaries/sp.json](file://src/dictionaries/sp.json)

**Section sources**
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)
- [src/components/LanguageRedirectGuard.tsx](file://src/components/LanguageRedirectGuard.tsx)
- [src/dictionaries/en.json](file://src/dictionaries/en.json)
- [src/dictionaries/fr.json](file://src/dictionaries/fr.json)
- [src/dictionaries/pt.json](file://src/dictionaries/pt.json)
- [src/dictionaries/sp.json](file://src/dictionaries/sp.json)

### Database Layer (Drizzle ORM)
- Schema definitions reside under src/db/schema.ts.
- Database connection and client initialization are centralized in src/db/index.ts.
- Repositories encapsulate CRUD operations for entities like users, reviews, and lists.
- Migrations are managed via Drizzle migrations under drizzle/, with SQL files and metadata.

```mermaid
classDiagram
class DBIndex {
+connect()
+query(sql)
+transaction(fn)
}
class Schema {
+users
+reviews
+lists
}
class Repositories {
+usersRepo
+reviewsRepo
+listsRepo
}
DBIndex --> Schema : "uses"
Repositories --> DBIndex : "queries"
```

**Diagram sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

### Authentication and Authorization
- Server-side authentication uses Firebase Admin to verify tokens and manage sessions.
- Client-side helpers provide prompts and fetch wrappers for authenticated requests.
- API routes enforce authorization checks before performing mutations.

```mermaid
sequenceDiagram
participant C as "Client"
participant API as "Protected Route"
participant FA as "Firebase Admin"
C->>API : Request with token
API->>FA : Verify token
FA-->>API : User info
API-->>C : Authorized response
```

**Diagram sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)

**Section sources**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)

### Media Upload and Storage
- Image upload flows go through /api/upload which validates and stores images.
- R2 integration handles object storage and retrieval.
- Static asset routes serve pre-uploaded images efficiently.

```mermaid
flowchart TD
Start(["Upload Request"]) --> Validate["Validate file type/size"]
Validate --> Store["Store to R2"]
Store --> ReturnURL["Return public URL"]
ReturnURL --> End(["Client receives URL"])
```

**Diagram sources**
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)

**Section sources**
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)

### UI Components and Interactions
- SwipeCard implements swipe gestures and animations for card interactions.
- ImageUpload and MultiImageUpload handle single and multiple file selections with previews.
- DynamicBackground updates background visuals based on user actions or state.
- useSoundEffects hook manages audio feedback during interactions.

```mermaid
classDiagram
class SwipeCard {
+onSwipe(direction)
+renderCard()
}
class ImageUpload {
+onSelect(file)
+onRemove(index)
}
class MultiImageUpload {
+onSelect(files)
+onRemove(index)
}
class DynamicBackground {
+updateBackground(state)
}
class UseSoundEffects {
+play(soundId)
+stopAll()
}
SwipeCard --> UseSoundEffects : "plays sounds"
ImageUpload --> UseSoundEffects : "feedback"
MultiImageUpload --> UseSoundEffects : "feedback"
DynamicBackground --> UseSoundEffects : "sync effects"
```

**Diagram sources**
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [src/components/DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [src/hooks/useSoundEffects.ts](file://src/hooks/useSoundEffects.ts)

**Section sources**
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [src/components/DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [src/hooks/useSoundEffects.ts](file://src/hooks/useSoundEffects.ts)

### API Endpoint Creation Guidelines
- Organize endpoints under src/app/api with clear resource names (e.g., reviews, smash-lists, users).
- Enforce input validation and error handling within each route.
- Use typed responses and consistent status codes.
- Implement authorization checks for protected routes.
- Keep business logic in lib modules and call them from routes for separation of concerns.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant API as "Route Handler"
participant LIB as "Business Logic"
participant DB as "Database"
FE->>API : POST /api/reviews
API->>LIB : validateAndCreateReview(data)
LIB->>DB : insert review
DB-->>LIB : created review
LIB-->>API : result
API-->>FE : 201 Created
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/lib/smashLists.ts](file://src/lib/smashLists.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/db/index.ts](file://src/db/index.ts)

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/lib/smashLists.ts](file://src/lib/smashLists.ts)
- [src/lib/users.ts](file://src/lib/users.ts)

### Database Migration Procedures
- Define schema changes in Drizzle schema files.
- Generate migration SQL files under drizzle/.
- Apply migrations using Drizzle CLI configured via drizzle.config.ts.
- Review _journal.json to track migration history.

```mermaid
flowchart TD
Start(["Schema Change"]) --> Generate["Generate Migration SQL"]
Generate --> Review["Review SQL in drizzle/*"]
Review --> Apply["Apply Migration"]
Apply --> Verify["Verify Changes"]
Verify --> End(["Done"])
```

**Diagram sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

**Section sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

## Dependency Analysis
The project relies on Next.js, Drizzle ORM, Firebase Admin, and R2 storage. Dependencies are declared in package.json and enforced via ESLint and TypeScript configurations.

```mermaid
graph TB
P["package.json"] --> N["Next.js"]
P --> E["ESLint"]
P --> T["TypeScript"]
P --> D["Drizzle ORM"]
P --> F["Firebase Admin"]
P --> R["R2 SDK"]
N --> A["App Router"]
D --> S["Schema"]
F --> AU["Auth"]
R --> ST["Storage"]
```

**Diagram sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Performance Considerations
- Prefer server components where possible to reduce client bundle size.
- Use lazy loading for heavy components and hooks.
- Cache frequently accessed data at the API layer when safe.
- Optimize image uploads with compression and resizing.
- Profile network requests and database queries; add indexes as needed.
- Monitor memory usage and avoid unnecessary re-renders in client components.

## Troubleshooting Guide
Common issues and resolutions:
- i18n not loading: Ensure get-dictionary resolves the correct locale and dictionary files exist.
- Auth failures: Verify Firebase Admin credentials and token verification in API routes.
- Upload errors: Check file validation rules and R2 bucket permissions.
- Migration conflicts: Review _journal.json and ensure migrations are applied in order.
- Performance regressions: Use browser dev tools and Node profiler to identify bottlenecks.

**Section sources**
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

## Conclusion
This guide consolidates the essential development practices for contributing to the Smash or Pass application. By following the outlined coding standards, workflows, and best practices, contributors can maintain code quality, improve performance, and deliver features reliably.

## Appendices

### Coding Standards and ESLint Configuration
- ESLint configuration is defined in eslint.config.mjs.
- Enforce consistent formatting and linting rules across the codebase.
- Integrate ESLint into your editor for real-time feedback.

**Section sources**
- [eslint.config.mjs](file://eslint.config.mjs)

### PostCSS Setup
- PostCSS configuration resides in postcss.config.mjs.
- Configure plugins for CSS transformations and optimizations.
- Ensure compatibility with Tailwind or other CSS frameworks used.

**Section sources**
- [postcss.config.mjs](file://postcss.config.mjs)

### TypeScript Conventions
- TypeScript configuration is set in tsconfig.json.
- Enable strict mode and define path aliases for cleaner imports.
- Use typed responses in API routes and consistent interfaces across modules.

**Section sources**
- [tsconfig.json](file://tsconfig.json)

### Development Workflow
- Local setup: Install dependencies, configure environment variables, and run the development server.
- Testing strategies: Write unit tests for utilities and hooks; integrate API tests for endpoints.
- Debugging techniques: Use console logs sparingly; leverage browser dev tools and Node debugger.
- Performance profiling: Use Chrome DevTools Performance tab and Node --inspect.

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)

### Code Review Processes and Commit Conventions
- Follow conventional commits for clarity and automation.
- Create pull requests with descriptive titles and checklists.
- Request reviews from peers familiar with the affected modules.

### Branching Strategies
- Use feature branches for new functionality.
- Maintain a main branch for stable releases.
- Tag releases and document breaking changes.