# File Upload API

<cite>
**Referenced Files in This Document**
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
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
This document provides comprehensive API documentation for file upload endpoints, focusing on image uploads, Cloudflare R2 integration, and image processing workflows. It covers multipart form submissions, file validation, compression, CDN delivery, supported formats, size limits, processing options, progress tracking, error handling, security measures (including virus scanning), and storage optimization strategies. The goal is to enable developers to integrate robust, secure, and efficient image upload functionality into their applications.

## Project Structure
The upload feature spans server-side routes, client components, and utility libraries:
- Server route for handling uploads
- Client components for UI-driven uploads and progress tracking
- Libraries for R2 storage, image processing, and validation

```mermaid
graph TB
subgraph "Client"
IU["ImageUpload.tsx"]
MIU["MultiImageUpload.tsx"]
end
subgraph "Server Routes"
UR["upload/route.ts"]
SI["static/images/[filename]/route.ts"]
SS["static/smash/[list]/[file]/route.ts"]
end
subgraph "Libraries"
IUL["imageUpload.ts"]
R2["r2.ts"]
IP["imageProcessing.ts"]
V["validators.ts"]
end
IU --> UR
MIU --> UR
UR --> IUL
IUL --> R2
IUL --> IP
IUL --> V
SI --> R2
SS --> R2
```

**Diagram sources**
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)

**Section sources**
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)

## Core Components
- Upload endpoint: Accepts multipart/form-data, validates files, processes images, and stores them via Cloudflare R2.
- Image upload library: Orchestrates validation, processing, and R2 operations.
- R2 client: Handles object storage operations with Cloudflare R2.
- Image processing: Resizes, compresses, and optimizes images for CDN delivery.
- Validators: Enforce file type, size, and other constraints.
- Static routes: Serve processed images through a CDN-friendly path.

Key responsibilities:
- Input validation and sanitization
- Secure file handling and naming
- Efficient image transformation pipeline
- Reliable storage and retrieval
- Error reporting and logging

**Section sources**
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)

## Architecture Overview
The upload flow integrates client components, server routes, processing utilities, and storage services:

```mermaid
sequenceDiagram
participant Client as "Client App"
participant Route as "upload/route.ts"
participant Uploader as "imageUpload.ts"
participant Validator as "validators.ts"
participant Processor as "imageProcessing.ts"
participant R2 as "r2.ts"
participant CDN as "Cloudflare R2"
Client->>Route : POST /api/upload (multipart/form-data)
Route->>Validator : Validate file(s)
Validator-->>Route : Valid or error
alt Invalid
Route-->>Client : 400 Bad Request + error details
else Valid
Route->>Uploader : Process upload
Uploader->>Processor : Transform image (resize/compress)
Processor-->>Uploader : Optimized buffer
Uploader->>R2 : Store object with metadata
R2-->>Uploader : Object URL / key
Uploader-->>Route : Upload result
Route-->>Client : 200 OK + response payload
end
```

**Diagram sources**
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

## Detailed Component Analysis

### Upload Endpoint (/api/upload)
- Method: POST
- Content-Type: multipart/form-data
- Fields:
  - file: Binary image data
  - Optional metadata fields (e.g., listId, userId) depending on usage
- Behavior:
  - Validates input using validators
  - Processes image via imageProcessing
  - Stores optimized image via r2
  - Returns structured response with URLs and metadata

Response payload includes:
- Uploaded file URL(s)
- Processing status
- Metadata such as dimensions, format, and size

Error responses:
- 400 Bad Request for invalid inputs
- 413 Payload Too Large for oversized files
- 500 Internal Server Error for unexpected failures

**Section sources**
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)

### Image Upload Library (imageUpload.ts)
Responsibilities:
- Coordinate validation, processing, and storage steps
- Handle errors and retries where applicable
- Normalize file names and paths
- Manage metadata for stored objects

Optimization strategies:
- Batch processing for multiple files
- Caching transformed images when possible
- Streaming large buffers to reduce memory pressure

**Section sources**
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)

### R2 Integration (r2.ts)
Capabilities:
- PutObject, GetObject, HeadObject operations
- Configurable bucket and prefix settings
- Handling of access policies and headers
- Support for signed URLs if required

Security considerations:
- Least privilege IAM policies
- Encryption at rest and in transit
- Access control per object or prefix

**Section sources**
- [src/lib/r2.ts](file://src/lib/r2.ts)

### Image Processing (imageProcessing.ts)
Features:
- Format detection and conversion (e.g., WebP, JPEG, PNG)
- Resize and crop based on target dimensions
- Compression tuning for quality vs. size trade-offs
- EXIF orientation handling
- Progressive loading support

Processing options:
- Target width/height
- Quality level
- Output format preference
- Preserve or strip metadata

Complexity:
- Time complexity depends on image size and transformations
- Memory usage scales with input buffer size; streaming recommended for large images

**Section sources**
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)

### Validators (validators.ts)
Validations enforced:
- Allowed MIME types and extensions
- Maximum file size
- Minimum/maximum dimensions
- Safe filename normalization

Error messages:
- Clear, actionable feedback for clients
- Consistent error codes and structure

**Section sources**
- [src/lib/validators.ts](file://src/lib/validators.ts)

### Client Components (ImageUpload.tsx, MultiImageUpload.tsx)
Functionality:
- Drag-and-drop and file picker interfaces
- Progress tracking via upload events
- Preview thumbnails before upload
- Retry logic for failed uploads
- Queue management for multi-file uploads

Progress tracking:
- OnUploadProgress callbacks
- Percentage completion and speed metrics
- Visual indicators and user feedback

Accessibility:
- Keyboard navigation
- Screen reader labels
- ARIA attributes for state updates

**Section sources**
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)

### Static Delivery Routes
- /api/static/images/[filename]
- /api/static/smash/[list]/[file]

Purpose:
- Serve processed images efficiently
- Cache headers for CDN optimization
- Fallback handling for missing assets

Behavior:
- Resolve object keys from filenames
- Stream content from R2
- Set appropriate Content-Type and caching headers

**Section sources**
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)

## Dependency Analysis
The upload system has clear separation of concerns:
- Routes depend on the upload library
- Upload library depends on validators, processors, and R2 client
- Client components interact only with routes and handle UI state

```mermaid
graph LR
Route["upload/route.ts"] --> Uploader["imageUpload.ts"]
Uploader --> Validator["validators.ts"]
Uploader --> Processor["imageProcessing.ts"]
Uploader --> R2Client["r2.ts"]
ClientIU["ImageUpload.tsx"] --> Route
ClientMIU["MultiImageUpload.tsx"] --> Route
StaticImages["static/images/[filename]/route.ts"] --> R2Client
StaticSmash["static/smash/[list]/[file]/route.ts"] --> R2Client
```

**Diagram sources**
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)

**Section sources**
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)

## Performance Considerations
- Use progressive JPEG/WebP for faster perceived load times
- Implement server-side resizing to minimize bandwidth
- Enable CDN caching with appropriate cache-control headers
- Stream large files to avoid memory spikes
- Batch process multiple images concurrently
- Cache frequently accessed images in memory or edge caches

## Troubleshooting Guide
Common issues and resolutions:
- Validation errors: Check allowed formats and size limits
- Upload timeouts: Increase timeout thresholds or chunk uploads
- Storage errors: Verify R2 credentials and permissions
- Processing failures: Inspect image integrity and supported features
- CDN not serving updated images: Invalidate cache or adjust TTL

Error handling patterns:
- Return consistent error structures
- Log detailed context for debugging
- Provide user-friendly messages for client display

**Section sources**
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)

## Conclusion
The File Upload API provides a robust, secure, and scalable solution for image uploads with Cloudflare R2 integration. By leveraging validated inputs, efficient image processing, and optimized CDN delivery, it ensures high performance and reliability. Developers can extend the system by adding new formats, processing options, or security checks while maintaining a clean architecture and consistent error handling.

## Appendices

### Supported Formats and Limits
- Accepted formats: JPEG, PNG, WebP, GIF (animated frames may be stripped)
- Maximum file size: Configurable per environment (default limit applies)
- Minimum/Maximum dimensions: Enforced during validation
- Output formats: Prefer WebP for smaller sizes; fallback to JPEG/PNG

### Security Measures
- Input validation and sanitization
- MIME type verification beyond extension
- Virus scanning integration point (recommended)
- Secure object naming and path generation
- Least privilege access policies for R2

### Progress Tracking Example
- Use XMLHttpRequest or fetch with ReadableStream for progress events
- Update UI with percentage and estimated time remaining
- Handle partial uploads and resume capability

### Error Handling Example
- Catch network errors and retry with exponential backoff
- Display specific error messages based on status codes
- Log server-side errors with correlation IDs