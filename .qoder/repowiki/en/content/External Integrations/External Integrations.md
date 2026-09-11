# External Integrations

<cite>
**Referenced Files in This Document**
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [r2.ts](file://src/lib/r2.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [contact.ts](file://src/lib/contact.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [modal_app.py](file://scripts/image-pipeline/modal/modal_app.py)
- [pipeline.py](file://scripts/image-pipeline/pipeline.py)
- [route.ts (upload)](file://src/app/api/upload/route.ts)
- [route.ts (users avatar)](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts (static images)](file://src/app/api/static/images/[filename]/route.ts)
- [route.ts (check-list moderation)](file://src/app/api/moderation/check-list/route.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive documentation for Modal serverless GPU service integration
- Updated architecture diagrams to include Modal pipeline components
- Added new section covering GPU-based image processing pipeline
- Enhanced troubleshooting guide with Modal-specific issues
- Updated performance considerations to include GPU optimization strategies

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Modal Serverless GPU Integration](#modal-serverless-gpu-integration)
7. [Dependency Analysis](#dependency-analysis)
8. [Performance Considerations](#performance-considerations)
9. [Troubleshooting Guide](#troubleshooting-guide)
10. [Conclusion](#conclusion)

## Introduction
This document explains how the Smash or Pass application integrates with external services: Firebase Authentication, Cloudflare R2 storage, Google Gemini AI, Modal serverless GPU services, and email/contact systems. It covers setup and configuration, authentication flows, security considerations, error handling, SDK usage patterns, API call examples, data synchronization, caching strategies, offline handling, limitations, rate limiting, cost optimization, and troubleshooting.

## Project Structure
The integrations are implemented across server-side API routes and shared libraries:
- Firebase Auth client and admin SDKs for user identity and token verification
- Cloudflare R2 client for object storage operations
- Google Gemini client for AI-powered moderation and content analysis
- **Modal serverless GPU service for production image processing pipeline**
- Email/Contact utilities for reporting and outreach
- Next.js API routes that orchestrate uploads, moderation, and user management
- UI components and hooks that trigger auth prompts and file uploads

```mermaid
graph TB
subgraph "Client"
A["AuthModal.tsx"]
B["ImageUpload.tsx"]
C["MultiImageUpload.tsx"]
D["AuthContext.tsx"]
E["useAuthPrompt.ts"]
end
subgraph "Server APIs"
F["/api/upload/route.ts"]
G["/api/users/[uid]/avatar/route.ts"]
H["/api/static/images/[filename]/route.ts"]
I["/api/moderation/check-list/route.ts"]
end
subgraph "Libraries"
J["firebase.ts"]
K["firebaseAdmin.ts"]
L["r2.ts"]
M["imageUpload.ts"]
N["gemini.ts"]
O["contact.ts"]
P["auth.ts"]
Q["authFetch.ts"]
R["cardImagePipeline.ts"]
end
subgraph "Modal GPU Service"
S["modal_app.py"]
T["L4 GPU Processing"]
U["Background Removal"]
V["Depth Map Creation"]
W["Statistics Calculation"]
end
A --> D
B --> M
C --> M
D --> P
E --> P
M --> F
M --> G
F --> L
F --> N
G --> L
H --> L
F --> K
F --> J
G --> J
F --> O
I --> R
R --> S
S --> T
T --> U
T --> V
T --> W
```

**Diagram sources**
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [route.ts (upload)](file://src/app/api/upload/route.ts)
- [route.ts (users avatar)](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts (static images)](file://src/app/api/static/images/[filename]/route.ts)
- [route.ts (check-list moderation)](file://src/app/api/moderation/check-list/route.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [r2.ts](file://src/lib/r2.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [contact.ts](file://src/lib/contact.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [modal_app.py](file://scripts/image-pipeline/modal/modal_app.py)

**Section sources**
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [r2.ts](file://src/lib/r2.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [contact.ts](file://src/lib/contact.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [modal_app.py](file://scripts/image-pipeline/modal/modal_app.py)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [route.ts (upload)](file://src/app/api/upload/route.ts)
- [route.ts (users avatar)](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts (static images)](file://src/app/api/static/images/[filename]/route.ts)
- [route.ts (check-list moderation)](file://src/app/api/moderation/check-list/route.ts)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)

## Core Components
- Firebase Authentication
  - Client SDK initialization and sign-in/sign-out flows
  - Admin SDK for server-side token verification and user management
- Cloudflare R2 Storage
  - Upload, delete, and presigned URL generation
  - Content-type handling and metadata preservation
- Google Gemini AI
  - Moderation checks and content analysis via API calls
- **Modal Serverless GPU Service**
  - Production image processing pipeline running on L4 GPUs
  - Background removal, depth map creation, and statistics calculation
  - Cost-safety watchdogs and resource management
- Email/Contact
  - Report submission and contact workflows
- Auth Utilities
  - Token passing to server requests and error mapping

**Section sources**
- [firebase.ts](file://src/lib/firebase.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [r2.ts](file://src/lib/r2.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [modal_app.py](file://scripts/image-pipeline/modal/modal_app.py)
- [contact.ts](file://src/lib/contact.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)

## Architecture Overview
The application uses a client-server model where the frontend triggers actions through UI components and hooks. Serverless API routes validate tokens, interact with R2 and Gemini, and coordinate with Modal GPU services for heavy image processing tasks.

```mermaid
sequenceDiagram
participant UI as "UI Components"
participant Auth as "Auth Context/Hooks"
participant API as "Next.js API Routes"
participant Modal as "Modal GPU Service"
participant FB as "Firebase Admin"
participant R2 as "Cloudflare R2"
participant AI as "Google Gemini"
participant Mail as "Email/Contact"
UI->>Auth : Trigger upload or action
Auth->>API : POST /api/upload with token
API->>FB : Verify ID token
FB-->>API : User context
API->>R2 : Upload image (multipart/form-data)
R2-->>API : Object key + metadata
API->>AI : Send image for moderation
AI-->>API : Moderation result
Note over API,Modal : For verified lists, trigger GPU processing
API->>Modal : POST /process with batch items
Modal->>R2 : PUT foreground/depth PNGs
Modal-->>API : Processed results + scalars
API-->>UI : Success response with object URLs
UI->>API : Optional report via /api/contact-report
API->>Mail : Send contact email
Mail-->>API : Delivery status
API-->>UI : Confirmation
```

**Diagram sources**
- [route.ts (upload)](file://src/app/api/upload/route.ts)
- [route.ts (users avatar)](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts (static images)](file://src/app/api/static/images/[filename]/route.ts)
- [route.ts (check-list moderation)](file://src/app/api/moderation/check-list/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [r2.ts](file://src/lib/r2.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [modal_app.py](file://scripts/image-pipeline/modal/modal_app.py)
- [contact.ts](file://src/lib/contact.ts)

## Detailed Component Analysis

### Firebase Authentication Integration
- Purpose: Manage user identity, secure sessions, and server-side token validation.
- Key responsibilities:
  - Initialize Firebase client and configure providers
  - Sign-in/sign-out flows and session persistence
  - Admin SDK token verification on server endpoints
  - Error mapping for common auth failures

```mermaid
flowchart TD
Start(["User initiates login"]) --> ChooseProvider["Choose provider<br/>email/password, Google, etc."]
ChooseProvider --> ClientFlow["Client SDK flow<br/>signInWithPopup/Redirect"]
ClientFlow --> GetIDToken["Get ID token"]
GetIDToken --> StoreToken["Store token in context/state"]
StoreToken --> ServerCall["Call protected API with token"]
ServerCall --> VerifyToken["Verify ID token via Admin SDK"]
VerifyToken --> |Valid| Proceed["Proceed with request"]
VerifyToken --> |Invalid| HandleError["Handle auth error<br/>redirect to login"]
HandleError --> End(["Exit"])
Proceed --> End
```

**Diagram sources**
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)

Best practices:
- Always verify tokens server-side using Admin SDK before processing sensitive operations
- Use short-lived ID tokens and refresh them transparently
- Map Firebase error codes to user-friendly messages
- Restrict access by checking user roles or custom claims when applicable

Security configurations:
- Enable appropriate providers and set redirect URIs
- Configure CORS and allowed domains for Firebase project
- Enforce minimum password policies and multi-factor authentication if needed

Error handling strategies:
- Network errors: retry once with exponential backoff
- Invalid token: prompt re-authentication
- Provider-specific errors: display localized messages

Data synchronization and offline handling:
- Persist auth state in memory and optionally in secure storage
- Queue network requests while offline; process when online

Limitations and rate limits:
- Provider-specific rate limits (e.g., Google OAuth quotas)
- Firebase Auth quota constraints; monitor usage in console

Cost optimization:
- Avoid unnecessary token refreshes
- Cache user profile data client-side when safe

**Section sources**
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)

### Cloudflare R2 Storage Integration
- Purpose: Store and serve images and other assets securely and efficiently.
- Key responsibilities:
  - Upload files from multipart form data
  - Generate presigned URLs for direct browser uploads
  - Delete objects and manage metadata
  - Serve static images via API route

```mermaid
sequenceDiagram
participant UI as "ImageUpload.tsx"
participant API as "/api/upload/route.ts"
participant R2 as "R2 Client"
participant CDN as "CDN/Caching"
UI->>API : POST multipart/form-data with image
API->>R2 : PutObject(key, body, metadata)
R2-->>API : {key, url}
API-->>UI : {url, metadata}
UI->>CDN : GET /api/static/images/[filename]
CDN-->>UI : Image bytes
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [route.ts (upload)](file://src/app/api/upload/route.ts)
- [route.ts (static images)](file://src/app/api/static/images/[filename]/route.ts)
- [r2.ts](file://src/lib/r2.ts)

SDK usage patterns:
- Use multipart upload for large files
- Set correct content-type and cache-control headers
- Validate file size and type server-side before upload

Caching strategies:
- Use CDN caching for public assets
- Implement cache-busting via unique keys or versioning

Offline handling:
- Queue uploads locally and retry when connectivity is restored
- Show progress indicators and allow cancellation

Limitations and rate limits:
- Request quotas per second; implement retries with backoff
- Maximum object sizes; split large files if necessary

Cost optimization:
- Compress images before upload
- Use lifecycle rules to archive or delete old objects
- Minimize egress by leveraging CDN caching

**Section sources**
- [r2.ts](file://src/lib/r2.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [route.ts (upload)](file://src/app/api/upload/route.ts)
- [route.ts (static images)](file://src/app/api/static/images/[filename]/route.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)

### Google Gemini AI Integration
- Purpose: Moderate images and analyze content to enforce community guidelines.
- Key responsibilities:
  - Send image payloads to Gemini API
  - Parse moderation results and flag unsafe content
  - Return structured responses to API routes

```mermaid
flowchart TD
Start(["Moderation Request"]) --> PreparePayload["Prepare payload<br/>image + instructions"]
PreparePayload --> CallGemini["Call Gemini API"]
CallGemini --> Response{"Response valid?"}
Response --> |Yes| ParseResult["Parse moderation result"]
Response --> |No| RetryOrFail["Retry with backoff or fail"]
ParseResult --> ApplyPolicy["Apply policy<br/>allow/block/flag"]
ApplyPolicy --> End(["Return decision"])
RetryOrFail --> End
```

**Diagram sources**
- [gemini.ts](file://src/lib/gemini.ts)
- [route.ts (upload)](file://src/app/api/upload/route.ts)

Best practices:
- Sanitize inputs and limit payload size
- Use timeouts and retries with exponential backoff
- Log moderation decisions for auditability

Error handling strategies:
- Network errors: retry up to N times
- Rate limiting: implement queueing and backoff
- Policy violations: block upload and notify user

Data synchronization:
- Cache moderation results keyed by image hash to avoid repeated checks

Limitations and rate limits:
- API quotas per minute/hour; monitor usage and scale accordingly

Cost optimization:
- Batch requests when possible
- Cache results to reduce redundant calls

**Section sources**
- [gemini.ts](file://src/lib/gemini.ts)
- [route.ts (upload)](file://src/app/api/upload/route.ts)

### Email/Contact Systems Integration
- Purpose: Allow users to submit reports or contact support.
- Key responsibilities:
  - Collect user input and validate it
  - Send emails via configured provider
  - Return confirmation to the client

```mermaid
sequenceDiagram
participant UI as "ReportBugModal.tsx"
participant API as "/api/contact-report/route.ts"
participant Mail as "Email Provider"
UI->>API : POST {subject, message, attachments?}
API->>API : Validate input
API->>Mail : Send email
Mail-->>API : Delivery status
API-->>UI : {success, messageId}
```

**Diagram sources**
- [contact.ts](file://src/lib/contact.ts)
- [route.ts (contact-report)](file://src/app/api/contact-report/route.ts)

Best practices:
- Validate and sanitize all inputs
- Use templates for consistent messaging
- Include correlation IDs for tracing

Error handling strategies:
- Retry transient failures
- Provide user feedback on delivery status

Rate limits and costs:
- Monitor email provider quotas
- Use batching for high-volume scenarios

**Section sources**
- [contact.ts](file://src/lib/contact.ts)
- [route.ts (contact-report)](file://src/app/api/contact-report/route.ts)

### Authenticated File Upload Flow
This sequence shows how authenticated uploads work end-to-end.

```mermaid
sequenceDiagram
participant UI as "ImageUpload.tsx"
participant Auth as "AuthContext.tsx"
participant API as "/api/upload/route.ts"
participant FB as "Firebase Admin"
participant R2 as "R2 Client"
participant AI as "Gemini Client"
UI->>Auth : Get current user token
Auth-->>UI : ID token
UI->>API : POST /api/upload with token + image
API->>FB : Verify ID token
FB-->>API : User context
API->>R2 : Upload image
R2-->>API : Object key + URL
API->>AI : Moderate image
AI-->>API : Moderation decision
API-->>UI : {url, status}
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [route.ts (upload)](file://src/app/api/upload/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [r2.ts](file://src/lib/r2.ts)
- [gemini.ts](file://src/lib/gemini.ts)

**Section sources**
- [route.ts (upload)](file://src/app/api/upload/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [r2.ts](file://src/lib/r2.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)

## Modal Serverless GPU Integration

### Overview
The Modal serverless GPU service provides production-grade image processing capabilities running on NVIDIA L4 GPUs. This service handles background classification, Lucida matting for background removal, Depth-Anything-3 depth estimation, and precomputed statistics calculation for optimal frontend rendering performance.

### Architecture
The Modal service operates as a compute-only endpoint that never holds database or R2 credentials. It processes images through a sophisticated pipeline:

```mermaid
sequenceDiagram
participant TS as "TypeScript Driver"
participant Modal as "Modal GPU Service"
participant Models as "AI Models"
participant R2 as "Cloudflare R2"
TS->>Modal : POST /process with batch items
Modal->>Models : Load classification models
Models-->>Modal : Classification results
Modal->>Models : Run Lucida matting (if needed)
Models-->>Modal : Alpha masks
Modal->>Models : Run Depth Anything 3
Models-->>Modal : Depth maps
Modal->>R2 : PUT foreground PNGs (presigned URLs)
Modal->>R2 : PUT depth PNGs (presigned URLs)
Modal-->>TS : Results with scalars + URLs
```

**Diagram sources**
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [modal_app.py](file://scripts/image-pipeline/modal/modal_app.py)

### Key Features

#### Background Classification
The service automatically classifies images into four categories:
- **Transparent**: Already cut out cards with meaningful alpha channels
- **Solid black/white background**: Cards suitable for background removal
- **Opaque**: Real backgrounds requiring full-scene depth only

#### Background Removal (Lucida Matting)
For solid background images, the service applies advanced matting using the egeorcun/lucida model to create precise alpha masks and trim subjects to optimal bounding boxes.

#### Depth Map Creation
All images receive depth estimation using Depth-Anything-3 (DA3-SMALL), producing relative depth maps that enable parallax effects in the frontend.

#### Precomputed Statistics
The service calculates color and depth statistics that mirror the frontend's computation, allowing the browser to skip expensive getImageData passes and render optimized parallax effects.

### Cost Safety and Resource Management

#### Watchdog System
The service implements multiple layers of cost protection:

```mermaid
flowchart TD
Start(["Batch Processing Start"]) --> BudgetCalc["Calculate Time Budget:<br/>STARTUP_S + AVG_PER_IMAGE_S × n × BUFFER + GRACE"]
BudgetCalc --> Monitor["Monitor Processing Time"]
Monitor --> WithinBudget{"Within Budget?"}
WithinBudget --> |Yes| Continue["Continue Processing"]
WithinBudget --> |No| GracePeriod["Enter Grace Period"]
GracePeriod --> HardKill{"Hard Kill Threshold?"}
HardKill --> |No| Continue
HardKill --> |Yes| Terminate["Terminate Container<br/>Stop Billing"]
Continue --> NextItem["Process Next Item"]
NextItem --> Monitor
```

**Diagram sources**
- [modal_app.py](file://scripts/image-pipeline/modal/modal_app.py)

Key safety parameters:
- **Startup budget**: 30 seconds for cold start and model loading
- **Per-image budget**: 5 seconds average with 20% buffer
- **Grace period**: 5 seconds before hard termination
- **Container limits**: Maximum 1 container, 300-second timeout

#### Resource Optimization
- **Model caching**: Hugging Face weights cached in persistent volumes
- **GPU utilization**: Single warm GPU processes entire batches efficiently
- **Memory management**: 8GB memory allocation optimized for L4 GPUs
- **Cold start optimization**: ~14-second startup time with pre-loaded models

### Integration with Application

#### TypeScript Driver
The `cardImagePipeline.ts` module orchestrates the Modal service:

```mermaid
flowchart TD
Input["Card Images"] --> Presign["Generate R2 Presigned URLs"]
Presign --> Claim["Claim Processing Rows"]
Claim --> Batch["Create Batch Items"]
Batch --> CallModal["POST /process to Modal"]
CallModal --> HandleResults["Handle Results"]
HandleResults --> UpdateDB["Update Database"]
UpdateDB --> Complete["Processing Complete"]
```

**Diagram sources**
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)

#### Automatic Triggering
The pipeline automatically runs when lists become verified through the moderation system, ensuring processed images are available for parallax effects without blocking user interactions.

### Configuration and Deployment

#### Environment Setup
Required environment variables:
- `CARD_IMAGE_MODAL_URL`: Deployed Modal endpoint URL
- `CARD_IMAGE_MODAL_SECRET`: Bearer token for endpoint authentication
- `MODAL_TOKEN_ID` and `MODAL_TOKEN_SECRET`: For local deployment CLI

#### Deployment Process
```bash
# Install Modal CLI
pip install modal

# Authenticate with Modal
modal token set --token-id $MODAL_TOKEN_ID --token-secret $MODAL_TOKEN_SECRET

# Create endpoint secret
modal secret create card-image-pipeline PROCESS_ENDPOINT_SECRET=<your-secret>

# Deploy the service
modal deploy scripts/image-pipeline/modal/modal_app.py
```

### Performance Characteristics
- **Processing speed**: ~5 seconds per image on L4 GPUs
- **Batch efficiency**: Single cold start processes entire batches
- **Memory usage**: Optimized for 8GB allocation
- **Concurrent processing**: Sequential processing maximizes GPU utilization
- **Error handling**: Individual item failures don't affect batch processing

### Troubleshooting Modal Integration

#### Common Issues
- **Cold start delays**: Initial requests may take 14+ seconds for model loading
- **Resource limits**: Excessive batch sizes may trigger cost watchdogs
- **Network timeouts**: Large image processing requires extended timeouts
- **Model loading failures**: Ensure proper dependencies and CUDA compatibility

#### Monitoring and Debugging
- Check Modal dashboard for container metrics and billing
- Monitor processing times and success rates
- Review error logs for specific failure patterns
- Validate presigned URL expiration and R2 permissions

**Section sources**
- [modal_app.py](file://scripts/image-pipeline/modal/modal_app.py)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [route.ts (check-list moderation)](file://src/app/api/moderation/check-list/route.ts)

## Dependency Analysis
The following diagram maps dependencies between integration modules and API routes, including the new Modal integration.

```mermaid
graph LR
AuthModal["AuthModal.tsx"] --> AuthCtx["AuthContext.tsx"]
ImageUpload["ImageUpload.tsx"] --> ImgUploadLib["imageUpload.ts"]
MultiImgUpload["MultiImageUpload.tsx"] --> ImgUploadLib
AuthCtx --> AuthLib["auth.ts"]
AuthLib --> AuthFetch["authFetch.ts"]
ImgUploadLib --> UploadAPI["/api/upload/route.ts"]
UploadAPI --> FirebaseAdmin["firebaseAdmin.ts"]
UploadAPI --> R2["r2.ts"]
UploadAPI --> Gemini["gemini.ts"]
StaticImages["/api/static/images/[filename]/route.ts"] --> R2
UsersAvatar["/api/users/[uid]/avatar/route.ts"] --> Firebase["firebase.ts"]
UsersAvatar --> R2
CheckList["/api/moderation/check-list/route.ts"] --> CardPipeline["cardImagePipeline.ts"]
CardPipeline --> ModalService["modal_app.py"]
ModalService --> R2
ModalService --> Models["AI Models"]
```

**Diagram sources**
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [route.ts (upload)](file://src/app/api/upload/route.ts)
- [route.ts (static images)](file://src/app/api/static/images/[filename]/route.ts)
- [route.ts (users avatar)](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts (check-list moderation)](file://src/app/api/moderation/check-list/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [r2.ts](file://src/lib/r2.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [modal_app.py](file://scripts/image-pipeline/modal/modal_app.py)

**Section sources**
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [route.ts (upload)](file://src/app/api/upload/route.ts)
- [route.ts (static images)](file://src/app/api/static/images/[filename]/route.ts)
- [route.ts (users avatar)](file://src/app/api/users/[uid]/avatar/route.ts)
- [route.ts (check-list moderation)](file://src/app/api/moderation/check-list/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [firebase.ts](file://src/lib/firebase.ts)
- [r2.ts](file://src/lib/r2.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [modal_app.py](file://scripts/image-pipeline/modal/modal_app.py)

## Performance Considerations
- Reduce payload sizes by compressing images before upload
- Use CDN caching for static assets served via API routes
- Implement request deduplication for identical moderation checks
- Batch API calls where supported to minimize latency
- Use connection pooling for external SDKs
- Monitor cold start times for serverless functions and optimize initialization
- **Optimize Modal GPU utilization**: Batch processing to maximize single GPU usage
- **Implement intelligent caching**: Cache model weights and frequently accessed data
- **Monitor processing costs**: Track GPU hours and implement cost alerts
- **Scale horizontally**: Consider multiple Modal containers for high-volume scenarios

## Troubleshooting Guide
Common issues and debugging approaches:
- Firebase Auth failures
  - Verify provider configuration and redirect URIs
  - Check token validity and expiration
  - Inspect error codes and map to user messages
- R2 upload errors
  - Validate content-type and size limits
  - Ensure proper credentials and bucket permissions
  - Review network timeouts and retry behavior
- Gemini moderation failures
  - Confirm API key and region settings
  - Handle rate limits with backoff and queues
  - Log payloads and responses for auditing
- **Modal service issues**
  - Verify endpoint availability and authentication
  - Check GPU capacity and container scaling
  - Monitor cost watchdog triggers and adjust budgets
  - Validate model loading and dependency installation
- Email delivery problems
  - Validate recipient addresses and template variables
  - Check provider logs and bounce handling
  - Implement retry logic for transient failures

Debugging tips:
- Enable detailed logging in development
- Use correlation IDs to trace requests across services
- Mock external services during local testing
- Monitor quotas and usage dashboards
- **Use Modal dashboard**: Monitor container metrics, billing, and performance
- **Test batch sizes**: Gradually increase batch sizes to find optimal performance
- **Monitor GPU utilization**: Track GPU memory and processing times
- **Implement circuit breakers**: Fail fast when Modal service is unavailable

**Section sources**
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [r2.ts](file://src/lib/r2.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [modal_app.py](file://scripts/image-pipeline/modal/modal_app.py)
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [contact.ts](file://src/lib/contact.ts)
- [auth.ts](file://src/lib/auth.ts)
- [authFetch.ts](file://src/lib/authFetch.ts)

## Conclusion
The Smash or Pass application integrates Firebase Authentication, Cloudflare R2, Google Gemini, Modal serverless GPU services, and email/contact systems to deliver a secure, scalable, and user-friendly experience. The addition of Modal GPU processing enables production-grade image manipulation with background removal, depth estimation, and optimized parallax rendering while maintaining cost controls and resource efficiency. By following the outlined best practices, security configurations, and troubleshooting strategies, teams can maintain reliability, optimize costs, and provide robust functionality across all integrated services.

The Modal integration represents a significant architectural improvement, moving heavy computational tasks off the main application servers and onto specialized GPU infrastructure. This separation of concerns allows the core application to remain responsive while providing rich visual experiences through advanced image processing capabilities.