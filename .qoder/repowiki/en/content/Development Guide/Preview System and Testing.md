# Preview System and Testing

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [src/app/[lang]/preview/swipe/page.tsx](file://src/app/[lang]/preview/swipe/page.tsx)
- [src/app/[lang]/preview/loading/page.tsx](file://src/app/[lang]/preview/loading/page.tsx)
- [src/components/preview/PreviewDeck.tsx](file://src/components/preview/PreviewDeck.tsx)
- [src/components/preview/ParallaxSwipeCard.tsx](file://src/components/preview/ParallaxSwipeCard.tsx)
- [src/components/LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [src/components/DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [src/components/Deck.module.css](file://src/components/Deck.module.css)
- [src/lib/parallaxPreview.ts](file://src/lib/parallaxPreview.ts)
- [src/app/api/preview/parallax/manifest/route.ts](file://src/app/api/preview/parallax/manifest/route.ts)
- [src/app/api/preview/parallax/file/[...path]/route.ts](file://src/app/api/preview/parallax/file/[...path]/route.ts)
- [scripts/image-pipeline/pipeline.py](file://scripts/image-pipeline/pipeline.py)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive documentation for the new enhanced loading page implementation
- Updated preview system architecture to include sophisticated loading interface
- Documented new animation size slider and real-time development testing capabilities
- Enhanced touch interaction improvements with overscroll-none and touch-none classes
- Added detailed coverage of DynamicBackground integration and deck styling system

## Table of Contents
1. Introduction
2. Project Structure
3. Core Components
4. Architecture Overview
5. Detailed Component Analysis
6. Dependency Analysis
7. Performance Considerations
8. Troubleshooting Guide
9. Conclusion

## Introduction
This document explains the preview system used to locally visualize parallax cards without touching production data or databases. It covers how local assets are generated, served through development-only API routes, and rendered with interactive 3D effects. The system now includes an enhanced loading page with sophisticated loading interface that replaces previous temporary implementations, featuring proper card areas, controls, background effects, and real-time animation tuning capabilities.

## Project Structure
The preview system is a self-contained development feature with enhanced loading capabilities:
- A Python pipeline generates foreground PNGs and depth maps from source images and writes a manifest.
- Next.js API routes serve the manifest and image files only in development.
- React components render an interactive card stack with Three.js-powered parallax and gesture-driven swipes.
- Enhanced loading page provides sophisticated loading interface with real-time animation tuning panel.

```mermaid
graph TB
subgraph "Asset Pipeline"
P["pipeline.py"] --> M["local-work/parallax/manifest.json"]
P --> F["local-work/parallax/<list>/<name>.png"]
P --> D["local-work/parallax/<list>/<name>-depth.png"]
end
subgraph "Next.js Dev Server"
R1["/api/preview/parallax/manifest"] --> M
R2["/api/preview/parallax/file/*"] --> F
R2 --> D
end
subgraph "Enhanced Frontend"
V["PreviewSwipePage"] --> C["PreviewDeck"]
L["PreviewLoadingPage"] --> LC["LoadingCards"]
LC --> DB["DynamicBackground"]
C --> K["ParallaxSwipeCard"]
K --> T["Three.js Scene"]
DB --> DS["Deck Styling System"]
end
V --> |fetch| R1
C --> |preload images| F
K --> |render| T
L --> |tuning panel| LC
```

**Diagram sources**
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [src/app/[lang]/preview/swipe/page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)
- [src/app/[lang]/preview/loading/page.tsx:57-311](file://src/app/[lang]/preview/loading/page.tsx#L57-L311)
- [src/components/preview/PreviewDeck.tsx:64-123](file://src/components/preview/PreviewDeck.tsx#L64-L123)
- [src/components/preview/ParallaxSwipeCard.tsx:242-314](file://src/components/preview/ParallaxSwipeCard.tsx#L242-L314)

**Section sources**
- [package.json:5-18](file://package.json#L5-L18)
- [src/app/[lang]/preview/swipe/page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)
- [src/app/[lang]/preview/loading/page.tsx:57-311](file://src/app/[lang]/preview/loading/page.tsx#L57-L311)
- [src/components/preview/PreviewDeck.tsx:64-123](file://src/components/preview/PreviewDeck.tsx#L64-L123)
- [src/components/preview/ParallaxSwipeCard.tsx:242-314](file://src/components/preview/ParallaxSwipeCard.tsx#L242-L314)
- [src/lib/parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)

## Core Components
- PreviewSwipePage: Minimal page that mounts the deck UI for local preview with enhanced touch interactions.
- PreviewLoadingPage: Sophisticated loading interface with real-time animation tuning panel positioned in fixed left panel.
- PreviewDeck: Loads the local manifest, preloads upcoming images, manages index, likes/dislikes, and exposes tuning controls for motion parameters.
- LoadingCards: Advanced loading animation component with comprehensive tuning options including scale, timing, easing, and vibration effects.
- ParallaxSwipeCard: Implements pointer interactions, a Three.js scene with custom shaders for depth-based parallax, swipe animations, stamp overlays, and sound/emoji feedback.
- DynamicBackground: Animated background system with gradient mesh effects and velocity-responsive playback rates.
- parallaxPreview helpers: Types, default motion parameters, and utilities to fetch the local manifest and map file paths.
- Dev-only API routes: Serve the manifest and image files from local-work/parallax, guarded by environment checks and path validation.
- Image pipeline: Generates per-image foregrounds and depth maps and writes a manifest consumed by the frontend.

**Section sources**
- [src/app/[lang]/preview/swipe/page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)
- [src/app/[lang]/preview/loading/page.tsx:57-311](file://src/app/[lang]/preview/loading/page.tsx#L57-L311)
- [src/components/preview/PreviewDeck.tsx:64-123](file://src/components/preview/PreviewDeck.tsx#L64-L123)
- [src/components/LoadingCards.tsx:182-826](file://src/components/LoadingCards.tsx#L182-L826)
- [src/components/preview/ParallaxSwipeCard.tsx:133-177](file://src/components/preview/ParallaxSwipeCard.tsx#L133-L177)
- [src/components/DynamicBackground.tsx:28-122](file://src/components/DynamicBackground.tsx#L28-L122)
- [src/lib/parallaxPreview.ts:5-89](file://src/lib/parallaxPreview.ts#L5-L89)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [scripts/image-pipeline/pipeline.py:295-359](file://scripts/image-pipeline/pipeline.py#L295-L359)

## Architecture Overview
The preview system isolates visual iteration from production data with enhanced loading capabilities:
- The Python pipeline produces assets under local-work/parallax and a manifest.
- Next.js dev server exposes two endpoints restricted to development mode.
- The React UI fetches the manifest, preloads images, and renders a Three.js-backed card with depth-aware parallax.
- Enhanced loading page provides sophisticated interface with real-time animation tuning panel for development testing.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "PreviewLoadingPage"
participant Deck as "PreviewDeck"
participant API as "Manifest Route"
participant FileAPI as "File Route"
participant Card as "ParallaxSwipeCard"
participant Loader as "LoadingCards"
participant Three as "Three.js Renderer"
User->>Page : Open /[lang]/preview/loading
Page->>Loader : Render animated loading with tuning
Loader->>Loader : Apply real-time animation adjustments
User->>Deck : Open /[lang]/preview/swipe
Deck->>API : GET /api/preview/parallax/manifest
API-->>Deck : JSON manifest
Deck->>Deck : Preload next N images
Deck->>Card : Mount active card with params
Card->>Three : Create scene, textures, shader uniforms
User->>Card : Pointer drag / release
Card->>Card : Compute tilt, velocity, swipe animation
Card->>Three : Update uniforms and render frame
Card-->>Deck : onSwipe(direction), onDrag(intensity), onSwipeProgress(progress)
Deck-->>User : Update stats, background, progress
```

**Diagram sources**
- [src/app/[lang]/preview/swipe/page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)
- [src/app/[lang]/preview/loading/page.tsx:57-311](file://src/app/[lang]/preview/loading/page.tsx#L57-L311)
- [src/components/preview/PreviewDeck.tsx:93-123](file://src/components/preview/PreviewDeck.tsx#L93-L123)
- [src/lib/parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [src/components/preview/ParallaxSwipeCard.tsx:242-314](file://src/components/preview/ParallaxSwipeCard.tsx#L242-L314)
- [src/components/preview/ParallaxSwipeCard.tsx:460-657](file://src/components/preview/ParallaxSwipeCard.tsx#L460-L657)

## Detailed Component Analysis

### PreviewSwipePage
- Purpose: Hosts the preview deck within a full-height container with enhanced touch interactions using overscroll-none and touch-none classes for better cross-device experience.
- Behavior: Renders the PreviewDeck component inside a layout-friendly wrapper with improved mobile support.

**Updated** Enhanced with overscroll-none and touch-none classes for better cross-device experience.

**Section sources**
- [src/app/[lang]/preview/swipe/page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)

### PreviewLoadingPage
- Purpose: Provides sophisticated loading interface with real-time animation tuning panel for development testing.
- Features: Fixed positioning panel on left side with comprehensive animation controls including size slider, timing controls, easing options, and vibration settings.
- Integration: Uses deck's styling system with proper card areas, controls, and background effects via DynamicBackground component.

**New** Comprehensive loading interface replacing previous temporary implementation with advanced animation tuning capabilities.

```mermaid
flowchart TD
Start(["Mount PreviewLoadingPage"]) --> Panel["Render fixed left panel"]
Panel --> Controls["Animation controls (size, timing, easing)"]
Controls --> Tuning["Real-time tuning updates"]
Tuning --> Loader["LoadingCards component"]
Loader --> Background["DynamicBackground"]
Background --> DeckStyles["Deck styling system"]
DeckStyles --> Display["Enhanced loading display"]
```

**Diagram sources**
- [src/app/[lang]/preview/loading/page.tsx:57-311](file://src/app/[lang]/preview/loading/page.tsx#L57-L311)
- [src/components/LoadingCards.tsx:182-826](file://src/components/LoadingCards.tsx#L182-L826)
- [src/components/DynamicBackground.tsx:28-122](file://src/components/DynamicBackground.tsx#L28-L122)
- [src/components/Deck.module.css:3-103](file://src/components/Deck.module.css#L3-L103)

**Section sources**
- [src/app/[lang]/preview/loading/page.tsx:57-311](file://src/app/[lang]/preview/loading/page.tsx#L57-L311)

### LoadingCards
- Purpose: Advanced loading animation component with comprehensive tuning options for development testing.
- Features: Real-time animation size slider, timing controls, easing options, vibration effects, and pause configurations.
- Integration: Seamlessly integrates with deck styling system and supports responsive sizing.

**New** Sophisticated loading animation component with extensive tuning capabilities for real-time development testing.

**Section sources**
- [src/components/LoadingCards.tsx:182-826](file://src/components/LoadingCards.tsx#L182-L826)

### DynamicBackground
- Purpose: Provides animated background effects with gradient mesh and velocity-responsive playback rates.
- Features: Multi-layered radial gradients, blur effects, and smooth animations that respond to user interaction velocity.
- Integration: Used in loading page to provide consistent visual experience with the main deck interface.

**New** Background effect system enhancing the loading page visual experience.

**Section sources**
- [src/components/DynamicBackground.tsx:28-122](file://src/components/DynamicBackground.tsx#L28-L122)

### PreviewDeck
- Data loading: Fetches the local manifest via the dev-only API and converts it into PreviewCard objects.
- Preloading: Preloads upcoming card images (foreground and optional depth) to avoid network stalls during swipes.
- Interaction: Tracks swipe direction counts, keyboard shortcuts, and exposes a "Tuning" panel to adjust motion parameters in real time.
- Error states: Shows loading skeleton and fallback when no cards are available or the manifest is missing.

```mermaid
flowchart TD
Start(["Mount PreviewDeck"]) --> Load["Fetch manifest"]
Load --> Loaded{"Load success?"}
Loaded -- No --> Error["Show 'Preview unavailable'"]
Loaded -- Yes --> Preload["Preload next N images"]
Preload --> Render["Render card stack"]
Render --> Interact{"User interaction?"}
Interact -- Swipe --> Update["Update index, counts, progress"]
Interact -- Tune --> Params["Adjust motion params"]
Update --> Render
Params --> Render
```

**Diagram sources**
- [src/components/preview/PreviewDeck.tsx:93-123](file://src/components/preview/PreviewDeck.tsx#L93-L123)
- [src/components/preview/PreviewDeck.tsx:125-162](file://src/components/preview/PreviewDeck.tsx#L125-L162)
- [src/components/preview/PreviewDeck.tsx:167-188](file://src/components/preview/PreviewDeck.tsx#L167-L188)
- [src/components/preview/PreviewDeck.tsx:266-299](file://src/components/preview/PreviewDeck.tsx#L266-L299)

**Section sources**
- [src/components/preview/PreviewDeck.tsx:64-123](file://src/components/preview/PreviewDeck.tsx#L64-L123)
- [src/components/preview/PreviewDeck.tsx:125-162](file://src/components/preview/PreviewDeck.tsx#L125-L162)
- [src/components/preview/PreviewDeck.tsx:167-188](file://src/components/preview/PreviewDeck.tsx#L167-L188)
- [src/components/preview/PreviewDeck.tsx:238-299](file://src/components/preview/PreviewDeck.tsx#L238-L299)

### ParallaxSwipeCard
- Three.js scene: Creates textures from foreground and optional depth images; configures a ShaderMaterial with vertex and fragment shaders that apply depth-based displacement.
- Motion model: Maintains tilt, orbit, hover state, spring-damped position, rotation, scale, and ambient sway/breathe.
- Swipe logic: Detects pointer drag, computes thresholds based on viewport, triggers animated exit with duration derived from release speed, and emits swipe events.
- Feedback: Plays sounds, shows stamps ("LIKE", "NOPE"), triggers emoji overlays, and reports drag intensity and swipe progress to the parent.

```mermaid
classDiagram
class ParallaxSwipeCard {
+id : string
+name : string
+imageSrc : string
+depthSrc? : string
+kind : "cutout" | "scene"
+params : MotionParams
+invertDepth : boolean
+dealIn : boolean
+stageRef : RefObject
+onSwipe(direction, id)
+onDrag(intensity)
+onSwipeProgress(progress)
}
class ThreeObjects {
+renderer
+scene
+camera
+material
+mesh
+hasDepth : boolean
}
ParallaxSwipeCard --> ThreeObjects : "creates and updates"
```

**Diagram sources**
- [src/components/preview/ParallaxSwipeCard.tsx:38-55](file://src/components/preview/ParallaxSwipeCard.tsx#L38-L55)
- [src/components/preview/ParallaxSwipeCard.tsx:105-112](file://src/components/preview/ParallaxSwipeCard.tsx#L105-L112)
- [src/components/preview/ParallaxSwipeCard.tsx:242-314](file://src/components/preview/ParallaxSwipeCard.tsx#L242-L314)

**Section sources**
- [src/components/preview/ParallaxSwipeCard.tsx:133-177](file://src/components/preview/ParallaxSwipeCard.tsx#L133-L177)
- [src/components/preview/ParallaxSwipeCard.tsx:242-314](file://src/components/preview/ParallaxSwipeCard.tsx#L242-L314)
- [src/components/preview/ParallaxSwipeCard.tsx:316-458](file://src/components/preview/ParallaxSwipeCard.tsx#L316-L458)
- [src/components/preview/ParallaxSwipeCard.tsx:460-657](file://src/components/preview/ParallaxSwipeCard.tsx#L460-L657)

### parallaxPreview Helpers
- Types define card kinds and motion parameters.
- fetchPreviewCards retrieves the manifest and maps relative file paths to dev-only URLs.
- Constants expose defaults and rendering constants used by the card component.

**Section sources**
- [src/lib/parallaxPreview.ts:5-89](file://src/lib/parallaxPreview.ts#L5-L89)

### Dev-only API Routes
- Manifest route: Returns the local manifest only in development; otherwise returns 404.
- File route: Serves PNGs from local-work/parallax with strict path validation and extension checks; disabled outside development.

**Section sources**
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)

### Image Pipeline
- Classification: Determines whether images are already transparent, have solid borders, or contain real backgrounds.
- Matting and depth: Applies background removal where appropriate and predicts depth maps using a dedicated model.
- Output: Writes per-image PNGs, depth maps, per-list reports, and a consolidated manifest consumed by the frontend.

```mermaid
flowchart TD
In["Input images"] --> Classify["Classify image type"]
Classify --> Transparent{"Already transparent?"}
Transparent -- Yes --> CopyFG["Copy as-is"]
Transparent -- No --> Solid{"Solid border?"}
Solid -- Yes --> Matting["Matting + trim"]
Solid -- No --> KeepArt["Keep artwork intact"]
CopyFG --> Depth["Predict depth"]
Matting --> Depth
KeepArt --> Depth
Depth --> OutPNG["Write fg.png and -depth.png"]
OutPNG --> Manifest["Aggregate manifest.json"]
```

**Diagram sources**
- [scripts/image-pipeline/pipeline.py:77-98](file://scripts/image-pipeline/pipeline.py#L77-L98)
- [scripts/image-pipeline/pipeline.py:295-359](file://scripts/image-pipeline/pipeline.py#L295-L359)
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)

**Section sources**
- [scripts/image-pipeline/pipeline.py:77-98](file://scripts/image-pipeline/pipeline.py#L77-L98)
- [scripts/image-pipeline/pipeline.py:295-359](file://scripts/image-pipeline/pipeline.py#L295-L359)
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)

## Dependency Analysis
- Frontend depends on:
  - parallaxPreview types and fetcher
  - constants for thresholds and animation durations
  - Three.js for rendering
  - Enhanced loading components for sophisticated loading interface
- API routes depend on:
  - filesystem access to local-work/parallax
  - environment check to restrict to development
- Pipeline depends on:
  - torch, PIL, transformers, and optional DA3 sources
  - outputs consumed by API routes and frontend

```mermaid
graph LR
Deck["PreviewDeck"] --> Lib["parallaxPreview.ts"]
Deck --> Const["constants (thresholds)"]
Card["ParallaxSwipeCard"] --> Three["three"]
Card --> Sound["useSoundEffects"]
Card --> Emoji["useEmoji"]
Lib --> API["/api/preview/parallax/manifest"]
API --> FS["local-work/parallax/manifest.json"]
Card --> FileAPI["/api/preview/parallax/file/*"]
FileAPI --> FS
FS --> Pipeline["pipeline.py"]
Loader["LoadingCards"] --> DeckStyles["Deck.module.css"]
Loader --> DynamicBG["DynamicBackground"]
```

**Diagram sources**
- [src/components/preview/PreviewDeck.tsx:14-25](file://src/components/preview/PreviewDeck.tsx#L14-L25)
- [src/components/preview/ParallaxSwipeCard.tsx:3-8](file://src/components/preview/ParallaxSwipeCard.tsx#L3-L8)
- [src/lib/parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)
- [src/components/LoadingCards.tsx:182-826](file://src/components/LoadingCards.tsx#L182-L826)
- [src/components/DynamicBackground.tsx:28-122](file://src/components/DynamicBackground.tsx#L28-L122)

**Section sources**
- [src/components/preview/PreviewDeck.tsx:14-25](file://src/components/preview/PreviewDeck.tsx#L14-L25)
- [src/components/preview/ParallaxSwipeCard.tsx:3-8](file://src/components/preview/ParallaxSwipeCard.tsx#L3-L8)
- [src/lib/parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)

## Performance Considerations
- Preloading: The deck preloads upcoming images to minimize latency during swipes.
- Throttled callbacks: Drag intensity and swipe progress are reported with change thresholds to avoid excessive re-renders.
- Efficient rendering: The Three.js scene uses orthographic projection and minimal geometry; segment count scales with depth availability.
- Asset size: Ensure generated PNGs and depth maps are appropriately sized to balance quality and memory usage.
- Development-only endpoints: API routes return 404 outside development to prevent accidental production usage.
- Enhanced loading performance: LoadingCards component uses requestAnimationFrame for smooth animations and efficient DOM manipulation.
- Touch optimization: Overscroll-none and touch-none classes improve mobile performance and prevent unwanted scroll behaviors.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Missing manifest: If the preview shows "Preview unavailable," ensure the pipeline has run and produced local-work/parallax/manifest.json.
- Empty deck: Verify that the list folders exist under local-work/apr-lists and that the pipeline completed successfully.
- File not found errors: Confirm that image filenames match those referenced in the manifest and that they reside under local-work/parallax.
- Environment guard: API routes are disabled outside development; ensure you are running the dev server.
- Path security: The file route rejects non-PNG files and invalid paths; verify requested segments and extensions.
- Loading page issues: Check that LoadingCards component receives proper tuning props and that DynamicBackground colors are valid.
- Animation tuning problems: Verify that the fixed panel is properly positioned and that CSS variables for navbar height are correctly set.

**Section sources**
- [src/components/preview/PreviewDeck.tsx:167-188](file://src/components/preview/PreviewDeck.tsx#L167-L188)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:13-26](file://src/app/api/preview/parallax/file/[...path]/route.ts#L13-L26)
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)
- [src/app/[lang]/preview/loading/page.tsx:115-120](file://src/app/[lang]/preview/loading/page.tsx#L115-L120)

## Conclusion
The preview system enables rapid, safe iteration on card visuals and interactions without affecting production data. By combining a robust asset pipeline, guarded API routes, a high-performance Three.js renderer, and an enhanced loading interface with sophisticated animation tuning capabilities, developers can tune motion parameters and validate user experience locally. The new loading page provides a professional interface for testing loading states and animations in real-time, while improved touch interactions ensure optimal performance across devices. Use the provided troubleshooting steps to diagnose common issues and maintain smooth performance during development.