# Crop Testing Harness

<cite>
**Referenced Files in This Document**
- [page.tsx](file://src/app/[lang]/crop-test/page.tsx)
- [EasyCropPanel.tsx](file://src/app/[lang]/crop-test/EasyCropPanel.tsx)
- [ReactCropPanel.tsx](file://src/app/[lang]/crop-test/ReactCropPanel.tsx)
- [TuiEditorPanel.tsx](file://src/app/[lang]/crop-test/TuiEditorPanel.tsx)
- [ResultPreview.tsx](file://src/app/[lang]/crop-test/ResultPreview.tsx)
- [cropPreview.ts](file://src/app/[lang]/crop-test/cropPreview.ts)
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
This document describes the Crop Testing Harness, a client-side development tool under the Next.js application that compares three front-end cropping models against the same source image and aspect configuration. The harness is intentionally isolated from production upload or storage logic so it can be used for UI evaluation without side effects.

The page provides:
- A shared source image loader (file picker, paste, drag-and-drop).
- An aspect selector for square, card, and round profile picture targets.
- Three tabbed panels representing different cropping libraries.
- A shared result preview showing the cropped output and numeric crop rectangle.

## Project Structure
The harness lives under the internationalized route `[lang]/crop-test`. It is composed of one page component, three model panels, one shared preview component, and one self-contained helper module.

```mermaid
graph TB
Page["CropTestPage<br/>src/app/[lang]/crop-test/page.tsx"] --> ModelA["Model A Panel<br/>EasyCropPanel.tsx"]
Page --> ModelB["Model B Panel<br/>ReactCropPanel.tsx"]
Page --> ModelC["Model C Panel<br/>TuiEditorPanel.tsx"]
ModelA --> Helpers["Shared helpers<br/>cropPreview.ts"]
ModelB --> Helpers
ModelA --> Preview["ResultPreview<br/>ResultPreview.tsx"]
ModelB --> Preview
ModelC --> Preview
```

**Diagram sources**
- [page.tsx:28-175](file://src/app/[lang]/crop-test/page.tsx#L28-L175)
- [EasyCropPanel.tsx:12-74](file://src/app/[lang]/crop-test/EasyCropPanel.tsx#L12-L74)
- [ReactCropPanel.tsx:34-120](file://src/app/[lang]/crop-test/ReactCropPanel.tsx#L34-L120)
- [TuiEditorPanel.tsx:12-105](file://src/app/[lang]/crop-test/TuiEditorPanel.tsx#L12-L105)
- [ResultPreview.tsx:5-49](file://src/app/[lang]/crop-test/ResultPreview.tsx#L5-L49)
- [cropPreview.ts:5-57](file://src/app/[lang]/crop-test/cropPreview.ts#L5-L57)

**Section sources**
- [page.tsx:1-192](file://src/app/[lang]/crop-test/page.tsx#L1-L192)
- [cropPreview.ts:1-116](file://src/app/[lang]/crop-test/cropPreview.ts#L1-L116)

## Core Components
- CropTestPage: Orchestrates image loading, aspect selection, tab switching, and renders the active model panel.
- EasyCropPanel: Uses react-easy-crop; the frame is fixed and the user moves/pinches the image.
- ReactCropPanel: Uses react-image-crop; the image is fixed and the user drags/resizes a selection box.
- TuiEditorPanel: Dynamically loads tui-image-editor; uses its built-in crop tool and outputs a data URL.
- ResultPreview: Displays the cropped result and numeric crop rectangle, with optional circular masking for round aspects.
- cropPreview: Shared types, aspect definitions, canvas-based rendering helper, and sample image generator.

Key responsibilities:
- Input handling: file input, clipboard paste, and drag-and-drop are centralized in the page.
- Aspect management: shared constants and lookup ensure consistent behavior across models.
- Result rendering: each model produces either a data URL or pixel rect consumed by ResultPreview.

**Section sources**
- [page.tsx:28-175](file://src/app/[lang]/crop-test/page.tsx#L28-L175)
- [EasyCropPanel.tsx:12-74](file://src/app/[lang]/crop-test/EasyCropPanel.tsx#L12-L74)
- [ReactCropPanel.tsx:34-120](file://src/app/[lang]/crop-test/ReactCropPanel.tsx#L34-L120)
- [TuiEditorPanel.tsx:12-105](file://src/app/[lang]/crop-test/TuiEditorPanel.tsx#L12-L105)
- [ResultPreview.tsx:5-49](file://src/app/[lang]/crop-test/ResultPreview.tsx#L5-L49)
- [cropPreview.ts:5-57](file://src/app/[lang]/crop-test/cropPreview.ts#L5-L57)

## Architecture Overview
The harness follows a simple parent-child architecture:
- The page owns global state (source image URL, decoded image element, selected aspect, active tab).
- Each model panel receives props and returns its own UI plus a result preview.
- Shared utilities provide type safety and common behaviors (aspect list, canvas rendering, sample image).

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "CropTestPage"
participant Panel as "Active Model Panel"
participant Helpers as "cropPreview"
participant Preview as "ResultPreview"
User->>Page : Select image (upload/paste/drag)
Page->>Page : setSrc(URL.createObjectURL(file))
Page->>Page : Decode to HTMLImageElement
User->>Page : Choose aspect
Page-->>Panel : src, srcImg, aspect
Panel->>Helpers : renderCrop() or library crop API
Helpers-->>Panel : data URL or pixel rect
Panel-->>Preview : result + rect
Preview-->>User : Cropped preview + coordinates
```

**Diagram sources**
- [page.tsx:42-55](file://src/app/[lang]/crop-test/page.tsx#L42-L55)
- [page.tsx:57-74](file://src/app/[lang]/crop-test/page.tsx#L57-L74)
- [EasyCropPanel.tsx:25-35](file://src/app/[lang]/crop-test/EasyCropPanel.tsx#L25-L35)
- [ReactCropPanel.tsx:47-87](file://src/app/[lang]/crop-test/ReactCropPanel.tsx#L47-L87)
- [TuiEditorPanel.tsx:18-69](file://src/app/[lang]/crop-test/TuiEditorPanel.tsx#L18-L69)
- [cropPreview.ts:31-57](file://src/app/[lang]/crop-test/cropPreview.ts#L31-L57)

## Detailed Component Analysis

### CropTestPage
Responsibilities:
- Initialize a default sample image after mount using requestAnimationFrame to avoid hydration mismatch.
- Decode the current source into an HTMLImageElement for natural-pixel operations.
- Handle file pick, paste, and drag-and-drop inputs.
- Render tabs for the three models and pass shared props down.

Important behaviors:
- The sample image is generated on a canvas and set via URL.createObjectURL.
- The decoded image is tracked separately to support immediate result computation when available.
- Drag-and-drop overlay feedback improves UX during file drops.

```mermaid
flowchart TD
Start(["Mount page"]) --> InitSample["Generate sample image via canvas"]
InitSample --> SetSrc["Set src URL"]
SetSrc --> DecodeImg["Decode to HTMLImageElement"]
DecodeImg --> Inputs["Handle file/paste/drop"]
Inputs --> Tabs["Render tabs and active panel"]
Tabs --> End(["Ready for interaction"])
```

**Diagram sources**
- [page.tsx:42-55](file://src/app/[lang]/crop-test/page.tsx#L42-L55)
- [page.tsx:57-74](file://src/app/[lang]/crop-test/page.tsx#L57-L74)
- [page.tsx:76-175](file://src/app/[lang]/crop-test/page.tsx#L76-L175)

**Section sources**
- [page.tsx:28-175](file://src/app/[lang]/crop-test/page.tsx#L28-L175)

### EasyCropPanel (Model A)
Behavior:
- Uses react-easy-crop with a fixed crop frame and movable image.
- Captures crop area in natural pixels and computes the result via shared renderCrop.
- Provides a zoom slider and shows the resulting preview.

Data flow:
- onCropComplete yields pixel-area coordinates.
- useMemo derives the data URL once both the decoded image and rect are available.

```mermaid
classDiagram
class EasyCropPanel {
+string src
+HTMLImageElement srcImg
+Aspect aspect
-Point crop
-number zoom
-CropRect rect
+onCropComplete(area, areaPx)
+result
}
class ResultPreview {
+string result
+CropRect rect
+boolean round
}
EasyCropPanel --> ResultPreview : "renders"
```

**Diagram sources**
- [EasyCropPanel.tsx:12-74](file://src/app/[lang]/crop-test/EasyCropPanel.tsx#L12-L74)
- [ResultPreview.tsx:5-49](file://src/app/[lang]/crop-test/ResultPreview.tsx#L5-L49)

**Section sources**
- [EasyCropPanel.tsx:12-74](file://src/app/[lang]/crop-test/EasyCropPanel.tsx#L12-L74)

### ReactCropPanel (Model B)
Behavior:
- Uses react-image-crop with a fixed image and draggable/resizable selection box.
- Computes an initial centered percentage crop based on image dimensions and selected aspect.
- Converts percentage crop to pixel crop and then to a data URL using the library’s cropToImg.

Key considerations:
- Avoids measuring container before layout by computing percentage crop manually.
- Updates result live during drag/resize events.

```mermaid
flowchart TD
LoadImg["Image onLoad"] --> ComputePct["Compute initial % crop"]
ComputePct --> ConvertPx["convertToPixelCrop(pct, box)"]
ConvertPx --> SetRect["Set pixel rect"]
SetRect --> CropToImg["cropToImg(img, px) -> data URL"]
CropToImg --> UpdateResult["Update result state"]
```

**Diagram sources**
- [ReactCropPanel.tsx:20-32](file://src/app/[lang]/crop-test/ReactCropPanel.tsx#L20-L32)
- [ReactCropPanel.tsx:47-87](file://src/app/[lang]/crop-test/ReactCropPanel.tsx#L47-L87)

**Section sources**
- [ReactCropPanel.tsx:34-120](file://src/app/[lang]/crop-test/ReactCropPanel.tsx#L34-L120)

### TuiEditorPanel (Model C)
Behavior:
- Dynamically imports tui-image-editor only when needed (SSR disabled).
- Initializes editor with crop menu, loads the source image, and captures the result via toDataURL.
- Destroys the editor instance on cleanup to free resources.

Notes:
- Round aspect is represented as a circular mask over the rectangular editor output in ResultPreview.
- Capture button allows manual re-rendering of the editor output.

```mermaid
sequenceDiagram
participant Panel as "TuiEditorPanel"
participant Editor as "tui-image-editor"
participant Preview as "ResultPreview"
Panel->>Editor : import('tui-image-editor')
Panel->>Editor : new ImageEditor(container, options)
Panel->>Editor : loadImageFromURL(src, id)
Editor-->>Panel : ready
Panel->>Editor : toDataURL()
Editor-->>Panel : data URL
Panel-->>Preview : result
```

**Diagram sources**
- [TuiEditorPanel.tsx:18-69](file://src/app/[lang]/crop-test/TuiEditorPanel.tsx#L18-L69)
- [TuiEditorPanel.tsx:71-79](file://src/app/[lang]/crop-test/TuiEditorPanel.tsx#L71-L79)

**Section sources**
- [TuiEditorPanel.tsx:12-105](file://src/app/[lang]/crop-test/TuiEditorPanel.tsx#L12-L105)

### ResultPreview
Purpose:
- Displays the cropped result image and numeric crop rectangle.
- Applies rounded clipping for round aspects.
- Supports custom labels for different models.

**Section sources**
- [ResultPreview.tsx:5-49](file://src/app/[lang]/crop-test/ResultPreview.tsx#L5-L49)

### cropPreview Utilities
Responsibilities:
- Define shared types (CropRect, Aspect) and aspect presets.
- Provide getAspect lookup.
- Implement renderCrop to draw a natural-pixel rectangle onto a canvas and return a data URL.
- Generate a sample landscape image demonstrating the app’s current center 3:4 saved slice.

Complexity:
- renderCrop performs constant-time canvas drawing with clamped coordinates.
- makeSampleImage creates a fixed-size canvas and draws static shapes and text.

```mermaid
flowchart TD
GetAspect["getAspect(id)"] --> ReturnAspect["Return matching Aspect or default"]
RenderCrop["renderCrop(img, rect)"] --> Clamp["Clamp x,y,w,h to image bounds"]
Clamp --> Draw["Draw sub-rectangle to canvas"]
Draw --> ToData["toDataURL('image/webp', quality)"]
MakeSample["makeSampleImage()"] --> Canvas["Create canvas WxH"]
Canvas --> Shapes["Draw background, subject, crop outline, labels"]
Shapes --> ToData
```

**Diagram sources**
- [cropPreview.ts:27-29](file://src/app/[lang]/crop-test/cropPreview.ts#L27-L29)
- [cropPreview.ts:31-57](file://src/app/[lang]/crop-test/cropPreview.ts#L31-L57)
- [cropPreview.ts:65-115](file://src/app/[lang]/crop-test/cropPreview.ts#L65-L115)

**Section sources**
- [cropPreview.ts:1-116](file://src/app/[lang]/crop-test/cropPreview.ts#L1-L116)

## Dependency Analysis
Internal dependencies:
- page.tsx depends on all three model panels and shared helpers.
- Model panels depend on ResultPreview and/or cropPreview.
- cropPreview is independent and reused by multiple components.

External dependencies:
- react-easy-crop (Model A).
- react-image-crop (Model B).
- tui-image-editor (Model C, dynamically imported).

Coupling:
- Low coupling between models through shared types and helpers.
- Page acts as a thin orchestrator, minimizing cross-model coupling.

Potential issues:
- tui-image-editor touches window at import time; it is loaded lazily and SSR-disabled to avoid server-side errors.
- Model B relies on DOM measurement; initial crop avoids premature measurement by computing percentages manually.

```mermaid
graph LR
Page["page.tsx"] --> A["EasyCropPanel.tsx"]
Page --> B["ReactCropPanel.tsx"]
Page --> C["TuiEditorPanel.tsx"]
A --> H["cropPreview.ts"]
B --> H
A --> P["ResultPreview.tsx"]
B --> P
C --> P
```

**Diagram sources**
- [page.tsx:6-8](file://src/app/[lang]/crop-test/page.tsx#L6-L8)
- [EasyCropPanel.tsx:6-7](file://src/app/[lang]/crop-test/EasyCropPanel.tsx#L6-L7)
- [ReactCropPanel.tsx:11-12](file://src/app/[lang]/crop-test/ReactCropPanel.tsx#L11-L12)
- [TuiEditorPanel.tsx:5-6](file://src/app/[lang]/crop-test/TuiEditorPanel.tsx#L5-L6)

**Section sources**
- [page.tsx:1-192](file://src/app/[lang]/crop-test/page.tsx#L1-L192)
- [EasyCropPanel.tsx:1-75](file://src/app/[lang]/crop-test/EasyCropPanel.tsx#L1-L75)
- [ReactCropPanel.tsx:1-121](file://src/app/[lang]/crop-test/ReactCropPanel.tsx#L1-L121)
- [TuiEditorPanel.tsx:1-106](file://src/app/[lang]/crop-test/TuiEditorPanel.tsx#L1-L106)
- [ResultPreview.tsx:1-50](file://src/app/[lang]/crop-test/ResultPreview.tsx#L1-L50)
- [cropPreview.ts:1-116](file://src/app/[lang]/crop-test/cropPreview.ts#L1-L116)

## Performance Considerations
- Lazy loading: tui-image-editor is dynamically imported and mounted only when its tab is active, reducing initial bundle size and avoiding SSR issues.
- RequestAnimationFrame: Default sample image generation is deferred to avoid hydration mismatch and synchronous state updates.
- Efficient rendering: Model A derives results via useMemo keyed on decoded image and rect, preventing unnecessary recomputation.
- Canvas optimization: renderCrop enables high-quality smoothing and clamps coordinates to prevent invalid draws.
- Memory cleanup: TuiEditorPanel destroys the editor instance on unmount to release internal resources.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and mitigations:
- Hydration mismatch on first render: The sample image is generated client-side after mount using requestAnimationFrame to keep SSR and client output aligned.
- Missing decoded image early: Model A computes results only when both the decoded image and crop rect are present; otherwise, the preview remains empty until ready.
- tui-image-editor initialization failures: The editor is wrapped in try/catch blocks and destroyed on cleanup; capture button is disabled until ready.
- Incorrect crop coordinates: Model B converts percentage crops to pixel crops using the library’s conversion function and measures the displayed image box to ensure accuracy.
- Safari WebP fallback: renderCrop requests webp but falls back to png if unsupported; consumers should handle both formats.

**Section sources**
- [page.tsx:42-55](file://src/app/[lang]/crop-test/page.tsx#L42-L55)
- [EasyCropPanel.tsx:29-35](file://src/app/[lang]/crop-test/EasyCropPanel.tsx#L29-L35)
- [TuiEditorPanel.tsx:18-69](file://src/app/[lang]/crop-test/TuiEditorPanel.tsx#L18-L69)
- [ReactCropPanel.tsx:47-87](file://src/app/[lang]/crop-test/ReactCropPanel.tsx#L47-L87)
- [cropPreview.ts:31-57](file://src/app/[lang]/crop-test/cropPreview.ts#L31-L57)

## Conclusion
The Crop Testing Harness provides a focused, side-effect-free environment for comparing three cropping approaches against shared aspect configurations. Its modular design keeps each model isolated while sharing types, utilities, and preview rendering. The harness is suitable for evaluating interaction patterns, coordinate systems, and output fidelity without touching production upload or storage pipelines.

[No sources needed since this section summarizes without analyzing specific files]