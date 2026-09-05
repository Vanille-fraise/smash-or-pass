# Avatar Upload System

<cite>
**Referenced Files in This Document**
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [r2.ts](file://src/lib/r2.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [validators.ts](file://src/lib/validators.ts)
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
This document explains the Avatar Upload System end-to-end: from client-side image selection and compression to server-side validation, processing, and storage on Cloudflare R2 with CDN delivery. It covers API endpoints for uploading and retrieving avatars, error handling strategies, supported formats, size limits, security considerations, and performance optimizations for large images. It also documents the UserAvatar component that displays avatars with fallbacks and caching strategies.

## Project Structure
The avatar upload system spans client components, shared libraries, and Next.js API routes:
- Client UI: Image selection and preview via ImageUpload and UserAvatar components
- Client utilities: Compression, validation, and upload orchestration
- Server APIs: Upload endpoint and user avatar update endpoint
- Storage integration: Cloudflare R2 client and helpers
- Processing: Optional image processing utilities

```mermaid
graph TB
subgraph "Client"
UA["UserAvatar.tsx"]
IU["ImageUpload.tsx"]
ILU["imageUpload.ts"]
IP["imageProcessing.ts"]
V["validators.ts"]
end
subgraph "Server (Next.js)"
UPL["api/upload/route.ts"]
UAU["api/users/[uid]/avatar/route.ts"]
end
subgraph "Storage"
R2["r2.ts"]
CF["Cloudflare R2 + CDN"]
end
UA --> IU
IU --> ILU
ILU --> IP
ILU --> V
ILU --> UPL
UPL --> R2
R2 --> CF
UA --> UAU
```

**Diagram sources**
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [validators.ts](file://src/lib/validators.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [r2.ts](file://src/lib/r2.ts)

**Section sources**
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [validators.ts](file://src/lib/validators.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [r2.ts](file://src/lib/r2.ts)

## Core Components
- UserAvatar component: Displays a user’s avatar with fallbacks, handles missing or invalid URLs, and leverages browser caching and optional CDN cache headers.
- ImageUpload component: Provides file input, preview, and triggers the upload flow.
- imageUpload library: Orchestrates client-side compression, validation, and multipart/form-data upload to the server.
- imageProcessing library: Contains helper functions for resizing, format conversion, and quality tuning before upload.
- validators library: Enforces allowed MIME types, maximum dimensions, and file size constraints.
- r2 library: Encapsulates Cloudflare R2 operations (upload, delete, generate signed URLs).
- API routes:
  - /api/upload: Accepts multipart uploads, validates, processes, and stores files in R2.
  - /api/users/[uid]/avatar: Updates a user’s avatar reference after successful upload.

Key responsibilities:
- Client-side: Validate and compress images to reduce payload size and improve UX.
- Server-side: Re-validate inputs, sanitize filenames, store in R2, and persist metadata.
- Delivery: Serve avatars through CDN for fast global access.

**Section sources**
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [validators.ts](file://src/lib/validators.ts)
- [r2.ts](file://src/lib/r2.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

## Architecture Overview
The avatar upload workflow integrates client and server layers with cloud storage:

```mermaid
sequenceDiagram
participant UI as "UserAvatar/ImageUpload"
participant CL as "imageUpload.ts"
participant SV as "api/upload/route.ts"
participant ST as "r2.ts"
participant CDN as "Cloudflare R2 + CDN"
UI->>CL : "Select image file"
CL->>CL : "Validate type/size/dimensions"
CL->>CL : "Compress and resize"
CL->>SV : "POST multipart/form-data {file}"
SV->>SV : "Re-validate and sanitize"
SV->>ST : "Upload to R2 bucket"
ST-->>SV : "Object key/URL"
SV-->>CL : "Upload result {url, key}"
CL-->>UI : "Update state and show success"
UI->>CDN : "GET avatar URL (cached)"
```

**Diagram sources**
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [r2.ts](file://src/lib/r2.ts)

## Detailed Component Analysis

### Client Upload Flow (imageUpload.ts)
Responsibilities:
- Validate MIME types and file sizes using validators.
- Compress and optionally convert images using imageProcessing.
- Build multipart/form-data payload and POST to /api/upload.
- Handle errors and provide user feedback.

```mermaid
flowchart TD
Start(["Start Upload"]) --> Validate["Validate file<br/>type, size, dimensions"]
Validate --> Valid{"Valid?"}
Valid --> |No| Error["Return validation error"]
Valid --> |Yes| Compress["Compress/resize image"]
Compress --> BuildPayload["Build multipart/form-data"]
BuildPayload --> Send["POST /api/upload"]
Send --> Resp{"Response OK?"}
Resp --> |No| HandleErr["Handle server error"]
Resp --> |Yes| Done(["Done: return URL/key"])
```

**Diagram sources**
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [validators.ts](file://src/lib/validators.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [route.ts](file://src/app/api/upload/route.ts)

**Section sources**
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [validators.ts](file://src/lib/validators.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [route.ts](file://src/app/api/upload/route.ts)

### Server Upload Endpoint (/api/upload/route.ts)
Responsibilities:
- Parse multipart form data.
- Re-validate file type, size, and content.
- Sanitize filename and generate a secure object key.
- Upload to R2 via r2.ts.
- Return standardized response with URL and metadata.

```mermaid
sequenceDiagram
participant C as "Client"
participant A as "api/upload/route.ts"
participant B as "r2.ts"
participant S as "R2 Bucket"
C->>A : "POST /api/upload (multipart)"
A->>A : "Parse & validate"
A->>B : "Upload(file, key)"
B->>S : "PutObject"
S-->>B : "Success"
B-->>A : "Object key/URL"
A-->>C : "{ url, key }"
```

**Diagram sources**
- [route.ts](file://src/app/api/upload/route.ts)
- [r2.ts](file://src/lib/r2.ts)

**Section sources**
- [route.ts](file://src/app/api/upload/route.ts)
- [r2.ts](file://src/lib/r2.ts)

### User Avatar Update Endpoint (/api/users/[uid]/avatar/route.ts)
Responsibilities:
- Authenticate and authorize the request for the given uid.
- Accept uploaded avatar or an existing URL.
- Persist the new avatar URL in the user record.
- Invalidate caches if necessary and return updated profile data.

```mermaid
sequenceDiagram
participant C as "Client"
participant U as "api/users/[uid]/avatar/route.ts"
participant DB as "Database"
C->>U : "PUT/PATCH /api/users/[uid]/avatar"
U->>U : "Verify auth & ownership"
U->>DB : "Update user.avatarUrl"
DB-->>U : "Updated user"
U-->>C : "200 OK { avatarUrl }"
```

**Diagram sources**
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

**Section sources**
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)

### UserAvatar Component (Display, Fallbacks, Caching)
Responsibilities:
- Render the avatar image with src set to the CDN URL.
- Provide fallback behavior when the image is missing or fails to load.
- Leverage browser caching and HTTP cache headers from CDN.
- Support placeholder or default avatar when no image is available.

```mermaid
classDiagram
class UserAvatar {
+string src
+string alt
+string fallbackSrc
+number width
+number height
+render() JSX.Element
-handleError() void
}
```

**Diagram sources**
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)

**Section sources**
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)

### Image Upload UI (ImageUpload.tsx)
Responsibilities:
- Provide file input and drag-and-drop support.
- Show preview of selected image.
- Trigger upload via imageUpload.ts and handle success/error states.

```mermaid
sequenceDiagram
participant UI as "ImageUpload.tsx"
participant CL as "imageUpload.ts"
participant SV as "api/upload/route.ts"
UI->>UI : "User selects file"
UI->>CL : "onSelect(file)"
CL->>SV : "POST /api/upload"
SV-->>CL : "{ url, key }"
CL-->>UI : "onSuccess(url)"
UI-->>UI : "Show preview and success message"
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [route.ts](file://src/app/api/upload/route.ts)

**Section sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [route.ts](file://src/app/api/upload/route.ts)

### Cloudflare R2 Integration (r2.ts)
Responsibilities:
- Configure R2 client credentials and bucket settings.
- Implement upload, delete, and URL generation methods.
- Ensure proper content-type and metadata handling.

```mermaid
flowchart TD
Init["Initialize R2 client"] --> Upload["Upload file to bucket"]
Upload --> KeyGen["Generate unique key"]
KeyGen --> Put["PutObject with metadata"]
Put --> Success{"Success?"}
Success --> |Yes| URL["Return object URL"]
Success --> |No| Err["Return error"]
```

**Diagram sources**
- [r2.ts](file://src/lib/r2.ts)

**Section sources**
- [r2.ts](file://src/lib/r2.ts)

## Dependency Analysis
The avatar upload system has clear separation between client and server concerns, with minimal coupling:
- Client components depend on imageUpload and validators for safe and efficient uploads.
- Server routes depend on r2 for storage and may integrate with database repositories for user updates.
- R2 abstraction isolates storage details from business logic.

```mermaid
graph LR
IU["ImageUpload.tsx"] --> ILU["imageUpload.ts"]
ILU --> V["validators.ts"]
ILU --> IP["imageProcessing.ts"]
ILU --> UPL["api/upload/route.ts"]
UPL --> R2["r2.ts"]
UAU["api/users/[uid]/avatar/route.ts"] --> DB["Database"]
UA["UserAvatar.tsx"] --> UAU
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [validators.ts](file://src/lib/validators.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [r2.ts](file://src/lib/r2.ts)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)

**Section sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [validators.ts](file://src/lib/validators.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [r2.ts](file://src/lib/r2.ts)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)

## Performance Considerations
- Client-side compression: Reduce image size before upload to minimize bandwidth and server processing time.
- Optimal formats: Prefer modern formats like WebP or AVIF where supported; fall back to JPEG/PNG.
- Dimension limits: Enforce maximum width/height to avoid oversized uploads.
- CDN caching: Use immutable URLs and appropriate cache-control headers for faster global delivery.
- Lazy loading: Defer avatar loading until needed to improve initial page load.
- Progressive rendering: Use low-quality placeholders while high-res images load.
- Batch operations: If updating multiple avatars, consider batching requests to reduce overhead.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid file type: Ensure only allowed MIME types are accepted; check validator configuration.
- File too large: Enforce size limits on both client and server; compress aggressively for large images.
- CORS or network errors: Verify API route availability and network connectivity; inspect browser console and server logs.
- R2 upload failures: Check bucket permissions, credentials, and object key uniqueness; retry with exponential backoff.
- Missing or broken avatar: Provide fallback images and handle onError events gracefully in UserAvatar.
- Cache not updating: Use cache-busting query parameters or versioned keys when replacing avatars.

**Section sources**
- [validators.ts](file://src/lib/validators.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [route.ts](file://src/app/api/upload/route.ts)
- [r2.ts](file://src/lib/r2.ts)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)

## Conclusion
The Avatar Upload System combines robust client-side validation and compression with secure server-side processing and reliable Cloudflare R2 storage. The design emphasizes performance, security, and maintainability, while providing a smooth user experience through immediate previews, fallbacks, and CDN-delivered avatars. By following the outlined workflows and best practices, developers can extend and optimize the system for diverse use cases and scale efficiently.

[No sources needed since this section summarizes without analyzing specific files]