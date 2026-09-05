# Cloudflare R2 Storage

<cite>
**Referenced Files in This Document**
- [r2.ts](file://src/lib/r2.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [storage.ts](file://src/utils/storage.ts)
- [constants.ts](file://src/lib/constants.ts)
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
This document explains how the application integrates with Cloudflare R2 for object storage, focusing on bucket setup, IAM-like permissions via environment configuration, SDK initialization, and end-to-end image upload workflows. It also covers image processing capabilities (compression, format conversion, CDN optimization), error handling, cleanup procedures, security considerations (signed URLs, CORS, access controls), and performance and cost optimization strategies suitable for large-scale media storage.

## Project Structure
R2-related functionality is implemented across server-side API routes, a dedicated R2 client module, upload utilities, and frontend components:
- Server-side R2 client and helpers are centralized in a single module to encapsulate credentials and operations.
- Upload endpoints orchestrate direct uploads and multipart flows, returning presigned URLs or confirming uploads.
- Image processing utilities handle compression and format conversion before or after upload.
- Frontend components manage user interactions, progress tracking, and retries.

```mermaid
graph TB
subgraph "Frontend"
IU["ImageUpload.tsx"]
MIU["MultiImageUpload.tsx"]
end
subgraph "API Routes"
UPL["/api/upload/route.ts"]
IMG["/api/static/images/[filename]/route.ts"]
SMASH["/api/static/smash/[list]/[file]/route.ts"]
end
subgraph "Libraries"
R2C["lib/r2.ts"]
UP["lib/imageUpload.ts"]
PR["lib/imageProcessing.ts"]
ST["utils/storage.ts"]
CN["lib/constants.ts"]
end
IU --> UPL
MIU --> UPL
UPL --> R2C
UPL --> UP
UPL --> PR
IMG --> R2C
SMASH --> R2C
UP --> R2C
PR --> R2C
ST --> CN
```

**Diagram sources**
- [r2.ts](file://src/lib/r2.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [storage.ts](file://src/utils/storage.ts)
- [constants.ts](file://src/lib/constants.ts)

**Section sources**
- [r2.ts](file://src/lib/r2.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [storage.ts](file://src/utils/storage.ts)
- [constants.ts](file://src/lib/constants.ts)

## Core Components
- R2 Client Module: Initializes the R2 SDK using environment variables, exposes methods for listing, uploading, downloading, and deleting objects, and supports presigned URL generation.
- Upload Utilities: Implement direct and multipart upload flows, chunking, resumability, and progress callbacks.
- Image Processing: Provides compression, resizing, and format conversion utilities that can be applied pre-upload or post-processing.
- API Routes: Expose endpoints for initiating uploads, completing multipart uploads, generating presigned URLs, and serving static assets through a proxy layer.
- Frontend Components: Handle file selection, drag-and-drop, progress updates, retry logic, and error feedback.

Key responsibilities:
- Centralize R2 configuration and credential management.
- Abstract upload complexity from UI components.
- Provide consistent error handling and logging.
- Enable secure, time-bound access via signed URLs.

**Section sources**
- [r2.ts](file://src/lib/r2.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)

## Architecture Overview
The system follows a clear separation between client and server concerns:
- The frontend requests upload instructions or presigned URLs from the server.
- The server validates inputs, generates presigned URLs or initiates multipart sessions, and returns them to the client.
- The client performs direct uploads to R2 using the provided URLs, reporting progress back to the UI.
- After successful upload, the server may trigger image processing and metadata updates.
- Static assets are served via API routes that proxy to R2, enabling caching and access control.

```mermaid
sequenceDiagram
participant FE as "Frontend Components"
participant API as "Upload API Route"
participant R2 as "R2 Client"
participant PROC as "Image Processing"
FE->>API : Request upload session or presigned URL
API->>R2 : Generate presigned URL / Initiate multipart
R2-->>API : Presigned URL / Upload ID
API-->>FE : Return upload details
FE->>R2 : Direct upload using presigned URL
R2-->>FE : Upload response
FE->>API : Notify completion (if required)
API->>PROC : Optional post-processing
PROC-->>API : Processed asset info
API-->>FE : Final success response
```

**Diagram sources**
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [r2.ts](file://src/lib/r2.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)

## Detailed Component Analysis

### R2 Client Initialization and Configuration
- Environment-driven configuration: Bucket name, access key, secret key, and endpoint are read from environment variables.
- SDK initialization: Creates an R2 client instance with proper region and endpoint settings.
- Operations exposed: List objects, get object, put object, delete object, generate presigned URLs, and multipart helpers.
- Error handling: Normalizes network errors, permission issues, and object not found cases into consistent responses.

Best practices:
- Keep credentials out of source code; use runtime environment variables.
- Validate bucket existence and permissions at startup.
- Use short-lived presigned URLs for secure direct uploads.

**Section sources**
- [r2.ts](file://src/lib/r2.ts)

### Upload Workflows: Direct and Multipart
Direct Uploads:
- Client requests a presigned URL from the server.
- Server generates a time-bound, scoped URL and returns it.
- Client uploads directly to R2 and reports progress.
- On success, client notifies the server to finalize metadata.

Multipart Uploads:
- Client requests an upload initiation from the server.
- Server creates a multipart session and returns an upload ID and part size guidance.
- Client splits the file into chunks and uploads each part with progress callbacks.
- Client completes the multipart upload by sending all part ETags.
- Server finalizes and indexes the uploaded asset.

Progress Tracking:
- Upload utilities expose progress events for both direct and multipart flows.
- UI components update progress bars and provide user feedback.

Resumability:
- For multipart uploads, track completed parts to resume interrupted transfers.

**Section sources**
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)

### Image Processing Capabilities
Compression:
- Reduce file size while maintaining acceptable quality.
- Adaptive quality based on original dimensions and type.

Format Conversion:
- Convert to web-friendly formats (e.g., WebP, AVIF) when beneficial.
- Preserve original files if needed for archival.

CDN Optimization:
- Set appropriate cache headers and content types.
- Optionally transform images via CDN parameters where supported.

Processing Pipeline:
- Pre-upload: Optimize small images to reduce bandwidth.
- Post-upload: Transform large images asynchronously and store optimized variants.

**Section sources**
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)

### Static Asset Serving and Proxy Routes
- Serve images through API routes to enforce access control and caching policies.
- Proxy requests to R2 and attach appropriate headers.
- Support path-based routing for list-specific assets and general images.

Security:
- Validate requested paths and ownership.
- Enforce CORS and rate limiting at the edge.

**Section sources**
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [r2.ts](file://src/lib/r2.ts)

### Frontend Upload Components
- ImageUpload.tsx: Single-file upload with drag-and-drop, preview, progress, and retry.
- MultiImageUpload.tsx: Batch uploads with queue management, concurrency limits, and aggregated progress.
- Storage utilities: Manage local state, temporary previews, and fallback behaviors.

Error Handling:
- Network failures trigger retries with exponential backoff.
- Permission errors prompt re-authentication or policy review.
- User feedback includes actionable messages and recovery steps.

**Section sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [storage.ts](file://src/utils/storage.ts)

## Dependency Analysis
The following diagram shows how modules depend on each other during upload and retrieval flows:

```mermaid
graph LR
FE["Frontend Components<br/>ImageUpload.tsx, MultiImageUpload.tsx"] --> API["Upload API<br/>/api/upload/route.ts"]
API --> R2["R2 Client<br/>lib/r2.ts"]
API --> UP["Upload Utils<br/>lib/imageUpload.ts"]
API --> PR["Image Processing<br/>lib/imageProcessing.ts"]
STATIC["Static Routes<br/>images/[filename], smash/[list]/[file]"] --> R2
UTILS["Storage Utils<br/>utils/storage.ts"] --> FE
CONST["Constants<br/>lib/constants.ts"] --> UTILS
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [r2.ts](file://src/lib/r2.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [storage.ts](file://src/utils/storage.ts)
- [constants.ts](file://src/lib/constants.ts)

**Section sources**
- [upload/route.ts](file://src/app/api/upload/route.ts)
- [r2.ts](file://src/lib/r2.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [storage.ts](file://src/utils/storage.ts)
- [constants.ts](file://src/lib/constants.ts)

## Performance Considerations
- Use presigned URLs for direct uploads to minimize server load and latency.
- Implement multipart uploads with optimal part sizes for large files.
- Apply adaptive compression and format conversion to reduce payload sizes.
- Cache static assets aggressively via CDN and set long TTLs for immutable assets.
- Limit concurrent uploads per client to avoid throttling and improve stability.
- Monitor bandwidth and request rates; adjust quotas and timeouts accordingly.
- Store only necessary metadata in the database; keep heavy data in R2.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- 403 Forbidden on upload: Verify R2 credentials, bucket permissions, and CORS settings. Ensure presigned URL scopes match intended operations.
- Timeouts on large uploads: Increase timeout thresholds, enable multipart uploads, and implement resumability.
- Corrupted files: Validate checksums post-upload and re-upload on mismatch.
- CORS errors: Configure allowed origins, methods, and headers on the R2 bucket and ensure server responses include correct CORS headers.
- Signed URL expiration: Extend expiration times for long-running uploads and refresh tokens when necessary.
- Rate limiting: Back off with exponential delay and retry up to a maximum number of attempts.

Operational checks:
- Confirm bucket exists and is accessible from the deployment region.
- Validate environment variables for R2 credentials and bucket names.
- Inspect logs for upload initiation, part completion, and finalization steps.

**Section sources**
- [r2.ts](file://src/lib/r2.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [upload/route.ts](file://src/app/api/upload/route.ts)

## Conclusion
The integration leverages Cloudflare R2 for scalable, cost-effective object storage with secure direct uploads and robust processing pipelines. By centralizing R2 configuration, abstracting upload complexity, and enforcing security via signed URLs and CORS, the system supports high-volume media workflows. Performance and cost optimizations—such as compression, CDN caching, and multipart uploads—ensure efficient operation at scale.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### R2 Bucket Setup Checklist
- Create a new R2 bucket and note its name.
- Generate access keys with least privilege (read/write for upload endpoints, read-only for static serving).
- Configure CORS rules to allow your frontend origin(s) and required methods/headers.
- Enable versioning if you need rollback capability for critical assets.
- Set lifecycle policies to archive or delete old versions and optimize storage costs.

### IAM Permissions Guidance
- Use separate roles for upload vs. read operations.
- Restrict bucket access to specific prefixes (e.g., users/, lists/).
- Avoid wildcard permissions; scope actions to exact object paths where possible.
- Rotate credentials regularly and audit usage via logs.

### SDK Initialization Notes
- Initialize the R2 client once per process using environment variables.
- Validate connectivity and bucket accessibility at startup.
- Use short-lived presigned URLs for all client-side uploads.

### Security Considerations
- Signed URLs: Always generate server-side with tight scopes and short lifetimes.
- CORS: Whitelist only trusted origins and limit HTTP methods.
- Access Controls: Validate ownership and permissions server-side before serving or modifying objects.
- Input Validation: Sanitize filenames and paths to prevent traversal attacks.

### Cleanup Procedures
- Delete unused or failed partial uploads periodically.
- Remove temporary previews from client storage after successful upload.
- Archive or purge old image versions according to retention policies.

[No sources needed since this section provides general guidance]