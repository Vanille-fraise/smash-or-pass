# Parallax Image Processing Pipeline

<cite>
**Referenced Files in This Document**
- [cardImagePipeline.ts](file://src/lib/cardImagePipeline.ts)
- [modal_app.py](file://scripts/image-pipeline/modal/modal_app.py)
- [local_runner.py](file://scripts/image-pipeline/local_runner.py)
- [pipeline.py](file://scripts/image-pipeline/pipeline.py)
- [setup.sh](file://scripts/image-pipeline/setup.sh)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [upload route.ts](file://src/app/api/upload/route.ts)
- [check-list moderation route.ts](file://src/app/api/moderation/check-list/route.ts)
- [parallaxCore.ts](file://src/components/parallax/parallaxCore.ts)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [colorUtils.ts](file://src/lib/colorUtils.ts)
- [DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [AGENTS.md](file://AGENTS.md)
- [package.json](file://package.json)
- [r2.ts](file://src/lib/r2.ts)
</cite>

## Update Summary
**Changes Made**
- **Enhanced Local Development Runner**: Complete standalone execution engine supporting classification, background removal, depth estimation, and various image operations
- **Dual Backend Architecture**: Production Modal serverless GPU processing with local macOS execution using Metal Performance Shaders (MPS)
- **Advanced Artifact Prediction**: Sophisticated silhouette depth discontinuity calculation for improved visual quality assessment
- **CORS-Optimized WebGL Loading**: Enhanced RGBA foreground image uploads with proper CORS headers for consistent texture loading
- **Secure Color Extraction**: Critical security fixes for ColorThief library to prevent canvas tainting and SecurityError issues
- **Enhanced Network Resilience**: Bounded retries with exponential backoff for transient network errors
- **GPU Optimization**: CPU orchestrator function eliminates expensive cold starts through depth-1 pipelining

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
This document describes the parallax image processing pipeline that generates per-image assets for lists: a transparent-background foreground PNG and an enhanced RGBA depth map used as the parallax displacement source. The system has undergone a **major architectural transformation** from a synchronous web endpoint model to a production-grade async job + polling system running on Modal serverless GPU infrastructure, now complemented by a comprehensive local runner for development and testing.

The current production implementation includes:
- **Dual Backend Architecture**: Production Modal serverless GPU processing with L4 GPUs and local macOS execution using Metal Performance Shaders (MPS)
- **Pluggable Transport Layer**: TypeScript abstraction enabling seamless switching between Modal HTTP endpoints and local subprocess execution
- **Async Job Architecture**: Modal backend with separate `/accept` (fast acceptance) and `/result/{call_id}` (polling) endpoints that handle long-running GPU processing without HTTP timeout constraints
- **TypeScript Driver**: Modern orchestration layer with sophisticated polling mechanism using AbortSignal timeouts, batch splitting, and cost-safety watchdogs
- **Enhanced Cost Control**: Per-batch budget watchdogs that automatically terminate runaway containers, preventing the $24.52 billing runaways experienced with previous synchronous approaches
- **Robust Error Handling**: Individual card failure isolation with resumable processing and automatic retry mechanisms
- **Client-side Optimization**: Browser-based image preprocessing for uploads (crop/resize/compress), with special handling for animated or transparent images
- **API Integration**: Upload endpoints for object storage and moderation endpoints that trigger automatic parallax processing after verification
- **CORS-Optimized Storage**: Enhanced RGBA foreground image uploads with proper CORS headers for consistent WebGL texture loading across all card types
- **Advanced Artifact Prediction**: Enhanced silhouette depth discontinuity calculation using `compute_edge_jump()` function for improved visual quality assessment and rendering optimization
- **Critical Security Fixes**: Proper CORS handling for ColorThief library to prevent canvas tainting and SecurityError issues during color extraction

**Updated** Recent enhancements include improved network resilience with bounded retries and exponential backoff for transient errors, GPU optimization through CPU orchestrator functions, enhanced watchdog timing systems for better performance and reliability, CORS header improvements for RGBA foreground images to ensure consistent WebGL texture loading, sophisticated edge discontinuity metrics for artifact prediction, and critical security fixes for ColorThief CORS handling to prevent canvas tainting and SecurityError issues.

## Project Structure
The pipeline spans both the async Modal backend and local execution capabilities:
- `scripts/image-pipeline/modal`: Modal serverless GPU application with async job architecture
- `scripts/image-pipeline/local_runner.py`: Standalone local execution engine for macOS/MPS environments
- `scripts/image-pipeline`: Legacy local Python pipeline (reference only)
- `src/lib`: TypeScript driver with pluggable transport abstraction for Modal pipeline and client-side image processing utilities
- `src/components/parallax`: Frontend parallax rendering components with artifact prediction integration
- `src/app/api`: Upload and moderation endpoints

```mermaid
graph TB
subgraph "Compute Backends"
A["Modal Backend<br/>L4 GPU Workers"]
B["Local Runner<br/>MPS/CPU Execution"]
end
subgraph "Transport Layer"
C["cardImagePipeline.ts<br/>Pluggable Transport"]
D["ProcessCardsOptions<br/>transport parameter"]
end
subgraph "Server (Next.js)"
E["upload route.ts"]
F["check-list moderation route.ts"]
end
subgraph "Client"
G["imageProcessing.ts"]
H["imageUpload.ts"]
I["parallaxCore.ts<br/>CORS-aware loading + Edge Jump"]
J["ParallaxCanvas.tsx<br/>Artifact Prediction"]
K["colorUtils.ts<br/>Secure Color Extraction"]
L["DynamicBackground.tsx<br/>Color Visualization"]
end
subgraph "Legacy (Reference)"
M["pipeline.py<br/>Local Processing"]
N["setup.sh<br/>Environment Setup"]
end
H --> G
H --> E
F -. triggers .-> C
C --> D
D --> A
D --> B
E -. HTTP API .-> A
I -. loads .-> H
J -. uses .-> I
K -. extracts colors .-> L
```

**Diagram sources**
- [cardImagePipeline.ts:104-111](file://src/lib/cardImagePipeline.ts#L104-L111)
- [cardImagePipeline.ts:163-169](file://src/lib/cardImagePipeline.ts#L163-L169)
- [local_runner.py:1-33](file://scripts/image-pipeline/local_runner.py#L1-L33)
- [modal_app.py:631-698](file://scripts/image-pipeline/modal/modal_app.py#L631-L698)
- [pipeline.py:1-491](file://scripts/image-pipeline/pipeline.py#L1-L491)
- [setup.sh:1-47](file://scripts/image-pipeline/setup.sh#L1-L47)
- [imageProcessing.ts:1-334](file://src/lib/imageProcessing.ts#L1-L334)
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [upload route.ts:1-36](file://src/app/api/upload/route.ts#L1-L36)
- [check-list moderation route.ts:1-225](file://src/app/api/moderation/check-list/route.ts#L1-L225)
- [parallaxCore.ts:214-281](file://src/components/parallax/parallaxCore.ts#L214-L281)
- [ParallaxCanvas.tsx:176-204](file://src/components/parallax/ParallaxCanvas.tsx#L176-L204)
- [colorUtils.ts:1-36](file://src/lib/colorUtils.ts#L1-L36)
- [DynamicBackground.tsx:1-122](file://src/components/DynamicBackground.tsx#L1-L122)

**Section sources**
- [cardImagePipeline.ts:1-489](file://src/lib/cardImagePipeline.ts#L1-L489)
- [modal_app.py:1-874](file://scripts/image-pipeline/modal/modal_app.py#L1-L874)
- [local_runner.py:1-640](file://scripts/image-pipeline/local_runner.py#L1-L640)
- [pipeline.py:1-491](file://scripts/image-pipeline/pipeline.py#L1-L491)
- [setup.sh:1-47](file://scripts/image-pipeline/setup.sh#L1-L47)
- [imageProcessing.ts:1-334](file://src/lib/imageProcessing.ts#L1-L334)
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [upload route.ts:1-36](file://src/app/api/upload/route.ts#L1-L36)
- [check-list moderation route.ts:1-225](file://src/app/api/moderation/check-list/route.ts#L1-L225)
- [parallaxCore.ts:1-573](file://src/components/parallax/parallaxCore.ts#L1-L573)
- [ParallaxCanvas.tsx:1-373](file://src/components/parallax/ParallaxCanvas.tsx#L1-L373)
- [colorUtils.ts:1-36](file://src/lib/colorUtils.ts#L1-L36)
- [DynamicBackground.tsx:1-122](file://src/components/DynamicBackground.tsx#L1-L122)

## Core Components
- **Modal Async Backend (scripts/image-pipeline/modal/modal_app.py)**: Production-grade serverless GPU application with separate CPU web front (`@modal.asgi_app()`) and GPU worker functions. Implements async job pattern with `/accept` endpoint for fast batch submission and `/result/{call_id}` for polling completion. Features comprehensive cost-safety watchdogs, persistent model caching, and OpenCV integration fixes. **Updated** Now includes enhanced network resilience with bounded retries and exponential backoff for transient errors, plus CORS-optimized RGBA foreground image uploads for scene and transparent card types, and sophisticated `compute_edge_jump()` function for silhouette depth discontinuity calculation.
- **Local Runner Engine (scripts/image-pipeline/local_runner.py)**: Standalone execution engine providing identical processing logic to Modal backend but running locally on macOS using Metal Performance Shaders (MPS) or CPU fallback. Mirrors `modal_app.py::process_item` EXACTLY for byte-for-byte identical outputs. **Updated** Includes same retry mechanisms, error handling, and `compute_edge_jump()` implementation as Modal backend.
- **Enhanced TypeScript Driver (src/lib/cardImagePipeline.ts)**: Sophisticated orchestration layer implementing pluggable transport abstraction. Manages database state transitions, generates presigned upload URLs, handles cold start retries with exponential backoff, implements batch splitting for large lists, and provides robust error recovery with individual card failure isolation. Supports both Modal HTTP and local subprocess execution through unified interface. **Updated** Now sends entire lists instead of MAX_BATCH sub-batches for improved efficiency.
- **CPU Orchestrator Function (run_list)**: New CPU-only orchestrator that manages chunking and depth-1 pipelining to eliminate expensive GPU cold starts. Slices lists into SERVER_CHUNK=100 chunks and feeds them back-to-back to GPU workers, ensuring models load exactly once per list.
- **Enhanced Network Resilience**: Both Modal backend and local runner implement bounded retries with exponential backoff for transient network errors including connect/read timeouts, connection resets, and CDN 429/5xx responses. Permanent 4xx errors fail fast to avoid wasting resources.
- **Improved Watchdog Timing System**: Enhanced cost-safety watchdogs now use per-call timing rather than container-start timing, preventing false truncation of warm batches while maintaining effective runaway protection.
- **CORS-Optimized Foreground Uploads**: Enhanced RGBA foreground image uploads for scene and transparent card types with proper CORS headers, ensuring consistent WebGL texture loading behavior across all card types like cutout cards.
- **Advanced Artifact Prediction System**: Integrated `compute_edge_jump()` function calculates silhouette depth discontinuity metrics for improved visual quality assessment. Uses different algorithms for cutout cards (edge ring analysis) vs scene cards (gradient-based analysis).
- **Frontend Artifact Prediction Integration**: TypeScript implementation in parallaxCore.ts mirrors backend calculations exactly, providing real-time artifact prediction for parallax rendering optimization.
- **Secure Color Extraction System**: Enhanced colorUtils.ts with proper CORS handling for ColorThief library to prevent canvas tainting and SecurityError issues. Implements robust error handling that returns empty arrays on failures while logging warnings for debugging.
- **Dynamic Background Visualization**: DynamicBackground.tsx component that renders extracted color palettes as animated gradient backgrounds for enhanced user experience.
- **Legacy Local Pipeline (scripts/image-pipeline/pipeline.py)**: Original Python-based pipeline for development and reference, maintaining identical processing logic but running locally on CPU/MPS.
- **Environment Setup (scripts/image-pipeline/setup.sh)**: Legacy environment setup script for local development with Python virtual environment and dependency installation.
- **Client Image Processing (src/lib/imageProcessing.ts)**: Browser-based image optimization utilities that detect animation/transparency, crop/resize/compress images, preserving formats where necessary.
- **Upload Flow (src/lib/imageUpload.ts + src/app/api/upload/route.ts)**: Validates files, optimizes them, requests presigned URLs, and uploads to object storage.
- **Moderation Integration Point (src/app/api/moderation/check-list/route.ts)**: Verifies list metadata and cards; automatically triggers Modal-based parallax processing after successful verification.
- **Data Backfill Scripts**: Package.json entries for historical data correction scripts including backfill-card-images and foreground-backfill operations.

**Section sources**
- [modal_app.py:1-874](file://scripts/image-pipeline/modal/modal_app.py#L1-L874)
- [local_runner.py:1-640](file://scripts/image-pipeline/local_runner.py#L1-L640)
- [cardImagePipeline.ts:1-489](file://src/lib/cardImagePipeline.ts#L1-L489)
- [pipeline.py:1-491](file://scripts/image-pipeline/pipeline.py#L1-L491)
- [setup.sh:1-47](file://scripts/image-pipeline/setup.sh#L1-L47)
- [imageProcessing.ts:1-334](file://src/lib/imageProcessing.ts#L1-L334)
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [upload route.ts:1-36](file://src/app/api/upload/route.ts#L1-L36)
- [check-list moderation route.ts:1-225](file://src/app/api/moderation/check-list/route.ts#L1-L225)
- [parallaxCore.ts:214-281](file://src/components/parallax/parallaxCore.ts#L214-L281)
- [ParallaxCanvas.tsx:176-204](file://src/components/parallax/ParallaxCanvas.tsx#L176-L204)
- [colorUtils.ts:1-36](file://src/lib/colorUtils.ts#L1-L36)
- [DynamicBackground.tsx:1-122](file://src/components/DynamicBackground.tsx#L1-L122)
- [package.json:10-14](file://package.json#L10-L14)

## Architecture Overview
End-to-end flow with dual backend support, pluggable transport architecture, advanced artifact prediction, and secure color extraction:
- Client uploads images via UI, which are optimized and uploaded to object storage using presigned URLs.
- After moderation passes, the server automatically invokes the pipeline through the pluggable transport layer.
- **Transport Abstraction**: Default uses Modal HTTP endpoints (`POST /accept` → `GET /result/{call_id}`), but can be configured to use local subprocess execution via `ProcessCardsOptions.transport`.
- **Dual Backend Processing**: Modal processes images on L4 GPUs with cost-safety watchdogs; local runner executes on macOS using MPS/CPU with identical processing logic.
- **CPU Orchestrator**: New `run_list` function manages chunking and depth-1 pipelining to optimize GPU utilization and eliminate cold starts.
- **CORS-Optimized Storage**: Enhanced RGBA foreground image uploads with proper CORS headers ensure consistent WebGL texture loading across all card types.
- **Advanced Artifact Prediction**: `compute_edge_jump()` function calculates silhouette depth discontinuity metrics for improved visual quality assessment and rendering optimization.
- **Secure Color Extraction**: ColorThief integration with proper CORS handling prevents canvas tainting and SecurityError issues during palette extraction.
- Results are persisted in the database with status tracking, enabling resumable processing and progress monitoring regardless of backend used.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant UploadAPI as "Upload API"
participant Moderation as "Moderation API"
participant Driver as "cardImagePipeline.ts"
participant Transport as "Pluggable Transport"
participant Modal as "Modal /accept"
participant Orchestrator as "run_list (CPU)"
participant Worker as "process_batch (GPU)"
participant R2 as "R2 Storage"
participant DB as "Neon Database"
participant Frontend as "Parallax Canvas"
participant ColorExtractor as "colorUtils.ts"
participant BG as "DynamicBackground"
Client->>UploadAPI : POST /api/upload (metadata)
UploadAPI-->>Client : { uploadUrl, publicUrl }
Client->>Moderation : POST /api/moderation/check-list
Moderation-->>Client : { status, ... }
Note over Moderation : after() hook triggers processing
Moderation->>Driver : processCards(verifiedCards)
Driver->>DB : Claim cards as 'processing'
alt Modal Backend (Production)
Driver->>Transport : modalHttpTransport(items)
Transport->>Modal : POST /accept (entire list)
Modal-->>Transport : { call_id }
loop Poll every 5s
Transport->>Modal : GET /result/{call_id}
alt Pending
Modal-->>Transport : 202 {status : pending}
else Complete
Modal->>Orchestrator : run_list(items)
Orchestrator->>Worker : process_batch(chunk 1)
Worker->>R2 : PUT RGBA foreground (CORS headers)
Worker->>R2 : PUT depth map
Worker->>Worker : compute_edge_jump(depth_rgba, is_cutout)
Worker-->>Orchestrator : results with edgeJump
Orchestrator->>Worker : process_batch(chunk 2)
Worker-->>Orchestrator : results
Orchestrator-->>Modal : aggregated results
Modal-->>Transport : 200 {results, stats}
end
end
else Local Backend (Development)
Driver->>Transport : localRunnerTransport(items)
Transport->>Local : Spawn subprocess (MPS/CPU)
Local-->>Transport : Process items sequentially
Transport-->>Driver : {results, stats}
end
Driver->>DB : Update card_images with results
Driver-->>Moderation : Processing complete
Note over Frontend : Uses precomputed edgeJump for artifact prediction
Frontend->>Frontend : computeEdgeJump() mirrors backend
Note over ColorExtractor : Secure color extraction with CORS handling
ColorExtractor->>ColorExtractor : loadImage with crossOrigin="Anonymous"
ColorExtractor->>ColorExtractor : extractColors with error handling
ColorExtractor-->>BG : color palette or empty array
BG->>BG : Render dynamic background with colors
```

**Diagram sources**
- [imageUpload.ts:18-108](file://src/lib/imageUpload.ts#L18-L108)
- [upload route.ts:5-36](file://src/app/api/upload/route.ts#L5-L36)
- [check-list moderation route.ts:153-171](file://src/app/api/moderation/check-list/route.ts#L153-L171)
- [cardImagePipeline.ts:270-274](file://src/lib/cardImagePipeline.ts#L270-L274)
- [cardImagePipeline.ts:195-256](file://src/lib/cardImagePipeline.ts#L195-L256)
- [local_runner.py:508-551](file://scripts/image-pipeline/local_runner.py#L508-L551)
- [modal_app.py:648-683](file://scripts/image-pipeline/modal/modal_app.py#L648-L683)
- [modal_app.py:543-623](file://scripts/image-pipeline/modal/modal_app.py#L543-L623)
- [modal_app.py:710-737](file://scripts/image-pipeline/modal/modal_app.py#L710-L737)
- [modal_app.py:426-446](file://scripts/image-pipeline/modal/modal_app.py#L426-L446)
- [parallaxCore.ts:214-281](file://src/components/parallax/parallaxCore.ts#L214-L281)
- [ParallaxCanvas.tsx:176-204](file://src/components/parallax/ParallaxCanvas.tsx#L176-L204)
- [colorUtils.ts:1-36](file://src/lib/colorUtils.ts#L1-L36)
- [DynamicBackground.tsx:1-122](file://src/components/DynamicBackground.tsx#L1-L122)

## Detailed Component Analysis

### Enhanced TypeScript Transport Abstraction (src/lib/cardImagePipeline.ts)
Responsibilities:
- **Pluggable Compute Backend**: Abstracted transport interface allowing seamless switching between Modal HTTP endpoints and local subprocess execution
- **Default Modal Implementation**: Built-in `modalHttpTransport` function implementing async job + polling pattern with sophisticated error handling
- **Database Orchestration**: Manages card processing state transitions (processing → ready/failed) with idempotent operations
- **Batch Splitting**: Automatically splits large lists into MAX_BATCH=100 chunks for optimal GPU utilization
- **Cost-Safety Integration**: Respects Modal's per-batch watchdog budgets and handles truncated results gracefully
- **Presigned URL Generation**: Creates short-lived R2 upload URLs for both Modal and local runners to write processed images without holding credentials
- **Result Persistence**: Updates database with processing outcomes, including kind classification, dimensions, and computed statistics
- **Error Recovery**: Implements robust error handling with fallback states and retry mechanisms for transient failures

Integration note:
- Called automatically by moderation route after successful list verification
- Supports both live processing and backfill scenarios through the same interface
- **Updated** Now sends entire lists instead of MAX_BATCH sub-batches, improving efficiency and reducing overhead

```mermaid
flowchart TD
Input["ProcessCards Input"] --> CheckTransport{"Custom Transport?"}
CheckTransport --> |Yes| CustomTransport["Use Provided Transport"]
CheckTransport --> |No| DefaultTransport["Use modalHttpTransport"]
CustomTransport --> Execute["Execute Transport(items)"]
DefaultTransport --> ModalHTTP["POST /accept → GET /result/{call_id}"]
ModalHTTP --> Execute
Execute --> ParseResults["Parse Results"]
ParseResults --> Persist["Persist to Database"]
Persist --> Output["Return Results"]
```

**Diagram sources**
- [cardImagePipeline.ts:270-274](file://src/lib/cardImagePipeline.ts#L270-L274)
- [cardImagePipeline.ts:195-256](file://src/lib/cardImagePipeline.ts#L195-L256)
- [cardImagePipeline.ts:403-429](file://src/lib/cardImagePipeline.ts#L403-L429)

**Section sources**
- [cardImagePipeline.ts:1-489](file://src/lib/cardImagePipeline.ts#L1-L489)

### Comprehensive Local Runner (scripts/image-pipeline/local_runner.py)
Responsibilities:
- **Standalone Execution**: Provides identical processing logic to Modal backend but runs locally on macOS using Metal Performance Shaders (MPS) or CPU fallback
- **Byte-for-Byte Compatibility**: Mirrors `modal_app.py::process_item` EXACTLY ensuring identical outputs across both backends
- **Model Management**: Loads Lucida (BiRefNet) and Depth-Anything-3 models once per process with Hugging Face cache integration
- **Device Detection**: Automatic selection of MPS device on Apple Silicon with CPU fallback for non-Mac environments
- **Sequential Processing**: Processes items sequentially within a single process, mirroring warm Modal container behavior
- **Standardized I/O**: Uses stdin/stdout JSON protocol compatible with TypeScript transport layer
- **Progress Logging**: Outputs detailed progress information to stderr while keeping stdout clean for JSON parsing

Key implementation highlights:
- **MPS Acceleration**: Leverages Metal Performance Shaders for GPU acceleration on macOS without requiring external dependencies
- **DA3 Source Management**: Clones Depth-Anything-3 repository to `.cache` directory with xformers shimming for macOS compatibility
- **Identical Processing Logic**: Maintains exact mathematical equivalence with Modal backend for consistent results
- **Robust Error Handling**: Individual item failures don't break the entire batch, matching Modal behavior
- **Enhanced Network Resilience**: Implements bounded retries with exponential backoff for transient network errors, matching Modal backend behavior
- **Model Caching**: Uses Hugging Face cache for efficient model loading across multiple runs
- **Advanced Artifact Prediction**: Includes `compute_edge_jump()` function for silhouette depth discontinuity calculation with identical logic to Modal backend

```mermaid
flowchart TD
Start(["Process Items"]) --> DetectDevice["Detect MPS/CPU Device"]
DetectDevice --> LoadModels["Load Lucida + DA3 Models"]
LoadModels --> ProcessLoop{"Process Each Item"}
ProcessLoop --> Classify["Classify Image"]
Classify --> Branch{"Classification Type"}
Branch --> |Transparent| TransparentPath["Use Original + Depth"]
Branch --> |Solid BG| SolidBGPath["Lucida Matting + Trim"]
Branch --> |Opaque| OpaquePath["Depth Only"]
TransparentPath --> GenerateDepth["Generate Depth Map"]
SolidBGPath --> GenerateDepth
OpaquePath --> GenerateDepth
GenerateDepth --> ComputeStats["Compute Color/Depth Stats"]
ComputeStats --> ComputeEdgeJump["compute_edge_jump(depth_rgba, is_cutout)"]
ComputeEdgeJump --> UploadFiles["Upload to Presigned URLs"]
UploadFiles --> NextItem["Next Item"]
NextItem --> ProcessLoop
ProcessLoop --> |Complete| EmitResults["Emit JSON Results"]
EmitResults --> End(["Complete"])
```

**Diagram sources**
- [local_runner.py:85-89](file://scripts/image-pipeline/local_runner.py#L85-L89)
- [local_runner.py:395-468](file://scripts/image-pipeline/local_runner.py#L395-L468)
- [local_runner.py:508-551](file://scripts/image-pipeline/local_runner.py#L508-L551)
- [local_runner.py:368-388](file://scripts/image-pipeline/local_runner.py#L368-L388)

**Section sources**
- [local_runner.py:1-640](file://scripts/image-pipeline/local_runner.py#L1-L640)

### Modal Async Backend (scripts/image-pipeline/modal/modal_app.py)
Responsibilities:
- **Async Job Architecture**: Separate CPU web front (`@modal.asgi_app()`) and GPU worker functions for optimal resource utilization
- **Transport Layer**: Fast `/accept` endpoint that spawns GPU workers and returns call_ids, plus `/result/{call_id}` polling endpoint
- **Production GPU Processing**: Runs on NVIDIA L4 GPUs via Modal serverless infrastructure with comprehensive cost-safety watchdogs
- **Enhanced Cost Control**: Per-batch budget calculation with automatic container termination to prevent runaway costs
- **OpenCV Integration Fix**: Real `opencv-python-headless` installation instead of mocking to resolve `__array_interface__` errors
- **Model Management**: Loads Lucida (BiRefNet) and Depth-Anything-3 models once per container with persistent volume caching
- **Output Generation**: Creates RGBA depth maps with integrated subject masks and computes color/depth statistics matching frontend expectations

Key implementation highlights:
- **Async Job Pattern**: Eliminates 150s HTTP timeout constraints by separating job submission from result retrieval
- **Cost-Safety Watchdogs**: Automatic container termination when batches exceed calculated budgets
- **Production-Grade Reliability**: Handles cold starts with retry logic, implements graceful degradation for individual card failures
- **Optimized Model Loading**: Uses persistent volumes to cache multi-GB model weights across container restarts
- **Identical Processing Logic**: Mirrors local pipeline behavior exactly for consistent results across environments
- **Enhanced Network Resilience**: Implements bounded retries with exponential backoff for transient network errors
- **CPU Orchestrator**: New `run_list` function manages chunking and depth-1 pipelining to eliminate GPU cold starts
- **CORS-Optimized Foreground Uploads**: Enhanced RGBA foreground image uploads for scene and transparent card types with proper CORS headers, ensuring consistent WebGL texture loading behavior across all card types
- **Advanced Artifact Prediction**: Sophisticated `compute_edge_jump()` function calculates silhouette depth discontinuity metrics using different algorithms for cutout cards (edge ring analysis) vs scene cards (gradient-based analysis)

```mermaid
flowchart TD
Start(["POST /accept"]) --> Spawn["Spawn run_list (CPU)"]
Spawn --> ReturnID["Return call_id"]
ReturnID --> PollLoop["Poll /result/{call_id}"]
PollLoop --> CheckStatus{"Status?"}
CheckStatus --> |pending| Wait["Wait 5s"]
CheckStatus --> |error| HandleError["Handle Error"]
CheckStatus --> |done| ReturnResults["Return Results"]
Wait --> PollLoop
HandleError --> PollLoop
ReturnResults --> End(["Complete"])
```

**Diagram sources**
- [modal_app.py:648-683](file://scripts/image-pipeline/modal/modal_app.py#L648-L683)
- [modal_app.py:543-623](file://scripts/image-pipeline/modal/modal_app.py#L543-L623)
- [modal_app.py:710-737](file://scripts/image-pipeline/modal/modal_app.py#L710-L737)
- [modal_app.py:426-446](file://scripts/image-pipeline/modal/modal_app.py#L426-L446)

**Section sources**
- [modal_app.py:1-874](file://scripts/image-pipeline/modal/modal_app.py#L1-L874)

### Advanced Artifact Prediction System
The enhanced artifact prediction system provides sophisticated silhouette depth discontinuity calculation for improved visual quality assessment:

**Silhouette Depth Discontinuity Calculation**:
- **Cutout Cards**: Uses edge ring analysis with Chebyshev distance dilation to measure depth values at subject boundaries
- **Scene Cards**: Employs forward-difference gradient analysis to detect strongest depth discontinuities
- **RGBA Depth Processing**: Processes RGBA depth images with proper alpha channel utilization for accurate masking
- **Percentile-Based Metrics**: Uses p90 for cutouts and p99.5 for scenes to capture significant discontinuities while filtering noise

**Implementation Details**:
- **Edge Ring Detection**: For cutout cards, dilates the background mask twice using separable 3-tap max operations to identify boundary regions
- **Gradient Analysis**: For scene cards, computes horizontal and vertical gradients then takes maximum values for comprehensive discontinuity detection
- **Alpha Channel Utilization**: Properly handles RGBA depth images by extracting depth from red channel and using alpha for masking
- **Frontend Mirroring**: TypeScript implementation in parallaxCore.ts mirrors backend calculations exactly for consistent artifact prediction

```mermaid
flowchart TD
DepthRGBA["RGBA Depth Image"] --> ExtractDepth["Extract Depth (Red Channel)"]
DepthRGBA --> CreateMask["Create Alpha Mask (>127)"]
CreateMask --> CheckType{"Card Type?"}
CheckType --> |Cutout| EdgeRing["Edge Ring Detection"]
CheckType --> |Scene| GradientAnalysis["Gradient Analysis"]
EdgeRing --> DilateMask["Dilate Background Mask Twice"]
DilateMask --> FindRing["Find Ring = Mask & Dilated"]
FindRing --> ComputeP90["Compute p90 of Depth Values"]
GradientAnalysis --> ComputeGradients["Compute Horizontal/Vertical Gradients"]
ComputeGradients --> MaxGradient["Take Maximum Gradient"]
MaxGradient --> ComputeP995["Compute p99.5 of Gradients"]
ComputeP90 --> EdgeJump["Edge Jump Metric"]
ComputeP995 --> EdgeJump
EdgeJump --> Artifacts["Artifact Prediction"]
```

**Diagram sources**
- [modal_app.py:426-446](file://scripts/image-pipeline/modal/modal_app.py#L426-L446)
- [local_runner.py:368-388](file://scripts/image-pipeline/local_runner.py#L368-L388)
- [parallaxCore.ts:214-281](file://src/components/parallax/parallaxCore.ts#L214-L281)

**Section sources**
- [modal_app.py:426-446](file://scripts/image-pipeline/modal/modal_app.py#L426-L446)
- [local_runner.py:368-388](file://scripts/image-pipeline/local_runner.py#L368-L388)
- [parallaxCore.ts:214-281](file://src/components/parallax/parallaxCore.ts#L214-L281)

### Secure Color Extraction System (src/lib/colorUtils.ts)
**Critical Security Enhancement**: The color extraction system now implements proper CORS handling to prevent canvas tainting and SecurityError issues when working with the ColorThief library.

**Key Security Improvements**:
- **Proper CORS Configuration**: Sets `img.crossOrigin = "Anonymous"` before loading images to ensure CORS-compliant canvas operations
- **Comprehensive Error Handling**: Failed CORS loads now properly reject and return empty arrays while logging warnings for debugging
- **Security Error Prevention**: Prevents "The operation is insecure" SecurityError from getImageData operations inside ColorThief
- **Graceful Degradation**: When CORS fails, the system returns empty color arrays instead of crashing the application

**Implementation Details**:
- **Secure Image Loading**: The `loadImage` function creates HTMLImageElement with proper CORS headers before setting the source
- **Robust Error Handling**: Try-catch blocks around ColorThief operations ensure failures are caught and handled gracefully
- **Warning Logging**: Console warnings provide debugging information when color extraction fails due to CORS issues
- **Empty Array Fallback**: Returns empty arrays on any failure, allowing the application to continue functioning without color data

```mermaid
flowchart TD
Start(["extractColors(imageUrl)"]) --> CheckURL{"Valid URL?"}
CheckURL --> |No| ReturnEmpty["Return []"]
CheckURL --> |Yes| LoadImage["Load Image with crossOrigin='Anonymous'"]
LoadImage --> TryColorThief["Try ColorThiff.getPalette()"]
TryColorThief --> Success{"Success?"}
Success --> |Yes| ProcessPalette["Process RGB to Hex Colors"]
Success --> |No| LogWarning["Log Warning + Return []"]
ProcessPalette --> ReturnColors["Return Color Array"]
LogWarning --> ReturnEmpty
ReturnEmpty --> End(["Complete"])
ReturnColors --> End
```

**Diagram sources**
- [colorUtils.ts:3-13](file://src/lib/colorUtils.ts#L3-L13)
- [colorUtils.ts:15-35](file://src/lib/colorUtils.ts#L15-L35)

**Section sources**
- [colorUtils.ts:1-36](file://src/lib/colorUtils.ts#L1-L36)

### Dynamic Background Visualization (src/components/DynamicBackground.tsx)
**Enhanced Color Visualization**: The DynamicBackground component renders extracted color palettes as animated gradient backgrounds for enhanced user experience.

**Key Features**:
- **Adaptive Rendering**: Dynamically adjusts gradient composition based on available color count (1-3 colors)
- **Animated Mesh**: Uses CSS animations to create drifting mesh effect with multiple layered gradients
- **Opacity Control**: Implements sophisticated opacity control with primary and secondary opacity levels
- **Responsive Design**: Adapts to different screen sizes and maintains visual consistency across devices

**Visual Effects**:
- **Multi-layered Gradients**: Creates complex visual effects using multiple radial gradients with varying positions and sizes
- **Smooth Animations**: CSS-driven animations provide smooth, performant motion effects
- **Blur Integration**: Optional blur filter enhances the atmospheric quality of the background

```mermaid
flowchart TD
Colors["Color Palette"] --> CountCheck{"Color Count?"}
CountCheck --> |1| SingleColor["Use single color for all layers"]
CountCheck --> |2| TwoColors["Alternate between two colors"]
CountCheck --> |3| ThreeColors["Use all three colors"]
SingleColor --> BuildGradients["Build Multi-layered Gradients"]
TwoColors --> BuildGradients
ThreeColors --> BuildGradients
BuildGradients --> ApplyAnimation["Apply CSS Animations"]
ApplyAnimation --> Render["Render Animated Background"]
```

**Diagram sources**
- [DynamicBackground.tsx:36-72](file://src/components/DynamicBackground.tsx#L36-L72)

**Section sources**
- [DynamicBackground.tsx:1-122](file://src/components/DynamicBackground.tsx#L1-L122)

### Enhanced Manifest Generation (scripts/image-pipeline/pipeline.py)
The legacy local pipeline includes sophisticated manifest generation that creates a comprehensive index of all processed cards across multiple lists:

**Card Kind Classification System**:
- Maps processing decisions to visual card types for hologram-style rendering:
  - `copy-as-is` → `transparent`: Already transparent images with meaningful alpha
  - `matting+depth` → `cutout`: Images requiring background removal and depth estimation
  - `depth-only` → `scene`: Real backgrounds with full-scene depth mapping
- Aggregates metadata including file paths, depth map availability, and rendering hints
- Generates timestamped manifests with total card counts for visualizer integration

**Manifest Structure**:
- Card entries include name, list association, foreground and depth file paths
- Kind classification enables different rendering strategies in the visualizer
- Automatic discovery of all processed lists under the output directory

```mermaid
flowchart TD
Report["Per-list report.json"] --> ReadDecisions["Read per-image decisions"]
ReadDecisions --> MapKind["Map decisions to card kinds"]
MapKind --> BuildCards["Build card entries with metadata"]
BuildCards --> Aggregate["Aggregate across all lists"]
Aggregate --> WriteManifest["Write manifest.json"]
WriteManifest --> Visualizer["Parallax Visualizer Integration"]
```

**Diagram sources**
- [pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)

**Section sources**
- [pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)

### Client-Side Image Processing (src/lib/imageProcessing.ts)
Responsibilities:
- Detect animated images (GIF, APNG, WebP) and transparency using binary analysis
- Crop to variants (square/portrait/default), resize, and compress while preserving quality
- Preserve format for animated images; use PNG for transparency; otherwise WebP
- Iteratively reduce dimensions or quality to meet size constraints

```mermaid
flowchart TD
In(["Input File"]) --> Analyze["Analyze: animated? transparent?"]
Analyze --> Special{"Special?"}
Special --> |Animated| Preserve["Preserve original format"]
Special --> |Transparent| PNG["Output PNG"]
Special --> |Normal| WebP["Output WebP"]
Preserve --> Resize["Resize/Crop"]
PNG --> Resize
WebP --> Resize
Resize --> Compress{"Size OK?"}
Compress --> |No| Reduce["Reduce quality/dimensions"]
Reduce --> Compress
Compress --> |Yes| Out(["Optimized File"])
```

**Diagram sources**
- [imageProcessing.ts:34-96](file://src/lib/imageProcessing.ts#L34-L96)
- [imageProcessing.ts:153-316](file://src/lib/imageProcessing.ts#L153-L316)

**Section sources**
- [imageProcessing.ts:1-334](file://src/lib/imageProcessing.ts#L1-L334)

### Upload Flow (src/lib/imageUpload.ts + src/app/api/upload/route.ts)
Responsibilities:
- Validate file type and analyze for animation/transparency
- Determine size limits and output format based on analysis
- Optimize image and request a presigned upload URL from the server
- Upload directly to object storage and return public URL

```mermaid
sequenceDiagram
participant UI as "ImageUpload component"
participant Lib as "imageUpload.ts"
participant API as "/api/upload"
participant Store as "Object Storage"
UI->>Lib : processAndUploadImage(file, options)
Lib->>Lib : analyzeImage()
Lib->>Lib : optimizeImageFile()
Lib->>API : POST { filename, contentType }
API-->>Lib : { uploadUrl, publicUrl }
Lib->>Store : PUT file (presigned)
Store-->>Lib : ok
Lib-->>UI : { url, filename }
```

**Diagram sources**
- [imageUpload.ts:18-108](file://src/lib/imageUpload.ts#L18-L108)
- [upload route.ts:5-36](file://src/app/api/upload/route.ts#L5-L36)

**Section sources**
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [upload route.ts:1-36](file://src/app/api/upload/route.ts#L1-L36)

### Moderation Integration Point (src/app/api/moderation/check-list/route.ts)
Responsibilities:
- Verify list ownership and set state to under_verification
- Check list metadata (name/thumbnail) and card content using AI moderation
- Update verified fields and handle deletions/logging for inappropriate content
- Finalize list status based on checks
- **Automatic Processing Trigger**: After successful verification, automatically triggers Modal-based parallax processing in background

Future integration:
- Seamless integration with Modal pipeline for production-grade GPU processing
- Background processing ensures immediate user experience while heavy computation happens asynchronously

**Section sources**
- [check-list moderation route.ts:11-165](file://src/app/api/moderation/check-list/route.ts#L11-L165)
- [check-list moderation route.ts:153-171](file://src/app/api/moderation/check-list/route.ts#L153-L171)

### CORS-Optimized WebGL Texture Loading (src/components/parallax/parallaxCore.ts)
Responsibilities:
- **Cross-Origin Resource Sharing**: Configures images with `crossOrigin = "anonymous"` for CORS-compliant WebGL texture creation
- **Graceful Fallback**: Handles CORS failures by falling back to flat `<img>` elements instead of throwing SecurityError
- **Browser Compatibility**: Ensures WebGL textures can be created without tainting the context when hosts omit Access-Control-Allow-Origin headers
- **Advanced Artifact Prediction**: Implements `computeEdgeJump()` function that mirrors backend calculations exactly for consistent artifact prediction

Key implementation highlights:
- **CORS-Aware Loading**: Sets `img.crossOrigin = "anonymous"` before loading images to enable WebGL texture usage
- **Security Error Prevention**: Prevents "The operation is insecure" SecurityError from texSubImage2D inside renderer.render()
- **Clean Failure Mode**: Falls back to standard image display when CORS headers are missing from Cloudflare r2.dev public buckets
- **Artifact Prediction Integration**: Uses precomputed edgeJump values from pipeline when available, falls back to pixel-based calculation for development scenarios

```mermaid
flowchart TD
LoadImage["Load Image"] --> SetCORS["Set crossOrigin = 'anonymous'"]
SetCORS --> TryWebGL["Try WebGL Texture Creation"]
TryWebGL --> Success{"Success?"}
Success --> |Yes| UseTexture["Use WebGL Texture"]
Success --> |No| Fallback["Fallback to <img>"]
UseTexture --> ComputeEdgeJump["Compute Edge Jump for Artifact Prediction"]
Fallback --> Render["Render with Parallax"]
ComputeEdgeJump --> Render
```

**Diagram sources**
- [parallaxCore.ts:154-167](file://src/components/parallax/parallaxCore.ts#L154-L167)
- [parallaxCore.ts:214-281](file://src/components/parallax/parallaxCore.ts#L214-L281)

**Section sources**
- [parallaxCore.ts:154-167](file://src/components/parallax/parallaxCore.ts#L154-L167)
- [parallaxCore.ts:214-281](file://src/components/parallax/parallaxCore.ts#L214-L281)

### Parallax Canvas Integration (src/components/parallax/ParallaxCanvas.tsx)
Responsibilities:
- **Artifact Prediction Integration**: Uses precomputed edgeJump values from pipeline for efficient artifact prediction
- **Fallback Processing**: Falls back to pixel-based edge jump calculation when precomputed values are unavailable
- **Three.js Scene Management**: Manages Three.js scene lifecycle, camera controls, and rendering pipeline
- **Real-time Parameter Updates**: Handles motion parameters, color algorithms, and depth inversion in real-time

Key implementation highlights:
- **Precomputed Value Usage**: Prefers pipeline-stored edgeJump values for production performance
- **Dynamic Calculation**: Computes edge jump on-the-fly for development scenarios or missing data
- **Efficient Rendering**: Minimizes getImageData calls by using precomputed statistics when available
- **Error Handling**: Gracefully handles WebGL context loss and tainted image scenarios

**Section sources**
- [ParallaxCanvas.tsx:176-204](file://src/components/parallax/ParallaxCanvas.tsx#L176-L204)

## Dependency Analysis
- **Modal Backend Dependencies**:
  - PyTorch, torchvision, transformers, PIL, numpy for GPU-accelerated image processing
  - Hugging Face models (Lucida, Depth Anything) cached on persistent volumes
  - FastAPI, uvicorn for web serving with modal deployment
  - **Real OpenCV**: `opencv-python-headless` installed as final layer to resolve DA3 integration issues
  - Cost-safety watchdogs and resource management for serverless operation
- **Local Runner Dependencies**:
  - PyTorch with MPS support for macOS GPU acceleration
  - Same Hugging Face models as Modal backend for identical processing
  - Standard library urllib for HTTP operations (no external HTTP libraries)
  - Git for cloning Depth-Anything-3 sources during first run
- **TypeScript Driver Dependencies**: Drizzle ORM for database operations, Node fetch for HTTP communication with AbortSignal support
- **Client Components**: Browser APIs (Canvas, createImageBitmap) for client-side optimization
- **Legacy Pipeline**: Local Python dependencies for development and reference implementations
- **R2 Storage Integration**: AWS4Fetch for presigned URL generation and direct R2 bucket access
- **Data Backfill Scripts**: Node.js scripts for historical data correction and foreground image regeneration
- **ColorThief Library**: External dependency for color palette extraction with proper CORS handling requirements

**Updated** The enhanced transport abstraction eliminates tight coupling to specific compute backends while maintaining identical processing logic across Modal serverless GPU infrastructure and local macOS execution environments. Recent improvements include enhanced network resilience, optimized GPU utilization through CPU orchestrator functions, CORS-optimized RGBA foreground image uploads for consistent WebGL texture loading, sophisticated artifact prediction system with `compute_edge_jump()` function for improved visual quality assessment, and critical security fixes for ColorThief CORS handling to prevent canvas tainting and SecurityError issues.

**Diagram sources**
- [imageProcessing.ts:1-334](file://src/lib/imageProcessing.ts#L1-L334)
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [upload route.ts:1-36](file://src/app/api/upload/route.ts#L1-L36)
- [cardImagePipeline.ts:1-489](file://src/lib/cardImagePipeline.ts#L1-L489)
- [modal_app.py:1-874](file://scripts/image-pipeline/modal/modal_app.py#L1-L874)
- [local_runner.py:1-640](file://scripts/image-pipeline/local_runner.py#L1-L640)
- [check-list moderation route.ts:1-225](file://src/app/api/moderation/check-list/route.ts#L1-L225)
- [r2.ts:1-194](file://src/lib/r2.ts#L1-L194)
- [package.json:10-14](file://package.json#L10-L14)
- [parallaxCore.ts:214-281](file://src/components/parallax/parallaxCore.ts#L214-L281)
- [colorUtils.ts:1-36](file://src/lib/colorUtils.ts#L1-L36)
- [DynamicBackground.tsx:1-122](file://src/components/DynamicBackground.tsx#L1-L122)

**Section sources**
- [modal_app.py:1-874](file://scripts/image-pipeline/modal/modal_app.py#L1-L874)
- [local_runner.py:1-640](file://scripts/image-pipeline/local_runner.py#L1-L640)
- [cardImagePipeline.ts:1-489](file://src/lib/cardImagePipeline.ts#L1-L489)
- [imageProcessing.ts:1-334](file://src/lib/imageProcessing.ts#L1-L334)
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [upload route.ts:1-36](file://src/app/api/upload/route.ts#L1-L36)
- [check-list moderation route.ts:1-225](file://src/app/api/moderation/check-list/route.ts#L1-L225)
- [r2.ts:1-194](file://src/lib/r2.ts#L1-L194)
- [package.json:10-14](file://package.json#L10-L14)
- [parallaxCore.ts:214-281](file://src/components/parallax/parallaxCore.ts#L214-L281)
- [colorUtils.ts:1-36](file://src/lib/colorUtils.ts#L1-L36)
- [DynamicBackground.tsx:1-122](file://src/components/DynamicBackground.tsx#L1-L122)

## Performance Considerations
- **GPU Acceleration**: Modal L4 GPUs provide significant performance improvements over CPU processing; local MPS provides native macOS GPU acceleration
- **Cold Start Optimization**: Persistent model caching reduces startup time from minutes to seconds on both Modal and local environments
- **Async Job Pattern**: Eliminates 150s HTTP timeout constraints through separate job submission and polling for Modal backend
- **Batch Processing**: Single GPU container processes entire batches efficiently, minimizing warm-up overhead
- **Memory Management**: Careful memory allocation and deallocation prevents GPU memory leaks
- **Cost Control**: Budget watchdogs and timeout limits prevent runaway processing costs
- **Scalability**: Serverless architecture automatically scales based on demand
- **Client Optimization**: Browser-based preprocessing reduces server load and improves user experience
- **Database Efficiency**: Batch operations and efficient queries minimize database overhead
- **Network Optimization**: Presigned URLs eliminate credential passing and enable direct uploads
- **Polling Cadence**: 5-second poll interval keeps CPU web front warm while avoiding excessive network traffic
- **Local Development Speed**: MPS acceleration provides near-native performance for development workflows
- **Enhanced Network Resilience**: Bounded retries with exponential backoff improve reliability for transient network errors
- **GPU Optimization**: CPU orchestrator eliminates expensive cold starts through depth-1 pipelining
- **Efficient Chunking**: SERVER_CHUNK=100 optimization balances throughput and resource utilization
- **CORS Optimization**: Proper CORS headers for RGBA foreground images eliminate WebGL texture loading failures and security errors
- **WebGL Performance**: Cross-origin image loading with anonymous mode enables efficient WebGL texture creation without context tainting
- **Artifact Prediction Performance**: Precomputed edgeJump values eliminate expensive pixel-based calculations in production, falling back to real-time calculation only when needed
- **Color Extraction Performance**: Efficient color palette extraction with proper error handling prevents blocking operations and provides graceful degradation

**Updated** Recent enhancements significantly improve performance through enhanced network resilience, GPU optimization with CPU orchestrator functions, improved watchdog timing systems, CORS-optimized RGBA foreground image uploads that eliminate WebGL texture loading failures across all card types, sophisticated artifact prediction system that provides efficient visual quality assessment without compromising rendering performance, and secure color extraction that prevents canvas tainting while maintaining application stability.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- **Modal Configuration**: Ensure CARD_IMAGE_MODAL_URL and CARD_IMAGE_MODAL_SECRET are properly configured in environment variables
- **Local Runner Setup**: Verify Python environment has torch with MPS support; check `torch.backends.mps.is_available()` returns true on macOS
- **Transport Selection**: Use `ProcessCardsOptions.transport` to switch between Modal and local execution; default is Modal HTTP
- **Async Job Issues**: Monitor Modal logs for job acceptance and polling responses; check call_id validity
- **Polling Problems**: Verify 202/200 response codes from `/result/{call_id}` endpoints; check poll interval timing
- **Cost Watchdog Triggers**: Investigate batches exceeding budget calculations; check for slow images or model loading issues
- **OpenCV Integration**: Ensure real `opencv-python-headless` is installed; verify DA3 InputProcessor can access cv2.resize
- **Container Cycling**: Monitor `modal container list` to ensure single container usage; stop runaway apps immediately
- **GPU Resource Limits**: Monitor Modal logs for GPU memory issues or timeout errors
- **Database Connection**: Verify Neon database connectivity and proper schema migration
- **R2 Upload Failures**: Check presigned URL expiration and S3 bucket permissions
- **Model Loading Errors**: Ensure Hugging Face models are properly cached on persistent volumes
- **Processing Failures**: Individual card failures don't break the entire batch; check database status for failed cards
- **Legacy Pipeline Issues**: For development, ensure Python venv is set up correctly if using local pipeline
- **Performance Issues**: Monitor Modal container logs for processing bottlenecks or resource constraints
- **Local Runner Issues**: Check stderr output for detailed progress logs; verify subprocess communication works correctly
- **MPS Compatibility**: Ensure PyTorch version supports MPS; fall back to CPU if MPS unavailable
- **Network Retry Issues**: Check for excessive retry attempts indicating persistent network problems
- **Chunk Processing**: Monitor run_list logs for chunk processing status and GPU utilization
- **Watchdog Timing**: Verify per-call timing is working correctly and not causing false truncation
- **CORS Issues**: Verify RGBA foreground images have proper CORS headers for WebGL texture loading; check browser console for SecurityError messages
- **WebGL Texture Loading**: Ensure images are loaded with crossOrigin="anonymous" to prevent context tainting and security errors
- **Data Backfill**: Use package.json scripts (data:backfill-card-images, data:foreground-backfill) for historical data correction
- **Artifact Prediction Issues**: Check edgeJump values in database; verify compute_edge_jump() function is being called correctly for both cutout and scene cards
- **Edge Ring Detection Problems**: Verify alpha channel processing in RGBA depth images; check mask threshold values (>127)
- **Gradient Analysis Issues**: Ensure proper gradient computation for scene cards; verify percentile calculations (p99.5)
- **Frontend Integration**: Confirm parallaxCore.ts computeEdgeJump() mirrors backend calculations exactly; check precomputed value usage
- **Color Extraction CORS Issues**: Verify images are loaded with crossOrigin="Anonymous" to prevent canvas tainting; check browser console for SecurityError messages
- **ColorThief Library Errors**: Ensure ColorThief library is properly imported and CORS headers are present on image servers
- **Dynamic Background Rendering**: Check that color arrays are properly formatted and passed to DynamicBackground component
- **Canvas Tainting Prevention**: Verify that all external images have proper CORS configuration to prevent canvas tainting

**Updated** Added troubleshooting guidance for new features including network retry mechanisms, CPU orchestrator functionality, enhanced watchdog timing systems, CORS-related WebGL texture loading issues, artifact prediction system with edge discontinuity metrics, and critical ColorThief CORS handling issues that prevent canvas tainting and SecurityError problems.

**Section sources**
- [cardImagePipeline.ts:270-274](file://src/lib/cardImagePipeline.ts#L270-L274)
- [cardImagePipeline.ts:195-256](file://src/lib/cardImagePipeline.ts#L195-L256)
- [local_runner.py:85-89](file://scripts/image-pipeline/local_runner.py#L85-L89)
- [local_runner.py:508-551](file://scripts/image-pipeline/local_runner.py#L508-L551)
- [modal_app.py:556-580](file://scripts/image-pipeline/modal/modal_app.py#L556-L580)
- [modal_app.py:648-683](file://scripts/image-pipeline/modal/modal_app.py#L648-L683)
- [check-list moderation route.ts:153-171](file://src/app/api/moderation/check-list/route.ts#L153-L171)
- [parallaxCore.ts:154-167](file://src/components/parallax/parallaxCore.ts#L154-L167)
- [parallaxCore.ts:214-281](file://src/components/parallax/parallaxCore.ts#L214-L281)
- [modal_app.py:426-446](file://scripts/image-pipeline/modal/modal_app.py#L426-L446)
- [local_runner.py:368-388](file://scripts/image-pipeline/local_runner.py#L368-L388)
- [package.json:10-14](file://package.json#L10-L14)
- [colorUtils.ts:1-36](file://src/lib/colorUtils.ts#L1-L36)
- [DynamicBackground.tsx:1-122](file://src/components/DynamicBackground.tsx#L1-L122)

## Conclusion
The parallax image processing pipeline has undergone a **transformative architectural evolution** from a synchronous web endpoint model to a production-grade async job + polling system running on Modal serverless GPU infrastructure, now enhanced with comprehensive local execution capabilities and advanced artifact prediction. This modernization delivers significant benefits including:

**Dual Backend Architecture**: The system now supports both production Modal serverless GPU processing and local macOS execution using Metal Performance Shaders (MPS), providing optimal performance for both deployment and development environments.

**Pluggable Transport Abstraction**: The TypeScript driver implements a clean abstraction layer that seamlessly switches between Modal HTTP endpoints and local subprocess execution while maintaining identical outputs and behavior.

**Enhanced Cost Control**: Comprehensive watchdog systems calculate per-batch budgets and automatically terminate runaway containers, preventing the $24.52 billing runaways experienced with previous synchronous approaches.

**Improved Reliability**: The polling mechanism with AbortSignal timeouts provides resilient communication that survives network interruptions and web front restarts without losing job state.

**Production-Grade Performance**: Modal's serverless GPU infrastructure automatically scales to handle varying workloads while maintaining cost efficiency through intelligent resource management and timeout controls.

**Seamless Integration**: The TypeScript driver provides a clean interface between the Next.js application and compute backends, handling database state management, presigned URL generation, and result persistence with sophisticated error recovery.

**Maintained Compatibility**: The legacy local pipeline remains available for development and testing, ensuring identical processing results across environments while providing a clear upgrade path.

**Local Development Excellence**: The new local runner provides near-native performance on macOS using MPS acceleration, enabling rapid iteration and testing without cloud dependencies while producing byte-for-byte identical results to the production Modal backend.

**Enhanced Network Resilience**: Recent improvements include bounded retries with exponential backoff for transient network errors, significantly improving reliability for large-scale processing operations.

**GPU Optimization**: The new CPU orchestrator function eliminates expensive GPU cold starts through depth-1 pipelining, dramatically improving performance for large lists while maintaining cost efficiency.

**Improved Watchdog Timing**: Enhanced watchdog systems now use per-call timing rather than container-start timing, preventing false truncation of warm batches while maintaining effective runaway protection.

**CORS-Optimized WebGL Loading**: Enhanced RGBA foreground image uploads with proper CORS headers ensure consistent WebGL texture loading behavior across all card types, eliminating security errors and fallback scenarios that previously affected scene and transparent cards.

**Advanced Artifact Prediction**: The sophisticated `compute_edge_jump()` function provides silhouette depth discontinuity metrics for improved visual quality assessment, using different algorithms for cutout cards (edge ring analysis) vs scene cards (gradient-based analysis).

**Secure Color Extraction**: Critical security fixes for ColorThief library CORS handling prevent canvas tainting and SecurityError issues, ensuring reliable color palette extraction across all environments.

**Dynamic Background Visualization**: Enhanced color visualization system provides animated gradient backgrounds that respond to extracted color palettes for improved user experience.

**Data Backfill Capabilities**: Package.json entries for historical data correction scripts enable systematic regeneration of foreground images and correction of existing card image data.

**Frontend Integration**: The TypeScript implementation in parallaxCore.ts mirrors backend calculations exactly, providing real-time artifact prediction for parallax rendering optimization while maintaining performance through precomputed value usage.

The most significant advancement is the production-ready async job architecture combined with comprehensive local execution capabilities and advanced artifact prediction that process images on dedicated GPU infrastructure while maintaining the exact same processing logic as the local pipeline. This ensures consistency while delivering enterprise-grade reliability, scalability, and performance characteristics essential for production deployments, along with streamlined development workflows and sophisticated visual quality assessment capabilities.

**Updated** The recent enhancements represent a substantial improvement in system reliability, performance, maintainability, and visual quality assessment. The enhanced network resilience, GPU optimization, improved watchdog timing systems, CORS-optimized RGBA foreground image uploads, sophisticated artifact prediction system, and critical ColorThief CORS handling address critical production challenges while maintaining the proven processing algorithms and output formats that users depend on. The pluggable transport abstraction specifically addresses the need for both production scalability and local development efficiency, while the CORS improvements ensure consistent WebGL texture loading across all card types. The new artifact prediction system provides valuable insights into potential rendering artifacts, enabling better quality control and optimization opportunities. The secure color extraction system prevents canvas tainting issues that could crash applications, while the dynamic background visualization enhances the overall user experience with responsive color-based animations.