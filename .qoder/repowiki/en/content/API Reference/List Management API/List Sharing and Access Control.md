# List Sharing and Access Control

<cite>
**Referenced Files in This Document**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [list-reviews/[id]/page.tsx](file://src/app/list-reviews/[id]/page.tsx)
- [route.ts (smash-lists)](file://src/app/api/smash-lists/route.ts)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts (smash-lists/[list]/stats)](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [constants.ts](file://src/lib/constants.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)
- [deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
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
This document explains how lists are shared and accessed across the application, focusing on visibility settings (public vs private), sharing link generation, embedding capabilities, access permissions, ownership validation, collaborative editing patterns, shareable URL formats, embed codes, social media integration, security considerations, rate limiting for shared content, and privacy controls. It provides practical examples of sharing workflows, embedding implementations, and access validation patterns grounded in the codebase.

## Project Structure
The list sharing and access control features span multiple layers:
- Frontend pages that render shared or authenticated list views
- API routes that enforce access policies and serve list data
- UI components for sharing actions (copy links, play links)
- Visibility management components and utilities
- Data repositories and schema definitions for persistence
- Authentication and identity helpers to validate ownership and permissions

```mermaid
graph TB
subgraph "Frontend Pages"
A["smash-list/[uuid]/page.tsx"]
B["list-reviews/[id]/page.tsx"]
end
subgraph "API Routes"
C["api/smash-lists/route.ts"]
D["api/smash-lists/[list]/route.ts"]
E["api/smash-lists/[list]/stats/route.ts"]
end
subgraph "UI Components"
F["CopyLinkButton.tsx"]
G["PlayListLink.tsx"]
H["VisibilityChangeModal.tsx"]
I["VisibilityUtils.tsx"]
end
subgraph "Data Layer"
J["db/repositories/lists.ts"]
K["db/schema.ts"]
end
subgraph "Auth & Identity"
L["lib/auth.ts"]
M["lib/authFetch.ts"]
N["lib/userIdentity.ts"]
O["lib/users.ts"]
end
A --> D
B --> D
D --> J
E --> J
F --> A
G --> A
H --> A
I --> A
D --> L
D --> N
D --> O
J --> K
```

**Diagram sources**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [list-reviews/[id]/page.tsx](file://src/app/list-reviews/[id]/page.tsx)
- [route.ts (smash-lists)](file://src/app/api/smash-lists/route.ts)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts (smash-lists/[list]/stats)](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)

**Section sources**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [list-reviews/[id]/page.tsx](file://src/app/list-reviews/[id]/page.tsx)
- [route.ts (smash-lists)](file://src/app/api/smash-lists/route.ts)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts (smash-lists/[list]/stats)](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButtonButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)

## Core Components
- Shared list view page: Renders a list by UUID with appropriate access checks and rendering logic.
- Review list view page: Renders a curated review list by ID with its own permission model.
- API endpoints: Serve list metadata, content, and statistics while enforcing visibility and ownership rules.
- Sharing UI: Copy link button and playlist link component to facilitate sharing.
- Visibility controls: Modal and utilities to manage public/private visibility states.
- Data layer: Repositories and schema defining list entities and relationships.
- Auth and identity: Helpers to authenticate users, resolve identities, and validate ownership.

Key responsibilities:
- Enforce visibility (public vs private) at both route and API levels
- Generate shareable URLs and embed-friendly representations
- Validate ownership for write operations
- Provide analytics/stats endpoints for shared lists
- Support collaborative interactions via controlled write paths

**Section sources**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [list-reviews/[id]/page.tsx](file://src/app/list-reviews/[id]/page.tsx)
- [route.ts (smash-lists)](file://src/app/api/smash-lists/route.ts)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts (smash-lists/[list]/stats)](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [users.ts](file://src/lib/users.ts)

## Architecture Overview
The system separates concerns between frontend presentation, API enforcement, and data persistence. Shared lists are primarily identified by UUIDs, while reviews use IDs. Access is validated server-side before serving data.

```mermaid
sequenceDiagram
participant Client as "Client Browser"
participant Page as "smash-list/[uuid]/page.tsx"
participant API as "api/smash-lists/[list]/route.ts"
participant Repo as "db/repositories/lists.ts"
participant Schema as "db/schema.ts"
participant Auth as "lib/auth.ts"
participant Identity as "lib/userIdentity.ts"
Client->>Page : Navigate to "/smash-list/ : uuid"
Page->>API : GET /api/smash-lists/ : list
API->>Auth : Resolve current user/session
API->>Identity : Validate ownership if needed
API->>Repo : Fetch list by uuid/id
Repo->>Schema : Query persisted list entity
Schema-->>Repo : List record
Repo-->>API : List data
API-->>Page : { list, stats?, access }
Page-->>Client : Render list view with sharing options
```

**Diagram sources**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)

## Detailed Component Analysis

### Shared List View (UUID-based)
- Purpose: Render a list by UUID with public/private visibility handling and sharing controls.
- Behavior:
  - Validates access based on visibility and optional authentication
  - Displays list content and interactive elements
  - Provides sharing actions (copy link, open playlist)
  - Integrates with stats endpoint for usage metrics

```mermaid
flowchart TD
Start(["Navigate to /smash-list/:uuid"]) --> CheckVisibility["Check list visibility"]
CheckVisibility --> IsPublic{"Is public?"}
IsPublic --> |Yes| LoadList["Load list data"]
IsPublic --> |No| RequireAuth["Require authentication"]
RequireAuth --> ValidateOwner["Validate ownership or allowed access"]
ValidateOwner --> |Allowed| LoadList
ValidateOwner --> |Denied| ShowError["Show access denied"]
LoadList --> RenderView["Render list view"]
RenderView --> ShareActions["Enable sharing actions"]
ShareActions --> End(["Done"])
ShowError --> End
```

**Diagram sources**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)

**Section sources**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)

### Review List View (ID-based)
- Purpose: Render a curated review list by ID with its own access model.
- Behavior:
  - Uses ID instead of UUID for identification
  - May have different visibility rules compared to general lists
  - Serves review-specific content and interactions

```mermaid
sequenceDiagram
participant Client as "Client Browser"
participant Page as "list-reviews/[id]/page.tsx"
participant API as "api/smash-lists/[list]/route.ts"
participant Repo as "db/repositories/lists.ts"
Client->>Page : Navigate to "/list-reviews/ : id"
Page->>API : GET /api/smash-lists/ : list
API->>Repo : Fetch list by id
Repo-->>API : Review list data
API-->>Page : { list, access }
Page-->>Client : Render review list view
```

**Diagram sources**
- [list-reviews/[id]/page.tsx](file://src/app/list-reviews/[id]/page.tsx)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

**Section sources**
- [list-reviews/[id]/page.tsx](file://src/app/list-reviews/[id]/page.tsx)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)

### API Endpoints for Lists
- GET list by identifier: Enforces visibility and ownership; returns list data and access flags.
- Stats endpoint: Aggregates usage metrics for shared lists.
- Root endpoint: Manages list creation and listing for authenticated users.

```mermaid
classDiagram
class SmashListAPI {
+getById(listId) ListResponse
+getStats(listId) StatsResponse
+createList(data) ListResponse
+updateList(id, data) ListResponse
}
class ListRepository {
+findByUuid(uuid) List
+findById(id) List
+updateVisibility(id, visibility) bool
+incrementViews(id) void
}
class AuthHelper {
+resolveSession() User?
+validateOwnership(userId, listOwnerId) bool
}
SmashListAPI --> ListRepository : "queries"
SmashListAPI --> AuthHelper : "validates"
```

**Diagram sources**
- [route.ts (smash-lists)](file://src/app/api/smash-lists/route.ts)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts (smash-lists/[list]/stats)](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)

**Section sources**
- [route.ts (smash-lists)](file://src/app/api/smash-lists/route.ts)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [route.ts (smash-lists/[list]/stats)](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)

### Sharing UI Components
- Copy Link Button: Copies the shareable URL to clipboard for easy distribution.
- Play List Link: Opens the list in a new tab or integrates with external players.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "smash-list/[uuid]/page.tsx"
participant CopyBtn as "CopyLinkButton.tsx"
participant PlaylistLink as "PlayListLink.tsx"
User->>CopyBtn : Click "Copy Link"
CopyBtn->>Page : Generate share URL
Page-->>CopyBtn : Return URL
CopyBtn-->>User : Clipboard updated
User->>PlaylistLink : Click "Open Playlist"
PlaylistLink->>Page : Construct deep link
Page-->>PlaylistLink : Redirect URL
PlaylistLink-->>User : Open in browser/player
```

**Diagram sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)

**Section sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)

### Visibility Management
- Visibility Change Modal: Allows owners to toggle public/private visibility.
- Visibility Utils: Encapsulates logic for determining visibility state and permissions.

```mermaid
flowchart TD
Start(["Open Visibility Settings"]) --> CheckOwner{"Is current user owner?"}
CheckOwner --> |No| DenyAccess["Deny visibility change"]
CheckOwner --> |Yes| ShowModal["Show VisibilityChangeModal"]
ShowModal --> SelectVisibility["Select Public/Private"]
SelectVisibility --> UpdateAPI["Update visibility via API"]
UpdateAPI --> Confirm["Confirm change"]
Confirm --> End(["Done"])
DenyAccess --> End
```

**Diagram sources**
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)

**Section sources**
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)

### Data Model and Persistence
- Schema defines list entities, visibility fields, ownership references, and timestamps.
- Repository abstracts database queries for fetching, updating, and managing list data.

```mermaid
erDiagram
LIST {
uuid id PK
string uuid UK
int id
enum visibility
uuid owner_id FK
timestamp created_at
timestamp updated_at
}
USER {
uuid id PK
string email UK
string name
timestamp created_at
}
LIST ||--o{ REVIEW : contains
USER ||--o{ LIST : owns
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

### Collaborative Editing Patterns
- Ownership validation ensures only authorized users can modify list properties.
- Controlled write paths prevent unauthorized updates to visibility or content.
- Stats tracking supports monitoring shared list engagement without exposing sensitive data.

```mermaid
sequenceDiagram
participant Editor as "Editor"
participant Page as "smash-list/[uuid]/page.tsx"
participant API as "api/smash-lists/[list]/route.ts"
participant Auth as "lib/auth.ts"
participant Identity as "lib/userIdentity.ts"
participant Repo as "db/repositories/lists.ts"
Editor->>Page : Request edit action
Page->>API : PUT /api/smash-lists/ : list
API->>Auth : Resolve session
API->>Identity : Validate ownership
Identity-->>API : Owner confirmed
API->>Repo : Update list fields
Repo-->>API : Success
API-->>Page : Updated list
Page-->>Editor : Confirm changes
```

**Diagram sources**
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

**Section sources**
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

### Embedding Capabilities
- Embed-friendly URLs allow lists to be embedded in external sites or players.
- Deep linking supports direct navigation to specific lists from social media or messaging apps.
- Static assets may be served for thumbnails or previews when embedding.

```mermaid
flowchart TD
Start(["Generate Embed Code"]) --> BuildURL["Construct embed URL with list UUID"]
BuildURL --> AddParams["Add parameters (visibility, theme)"]
AddParams --> Preview["Preview embed in iframe"]
Preview --> Publish["Publish embed code"]
Publish --> End(["Embed Ready"])
```

**Diagram sources**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)

**Section sources**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)

### Social Media Integration
- Shareable URLs are optimized for social platforms with proper meta tags and preview images.
- Direct links enable quick sharing via copy-to-clipboard or platform-specific share dialogs.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "smash-list/[uuid]/page.tsx"
participant Social as "Social Platform"
User->>Page : Click "Share on Social"
Page->>Social : Open share dialog with URL
Social-->>User : Post shared link
```

**Diagram sources**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)

**Section sources**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)

## Dependency Analysis
The sharing and access control system depends on several core modules:
- Frontend pages rely on API routes for data and access validation
- API routes depend on repositories for data access and auth helpers for identity
- UI components interact with pages to generate shareable links and embed codes
- Data layer uses schema definitions for consistent entity modeling

```mermaid
graph TB
Pages["Pages (smash-list, list-reviews)"] --> APIs["API Routes (smash-lists)"]
APIs --> Repos["Repositories (lists)"]
Repos --> Schema["Schema (db/schema)"]
APIs --> Auth["Auth (lib/auth)"]
APIs --> Identity["Identity (lib/userIdentity)"]
Pages --> UI["UI Components (CopyLink, PlayListLink)"]
UI --> Pages
```

**Diagram sources**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [list-reviews/[id]/page.tsx](file://src/app/list-reviews/[id]/page.tsx)
- [route.ts (smash-lists)](file://src/app/api/smash-lists/route.ts)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)

**Section sources**
- [smash-list/[uuid]/page.tsx](file://src/app/smash-list/[uuid]/page.tsx)
- [list-reviews/[id]/page.tsx](file://src/app/list-reviews/[id]/page.tsx)
- [route.ts (smash-lists)](file://src/app/api/smash-lists/route.ts)
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)

## Performance Considerations
- Cache frequently accessed public lists to reduce database load
- Implement pagination for large lists to improve loading times
- Use lightweight stats endpoints to avoid heavy computations on every request
- Optimize image and asset delivery for shared content
- Monitor API response times and adjust caching strategies accordingly

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Access denied errors: Verify visibility settings and ownership validation
- Missing list data: Check repository queries and schema mappings
- Sharing link failures: Ensure correct URL construction and parameter encoding
- Embed display problems: Validate iframe permissions and CORS settings
- Rate limiting triggers: Adjust thresholds and implement retry logic

**Section sources**
- [route.ts (smash-lists/[list])](file://src/app/api/smash-lists/[list]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [auth.ts](file://src/lib/auth.ts)
- [userIdentity.ts](file://src/lib/userIdentity.ts)

## Conclusion
The list sharing and access control system provides robust mechanisms for managing visibility, validating access, and enabling collaboration. By separating concerns across frontend, API, and data layers, the system maintains security while offering flexible sharing and embedding capabilities. Proper implementation of these patterns ensures secure, scalable, and user-friendly list sharing experiences.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Shareable URL Formats
- Base format: `/smash-list/{uuid}` for public lists
- Review format: `/list-reviews/{id}` for curated review lists
- Parameters: Optional query parameters for theme, visibility overrides, and player modes

### Embed Code Examples
- Iframe embed: `<iframe src="/smash-list/{uuid}?embed=true"></iframe>`
- Deep link: `https://app.example.com/smash-list/{uuid}`
- Thumbnail preview: `/static/smash/{list}/{filename}` for cached assets

### Security Considerations
- Always validate ownership on the server side
- Implement rate limiting for shared endpoints
- Sanitize all user inputs and outputs
- Use HTTPS for all sharing and embedding scenarios
- Regularly audit access logs for suspicious activity

### Privacy Controls
- Toggle visibility between public and private
- Restrict editing to list owners only
- Provide opt-out mechanisms for analytics collection
- Allow users to delete shared content upon request

[No sources needed since this section provides general guidance]