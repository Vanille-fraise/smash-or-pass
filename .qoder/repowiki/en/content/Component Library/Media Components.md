# Media Components

<cite>
**Referenced Files in This Document**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [r2.ts](file://src/lib/r2.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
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
This document explains the media handling components that manage image uploads, previews, and display across the application. It covers single and batch upload flows, drag-and-drop interactions, validation, progress tracking, thumbnail generation, lazy loading, responsive rendering, and profile avatar fallbacks. It also documents integration with Cloudflare R2 storage, error handling strategies, accessibility features, and compression settings.

## Project Structure
The media subsystem spans UI components under src/components and supporting utilities under src/lib, with server routes for upload and avatar operations. The key files are:
- ImageUpload.tsx and MultiImageUpload.tsx for user-facing upload experiences
- ImagePreview.tsx for thumbnails and responsive display
- ListThumbnail.tsx for list preview cards
- UserAvatar.tsx for profile images with fallbacks
- imageUpload.ts and imageProcessing.ts for client-side processing and upload orchestration
- r2.ts for Cloudflare R2 client configuration
- API routes for upload and avatar endpoints

```mermaid
graph TB
subgraph "UI Components"
IU["ImageUpload.tsx"]
MIU["MultiImageUpload.tsx"]
IP["ImagePreview.tsx"]
LT["ListThumbnail.tsx"]
UA["UserAvatar.tsx"]
end
subgraph "Client Libraries"
iuLib["imageUpload.ts"]
ipLib["imageProcessing.ts"]
r2Lib["r2.ts"]
end
subgraph "Server Routes"
upRoute["api/upload/route.ts"]
avRoute["api/users/[uid]/avatar/route.ts"]
end
IU --> iuLib
MIU --> iuLib
iuLib --> ipLib
iuLib --> r2Lib
IU --> upRoute
MIU --> upRoute
IP --> r2Lib
LT --> r2Lib
UA --> avRoute
UA --> r2Lib
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [r2.ts](file://src/lib/r2.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

**Section sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [r2.ts](file://src/lib/r2.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

## Core Components
- ImageUpload: Single-file upload with drag-and-drop, paste support, file type validation, size limits, compression options, and per-file progress tracking. Emits events to parent for state updates and errors.
- MultiImageUpload: Batch upload component that manages multiple files concurrently or sequentially, aggregates progress, and exposes bulk actions (add, remove, retry).
- ImagePreview: Renders thumbnails with lazy loading, aspect ratio preservation, responsive sizing, and placeholder states while images load.
- ListThumbnail: Compact card-style preview used in lists; supports cropping, hover states, and accessible labels.
- UserAvatar: Profile image with graceful fallbacks (default avatar), error boundaries, and optimized loading.

Key responsibilities:
- File validation (type, size, dimensions)
- Compression and resizing via imageProcessing.ts
- Upload orchestration via imageUpload.ts and R2 client
- Progress reporting and error recovery
- Accessibility attributes (aria, alt text, focus management)

**Section sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)

## Architecture Overview
The media pipeline integrates UI components with client libraries and server routes. Client-side processing ensures optimal image sizes before upload. Server routes handle authentication, storage writes to R2, and metadata persistence.

```mermaid
sequenceDiagram
participant U as "User"
participant C as "ImageUpload.tsx"
participant L as "imageUpload.ts"
participant P as "imageProcessing.ts"
participant S as "api/upload/route.ts"
participant R as "r2.ts"
U->>C : Select/Paste/Drop file(s)
C->>L : startUpload(file, options)
L->>P : compress/resize if needed
P-->>L : processed Blob/File
L->>S : POST multipart/form-data
S->>R : store object (R2)
R-->>S : { url, metadata }
S-->>L : { success, url, id }
L-->>C : onProgress / onComplete / onError
C-->>U : update UI (preview, progress, status)
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [r2.ts](file://src/lib/r2.ts)

## Detailed Component Analysis

### ImageUpload Component
Responsibilities:
- Accepts files from input, drag-and-drop, and clipboard paste
- Validates MIME types and file size constraints
- Compresses and resizes images using imageProcessing.ts
- Uploads via imageUpload.ts with progress callbacks
- Displays per-file progress and error messages
- Provides keyboard and screen reader accessibility

Key behaviors:
- Drag-and-drop zone with visual feedback
- Paste event handling for clipboard images
- Validation rules enforced before upload
- Retry logic on transient network errors
- Accessible labels and live regions for progress

```mermaid
flowchart TD
Start(["File Input"]) --> Validate["Validate Type & Size"]
Validate --> |Invalid| ShowError["Show Error Message"]
Validate --> |Valid| Process["Compress/Resize"]
Process --> Upload["Upload via imageUpload.ts"]
Upload --> Progress{"Progress Events"}
Progress --> |In Progress| UpdateUI["Update Progress Bar"]
Progress --> |Complete| Success["OnSuccess callback"]
Progress --> |Error| HandleErr["OnError callback"]
ShowError --> End(["End"])
Success --> End
HandleErr --> End
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)

**Section sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)

### MultiImageUpload Component
Responsibilities:
- Manages a queue of files for batch operations
- Supports concurrent or sequential uploads
- Aggregates overall progress and per-file status
- Exposes add/remove/retry actions
- Handles partial failures and retries with backoff

Key behaviors:
- Queue management with stable IDs
- Bulk progress indicator and individual item progress
- Error isolation per file
- Accessibility for dynamic lists (ARIA roles, live announcements)

```mermaid
classDiagram
class MultiImageUpload {
+files : FileItem[]
+options : UploadOptions
+addFiles(files)
+removeFile(id)
+retryFile(id)
+startBatch()
+onProgress(fileId, percent)
+onComplete(fileId, result)
+onError(fileId, error)
}
class FileItem {
+id : string
+file : File
+status : "pending"|"uploading"|"success"|"error"
+progress : number
+url? : string
}
MultiImageUpload --> FileItem : "manages"
```

**Diagram sources**
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)

**Section sources**
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)

### ImagePreview Component
Responsibilities:
- Renders responsive thumbnails with aspect ratio preservation
- Implements lazy loading for performance
- Shows placeholders and skeleton loaders
- Supports zoom and full-screen modes when needed

Key behaviors:
- IntersectionObserver-based lazy loading
- Responsive CSS grid/flex layouts
- Alt text and aria-labels for accessibility
- Error fallback to placeholder image

```mermaid
flowchart TD
Load["Mount Preview"] --> LazyCheck{"Visible?"}
LazyCheck --> |No| Wait["Wait for Intersection"]
LazyCheck --> |Yes| Fetch["Fetch Image URL"]
Fetch --> Display["Display Thumbnail"]
Display --> Resize["Responsive Resize"]
Resize --> Done(["Ready"])
Wait --> LazyCheck
```

**Diagram sources**
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)

**Section sources**
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)

### ListThumbnail Component
Responsibilities:
- Compact card-style preview for lists
- Cropping and aspect ratio control
- Hover and focus states
- Accessible labels and keyboard navigation

Key behaviors:
- Optimized image sizing for dense lists
- Fallback placeholder on load failure
- Consistent spacing and typography

```mermaid
classDiagram
class ListThumbnail {
+src : string
+alt : string
+width : number
+height : number
+cropped : boolean
+onLoad()
+onError()
}
```

**Diagram sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)

**Section sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)

### UserAvatar Component
Responsibilities:
- Displays user profile images with fallback defaults
- Handles broken links and missing assets gracefully
- Optimizes loading and caching

Key behaviors:
- Default avatar fallback
- Error boundary around image element
- Accessible name and role attributes

```mermaid
flowchart TD
Start(["Render Avatar"]) --> HasUrl{"Has URL?"}
HasUrl --> |No| UseDefault["Use Default Avatar"]
HasUrl --> |Yes| TryLoad["Load Image"]
TryLoad --> Loaded{"Loaded?"}
Loaded --> |Yes| Show["Show Avatar"]
Loaded --> |No| Fallback["Show Fallback"]
UseDefault --> Show
Fallback --> Show
```

**Diagram sources**
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

**Section sources**
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

## Dependency Analysis
Client-side dependencies:
- imageUpload.ts orchestrates upload lifecycle and progress
- imageProcessing.ts handles compression and resizing
- r2.ts configures Cloudflare R2 client for storage operations

Server-side dependencies:
- api/upload/route.ts validates requests, persists metadata, and writes to R2
- api/users/[uid]/avatar/route.ts serves or generates avatar images

```mermaid
graph LR
IU["ImageUpload.tsx"] --> iu["imageUpload.ts"]
MIU["MultiImageUpload.tsx"] --> iu
iu --> ip["imageProcessing.ts"]
iu --> r2c["r2.ts"]
IU --> up["api/upload/route.ts"]
MIU --> up
IP["ImagePreview.tsx"] --> r2c
LT["ListThumbnail.tsx"] --> r2c
UA["UserAvatar.tsx"] --> av["api/users/[uid]/avatar/route.ts"]
UA --> r2c
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [r2.ts](file://src/lib/r2.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

**Section sources**
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [r2.ts](file://src/lib/r2.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

## Performance Considerations
- Lazy loading: Defer image fetch until visible to reduce initial payload.
- Compression and resizing: Reduce bandwidth and improve perceived speed.
- Concurrent uploads: Balance throughput with server capacity; consider queuing.
- Cache headers: Leverage browser and CDN caching for static assets.
- Placeholder and skeleton UI: Improve perceived performance during load.
- Memory management: Revoke object URLs and clean up listeners after use.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid file type: Ensure allowed MIME types match backend expectations.
- File too large: Adjust max size and enable stronger compression.
- Network errors: Implement retry with exponential backoff and user feedback.
- CORS or auth failures: Verify headers and tokens for R2 and API routes.
- Broken avatar links: Provide default fallback and log errors for visibility.
- Accessibility problems: Add aria-live regions for progress and ensure alt text.

Relevant integration points:
- Upload route: Check request parsing, authentication, and R2 write permissions.
- Avatar route: Validate user ID, handle missing images, and return appropriate status codes.

**Section sources**
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [r2.ts](file://src/lib/r2.ts)

## Conclusion
The media components provide a robust, accessible, and performant system for handling images across the application. By combining client-side processing, resilient upload orchestration, and efficient preview rendering, users get a smooth experience even under constrained conditions. Integration with Cloudflare R2 ensures scalable storage and delivery. Proper validation, error handling, and accessibility practices make the system reliable and inclusive.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Integration Examples

- Cloudflare R2 Storage
  - Configure R2 client with credentials and bucket details in r2.ts.
  - Use imageUpload.ts to generate presigned URLs or direct uploads depending on architecture.
  - Handle responses and persist metadata via api/upload/route.ts.

- Progress Indicators
  - Subscribe to progress callbacks in imageUpload.ts to update UI.
  - Use aria-live regions to announce progress to assistive technologies.

- Error Recovery Strategies
  - Implement retry with jitter and maximum attempts.
  - Surface user-friendly messages and allow manual retry.
  - Log detailed errors for debugging while protecting sensitive data.

[No sources needed since this section provides general guidance]