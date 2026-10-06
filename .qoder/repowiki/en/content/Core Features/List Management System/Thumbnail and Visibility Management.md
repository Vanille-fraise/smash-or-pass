# Thumbnail and Visibility Management

<cite>
**Referenced Files in This Document**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [listUtils.ts](file://src/utils/listUtils.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [r2.ts](file://src/lib/r2.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
</cite>

## Update Summary
**Changes Made**
- Enhanced thumbnail resolution system with unified `getThumbnail()` utility function
- Improved fallback chain prioritizing verified thumbnails for public display
- Added autoThumbnail field support across database queries and frontend components
- Updated ListThumbnail component to use centralized thumbnail resolution logic
- Enhanced database queries to compute autoThumbnail from first verified card images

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
This document explains the thumbnail and visibility management systems, focusing on:
- ListThumbnail for displaying list previews with intelligent thumbnail resolution
- EditListThumbnailModal for editing thumbnails with modal-based selection and cropping
- Image upload processing pipeline including compression, format conversion, and Cloudflare R2 integration
- Visibility controls (public/private), access permissions, and sharing mechanisms
- Security considerations for file uploads, size limits, and content validation

**Updated** The system now features a unified thumbnail resolution strategy that prioritizes verified thumbnails for public display while maintaining edit-mode flexibility.

## Project Structure
The thumbnail and visibility features span UI components, API routes, libraries for image processing and storage, and database layers.

```mermaid
graph TB
subgraph "UI Components"
LT["ListThumbnail.tsx"]
ETM["EditListThumbnailModal.tsx"]
IU["ImageUpload.tsx"]
MIU["MultiImageUpload.tsx"]
IP["ImagePreview.tsx"]
VCM["VisibilityChangeModal.tsx"]
VU["VisibilityUtils.tsx"]
end
subgraph "Utilities"
LU["listUtils.ts"]
end
subgraph "API Routes"
UR["upload/route.ts"]
SI["static/images/[filename]/route.ts"]
SS["static/smash/[list]/[file]/route.ts"]
end
subgraph "Libraries"
IPRO["imageProcessing.ts"]
IUP["imageUpload.ts"]
R2["r2.ts"]
SL["smashLists.ts"]
end
subgraph "Database"
LREP["lists.ts"]
SCHEMA["schema.ts"]
end
LT --> LU
LT --> ETM
ETM --> IU
IU --> UR
IU --> IP
ETM --> IP
VCM --> VU
UR --> IUP
IUP --> IPRO
IUP --> R2
SI --> R2
SS --> R2
LREP --> SCHEMA
SL --> LREP
```

**Diagram sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [listUtils.ts](file://src/utils/listUtils.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [r2.ts](file://src/lib/r2.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

**Section sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [listUtils.ts](file://src/utils/listUtils.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [r2.ts](file://src/lib/r2.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

## Core Components
- **ListThumbnail**: Renders a compact preview of a list's thumbnail with intelligent resolution using the unified `getThumbnail()` utility, handles loading states, fallbacks, and click interactions to open edit flows or navigate to the list.
- **EditListThumbnailModal**: Modal interface for selecting, previewing, cropping, and confirming a new thumbnail; integrates with upload and visibility changes.
- **ImageUpload**: Handles drag-and-drop and paste, validates files, compresses images, converts formats, and uploads via the API route.
- **MultiImageUpload**: Batch upload support for multiple images with progress tracking and error handling.
- **ImagePreview**: Displays selected images with zoom, rotation, and crop overlays.
- **VisibilityChangeModal**: UI for toggling public/private visibility and managing share links.
- **VisibilityUtils**: Helpers for computing visibility state, generating share URLs, and enforcing permission checks.
- **listUtils.getThumbnail()**: Centralized thumbnail resolution utility that implements the priority chain: verifiedThumbnail → thumbnail → autoThumbnail.

**Updated** The core components now leverage the unified thumbnail resolution system for consistent behavior across public and edit modes.

**Section sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [listUtils.ts](file://src/utils/listUtils.ts)

## Architecture Overview
The system follows a client-to-server flow with enhanced thumbnail resolution:
- Client-side components handle user interactions, validation, and preview.
- Server-side API routes receive uploads, validate inputs, process images, and store them in Cloudflare R2.
- Database repositories update list metadata (thumbnail URL, visibility) and compute autoThumbnail values.
- Static routes serve assets through CDN paths.
- Unified thumbnail resolution ensures consistent display logic across all components.

```mermaid
sequenceDiagram
participant User as "User"
participant UI as "EditListThumbnailModal / ImageUpload"
participant API as "upload/route.ts"
participant Proc as "imageProcessing.ts"
participant Store as "r2.ts"
participant DB as "lists.ts"
participant Utils as "listUtils.ts"
User->>UI : Select image(s)
UI->>UI : Validate & Compress
UI->>API : POST multipart/form-data
API->>Proc : Process image (resize/format)
Proc-->>API : Binary stream
API->>Store : Upload to R2
Store-->>API : Object URL
API->>DB : Update list thumbnail URL
DB-->>API : Success
API-->>UI : { url, id }
UI->>Utils : getThumbnail(list, useVerified)
Utils-->>UI : Resolved thumbnail URL
UI-->>User : Preview updated thumbnail
```

**Diagram sources**
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [r2.ts](file://src/lib/r2.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [listUtils.ts](file://src/utils/listUtils.ts)

## Detailed Component Analysis

### Enhanced Thumbnail Resolution System
The system now uses a unified `getThumbnail()` utility function that provides consistent thumbnail resolution across all components:

**Priority Chain:**
- **Public Display** (`useVerified=true`): `verifiedThumbnail` → `thumbnail` → `autoThumbnail`
- **Edit Mode** (`useVerified=false`): `thumbnail` → `autoThumbnail`

**Key Features:**
- Centralized logic eliminates duplication across components
- Context-aware resolution based on display mode
- Support for auto-generated thumbnails from verified cards
- Fallback handling for missing thumbnails

```mermaid
flowchart TD
Start(["getThumbnail called"]) --> CheckList{"List exists?"}
CheckList --> |No| ReturnNull["Return null"]
CheckList --> |Yes| CheckMode{"useVerified?"}
CheckMode --> |true| PublicChain["verifiedThumbnail → thumbnail → autoThumbnail"]
CheckMode --> |false| EditChain["thumbnail → autoThumbnail"]
PublicChain --> Resolve["Resolve first available"]
EditChain --> Resolve
Resolve --> Return["Return resolved URL"]
ReturnNull --> End(["Done"])
Return --> End
```

**Diagram sources**
- [listUtils.ts](file://src/utils/listUtils.ts)

**Section sources**
- [listUtils.ts](file://src/utils/listUtils.ts)

### ListThumbnail Component
- Purpose: Display a small, optimized thumbnail for lists with intelligent resolution and fallback behavior when no image exists.
- Behavior:
  - Uses `getThumbnail()` utility for consistent resolution
  - Supports both public display (`useVerified=true`) and edit mode (`useVerified=false`)
  - Shows loading skeleton while fetching
  - Click opens edit modal or navigates to list details
  - Respects visibility settings for rendering
- Performance: Uses optimized image URLs and lazy loading where applicable.

**Updated** Now leverages the centralized thumbnail resolution system for consistent behavior.

```mermaid
flowchart TD
Start(["Render ListThumbnail"]) --> GetUrl["Call getThumbnail(list, useVerified)"]
GetUrl --> HasUrl{"URL resolved?"}
HasUrl --> |No| ShowFallback["Show placeholder/fallback"]
HasUrl --> |Yes| LoadImg["Load image with src"]
LoadImg --> OnError{"Load error?"}
OnError --> |Yes| Fallback["Switch to fallback"]
OnError --> |No| Render["Render thumbnail"]
Render --> Click{"Click handler"}
Click --> |Edit| OpenModal["Open EditListThumbnailModal"]
Click --> |View| Navigate["Navigate to list page"]
Fallback --> End(["Done"])
OpenModal --> End
Navigate --> End
```

**Diagram sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [listUtils.ts](file://src/utils/listUtils.ts)

**Section sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [listUtils.ts](file://src/utils/listUtils.ts)

### AutoThumbnail Field Integration
The database layer now computes `autoThumbnail` values automatically:

**Database Query Enhancements:**
- SQL subqueries extract the first verified card's image URL as `autoThumbnail`
- Applied consistently across public list previews and owned list summaries
- Provides automatic fallback when no manual thumbnail is set

**Frontend Integration:**
- All list data structures include the `autoThumbnail` field
- Used as final fallback in thumbnail resolution chain
- Automatically populated during list retrieval operations

```mermaid
sequenceDiagram
participant DB as "Database Query"
participant Repo as "lists.ts"
participant Frontend as "Frontend Components"
DB->>Repo : Execute query with autoThumbnail computation
Repo->>DB : SELECT with first verified card thumbnail
DB-->>Repo : Results with autoThumbnail field
Repo-->>Frontend : List data with autoThumbnail
Frontend->>Frontend : Use in getThumbnail() fallback chain
```

**Diagram sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

**Section sources**
- [lists.ts](file://src/db/repositories/lists.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

### EditListThumbnailModal Component
- Purpose: Provide a modal workflow for selecting, previewing, cropping, and confirming a new thumbnail.
- Features:
  - Drag-and-drop and paste image input
  - Crop tool with aspect ratio constraints
  - Live preview before upload
  - Integration with upload pipeline and visibility updates
- UX:
  - Clear feedback on upload progress and errors
  - Cancel and confirm actions
  - Keyboard accessibility and focus management

```mermaid
sequenceDiagram
participant User as "User"
participant Modal as "EditListThumbnailModal"
participant Preview as "ImagePreview"
participant Upload as "ImageUpload"
participant API as "upload/route.ts"
User->>Modal : Open modal
Modal->>Preview : Show selected image
User->>Preview : Adjust crop/zoom
Modal->>Upload : Trigger upload
Upload->>API : POST processed image
API-->>Upload : Response with URL
Upload-->>Modal : Confirm success
Modal-->>User : Updated thumbnail preview
```

**Diagram sources**
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [upload/route.ts](file://src/app/api/upload/route.ts)

**Section sources**
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [upload/route.ts](file://src/app/api/upload/route.ts)

### Image Upload Processing Pipeline
- Client-side:
  - Validates file type and size
  - Compresses images (e.g., reduce dimensions, quality)
  - Converts to web-friendly formats (e.g., WebP)
  - Sends multipart form data to API
- Server-side:
  - Validates request payload
  - Processes image (resize, format conversion)
  - Uploads to Cloudflare R2
  - Updates database with object URL
  - Returns response to client

```mermaid
flowchart TD
A["Select File"] --> B["Validate Type & Size"]
B --> C["Compress Image"]
C --> D["Convert Format"]
D --> E["POST to /api/upload"]
E --> F["Server Validation"]
F --> G["Process Image"]
G --> H["Upload to R2"]
H --> I["Update DB with URL"]
I --> J["Return URL to Client"]
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [r2.ts](file://src/lib/r2.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

**Section sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [r2.ts](file://src/lib/r2.ts)
- [lists.ts](file://src/db/repositories/lists.ts)

### Visibility Controls and Sharing
- Visibility modes:
  - Public: Accessible by anyone with the link
  - Private: Restricted to owner or authorized users
- Permissions:
  - Owner can change visibility
  - Shared links may include tokenized access
- Sharing mechanism:
  - Generate shareable URLs
  - Enforce access control at API level
- UI:
  - VisibilityChangeModal for toggling settings
  - VisibilityUtils for helper functions

```mermaid
classDiagram
class VisibilityUtils {
+computeVisibility(list) string
+generateShareUrl(listId, token) string
+validateAccess(user, list) bool
}
class VisibilityChangeModal {
+open() void
+close() void
+toggleVisibility(newState) void
}
VisibilityChangeModal --> VisibilityUtils : "uses helpers"
```

**Diagram sources**
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)

**Section sources**
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)

### Static Asset Serving and CDN Integration
- Static routes serve images via CDN paths:
  - /api/static/images/[filename]
  - /api/static/smash/[list]/[file]
- These routes fetch objects from R2 and stream responses with appropriate headers.

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant Route as "static/images/[filename]/route.ts"
participant R2 as "r2.ts"
Browser->>Route : GET /api/static/images/{filename}
Route->>R2 : Fetch object by key
R2-->>Route : Stream bytes
Route-->>Browser : 200 OK with image
```

**Diagram sources**
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [r2.ts](file://src/lib/r2.ts)

**Section sources**
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [r2.ts](file://src/lib/r2.ts)

## Dependency Analysis
Key dependencies and relationships:
- UI components depend on utilities for thumbnail resolution and libraries for image processing and upload.
- API routes depend on storage and database layers.
- Visibility logic is encapsulated in utility modules and enforced across routes.
- Database layer provides computed fields like autoThumbnail for enhanced fallback capabilities.

```mermaid
graph LR
LT["ListThumbnail.tsx"] --> LU["listUtils.ts"]
LT --> ETM["EditListThumbnailModal.tsx"]
ETM --> IU["ImageUpload.tsx"]
IU --> IPRO["imageProcessing.ts"]
IU --> IUP["imageUpload.ts"]
IUP --> UR["upload/route.ts"]
UR --> R2["r2.ts"]
UR --> LREP["lists.ts"]
SI["static/images/[filename]/route.ts"] --> R2
SS["static/smash/[list]/[file]/route.ts"] --> R2
VCM["VisibilityChangeModal.tsx"] --> VU["VisibilityUtils.tsx"]
SL["smashLists.ts"] --> LREP
```

**Diagram sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [listUtils.ts](file://src/utils/listUtils.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [r2.ts](file://src/lib/r2.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [smashLists.ts](file://src/lib/smashLists.ts)

**Section sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [listUtils.ts](file://src/utils/listUtils.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [r2.ts](file://src/lib/r2.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [smashLists.ts](file://src/lib/smashLists.ts)

## Performance Considerations
- Image compression reduces bandwidth and improves load times.
- Format conversion to WebP optimizes delivery for modern browsers.
- CDN caching via static routes minimizes origin requests.
- Lazy loading and placeholders improve perceived performance.
- Avoid unnecessary re-renders in modals by memoizing previews.
- **Enhanced** Centralized thumbnail resolution reduces redundant computations across components.
- **Enhanced** Database-level autoThumbnail computation avoids N+1 queries for thumbnail fallbacks.

## Troubleshooting Guide
Common issues and resolutions:
- Upload failures:
  - Verify file size limits and MIME types
  - Check network connectivity and CORS settings
- Image not displaying:
  - Ensure correct R2 object keys and permissions
  - Validate static route routing and headers
  - Check thumbnail resolution chain in `getThumbnail()`
- Visibility not applied:
  - Confirm database updates and cache invalidation
  - Review access control logic in routes
- **New** Thumbnail resolution issues:
  - Verify `useVerified` parameter is set correctly for context
  - Check if autoThumbnail is being computed properly in database queries
  - Ensure all three thumbnail fields (verifiedThumbnail, thumbnail, autoThumbnail) are present in data structures

**Section sources**
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [listUtils.ts](file://src/utils/listUtils.ts)

## Conclusion
The thumbnail and visibility management system provides a robust, secure, and performant solution for list previews and access control. The enhanced thumbnail resolution system with unified `getThumbnail()` utility function ensures consistent behavior across all components, while the autoThumbnail field provides intelligent fallback capabilities. It leverages client-side validation and processing, server-side image handling, Cloudflare R2 storage, and CDN serving. The modular design ensures maintainability and scalability while offering a smooth user experience for thumbnail editing and visibility configuration.

**Updated** The system now benefits from centralized thumbnail resolution logic, improved fallback chains prioritizing verified content, and comprehensive autoThumbnail support throughout the data pipeline.