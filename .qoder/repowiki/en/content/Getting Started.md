# Getting Started

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
</cite>

## Table of Contents
1. Introduction
2. Project Structure
3. Core Components
4. Architecture Overview
5. Detailed Component Analysis
6. Dependency Analysis
7. Performance Considerations
8. Troubleshooting Guide
9. Conclusion

## Introduction
Smash or Pass is a content curation and review platform where users create, manage, and interact with curated lists. The app supports:
- List management: create, edit, share, and explore curated collections
- User authentication: sign-in/sign-up flows and profile management
- Community interactions: reviews, votes, and moderation workflows
- Media handling: image upload and storage via Cloudflare R2
- Data persistence: relational schema managed with Drizzle ORM

This guide helps you set up the project locally, configure environment variables, run migrations, and integrate Firebase and Cloudflare R2 for authentication and storage.

## Project Structure
The application follows a Next.js App Router layout with TypeScript, React components, and server routes under src/app. Database access uses Drizzle ORM with schema definitions and migrations stored under drizzle. Authentication integrates Firebase (client and admin SDKs), while media uploads use Cloudflare R2.

```mermaid
graph TB
A["Next.js App Router<br/>src/app"] --> B["API Routes<br/>src/app/api/*"]
A --> C["Pages & Layouts<br/>src/app/[lang]/*"]
D["Components<br/>src/components/*"] --> C
E["Contexts & Hooks<br/>src/context/*, src/hooks/*"] --> C
F["Database Layer<br/>src/db/*"] --> B
G["Libraries<br/>src/lib/*"] --> B
G --> D
H["Drizzle Migrations<br/>drizzle/*"] --> F
```

**Diagram sources**
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Core Components
- Authentication: Firebase client integration, token handling, and UI prompts
- Storage: Image upload pipeline to Cloudflare R2
- Database: Drizzle ORM schema and repositories
- API: Route handlers for lists, reviews, users, and moderation
- UI: Shared components for auth modals, list decks, and swipe interactions

Key files:
- Authentication context and hooks: [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx), [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- Auth utilities: [src/lib/auth.ts](file://src/lib/auth.ts), [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- Firebase setup: [src/lib/firebase.ts](file://src/lib/firebase.ts), [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- R2 storage: [src/lib/r2.ts](file://src/lib/r2.ts), [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- Database: [src/db/index.ts](file://src/db/index.ts), [src/db/schema.ts](file://src/db/schema.ts)
- UI: [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)

**Section sources**
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)

## Architecture Overview
High-level flow from user action to data persistence and external services:

```mermaid
sequenceDiagram
participant U as "User"
participant UI as "React Components"
participant API as "Next.js API Routes"
participant DB as "Drizzle ORM"
participant FB as "Firebase Auth"
participant R2 as "Cloudflare R2"
U->>UI : Sign in / Upload image / Create list
UI->>FB : Authenticate user
FB-->>UI : Auth state / Token
UI->>API : Request with token
API->>DB : Query / Mutation
DB-->>API : Result
API->>R2 : Upload / Retrieve media
R2-->>API : URL / Metadata
API-->>UI : Response
UI-->>U : Updated UI state
```

**Diagram sources**
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/db/index.ts](file://src/db/index.ts)

## Detailed Component Analysis

### Authentication Flow
Authentication integrates Firebase on the client and validates tokens on the server. The UI provides modals and prompts to guide users through sign-in and profile completion.

```mermaid
sequenceDiagram
participant C as "Client Component"
participant AM as "AuthModal"
participant FC as "Firebase Client"
participant AU as "Auth Utilities"
participant AF as "Auth Fetch Wrapper"
participant AR as "API Route"
participant FA as "Firebase Admin"
C->>AM : Open Auth Modal
AM->>FC : signInWithPopup / linkWithPopup
FC-->>AM : UserCredential
AM->>AU : Update local auth state
C->>AF : Call API with token
AF->>AR : POST/GET with Authorization header
AR->>FA : Verify ID token
FA-->>AR : Decoded claims
AR-->>AF : JSON response
AF-->>C : Data
```

**Diagram sources**
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

**Section sources**
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

### Database Schema and Migrations
Drizzle ORM manages the database schema and migrations. The schema defines entities such as users, lists, and reviews. Migrations are versioned under drizzle and executed via CLI.

```mermaid
flowchart TD
Start(["Start"]) --> ReadSchema["Read schema definitions<br/>src/db/schema.ts"]
ReadSchema --> GenerateMigration["Generate migration files<br/>drizzle/*.sql"]
GenerateMigration --> ApplyMigrations["Apply migrations<br/>drizzle config + CLI"]
ApplyMigrations --> ConnectDB["Connect via Drizzle client<br/>src/db/index.ts"]
ConnectDB --> End(["Ready for queries"])
```

**Diagram sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle/config](file://drizzle.config.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

**Section sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

### Image Upload to Cloudflare R2
Image uploads are handled by a dedicated library that interacts with Cloudflare R2. The process includes validation, upload, and returning URLs for display.

```mermaid
flowchart TD
Entry(["Upload Trigger"]) --> Validate["Validate file type/size"]
Validate --> |Valid| Prepare["Prepare metadata and path"]
Validate --> |Invalid| Error["Return error"]
Prepare --> Upload["Upload to R2"]
Upload --> Success{"Upload success?"}
Success --> |Yes| ReturnURL["Return public URL"]
Success --> |No| HandleError["Handle upload error"]
ReturnURL --> Done(["Done"])
HandleError --> Done
```

**Diagram sources**
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

**Section sources**
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

## Dependency Analysis
External dependencies include Next.js, React, TypeScript, Drizzle ORM, Firebase, and Cloudflare R2. Configuration files define build settings, routing, and database tooling.

```mermaid
graph TB
Pkg["package.json"] --> Next["Next.js"]
Pkg --> React["React"]
Pkg --> TS["TypeScript"]
Pkg --> Drizzle["Drizzle ORM"]
Pkg --> Firebase["Firebase SDK"]
Pkg --> R2["Cloudflare R2 SDK"]
NextCfg["next.config.ts"] --> Next
DrizzleCfg["drizzle.config.ts"] --> Drizzle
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
- Use server-side caching for static assets and frequently accessed endpoints
- Optimize image uploads with compression and resizing before sending to R2
- Leverage Next.js built-in optimizations (image optimization, route handlers)
- Minimize client-side re-renders by memoizing auth state and using efficient hooks
- Batch database operations where possible to reduce round trips

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing environment variables: Ensure all required keys for Firebase and R2 are set
- Migration failures: Verify database connection and permissions; check migration journal
- Auth errors: Confirm Firebase project configuration and allowed domains
- Upload errors: Validate file types/sizes and R2 bucket permissions

Check these files for configuration and error handling patterns:
- Environment constants: [src/lib/constants.ts](file://src/lib/constants.ts)
- Auth fetch wrapper: [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- R2 client: [src/lib/r2.ts](file://src/lib/r2.ts)
- Firebase admin: [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

**Section sources**
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

## Conclusion
You now have a clear understanding of Smash or Pass’s purpose, architecture, and setup steps. Follow the installation instructions below to get the app running locally, configure Firebase and R2, and apply database migrations. For advanced usage, explore the API routes and component libraries referenced throughout this guide.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Installation and Setup
- Prerequisites
  - Node.js LTS recommended
  - npm or pnpm package manager
  - Access to a PostgreSQL-compatible database
  - Firebase project credentials
  - Cloudflare account with R2 bucket configured

- Install dependencies
  - Run the install command defined in the project’s package manager configuration

- Environment variables
  - Create a .env file with keys for Firebase, R2, and database connection
  - Refer to constants and library files for expected variable names

- Database migrations
  - Initialize the database schema using Drizzle CLI
  - Apply pending migrations from the drizzle directory

- Start development server
  - Launch the Next.js development server
  - Open the local URL to verify setup

- External service integrations
  - Firebase: Configure client and admin SDKs with your project credentials
  - Cloudflare R2: Set bucket name and access credentials for uploads

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)