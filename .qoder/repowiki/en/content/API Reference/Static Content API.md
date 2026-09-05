# Static Content API

<cite>
**Referenced Files in This Document**
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/proxy.ts](file://src/proxy.ts)
- [next.config.ts](file://next.config.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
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
This document provides detailed API documentation for static content serving endpoints, focusing on image serving, proxy functionality, and CDN integration. It covers dynamic content routing, cache headers, performance optimization, URL patterns, content types, caching strategies, security measures, access controls, and content validation. The goal is to enable developers to understand how static assets are served, proxied, and optimized within the application.

## Project Structure
The static content serving endpoints are implemented as Next.js App Router routes under src/app/api/static. Two primary endpoints exist:
- Image endpoint: serves images by filename
- Smash list file endpoint: serves files associated with a specific smash list

Additionally, proxy functionality is provided via a dedicated module, and configuration for Next.js runtime behavior is defined in next.config.ts. Storage operations are handled through an R2 client abstraction, while image processing utilities and validators support transformation and input validation.

```mermaid
graph TB
subgraph "API Routes"
A["images/[filename]/route.ts"]
B["smash/[list]/[file]/route.ts"]
end
subgraph "Core Modules"
C["proxy.ts"]
D["r2.ts"]
E["imageProcessing.ts"]
F["validators.ts"]
end
subgraph "Config"
G["next.config.ts"]
end
A --> D
A --> E
A --> F
B --> D
B --> E
B --> F
C --> G
```

**Diagram sources**
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/proxy.ts](file://src/proxy.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [next.config.ts](file://next.config.ts)

**Section sources**
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/proxy.ts](file://src/proxy.ts)
- [next.config.ts](file://next.config.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)

## Core Components
- Image Serving Endpoint: Handles requests for images by filename, validates inputs, retrieves content from storage, applies transformations if needed, sets appropriate cache headers, and returns the response.
- Smash List File Endpoint: Serves files tied to a specific smash list, validating both list identifiers and filenames, retrieving content from storage, and returning responses with suitable headers.
- Proxy Module: Provides centralized proxy logic for forwarding requests to external services or internal backends, including header manipulation and error handling.
- Storage Abstraction (R2): Encapsulates interactions with object storage, enabling retrieval of binary content and metadata.
- Image Processing Utilities: Offers functions for resizing, format conversion, and optimization of images before serving.
- Validators: Ensures request parameters and payloads conform to expected formats and constraints.

**Section sources**
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/proxy.ts](file://src/proxy.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)

## Architecture Overview
The static content architecture leverages Next.js App Router for route definitions, with each endpoint encapsulating request handling, validation, storage retrieval, and response generation. The proxy module centralizes outbound request forwarding, while storage and image processing modules provide reusable capabilities. Configuration in next.config.ts influences runtime behavior such as headers and caching policies.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "Static Route Handler"
participant Validator as "Input Validator"
participant Storage as "R2 Storage"
participant Processor as "Image Processor"
participant Response as "HTTP Response"
Client->>Route : GET /api/static/images/{filename}
Route->>Validator : Validate filename
alt Valid Input
Route->>Storage : Retrieve object by key
Storage-->>Route : Binary data + metadata
Route->>Processor : Optional transform (resize/format)
Processor-->>Route : Processed data
Route->>Response : Set Cache-Control + Content-Type
Response-->>Client : 200 OK with asset
else Invalid Input
Route->>Response : 400 Bad Request
Response-->>Client : Error
end
```

**Diagram sources**
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)

## Detailed Component Analysis

### Image Serving Endpoint (/api/static/images/[filename])
This endpoint serves images based on a filename parameter. It performs input validation, retrieves the corresponding object from storage, optionally processes the image, and returns it with appropriate headers.

Key responsibilities:
- Validate filename against allowed patterns
- Fetch binary content and metadata from storage
- Apply image transformations if configured
- Set cache headers for optimal browser caching
- Return correct content type based on file extension

```mermaid
flowchart TD
Start(["Request Received"]) --> Validate["Validate filename"]
Validate --> Valid{"Valid?"}
Valid --> |No| Err400["Return 400 Bad Request"]
Valid --> |Yes| Fetch["Fetch from storage"]
Fetch --> Found{"Object found?"}
Found --> |No| Err404["Return 404 Not Found"]
Found --> |Yes| Transform["Optional image processing"]
Transform --> Headers["Set Cache-Control + Content-Type"]
Headers --> Return["Return 200 OK with asset"]
Err400 --> End(["Done"])
Err404 --> End
Return --> End
```

**Diagram sources**
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)

**Section sources**
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)

### Smash List File Endpoint (/api/static/smash/[list]/[file])
This endpoint serves files associated with a specific smash list. It validates both the list identifier and the filename, retrieves the file from storage, and returns it with appropriate headers.

Key responsibilities:
- Validate list identifier and filename
- Ensure the file belongs to the specified list
- Retrieve binary content from storage
- Set cache headers and content type
- Handle errors gracefully

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "Smash File Route"
participant Validator as "Input Validator"
participant Storage as "R2 Storage"
participant Response as "HTTP Response"
Client->>Route : GET /api/static/smash/{list}/{file}
Route->>Validator : Validate list and file
alt Valid Input
Route->>Storage : Retrieve file by list+key
Storage-->>Route : Binary data + metadata
Route->>Response : Set Cache-Control + Content-Type
Response-->>Client : 200 OK with file
else Invalid Input
Route->>Response : 400 Bad Request
Response-->>Client : Error
end
```

**Diagram sources**
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

**Section sources**
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

### Proxy Functionality
The proxy module provides centralized logic for forwarding requests to external services or internal backends. It handles header manipulation, error handling, and response transformation.

Key features:
- Forward requests with modified headers
- Handle timeouts and network errors
- Support different proxy configurations
- Log proxy activity for debugging

**Section sources**
- [src/proxy.ts](file://src/proxy.ts)

### Storage Abstraction (R2)
The R2 module abstracts interactions with object storage, providing methods to retrieve binary content and metadata. It encapsulates authentication, error handling, and retry logic.

Key capabilities:
- Retrieve objects by key
- Handle streaming responses
- Manage authentication tokens
- Provide consistent error handling

**Section sources**
- [src/lib/r2.ts](file://src/lib/r2.ts)

### Image Processing Utilities
The image processing module offers functions for transforming images before serving. It supports resizing, format conversion, and optimization techniques.

Key functions:
- Resize images to specified dimensions
- Convert between image formats
- Optimize file size without quality loss
- Generate thumbnails

**Section sources**
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)

### Validators
The validators module ensures request parameters and payloads conform to expected formats and constraints. It provides reusable validation functions for filenames, list identifiers, and other inputs.

Key validations:
- Filename pattern matching
- List identifier format checking
- Size and type restrictions
- Security-focused sanitization

**Section sources**
- [src/lib/validators.ts](file://src/lib/validators.ts)

## Dependency Analysis
The static content serving system has clear dependencies between components:
- Route handlers depend on validators for input validation
- Storage operations are abstracted through the R2 module
- Image processing utilities are optional but commonly used
- Proxy functionality operates independently but may be used by other components
- Configuration affects runtime behavior across all components

```mermaid
graph LR
Routes["Static Routes"] --> Validators["Validators"]
Routes --> Storage["R2 Storage"]
Routes --> Processor["Image Processor"]
Proxy["Proxy Module"] --> Config["Next.js Config"]
Storage --> Config
Processor --> Config
```

**Diagram sources**
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/proxy.ts](file://src/proxy.ts)
- [next.config.ts](file://next.config.ts)

**Section sources**
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/proxy.ts](file://src/proxy.ts)
- [next.config.ts](file://next.config.ts)

## Performance Considerations
- Implement aggressive caching with appropriate Cache-Control headers
- Use CDN integration for global distribution
- Enable compression for text-based assets
- Optimize image sizes and formats
- Implement lazy loading for large assets
- Use connection pooling for storage operations
- Monitor and optimize cold start times for serverless deployments

## Troubleshooting Guide
Common issues and their solutions:
- 404 Not Found: Verify file exists in storage and permissions are correct
- 403 Forbidden: Check access control policies and authentication
- 400 Bad Request: Validate input parameters and file naming conventions
- Slow response times: Investigate storage latency and network connectivity
- CORS errors: Configure proper cross-origin policies
- Cache invalidation: Implement proper cache busting strategies

**Section sources**
- [src/lib/validators.ts](file://src/lib/validators.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

## Conclusion
The static content serving system provides robust endpoints for serving images and files with comprehensive validation, caching, and optimization capabilities. The modular architecture allows for easy maintenance and extension, while the proxy functionality enables flexible integration with external services. Proper implementation of security measures and access controls ensures safe content delivery.

## Appendices

### URL Patterns and Specifications
- Image endpoint: /api/static/images/{filename}
  - filename: alphanumeric with underscores and hyphens only
  - Supported formats: JPEG, PNG, WebP, GIF
  - Max file size: configurable limit
- Smash file endpoint: /api/static/smash/{list}/{file}
  - list: UUID format required
  - file: alphanumeric with underscores and hyphens only
  - Access controlled by list ownership

### Cache Headers Strategy
- Short-term caching: Cache-Control: public, max-age=3600
- Long-term caching: Cache-Control: public, max-age=31536000, immutable
- Versioned assets: Include hash in filename for cache busting
- Conditional requests: Support ETag and Last-Modified headers

### Security Measures
- Input validation and sanitization
- Path traversal prevention
- MIME type validation
- Rate limiting for abuse prevention
- Authentication for protected resources
- CORS policy configuration

### Optimization Techniques
- Image optimization and compression
- CDN integration for global delivery
- Connection pooling and keep-alive
- Memory-efficient streaming
- Background processing for heavy operations
- Monitoring and alerting for performance metrics