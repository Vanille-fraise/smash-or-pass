# Parallax Image Processing Pipeline

<cite>
**Referenced Files in This Document**
- [pipeline.py](file://scripts/image-pipeline/pipeline.py)
- [setup.sh](file://scripts/image-pipeline/setup.sh)
- [imagePipeline.ts](file://src/lib/imagePipeline.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [upload route.ts](file://src/app/api/upload/route.ts)
- [check-list moderation route.ts](file://src/app/api/moderation/check-list/route.ts)
</cite>

## Update Summary
**Changes Made**
- Enhanced manifest generation with card kind classification system that maps processing decisions to visual card types
- Added hologram-style rendering support through transparent, cutout, and scene card classifications
- Implemented automatic manifest.json generation that aggregates all processed cards across lists
- Updated pipeline to generate comprehensive metadata for downstream visualizer integration
- Enhanced selective processing with optimized model loading based on image classification
- **Updated**: Enhanced transparent image processing now generates alpha-masked depth maps for transparent images instead of copying them as-is without any depth processing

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
This document describes the parallax image processing pipeline that generates per-image assets for lists: a transparent-background foreground PNG and an enhanced RGBA depth map used as the parallax displacement source. The system includes:
- A Python-based batch pipeline that classifies images into three categories (transparent, solid-border, or real backgrounds), applies selective processing based on classification, estimates depth using Depth-Anything-3, and writes outputs plus a run report and automatic manifest.
- A TypeScript wrapper that spawns the Python process from the Next.js server and reads reports.
- Client-side image optimization utilities for uploads (crop/resize/compress), with special handling for animated or transparent images.
- API routes for presigned uploads to object storage and a moderation endpoint that is the intended integration point to trigger parallax processing after verification.

## Project Structure
The pipeline spans both backend scripts and frontend/server libraries:
- scripts/image-pipeline: Python pipeline and environment setup
- src/lib: Server wrapper for the pipeline and client-side image processing utilities
- src/app/api: Upload and moderation endpoints

```mermaid
graph TB
subgraph "Scripts"
P["pipeline.py"]
S["setup.sh"]
end
subgraph "Server (Next.js)"
W["imagePipeline.ts"]
U["upload route.ts"]
M["check-list moderation route.ts"]
end
subgraph "Client"
CProc["imageProcessing.ts"]
CUpload["imageUpload.ts"]
end
CUpload --> CProc
CUpload --> U
W --> P
M -. future hook .-> W
```

**Diagram sources**
- [pipeline.py:1-491](file://scripts/image-pipeline/pipeline.py#L1-L491)
- [setup.sh:1-47](file://scripts/image-pipeline/setup.sh#L1-L47)
- [imagePipeline.ts:1-83](file://src/lib/imagePipeline.ts#L1-L83)
- [imageProcessing.ts:1-334](file://src/lib/imageProcessing.ts#L1-L334)
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [upload route.ts:1-36](file://src/app/api/upload/route.ts#L1-L36)
- [check-list moderation route.ts:1-204](file://src/app/api/moderation/check-list/route.ts#L1-L204)

**Section sources**
- [pipeline.py:1-491](file://scripts/image-pipeline/pipeline.py#L1-L491)
- [setup.sh:1-47](file://scripts/image-pipeline/setup.sh#L1-L47)
- [imagePipeline.ts:1-83](file://src/lib/imagePipeline.ts#L1-L83)
- [imageProcessing.ts:1-334](file://src/lib/imageProcessing.ts#L1-L334)
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [upload route.ts:1-36](file://src/app/api/upload/route.ts#L1-L36)
- [check-list moderation route.ts:1-204](file://src/app/api/moderation/check-list/route.ts#L1-L204)

## Core Components
- Python pipeline (scripts/image-pipeline/pipeline.py): Classifies input images into three categories (transparent, solid-border, or real backgrounds), applies selective processing based on classification, runs background removal and depth estimation when needed, trims subjects, normalizes depth maps using RGBA format with integrated subject mask, and writes per-image outputs, a JSON report, and an automatic manifest for the parallax visualizer.
- Environment setup (scripts/image-pipeline/setup.sh): Creates a Python virtual environment and installs required dependencies; notes on model cloning and shims.
- Server wrapper (src/lib/imagePipeline.ts): Spawns the Python script, waits for completion, and parses per-list reports with updated decision types including 'depth-only'.
- Client image processing (src/lib/imageProcessing.ts): Detects animation/transparency, crops/resizes/compresses images, preserving formats where necessary.
- Upload flow (src/lib/imageUpload.ts + src/app/api/upload/route.ts): Validates files, optimizes them, requests presigned URLs, and uploads to object storage.
- Moderation integration point (src/app/api/moderation/check-list/route.ts): Verifies list metadata and cards; designed as the place to trigger parallax processing post-verification.

**Section sources**
- [pipeline.py:1-491](file://scripts/image-pipeline/pipeline.py#L1-L491)
- [setup.sh:1-47](file://scripts/image-pipeline/setup.sh#L1-L47)
- [imagePipeline.ts:1-83](file://src/lib/imagePipeline.ts#L1-L83)
- [imageProcessing.ts:1-334](file://src/lib/imageProcessing.ts#L1-L334)
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [upload route.ts:1-36](file://src/app/api/upload/route.ts#L1-L36)
- [check-list moderation route.ts:1-204](file://src/app/api/moderation/check-list/route.ts#L1-L204)

## Architecture Overview
End-to-end flow:
- Client uploads images via UI, which are optimized and uploaded to object storage using presigned URLs.
- After moderation passes, the server can invoke the Python pipeline to generate parallax assets for all images in a list.
- Outputs are written to local-work/parallax/<list>/ with a report.json summarizing decisions and errors, plus an automatic manifest.json for the parallax visualizer.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant UploadAPI as "Upload API"
participant Storage as "Object Storage"
participant Moderation as "Moderation API"
participant Wrapper as "imagePipeline.ts"
participant Py as "pipeline.py"
participant Models as "Depth Anything 3"
participant FS as "local-work/parallax"
Client->>UploadAPI : POST /api/upload (metadata)
UploadAPI-->>Client : { uploadUrl, publicUrl }
Client->>Storage : PUT file (presigned)
Client->>Moderation : POST /api/moderation/check-list
Moderation-->>Client : { status, ... }
Note over Moderation : Future : call Wrapper.processListImages()
Wrapper->>Py : spawn python pipeline.py <slugs> [--force]
Py->>Py : Classify images (transparent/solid-bg/real-bg)
Py->>Models : Load DA3 model once per run (conditional)
Py->>FS : Write fg.png, depth.png (RGBA format), report.json, manifest.json
Wrapper-->>Moderation : Return parsed reports
```

**Diagram sources**
- [imageUpload.ts:18-108](file://src/lib/imageUpload.ts#L18-L108)
- [upload route.ts:5-36](file://src/app/api/upload/route.ts#L5-L36)
- [check-list moderation route.ts:11-165](file://src/app/api/moderation/check-list/route.ts#L11-L165)
- [imagePipeline.ts:49-82](file://src/lib/imagePipeline.ts#L49-L82)
- [pipeline.py:440-486](file://scripts/image-pipeline/pipeline.py#L440-L486)

## Detailed Component Analysis

### Python Pipeline (scripts/image-pipeline/pipeline.py)
Responsibilities:
- Device selection (MPS if available, else CPU).
- Per-image classification into three categories:
  - Transparent detection by alpha fraction threshold.
  - Solid black/white border detection by sampling edge pixels and checking mean/std.
  - Opaque fallback for real backgrounds.
- **Enhanced Selective Processing**: 
  - Transparent images: Convert to RGBA, generate depth maps using the depth model, and apply the image's own alpha channel as a mask to create alpha-masked depth maps
  - Solid-border images: Lucida matting + depth estimation
  - Real backgrounds: depth-only processing (no matting) to preserve artwork integrity
- Subject trimming to a square canvas centered around the subject bounding box with margin (for matting cases only).
- **Enhanced**: Depth normalization to RGBA format with integrated subject mask in alpha channel, providing both depth values and transparency information in a single image.
- Output generation:
  - Foreground PNG with transparency (or original RGB for real backgrounds).
  - **Enhanced**: RGBA depth map PNG where RGB channels contain normalized depth values and alpha channel stores subject mask.
  - report.json with per-image entries, summary, and errors.
  - **Enhanced**: Automatic manifest.json aggregation that indexes all processed cards with kind classification for the parallax visualizer.

Key implementation highlights:
- Classification thresholds and border sampling logic.
- Model loading and preprocessing pipelines with conditional loading based on image types.
- Exclusive reliance on Depth-Anything-3 with robust shimming for macOS compatibility.
- **Enhanced Selective Matting**: Three-tier processing approach that optimizes resource usage by only applying expensive operations when needed.
- Error isolation per image to continue processing the rest of the list.
- **Enhanced**: Automatic manifest generation with card kind classification system that maps processing decisions to visual card types (transparent, cutout, scene) for hologram-style rendering support.

```mermaid
flowchart TD
Start(["Start process_image"]) --> Read["Read image<br/>EXIF transpose"]
Read --> Classify["Classify image"]
Decision{"Classification"}
Classify --> Decision
Decision --> |transparent| ProcessTransparent["Convert to RGBA<br/>Generate depth map<br/>Apply alpha mask"]
Decision --> |solid-black-bg| Matting["Run Lucida matting<br/>+ depth estimation"]
Decision --> |solid-white-bg| Matting
Matting --> Trim["Trim to subject bbox<br/>square canvas"]
Trim --> SaveFG["Save foreground PNG"]
Matting --> Depth["Estimate depth with DA3"]
Depth --> Normalize["Normalize depth to RGBA<br/>RGB=depth, A=subject mask"]
Normalize --> SaveDepth["Save RGBA depth PNG"]
Decision --> |opaque| DepthOnly["Real background:<br/>depth-only processing"]
DepthOnly --> SaveOriginal["Save original RGB as foreground"]
DepthOnly --> Depth
ProcessTransparent --> SaveDepth
SaveFG --> Done(["Done"])
SaveDepth --> Done
SaveOriginal --> Done
```

**Updated** Enhanced transparent image processing now generates alpha-masked depth maps for transparent images by converting to RGBA, generating depth maps using the depth model, and applying the image's own alpha channel as a mask to ensure consistent depth parallax effects across all image types including transparent cards.

**Diagram sources**
- [pipeline.py:295-359](file://scripts/image-pipeline/pipeline.py#L295-L359)
- [pipeline.py:77-98](file://scripts/image-pipeline/pipeline.py#L77-L98)
- [pipeline.py:263-292](file://scripts/image-pipeline/pipeline.py#L263-L292)

**Section sources**
- [pipeline.py:61-64](file://scripts/image-pipeline/pipeline.py#L61-L64)
- [pipeline.py:77-98](file://scripts/image-pipeline/pipeline.py#L77-L98)
- [pipeline.py:105-130](file://scripts/image-pipeline/pipeline.py#L105-L130)
- [pipeline.py:137-230](file://scripts/image-pipeline/pipeline.py#L137-L230)
- [pipeline.py:237-260](file://scripts/image-pipeline/pipeline.py#L237-L260)
- [pipeline.py:263-292](file://scripts/image-pipeline/pipeline.py#L263-L292)
- [pipeline.py:295-359](file://scripts/image-pipeline/pipeline.py#L295-L359)
- [pipeline.py:362-401](file://scripts/image-pipeline/pipeline.py#L362-L401)
- [pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)
- [pipeline.py:440-486](file://scripts/image-pipeline/pipeline.py#L440-L486)

### Enhanced Manifest Generation (scripts/image-pipeline/pipeline.py)
The pipeline now includes sophisticated manifest generation that creates a comprehensive index of all processed cards across multiple lists:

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

### Server Wrapper (src/lib/imagePipeline.ts)
Responsibilities:
- Validate environment (venv exists, script exists).
- Spawn the Python pipeline with arguments and optional --force.
- Capture stdout/stderr and reject on non-zero exit codes.
- Parse report.json for each requested list slug with updated decision types.

Integration note:
- Comments indicate a future integration point to call this function after moderation passes.

```mermaid
sequenceDiagram
participant Caller as "Caller (e.g., moderation route)"
participant Wrapper as "imagePipeline.ts"
participant Child as "Python process"
participant FS as "local-work/parallax"
Caller->>Wrapper : processListImages(slugs, force?)
Wrapper->>Wrapper : validate venv & script
Wrapper->>Child : spawn python pipeline.py slugs [--force]
Child-->>Wrapper : stdout/stderr
Child-->>Wrapper : exit code
alt success
Wrapper->>FS : read report.json per slug
Wrapper-->>Caller : ImagePipelineResult[]
else error
Wrapper-->>Caller : throw error with output
end
```

**Diagram sources**
- [imagePipeline.ts:49-82](file://src/lib/imagePipeline.ts#L49-L82)

**Section sources**
- [imagePipeline.ts:1-83](file://src/lib/imagePipeline.ts#L1-L83)

### Client-Side Image Processing (src/lib/imageProcessing.ts)
Responsibilities:
- Detect animated images (GIF, APNG, WebP) and transparency.
- Crop to variants (square/portrait/default), resize, and compress.
- Preserve format for animated images; use PNG for transparency; otherwise WebP.
- Iteratively reduce dimensions or quality to meet size constraints.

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
- Validate file type and analyze for animation/transparency.
- Determine size limits and output format based on analysis.
- Optimize image and request a presigned upload URL from the server.
- Upload directly to object storage and return public URL.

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
- Verify list ownership and set state to under_verification.
- Check list metadata (name/thumbnail) and card content.
- Update verified fields and handle deletions/logging for inappropriate content.
- Finalize list status based on checks.

Future integration:
- After successful verification, call processListImages() to generate parallax assets automatically without user action.

**Section sources**
- [check-list moderation route.ts:11-165](file://src/app/api/moderation/check-list/route.ts#L11-L165)
- [imagePipeline.ts:1-13](file://src/lib/imagePipeline.ts#L1-L13)

## Dependency Analysis
- Python pipeline depends on:
  - torch, torchvision, transformers, PIL, numpy for image I/O and model inference.
  - Hugging Face models (Lucida, Depth Anything) downloaded lazily into cache.
  - Optional xformers shimmed for macOS compatibility; exclusive reliance on Depth Anything v3.
- Server wrapper depends on Node child_process to spawn the Python process and filesystem access to read reports.
- Client components depend on browser APIs (Canvas, createImageBitmap) for optimization.

**Updated** Enhanced selective processing reduces dependency overhead by only loading necessary models based on image classification.

**Diagram sources**
- [imageProcessing.ts:1-334](file://src/lib/imageProcessing.ts#L1-L334)
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [upload route.ts:1-36](file://src/app/api/upload/route.ts#L1-L36)
- [imagePipeline.ts:1-83](file://src/lib/imagePipeline.ts#L1-L83)
- [pipeline.py:1-491](file://scripts/image-pipeline/pipeline.py#L1-L491)
- [check-list moderation route.ts:1-204](file://src/app/api/moderation/check-list/route.ts#L1-L204)

**Section sources**
- [pipeline.py:1-491](file://scripts/image-pipeline/pipeline.py#L1-L491)
- [imagePipeline.ts:1-83](file://src/lib/imagePipeline.ts#L1-L83)
- [imageProcessing.ts:1-334](file://src/lib/imageProcessing.ts#L1-L334)
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [upload route.ts:1-36](file://src/app/api/upload/route.ts#L1-L36)
- [check-list moderation route.ts:1-204](file://src/app/api/moderation/check-list/route.ts#L1-L204)

## Performance Considerations
- Device selection: Prefer MPS when available; otherwise CPU.
- **Enhanced Model Loading Optimization**: Models are loaded conditionally based on image classification - transparent images still use depth model but skip matting model entirely.
- **Enhanced Selective Processing**: Three-tier processing approach significantly reduces computational overhead by avoiding unnecessary operations.
- **Enhanced RGBA depth map format**: Eliminates need for separate alpha channel processing in DIBR rendering, improving overall performance.
- Depth normalization: Uses percentiles on foreground values to maximize usable range for parallax displacement.
- Client optimization: Iterative quality/dimension reduction ensures target size while preserving quality as much as possible.
- Batch processing: The pipeline processes lists sequentially but logs progress per image; consider parallelization at higher levels if needed.
- **Enhanced**: Automatic manifest generation eliminates need for separate indexing steps, improving overall pipeline efficiency.
- **Enhanced**: Card kind classification enables optimized rendering strategies in downstream applications.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing Python venv: Ensure setup.sh has been executed to create the virtual environment and install dependencies.
- Model import failures: The pipeline exclusively uses Depth Anything v3 with enhanced shimming for macOS compatibility; check stderr for details.
- macOS xformers build issues: Shims are applied automatically; ensure the pipeline's cache directory is writable.
- Non-zero exit code: The server wrapper throws an error including captured stdout/stderr; inspect the output for specific failures.
- Report missing: If a report.json is not found after execution, verify that the list slug matches the expected folder structure and that the pipeline completed successfully.
- **New**: Selective processing issues: If images are not being processed correctly, check the classification results in the report.json to understand why certain processing paths were chosen.
- **New**: Model loading failures: With conditional model loading, ensure that the appropriate models are available based on image types in your lists.
- **New**: RGBA depth map format issues: If depth maps appear incorrect, verify that the RGBA format is being properly handled by downstream DIBR rendering systems.
- **New**: Manifest generation issues: If manifest.json is not generated, check that the pipeline completed successfully and that output directories exist.
- **New**: Card kind classification issues: If visualizer displays incorrectly, verify that the kind field in manifest.json matches the expected rendering strategy for each card type.
- **Updated**: Transparent image processing issues: If transparent images don't show proper depth effects, verify that the alpha masking is working correctly in the depth map generation process.

**Updated** Added troubleshooting guidance for selective processing behavior, conditional model loading, RGBA depth map format implications, card kind classification system, and enhanced transparent image processing with alpha masking.

**Section sources**
- [setup.sh:10-47](file://scripts/image-pipeline/setup.sh#L10-L47)
- [pipeline.py:295-359](file://scripts/image-pipeline/pipeline.py#L295-L359)
- [pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)
- [pipeline.py:440-486](file://scripts/image-pipeline/pipeline.py#L440-L486)
- [imagePipeline.ts:49-82](file://src/lib/imagePipeline.ts#L49-L82)

## Conclusion
The parallax image processing pipeline integrates client-side optimization, server-side orchestration, and robust Python-based AI models to produce high-quality foreground and enhanced RGBA depth assets for lists. The design now features **selective processing** with three distinct paths: transparent images are converted to RGBA and processed with depth estimation using their own alpha channel as a mask, solid-border images receive full matting and depth processing, and real backgrounds undergo depth-only processing to preserve artwork integrity. The **enhanced model loading optimization** with separate needs_matting and needs_depth flags significantly improves resource efficiency by only loading necessary models. The **updated TypeScript interface** includes the new 'depth-only' decision type, and the **enhanced RGBA depth map format** combines depth information and subject masking in a single image, significantly improving DIBR rendering workflow efficiency. 

The most significant enhancement is the **automated manifest generation with card kind classification system** that maps processing decisions to visual card types (transparent, cutout, scene) for hologram-style rendering support. This system automatically indexes all processed cards across multiple lists, providing comprehensive metadata for downstream visualizer integration. The kind classification enables different rendering strategies based on how each card was processed, optimizing the overall user experience. The intended integration point is after moderation verification, enabling automatic generation of parallax assets without additional user steps.

**Updated** The enhanced transparent image processing now ensures consistent depth parallax effects across all image types by generating alpha-masked depth maps for transparent images, maintaining the same depth processing pipeline while leveraging the image's existing alpha channel for precise masking.

[No sources needed since this section summarizes without analyzing specific files]