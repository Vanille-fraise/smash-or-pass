# Sharing and Collaboration

<cite>
**Referenced Files in This Document**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [uuid.ts](file://src/lib/uuid.ts)
- [auth.ts](file://src/lib/auth.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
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
This document explains the sharing and collaboration features for lists, focusing on:
- Generating shareable links via CopyLinkButton
- Embedding players with PlayListLink
- Tracking list engagement through the stats endpoint
- Access controls including public links, password protection, and view-only modes
- Collaborative editing permissions, activity tracking, and real-time synchronization considerations
- Security considerations for shared content, link expiration, and access control policies

## Project Structure
The sharing and collaboration features span UI components, API routes, data repositories, and utilities:
- UI components: CopyLinkButton.tsx, PlayListLink.tsx
- API routes: stats route under smash-lists, list retrieval route
- Data layer: repository for lists, database schema
- Utilities: list helpers, UUID generation, authentication helpers
- Pages: public list viewer page that consumes the APIs

```mermaid
graph TB
subgraph "UI"
CLB["CopyLinkButton.tsx"]
PLL["PlayListLink.tsx"]
Page["smash-list/[uuid]/page.tsx"]
end
subgraph "API"
StatsRoute["api/smash-lists/[list]/stats/route.ts"]
ListRoute["api/smash-lists/[list]/route.ts"]
end
subgraph "Data"
Repo["db/repositories/lists.ts"]
Schema["db/schema.ts"]
end
subgraph "Lib"
Utils["lib/smashLists.ts"]
Uuid["lib/uuid.ts"]
Auth["lib/auth.ts"]
end
CLB --> Page
PLL --> Page
Page --> ListRoute
Page --> StatsRoute
ListRoute --> Repo
StatsRoute --> Repo
Repo --> Schema
Page --> Utils
Page --> Uuid
Page --> Auth
```

**Diagram sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [uuid.ts](file://src/lib/uuid.ts)
- [auth.ts](file://src/lib/auth.ts)

**Section sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [uuid.ts](file://src/lib/uuid.ts)
- [auth.ts](file://src/lib/auth.ts)

## Core Components
- CopyLinkButton: Generates and copies shareable URLs for a list. It should respect visibility settings (public, password-protected, view-only) and optionally include query parameters such as access tokens or expiration hints.
- PlayListLink: Renders an embedded player for a list, enforcing access checks before loading media. It can display different UI states based on permissions (e.g., locked, read-only).
- Stats Endpoint: Tracks views, interactions, and engagement metrics per list. It should be idempotent for analytics and enforce rate limiting to prevent abuse.

Key responsibilities:
- URL generation and copying without exposing sensitive data
- Enforcing access control at both UI and API layers
- Recording analytics events safely and efficiently
- Providing consistent error handling and user feedback

**Section sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)

## Architecture Overview
The sharing flow involves client-side components generating links and fetching list data, while server-side routes enforce permissions and record statistics.

```mermaid
sequenceDiagram
participant User as "User"
participant UI as "CopyLinkButton.tsx"
participant Page as "smash-list/[uuid]/page.tsx"
participant API as "api/smash-lists/[list]/route.ts"
participant Repo as "db/repositories/lists.ts"
participant DB as "Database"
User->>UI : Click "Share"
UI-->>Page : Generate shareable URL<br/>with access mode
User->>Page : Open shared URL
Page->>API : GET /api/smash-lists/[list]
API->>Repo : Fetch list by UUID<br/>check visibility/access
Repo->>DB : Query list and metadata
DB-->>Repo : List data + permissions
Repo-->>API : Authorized payload
API-->>Page : List data
Page-->>User : Render list/player
```

**Diagram sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

## Detailed Component Analysis

### CopyLinkButton
Purpose:
- Create a shareable URL for a list with appropriate access mode (public, password-protected, view-only)
- Optionally attach short-lived tokens or expiration hints
- Provide user feedback on successful copy

Behavior:
- Reads current list context and visibility settings
- Builds a URL using base path and list identifier
- Copies to clipboard and shows confirmation
- Avoids embedding secrets; uses safe query parameters when needed

Security considerations:
- Do not store passwords in URLs
- Prefer signed tokens for time-limited access
- Validate access mode on the server side

```mermaid
flowchart TD
Start(["Click Share"]) --> ReadCtx["Read list context<br/>and visibility"]
ReadCtx --> BuildURL["Build shareable URL<br/>with access mode"]
BuildURL --> Copy["Copy to clipboard"]
Copy --> Feedback["Show success feedback"]
Feedback --> End(["Done"])
```

**Diagram sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)

**Section sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)

### PlayListLink
Purpose:
- Render an embedded player for a list
- Enforce access control before loading media
- Display appropriate UI states (locked, read-only, playing)

Behavior:
- Validates access token or session state
- Requests list data from API if necessary
- Loads media only after permission is granted
- Handles errors gracefully (e.g., unauthorized, expired link)

Security considerations:
- Server-side validation of access rights
- Reject requests without valid tokens or insufficient permissions
- Prevent direct media access bypasses

```mermaid
sequenceDiagram
participant Player as "PlayListLink.tsx"
participant API as "api/smash-lists/[list]/route.ts"
participant Repo as "db/repositories/lists.ts"
Player->>Player : Check access token/session
alt Unauthorized
Player-->>Player : Show locked UI
else Authorized
Player->>API : GET list details
API->>Repo : Verify permissions
Repo-->>API : Authorized list data
API-->>Player : List data
Player-->>Player : Load media and render player
end
```

**Diagram sources**
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

**Section sources**
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

### Stats Endpoint
Purpose:
- Track list engagement: views, interactions, and user actions
- Provide metrics for dashboards and analytics

Behavior:
- Accepts minimal request payload (e.g., list ID, event type)
- Records events asynchronously where possible
- Returns success/failure status
- Enforces rate limiting and input validation

Security considerations:
- Validate list existence and access scope
- Prevent spamming with throttling
- Sanitize inputs to avoid injection

```mermaid
flowchart TD
SStart(["POST /stats"]) --> Validate["Validate input<br/>list ID, event type"]
Validate --> Exists{"List exists<br/>and accessible?"}
Exists --> |No| Return404["Return 404/403"]
Exists --> |Yes| Record["Record analytics event"]
Record --> RateLimit{"Rate limit OK?"}
RateLimit --> |No| Throttle["Return 429"]
RateLimit --> |Yes| Success["Return 200 OK"]
```

**Diagram sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)

### Public Links, Password Protection, and View-Only Access
Access modes:
- Public links: No authentication required; suitable for broad distribution
- Password protection: Requires a password provided via secure channel; server validates before granting access
- View-only access: Allows viewing but prevents editing; useful for collaborators who should not modify content

Implementation guidance:
- Store access mode and optional password hash in list metadata
- On link open, validate mode and credentials
- For view-only, disable edit endpoints and UI controls
- Use short-lived tokens for enhanced security

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)

### Collaborative Editing Permissions, Activity Tracking, and Real-Time Synchronization
Collaboration model:
- Define roles (owner, editor, commenter, viewer)
- Enforce permissions at API boundaries
- Log activity events (create, update, delete, view)

Real-time synchronization:
- Use WebSocket or server-sent events for live updates
- Resolve conflicts with optimistic updates and rollback strategies
- Maintain consistency across clients with versioning or operational transforms

Activity tracking:
- Emit events for meaningful user actions
- Aggregate into timelines visible to collaborators
- Respect privacy and consent rules

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

## Dependency Analysis
The sharing features depend on authentication, list management, and analytics:

```mermaid
graph LR
CLB["CopyLinkButton.tsx"] --> Page["smash-list/[uuid]/page.tsx"]
PLL["PlayListLink.tsx"] --> Page
Page --> ListRoute["api/smash-lists/[list]/route.ts"]
Page --> StatsRoute["api/smash-lists/[list]/stats/route.ts"]
ListRoute --> Repo["db/repositories/lists.ts"]
StatsRoute --> Repo
Repo --> Schema["db/schema.ts"]
Page --> Utils["lib/smashLists.ts"]
Page --> Uuid["lib/uuid.ts"]
Page --> Auth["lib/auth.ts"]
```

**Diagram sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [uuid.ts](file://src/lib/uuid.ts)
- [auth.ts](file://src/lib/auth.ts)

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [uuid.ts](file://src/lib/uuid.ts)
- [auth.ts](file://src/lib/auth.ts)

## Performance Considerations
- Cache list metadata for frequently accessed public lists
- Debounce stats events to reduce write load
- Use streaming or pagination for large lists
- Minimize payload size by excluding sensitive fields
- Implement CDN caching for static assets and embeds

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid or expired links: Ensure tokens are generated correctly and validated server-side; implement refresh flows
- Unauthorized access: Verify access mode and credentials; check role-based permissions
- Stats not recording: Inspect network requests, validate payloads, and confirm rate limits are not exceeded
- Embedded player fails to load: Confirm CORS settings and media availability; verify access token presence

**Section sources**
- [route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

## Conclusion
The sharing and collaboration system combines UI components, robust API routes, and secure data handling to enable flexible list sharing. By enforcing access controls, tracking engagement, and planning for real-time collaboration, the platform supports both public distribution and private teamwork. Adhering to security best practices ensures safe and reliable sharing experiences.

[No sources needed since this section summarizes without analyzing specific files]