# Media Components

<cite>
**Referenced Files in This Document**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [r2.ts](file://src/lib/r2.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
</cite>

## Update Summary
**Changes Made**
- Updated ImagePreview component documentation to reflect integration with unified RemoveCrossButton system
- Added RemoveCrossButton component documentation as part of the unified removal interface
- Enhanced ImagePreview section with details about the new unified removal system
- Updated architecture diagrams to show RemoveCrossButton integration

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Cross-Origin Resource Sharing (CORS)](#cross-origin-resource-sharing-cors)
7. [Dependency Analysis](#dependency-analysis)
8. [Performance Considerations](#performance-considerations)
9. [Troubleshooting Guide](#troubleshooting-guide)
10. [Conclusion](#conclusion)
11. [Appendices](#appendices)

## Introduction
This document explains the media handling components that manage image uploads, previews, and display across the application. It covers single and batch upload flows, drag-and-drop interactions, validation, progress tracking, thumbnail generation, lazy loading, responsive rendering, and profile avatar fallbacks. It also documents integration with Cloudflare R2 storage, error handling strategies, accessibility features, compression settings, and comprehensive CORS handling for cross-origin image resources. The system now includes a unified removal interface through the RemoveCrossButton component for consistent user experience across all removable image contexts.

## Project Structure
The media subsystem spans UI components under src/components and supporting utilities under src/lib, with server routes for upload and avatar operations. The key files are:
- ImageUpload.tsx and MultiImageUpload.tsx for user-facing upload experiences
- ImagePreview.tsx for thumbnails and responsive display with unified removal support
- RemoveCrossButton.tsx for consistent removal interface across all contexts
- ListThumbnail.tsx for list preview cards with CORS support
- DeckRecap.tsx for deck recap displays with CORS support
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
RCB["RemoveCrossButton.tsx"]
LT["ListThumbnail.tsx"]
DR["DeckRecap.tsx"]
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
IP --> RCB
RCB --> LT
RCB --> DR
UA --> avRoute
UA --> r2Lib
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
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
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [r2.ts](file://src/lib/r2.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

## Core Components
- ImageUpload: Single-file upload with drag-and-drop, paste support, file type validation, size limits, compression options, and per-file progress tracking. Emits events to parent for state updates and errors.
- MultiImageUpload: Batch upload component that manages multiple files concurrently or sequentially, aggregates progress, and exposes bulk actions (add, remove, retry).
- ImagePreview: Renders thumbnails with lazy loading, aspect ratio preservation, responsive sizing, placeholder states while images load, and unified removal interface through RemoveCrossButton.
- RemoveCrossButton: Unified removal interface component providing consistent hover-revealed cross buttons across all removable image contexts including ImagePreview, edit page, and card grids.
- ListThumbnail: Compact card-style preview used in lists; supports cropping, hover states, accessible labels, and CORS-enabled image loading from R2 storage.
- DeckRecap: Comprehensive deck summary display with statistics, sorting capabilities, and CORS-enabled image rendering for cross-origin R2 storage access.
- UserAvatar: Profile image with graceful fallbacks (default avatar), error boundaries, and optimized loading.

Key responsibilities:
- File validation (type, size, dimensions)
- Compression and resizing via imageProcessing.ts
- Upload orchestration via imageUpload.ts and R2 client
- Progress reporting and error recovery
- Unified removal interface through RemoveCrossButton
- Accessibility attributes (aria, alt text, focus management)
- Cross-origin resource sharing for external image resources

**Section sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)

## Architecture Overview
The media pipeline integrates UI components with client libraries and server routes. Client-side processing ensures optimal image sizes before upload. Server routes handle authentication, storage writes to R2, and metadata persistence. All image loading includes proper CORS configuration for cross-origin resource access. The unified removal system provides consistent user experience across all removable image contexts.

```mermaid
sequenceDiagram
participant U as "User"
participant C as "ImageUpload.tsx"
participant P as "ImagePreview.tsx"
participant RCB as "RemoveCrossButton.tsx"
participant L as "imageUpload.ts"
participant S as "api/upload/route.ts"
participant R as "r2.ts"
U->>C : Select/Paste/Drop file(s)
C->>L : startUpload(file, options)
L->>S : POST multipart/form-data
S->>R : store object (R2)
R-->>S : { url, metadata }
S-->>L : { success, url, id }
L-->>C : onProgress / onComplete / onError
C-->>P : Render preview with RemoveCrossButton
P->>RCB : Provide removal interface
RCB-->>U : Hover reveals removal button
Note over C,U : All image loads include crossOrigin="anonymous" for CORS
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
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
- **Updated**: Integrates with unified RemoveCrossButton system for consistent removal interface

Key behaviors:
- IntersectionObserver-based lazy loading
- Responsive CSS grid/flex layouts
- Alt text and aria-labels for accessibility
- Error fallback to placeholder image
- **Updated**: Uses RemoveCrossButton for hover-revealed removal interface instead of custom implementation
- **Updated**: Consistent removal UX across square and circle variants

```mermaid
flowchart TD
Load["Mount Preview"] --> LazyCheck{"Visible?"}
LazyCheck --> |No| Wait["Wait for Intersection"]
LazyCheck --> |Yes| Fetch["Fetch Image URL"]
Fetch --> Display["Display Thumbnail"]
Display --> RemoveCheck{"Allow Remove?"}
RemoveCheck --> |Yes| AddRCB["Add RemoveCrossButton"]
RemoveCheck --> |No| Resize["Responsive Resize"]
AddRCB --> Resize
Resize --> Done(["Ready"])
Wait --> LazyCheck
```

**Diagram sources**
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)

**Section sources**
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)

### RemoveCrossButton Component
Responsibilities:
- Provides unified removal interface across all removable image contexts
- Implements consistent hover-revealed cross button styling
- Supports analytics tracking for removal actions
- Handles pointer events for touch devices
- Integrates with group-based hover detection

Key behaviors:
- Grey-transparent background with hover reveal animation
- SVG cross icon with consistent styling
- Analytics data attributes for tracking removal actions
- Pointer event support for mobile/touch devices
- Group-based hover detection for contextual appearance

```mermaid
classDiagram
class RemoveCrossButton {
+title : string
+onClick : function
+onPointerDown : function
+analyticsId : string
+analyticsRef : string
+render()
}
class UsageContexts {
+ImagePreview
+EditPage
+CardGrid
+ListThumbnail
}
RemoveCrossButton --> UsageContexts : "used by"
```

**Diagram sources**
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)

**Section sources**
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)

### ListThumbnail Component
Responsibilities:
- Compact card-style preview for lists
- Cropping and aspect ratio control
- Hover and focus states
- Accessible labels and keyboard navigation
- **Updated**: CORS-enabled image loading for R2 storage

Key behaviors:
- Optimized image sizing for dense lists
- Fallback placeholder on load failure
- Consistent spacing and typography
- **Updated**: Proper crossOrigin attribute for cross-origin image access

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
+crossOrigin : "anonymous"
}
```

**Diagram sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)

**Section sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)

### DeckRecap Component
Responsibilities:
- Comprehensive deck summary display with statistics and analytics
- Card sorting and filtering by popularity metrics
- Interactive statistics visualization with animated overlays
- **Updated**: CORS-enabled image rendering for cross-origin R2 storage access

Key behaviors:
- Dynamic card sorting by smash/pass ratios
- Animated statistics overlays with smooth transitions
- Unpopular opinions filtering and visualization
- **Updated**: Proper crossOrigin configuration for external image resources
- Responsive grid layout with hover effects and accessibility features

```mermaid
flowchart TD
Start(["DeckRecap Load"]) --> FetchData["Fetch Review Data"]
FetchData --> ProcessCards["Process Cards & Stats"]
ProcessCards --> RenderGrid["Render Card Grid"]
RenderGrid --> CORSConfig["Apply CORS Configuration"]
CORSConfig --> DisplayImages["Display Images with crossOrigin='anonymous'"]
DisplayImages --> Interactions["Handle User Interactions"]
Interactions --> End(["Interactive Display"])
```

**Diagram sources**
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)

**Section sources**
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)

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

## Cross-Origin Resource Sharing (CORS)

### Overview
All media components that display images from external sources (particularly Cloudflare R2 storage) implement proper CORS handling to ensure consistent cross-origin resource sharing. This is critical for displaying images stored in R2 buckets from different domains.

### Implementation Details

#### ListThumbnail CORS Configuration
The ListThumbnail component implements CORS handling through the Next.js Image component with explicit crossOrigin attributes:

- Uses `crossOrigin="anonymous"` for both fixed-size and fill-mode images
- Ensures proper CORS headers are sent with image requests
- Provides fallback handling for CORS failures

#### DeckRecap CORS Configuration  
The DeckRecap component implements CORS handling for its card images:

- Uses native `<img>` elements with `crossOrigin="anonymous"` attribute
- Ensures consistent CORS behavior across all card images
- Integrates with the broader media pipeline for reliable image loading

#### R2 Storage Integration
Cloudflare R2 storage requires proper CORS configuration at the bucket level to allow cross-origin requests from the application domain. The r2.ts library handles:

- Presigned URL generation for secure uploads
- Public URL construction for image access
- Environment-based configuration for different deployment targets

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant App as "Application"
participant R2 as "Cloudflare R2"
Note over Browser,R2 : CORS Request Flow
Browser->>App : Request image from R2 URL
App->>R2 : GET image with crossOrigin header
R2->>App : Response with CORS headers
App->>Browser : Image data with proper CORS
Note over Browser,R2 : Anonymous mode allows cross-origin access
```

**Diagram sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [r2.ts](file://src/lib/r2.ts)

**Section sources**
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [r2.ts](file://src/lib/r2.ts)

## Dependency Analysis
Client-side dependencies:
- imageUpload.ts orchestrates upload lifecycle and progress
- imageProcessing.ts handles compression and resizing
- r2.ts configures Cloudflare R2 client for storage operations
- RemoveCrossButton.tsx provides unified removal interface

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
IP --> RCB["RemoveCrossButton.tsx"]
RCB --> LT["ListThumbnail.tsx"]
RCB --> DR["DeckRecap.tsx"]
UA["UserAvatar.tsx"] --> av["api/users/[uid]/avatar/route.ts"]
UA --> r2c
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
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
- **Updated**: CORS optimization: Use anonymous mode for better cacheability and reduced overhead.
- **Updated**: Unified removal interface: Reduces code duplication and improves maintainability across contexts.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid file type: Ensure allowed MIME types match backend expectations.
- File too large: Adjust max size and enable stronger compression.
- Network errors: Implement retry with exponential backoff and user feedback.
- **Updated**: CORS or auth failures: Verify headers and tokens for R2 and API routes; ensure crossOrigin attributes are properly set.
- Broken avatar links: Provide default fallback and log errors for visibility.
- Accessibility problems: Add aria-live regions for progress and ensure alt text.
- **Updated**: Image loading failures: Check CORS configuration in R2 bucket settings and verify crossOrigin attributes on image elements.
- **Updated**: Removal button issues: Ensure RemoveCrossButton is properly integrated and group classes are applied correctly for hover functionality.

Relevant integration points:
- Upload route: Check request parsing, authentication, and R2 write permissions.
- Avatar route: Validate user ID, handle missing images, and return appropriate status codes.
- **Updated**: CORS configuration: Ensure R2 bucket CORS policies allow requests from your application domain.
- **Updated**: RemoveCrossButton integration: Verify proper prop passing and event handling for removal actions.

**Section sources**
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [r2.ts](file://src/lib/r2.ts)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)

## Conclusion
The media components provide a robust, accessible, and performant system for handling images across the application. By combining client-side processing, resilient upload orchestration, efficient preview rendering, comprehensive CORS handling, and a unified removal interface, users get a smooth experience even under constrained conditions. The introduction of the RemoveCrossButton component eliminates code duplication and ensures consistent user experience across all removable image contexts. Integration with Cloudflare R2 ensures scalable storage and delivery. Proper validation, error handling, accessibility practices, and cross-origin resource sharing make the system reliable and inclusive.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Integration Examples

- Cloudflare R2 Storage
  - Configure R2 client with credentials and bucket details in r2.ts.
  - Use imageUpload.ts to generate presigned URLs or direct uploads depending on architecture.
  - Handle responses and persist metadata via api/upload/route.ts.
  - **Updated**: Ensure CORS policies are configured in R2 bucket settings to allow cross-origin requests.

- Progress Indicators
  - Subscribe to progress callbacks in imageUpload.ts to update UI.
  - Use aria-live regions to announce progress to assistive technologies.

- Error Recovery Strategies
  - Implement retry with jitter and maximum attempts.
  - Surface user-friendly messages and allow manual retry.
  - Log detailed errors for debugging while protecting sensitive data.

- **Updated**: CORS Configuration Examples
  - ListThumbnail: Uses Next.js Image component with crossOrigin="anonymous"
  - DeckRecap: Uses native img elements with crossOrigin="anonymous"
  - R2 Bucket: Configure CORS policy to allow origins from your application domain

- **Updated**: Unified Removal Interface
  - ImagePreview: Integrates RemoveCrossButton for consistent removal UX
  - Edit Page: Uses RemoveCrossButton for card deletion
  - Custom Implementation: Replace custom remove buttons with RemoveCrossButton for consistency
  - Analytics Tracking: Pass analyticsId and analyticsRef props for removal action tracking

[No sources needed since this section provides general guidance]