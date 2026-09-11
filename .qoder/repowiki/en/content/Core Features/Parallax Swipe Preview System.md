# Parallax Swipe Preview System

<cite>
**Referenced Files in This Document**
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [parallaxCore.ts](file://src/components/parallax/parallaxCore.ts)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [PreviewDeck.tsx](file://src/components/preview/PreviewDeck.tsx)
- [page.tsx](file://src/app/[lang]/preview/swipe/page.tsx)
- [parallaxPreview.ts](file://src/lib/parallaxPreview.ts)
- [constants.ts](file://src/lib/constants.ts)
- [groups.ts](file://src/lib/tuning/groups.ts)
- [manifest/route.ts](file://src/app/api/preview/parallax/manifest/route.ts)
- [file route.ts](file://src/app/api/preview/parallax/file/[...path]/route.ts)
- [TuningPanel.tsx](file://src/components/preview/TuningPanel.tsx)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [loading page.tsx](file://src/app/[lang]/preview/loading/page.tsx)
- [useCardHoverTracking.ts](file://src/hooks/useCardHoverTracking.ts)
</cite>

## Update Summary
**Changes Made**
- Major architectural overhaul of holographic foil rendering system with unified time-evolving rainbow field replacing per-shape coloring
- Addition of comprehensive topographic micro-relief system featuring five heightfield algorithms (Perlin noise, Simplex noise, FBM, ridged multifractal, Voronoi cells)
- Enhanced visual quality improvements including sharper ring borders and increased tilt weight for more dynamic foil effects
- Complete removal of star-glint sparkle system in favor of streamlined procedural generation
- New UI controls for holo texture selection allowing real-time switching between different heightfield algorithms
- Improved holographic parameter control with enhanced depth coupling and micro-relief strength

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Unified Adaptive Color Algorithm System](#unified-adaptive-color-algorithm-system)
7. [Per-Card Depth Clamping and Edge Jump Detection](#per-card-depth-clamping-and-edge-jump-detection)
8. [Edge Smoothing System](#edge-smoothing-system)
9. [Per-Card Tuning Override System](#per-card-tuning-override-system)
10. [Enhanced User Interface](#enhanced-user-interface)
11. [Optimized Loading Animations](#optimized-loading-animations)
12. [Depth Compression Controls](#depth-compression-controls)
13. [Scene Handoff System](#scene-handoff-system)
14. [Card Edition System](#card-edition-system)
15. [Dependency Analysis](#dependency-analysis)
16. [Performance Considerations](#performance-considerations)
17. [Troubleshooting Guide](#troubleshooting-guide)
18. [Conclusion](#conclusion)

## Introduction
This document explains the Parallax Swipe Preview System used to interactively preview cards with depth-based parallax, 3D tilt, and swipe gestures. The system has undergone a major architectural overhaul to achieve production-preview parity, unifying the SwipeCard component across both development and production environments. It provides:
- A draggable, tilting card with ambient motion and auto-orbit when idle
- Depth-map-driven parallax with configurable strength and inversion
- Comprehensive unified adaptive color algorithm system with ten distinct algorithms, featuring Khronos PBR Neutral as the default algorithm for optimal color processing
- Per-card parallax depth clamping system with edge jump detection that automatically scales depth gain to prevent visual artifacts during parallax rendering
- Advanced edge smoothing system with ring-limited mip-LOD depth blending and dual-depth sampling that eliminates staircase artifacts at silhouette boundaries
- Self-contained ParallaxCanvas component providing Three.js-based 3D experiences with depth-based animations, pointer-driven depth shifting, idle auto-orbit animations, and hologram floating effects
- Scene handoff system that eliminates white flash during card promotions through frozen surface registry and canvas reparenting
- Robust CORS handling for cross-origin image loading with automatic fallback to flat image rendering when WebGL fails
- **Updated**: Enhanced motion parameters including entryRamp for smooth auto-orbit transitions and bubbly grab interaction with GRAB_BUBBLE_SCALE for improved user feedback
- **Updated**: Improved release settling physics with resettleRatio parameter for more natural loading card behavior
- **New**: Unified hover tracking system via useCardHoverTracking hook that eliminates dual-tracking synchronization issues between card tilt and parallax effects
- **New**: Comprehensive card edition system with procedural holographic foil effects including circle holo (cosmo rings) and firework holo (crystal burst) variants

## Project Structure
The preview system spans UI components, a client-side page, data fetching helpers, and development-only API routes with unified architecture supporting both production and preview environments.

```mermaid
graph TB
Page["Page<br/>src/app/[lang]/preview/swipe/page.tsx"]
Deck["PreviewDeck<br/>src/components/preview/PreviewDeck.tsx"]
ProductionDeck["Deck<br/>src/components/Deck.tsx"]
Card["SwipeCard<br/>src/components/SwipeCard.tsx"]
ParallaxCanvas["ParallaxCanvas<br/>src/components/parallax/ParallaxCanvas.tsx"]
ParallaxCore["parallaxCore<br/>src/components/parallax/parallaxCore.ts"]
Lib["parallaxPreview.ts<br/>src/lib/parallaxPreview.ts"]
Consts["constants.ts<br/>src/lib/constants.ts"]
Groups["tuning groups.ts<br/>src/lib/tuning/groups.ts"]
ManifestAPI["Manifest API<br/>src/app/api/preview/parallax/manifest/route.ts"]
FileAPI["File API<br/>src/app/api/preview/parallax/file/[...path]/route.ts"]
Tuning["TuningPanel<br/>src/components/preview/TuningPanel.tsx"]
Loading["LoadingCards<br/>src/components/LoadingCards.tsx"]
HoverHook["useCardHoverTracking<br/>src/hooks/useCardHoverTracking.ts"]
Page --> Deck
Page --> ProductionDeck
Deck --> Card
ProductionDeck --> Card
Card --> ParallaxCanvas
Card --> Consts
Deck --> Lib
Deck --> Groups
Deck --> Tuning
Deck --> Loading
ParallaxCanvas --> ParallaxCore
ParallaxCore --> Lib
ParallaxCore --> Consts
Lib --> ManifestAPI
Lib --> FileAPI
Tuning --> Loading
Card --> HoverHook
ParallaxCanvas --> Card
```

**Diagram sources**
- [page.tsx:1-13](file://src/app/[lang]/preview/swipe/page.tsx#L1-L13)
- [PreviewDeck.tsx:1-394](file://src/components/preview/PreviewDeck.tsx#L1-L394)
- [Deck.tsx:1-384](file://src/components/Deck.tsx#L1-L384)
- [SwipeCard.tsx:1-784](file://src/components/SwipeCard.tsx#L1-L784)
- [ParallaxCanvas.tsx:1-607](file://src/components/parallax/ParallaxCanvas.tsx#L1-L607)
- [parallaxCore.ts:1-868](file://src/components/parallax/parallaxCore.ts#L1-L868)
- [parallaxPreview.ts:1-236](file://src/lib/parallaxPreview.ts#L1-L236)
- [constants.ts:1-29](file://src/lib/constants.ts#L1-L29)
- [groups.ts:1-127](file://src/lib/tuning/groups.ts#L1-L127)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [TuningPanel.tsx:1-187](file://src/components/preview/TuningPanel.tsx#L1-L187)
- [LoadingCards.tsx:1-1157](file://src/components/LoadingCards.tsx#L1-L1157)
- [useCardHoverTracking.ts:1-72](file://src/hooks/useCardHoverTracking.ts#L1-L72)

**Section sources**
- [page.tsx:1-13](file://src/app/[lang]/preview/swipe/page.tsx#L1-L13)
- [PreviewDeck.tsx:1-394](file://src/components/preview/PreviewDeck.tsx#L1-L394)
- [Deck.tsx:1-384](file://src/components/Deck.tsx#L1-L384)
- [SwipeCard.tsx:1-784](file://src/components/SwipeCard.tsx#L1-L784)
- [ParallaxCanvas.tsx:1-607](file://src/components/parallax/ParallaxCanvas.tsx#L1-L607)
- [parallaxCore.ts:1-868](file://src/components/parallax/parallaxCore.ts#L1-L868)
- [parallaxPreview.ts:1-236](file://src/lib/parallaxPreview.ts#L1-L236)
- [constants.ts:1-29](file://src/lib/constants.ts#L1-L29)
- [groups.ts:1-127](file://src/lib/tuning/groups.ts#L1-L127)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [TuningPanel.tsx:1-187](file://src/components/preview/TuningPanel.tsx#L1-L187)
- [LoadingCards.tsx:1-1157](file://src/components/LoadingCards.tsx#L1-L1157)
- [useCardHoverTracking.ts:1-72](file://src/hooks/useCardHoverTracking.ts#L1-L72)

## Core Components
- **New**: Unified SwipeCard component that serves both production and preview environments, providing sophisticated 3D hover tilt behavior with pointer tracking, exponential easing, and auto-orbit functionality previously exclusive to development preview
- **New**: ParallaxCanvas: Self-contained Three.js-based parallax surface providing depth-based animations, pointer-driven depth shifting, idle auto-orbit animations, and hologram floating effects. Features precomputed statistics support for production optimization, fallback image rendering with enhanced CORS handling, optimized mesh-based vertex displacement rendering, per-card depth clamping with edge jump detection, and advanced edge smoothing with ring-limited mip-LOD depth blending enhanced by edgeJumpSmooth parameter
- **New**: parallaxCore: Shared render core containing depth-displacement vertex shaders, per-algorithm fragment shaders, CPU pixel-statistics passes, adaptive grading derivation, and Three.js scene factory. Consumed by both production and preview components with improved cross-origin image loading and proven mesh rendering
- **Updated**: PreviewDeck: Orchestrates the deck of cards, fetches manifest data, manages current index, preloads upcoming assets, exposes enhanced tuning sliders, and integrates DynamicBackground. Features unified color algorithm dropdown control with Khronos PBR Neutral as the default and previous card navigation, plus edge smoothing controls and edition selection
- **Updated**: Deck: Production deck component now supports parallax-specific props and motion parameters, integrating with the new ParallaxCanvas component for enhanced visual effects
- Data Layer: parallaxPreview.ts defines types and fetch functions; API routes serve manifest and image files from local-work during development
- Styling: Module CSS for layout, transitions, and visual polish with enhanced vanilla reference card positioning and improved cover-fit styling

Key responsibilities:
- Interaction handling: pointer events, thresholds, velocity tracking
- Animation loop: requestAnimationFrame for smooth motion and parallax updates
- Rendering: Three.js scene with custom shaders for depth-aware displacement using proven mesh-based vertex displacement
- **Updated**: Unified adaptive color algorithm system with ten algorithms working together for optimal results, now defaulting to Khronos PBR Neutral for superior color accuracy
- **New**: Per-card depth clamping system with automatic edge jump detection to prevent visual artifacts during parallax rendering
- **New**: Advanced edge smoothing system with ring-limited mip-LOD depth blending and dual-depth sampling to eliminate staircase artifacts at silhouette boundaries, enhanced with edgeJumpSmooth parameter for improved scene card handling
- **New**: Real-time tuning controls via edgeSmoothCells and edgeJumpSmooth parameters for adjusting smoothing footprint size and jump-keyed smoothing threshold
- **New**: Per-card tuning override functionality allowing individual manifest cards to specify edgeSmoothCells, maxEdgeStep, and edgeJumpSmooth parameters for A/B artifact demonstrations
- **New**: Scene handoff system that eliminates white flash during card promotions through frozen surface registry and canvas reparenting
- **Enhanced**: Robust CORS handling for cross-origin image loading with automatic fallback mechanisms and cache poisoning prevention
- **Improved**: Defensive error handling preventing crashes from tainted images or security errors
- **Updated**: Production SwipeCard now includes sophisticated 3D hover tilt system with pointer tracking, exponential easing, and auto-orbit functionality
- **New**: Unified hover tracking system via useCardHoverTracking hook that eliminates dual-tracking synchronization issues between card tilt and parallax effects
- **New**: Comprehensive card edition system with procedural holographic foil effects including circle holo (cosmo rings) and firework holo (crystal burst) variants with real-time parameter control
- Enhanced user interface with navigation controls and comparison displays
- **Updated**: Optimized loading animations with reduced default scale from 1.0 to 0.3 and enhanced release settle timing controls
- State management: React state for UI, refs for per-frame mutable values
- Accessibility: keyboard navigation and ARIA labels

**Section sources**
- [SwipeCard.tsx:1-784](file://src/components/SwipeCard.tsx#L1-L784)
- [ParallaxCanvas.tsx:1-607](file://src/components/parallax/ParallaxCanvas.tsx#L1-L607)
- [parallaxCore.ts:1-868](file://src/components/parallax/parallaxCore.ts#L1-L868)
- [PreviewDeck.tsx:1-394](file://src/components/preview/PreviewDeck.tsx#L1-L394)
- [Deck.tsx:1-384](file://src/components/Deck.tsx#L1-L384)
- [parallaxPreview.ts:1-236](file://src/lib/parallaxPreview.ts#L1-L236)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)

## Architecture Overview
The system follows a layered architecture with enhanced modularity and production-preview parity:
- Presentation layer: Next.js page hosts the PreviewDeck component
- UI orchestration: PreviewDeck manages card lifecycle, user interactions, and unified color algorithm selection with Khronos PBR Neutral as the default
- **Updated**: Proven rendering layer: ParallaxCanvas provides self-contained Three.js rendering with shared parallaxCore for shader logic and statistics computation, using optimized mesh-based vertex displacement rendering with per-card depth clamping and advanced edge smoothing enhanced by edgeJumpSmooth parameter
- **Updated**: Integration layer: Both production (SwipeCard/Deck) and preview (PreviewDeck) components consume the same unified SwipeCard and ParallaxCanvas for consistent rendering
- Data layer: Client calls fetchPreviewCards which requests manifest and images via dev-only API routes

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "Page"
participant Deck as "PreviewDeck/Deck"
participant Card as "SwipeCard"
participant HoverHook as "useCardHoverTracking"
participant Canvas as "ParallaxCanvas"
participant Core as "parallaxCore"
participant Lib as "parallaxPreview.ts"
participant ManifestAPI as "Manifest API"
participant FileAPI as "File API"
User->>Page : Open preview page
Page->>Deck : Render unified deck component
Deck->>Lib : fetchPreviewCards()
Lib->>ManifestAPI : GET /api/preview/parallax/manifest
ManifestAPI-->>Lib : JSON manifest with per-card tuning
Lib-->>Deck : PreviewCard[] with tuning overrides
Deck->>Card : Mount unified SwipeCard component
Card->>HoverHook : Initialize unified hover tracking
HoverHook-->>Card : Normalized pointer coordinates (-1 to 1)
Card->>Canvas : Render ParallaxCanvas with cardTilt prop
Canvas->>Core : Initialize Three.js scene with CORS handling
Core->>FileAPI : Load foreground + depth PNGs with crossOrigin
FileAPI-->>Core : Image data or CORS error
Core->>Core : Compute statistics, edge jump, and derive grading uniforms
Core->>Core : Apply edge smoothing with ring-limited mip-LOD blending and edgeJumpSmooth
Canvas->>Canvas : Run animation loop with orbit + float effects + depth clamping + edge smoothing
Canvas->>Canvas : Scene handoff - deposit/adopt scenes to eliminate white flash
User->>Canvas : Pointer hover/tilt
Canvas->>Canvas : Update uniforms and transform with color algorithm, depth clamping, and edge smoothing including edgeJumpSmooth
User->>Card : Release after threshold
Card->>Deck : onSwipe(direction, id)
Deck->>Deck : Update index and stats
```

**Diagram sources**
- [page.tsx:1-13](file://src/app/[lang]/preview/swipe/page.tsx#L1-L13)
- [PreviewDeck.tsx:85-92](file://src/components/preview/PreviewDeck.tsx#L85-L92)
- [PreviewDeck.tsx:100-114](file://src/components/preview/PreviewDeck.tsx#L100-L114)
- [PreviewDeck.tsx:268-287](file://src/components/preview/PreviewDeck.tsx#L268-L287)
- [SwipeCard.tsx:708-717](file://src/components/SwipeCard.tsx#L708-L717)
- [ParallaxCanvas.tsx:162-199](file://src/components/parallax/ParallaxCanvas.tsx#L162-L199)
- [parallaxCore.ts:535-598](file://src/components/parallax/parallaxCore.ts#L535-L598)
- [parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [file route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [useCardHoverTracking.ts:23-71](file://src/hooks/useCardHoverTracking.ts#L23-L71)

## Detailed Component Analysis

### Unified SwipeCard Component
**New Component**: The unified SwipeCard component now serves both production and preview environments, providing sophisticated 3D hover tilt behavior with pointer tracking, exponential easing, and auto-orbit functionality previously exclusive to development preview.

Responsibilities:
- Initialize Three.js renderer, scene, camera, shader material, and mesh
- Handle pointer events for dragging, tilting, and releasing
- Compute swipe thresholds based on viewport and card width
- Run an animation loop updating transforms, parallax uniforms, and feedback callbacks
- Manage stamp overlays and sounds for like/nope actions
- **Updated**: Implement unified adaptive color algorithm system with ten distinct algorithms and enhanced image statistics computation, now defaulting to Khronos PBR Neutral
- **Updated**: Integrate ParallaxCanvas component for Three.js rendering instead of direct Three.js management
- Calculate per-image histograms and apply adaptive color correction through shader uniforms
- **New**: Pass edgeJumpSmooth parameter to ParallaxCanvas for improved scene card depth discontinuity handling
- **New**: Sophisticated 3D hover tilt system with pointer tracking, exponential easing, and auto-orbit functionality
- **New**: Bubbly grab pop effect with GRAB_BUBBLE_SCALE for improved user feedback during drag interactions
- **New**: Unified hover tracking via useCardHoverTracking hook that eliminates dual-tracking synchronization issues

Key implementation patterns:
- Refs for per-frame mutable state to avoid re-renders
- Exponential smoothing for tilt, position, rotation, and scale
- Threshold-based progress reporting to reduce render storms
- **Updated**: Delegates Three.js rendering to ParallaxCanvas while managing swipe interactions
- Custom vertex/fragment shaders for depth-aware parallax with adaptive color processing
- Responsive behavior for phone viewports
- Per-image statistics analysis including luminance histogram, channel sums, and log-average luminance for automatic parameter derivation
- Ten unified color algorithms working together for optimal results, with Khronos PBR Neutral providing superior default color accuracy
- **Updated**: Uses optimized mesh-based vertex displacement rendering through ParallaxCanvas with edgeJumpSmooth support
- **New**: Centralized pointer tracking with normalized coordinates (-1 to 1 range) ensures perfect synchronization between card body tilt and parallax depth shifts

```mermaid
flowchart TD
Start(["Pointer Down"]) --> CheckBusy{"Is busy?"}
CheckBusy --> |Yes| End(["Ignore"])
CheckBusy --> |No| SetHeld["Set held=true<br/>Capture pointer"]
SetHeld --> Move["On Pointer Move<br/>Update tiltTarget and posTarget"]
Move --> HoverTrack["useCardHoverTracking<br/>Normalized coords (-1 to 1)"]
HoverTrack --> Up["On Pointer Up"]
Up --> Threshold{"Abs(pos.x) >= threshold?"}
Threshold --> |Yes| BeginSwipe["beginSwipe(direction, velocity)"]
Threshold --> |No| Reset["Reset posTarget to 0"]
BeginSwipe --> Animate["Animation Loop<br/>ease out and call onSwipe"]
Reset --> End
```

**Diagram sources**
- [SwipeCard.tsx:592-680](file://src/components/SwipeCard.tsx#L592-L680)
- [SwipeCard.tsx:520-572](file://src/components/SwipeCard.tsx#L520-L572)
- [SwipeCard.tsx:683-1063](file://src/components/SwipeCard.tsx#L683-L1063)
- [useCardHoverTracking.ts:23-71](file://src/hooks/useCardHoverTracking.ts#L23-L71)

**Section sources**
- [SwipeCard.tsx:1-784](file://src/components/SwipeCard.tsx#L1-L784)

### ParallaxCanvas
**New Component**: Self-contained Three.js-based parallax surface that owns everything about the animated image including the scene, pointer-driven depth shift, idle auto-orbit, ambient hologram float, and soft subject shadow. Deliberately knows nothing about swiping, dragging the card body, stamps, emoji or sound - the surrounding card keeps owning those.

Responsibilities:
- Initialize Three.js renderer, scene, camera, shader material, and mesh
- Handle window-level pointer events for hovering over the surface to steer parallax
- Compute per-image statistics and derive grading uniforms for color correction
- Run animation loop updating transforms, parallax uniforms, and hologram floating effects
- Manage fallback image rendering when WebGL fails with enhanced CORS handling
- Support precomputed statistics for production optimization
- Provide subject shadow effects for cutout subjects
- **New**: Implement per-card depth clamping with edge jump detection to prevent visual artifacts
- **New**: Apply advanced edge smoothing with ring-limited mip-LOD depth blending and dual-depth sampling enhanced by edgeJumpSmooth parameter
- **New**: Scene handoff system that eliminates white flash during card promotions through frozen surface registry and canvas reparenting
- **Enhanced**: Defensive error handling with try/catch blocks preventing crashes from tainted images
- **Improved**: Robust CORS handling for cross-origin image loading with automatic fallback
- **Updated**: Optimized mesh-based vertex displacement rendering for proven performance
- **New**: Comprehensive card edition system with procedural holographic foil effects including circle holo and firework holo variants

Key implementation patterns:
- Window-level pointer event listeners for seamless tracking during card drag
- Exponential smoothing for tilt, position, rotation, and scale
- Precomputed statistics support to skip expensive getImageData calls in production
- Hologram-style desync: cutout subjects float independently with ambient sway/scale
- Balatro-style shadow tracking with lag and softening as card lifts
- Graceful fallback to flat image rendering when WebGL unavailable
- **New**: Per-card safety clamp that predicts silhouette staircase/stretch amplitude and scales depth term accordingly
- **New**: Live edge-smoothing band adjustment via grid-relative footprint calculation with edgeJumpSmooth parameter
- **New**: Scene handoff registry with bounded capacity (HANDED_OFF_MAX = 2) for memory management
- **New**: State-free renderFrame() function enabling synchronous rendering during promotion
- **Enhanced**: Try/catch error handling around Three.js rendering to prevent SecurityError crashes
- **Improved**: Cross-origin image loading with anonymous CORS mode for better compatibility
- **Updated**: Optimized mesh-based vertex displacement rendering with PLANE_SEGMENTS (160) for efficient GPU acceleration
- **New**: Comprehensive card edition system with procedural holographic foil effects and real-time parameter control

```mermaid
flowchart TD
Start(["Pointer Event"]) --> CheckHover{"Inside canvas?"}
CheckHover --> |Yes| SetTarget["Set tiltTarget based on position"]
CheckHover --> |No| ResetTarget["Reset tiltTarget to 0"]
SetTarget --> Animate["Animation Loop"]
ResetTarget --> Animate
Animate --> Orbit{"Not hovering?"}
Orbit --> |Yes| AutoOrbit["Compute auto-orbit targets"]
Orbit --> |No| UseHover["Use hover targets"]
AutoOrbit --> DepthClamp["Apply depth clamping with edge jump detection"]
UseHover --> DepthClamp
DepthClamp --> EdgeSmooth["Apply edge smoothing with ring-limited mip-LOD blending and edgeJumpSmooth"]
EdgeSmooth --> UpdateUniforms["Update Three.js uniforms including uEdition and holoParams"]
UpdateUniforms --> FloatEffect["Apply hologram float effect"]
FloatEffect --> Shadow["Update subject shadow"]
Shadow --> Render["Render Three.js scene with error handling"]
Render --> ErrorCheck{"Render successful?"}
ErrorCheck --> |Yes| Continue["Continue animation"]
ErrorCheck --> |No| Fallback["Show flat image fallback"]
Fallback --> Continue
```

**Diagram sources**
- [ParallaxCanvas.tsx:118-152](file://src/components/parallax/ParallaxCanvas.tsx#L118-L152)
- [ParallaxCanvas.tsx:223-354](file://src/components/parallax/ParallaxCanvas.tsx#L223-L354)
- [ParallaxCanvas.tsx:305-315](file://src/components/parallax/ParallaxCanvas.tsx#L305-L315)

**Section sources**
- [ParallaxCanvas.tsx:1-607](file://src/components/parallax/ParallaxCanvas.tsx#L1-L607)

### parallaxCore
**New Component**: Shared render core containing all Three.js logic, shaders, and statistics computation. Pure functions with no React or DOM ownership, consumed by both production and preview components.

Responsibilities:
- Define depth-displacement vertex shaders for parallax effects with advanced edge smoothing enhanced by edgeJumpSmooth parameter
- Build per-algorithm fragment shaders for color correction
- Compute CPU-side depth statistics over masked foreground areas
- Calculate image statistics including histograms, channel sums, and log-average luminance
- Derive adaptive grading uniforms from image statistics
- Create Three.js scenes with proper configuration and disposal
- **New**: Implement edge jump detection for silhouette depth discontinuity measurement
- **New**: Implement ring-limited mip-LOD depth blending for edge smoothing with jump-keyed smoothing threshold
- **Enhanced**: Improved cross-origin image loading with CORS support for Cloudflare r2.dev and other restricted sources
- **Updated**: Optimized mesh-based vertex displacement rendering with proven performance characteristics
- **New**: Comprehensive card edition system with procedural holographic foil effects including circle holo (cosmo rings) and firework holo (crystal burst) variants

Key implementation patterns:
- Shader-based parallax with combined rigid float base and depth differential motion
- Ten distinct color algorithms with automatic parameter derivation from image statistics
- Efficient pixel-by-pixel analysis using lookup tables for sRGB to linear conversion
- Proper resource disposal to prevent memory leaks
- Wire format support for precomputed statistics from Modal pipeline
- **New**: Edge jump calculation using percentile analysis of depth gradients at silhouette boundaries
- **New**: Dual-depth sampling with sharp field (mip-0) and smoothed field (mip-N) blending enhanced by edgeJumpSmooth parameter
- **New**: Ring weight calculation for coverage-independent depth at mask edges with jump-keyed smoothing
- **Enhanced**: Cross-origin image loading with anonymous CORS mode to prevent tainting WebGL context
- **Updated**: Optimized mesh-based vertex displacement rendering using PLANE_SEGMENTS (160) for efficient GPU acceleration
- **New**: Procedural holographic effects with circle holo (cosmo rings) and firework holo (crystal burst) variants

```mermaid
flowchart TD
Image["Input Image"] --> CORS["Load with CORS<br/>crossOrigin='anonymous'"]
CORS --> Stats["Compute Image Statistics<br/>(histogram, channel sums, log-lum)"]
Stats --> EdgeJump["Compute Edge Jump<br/>(silhouette discontinuity)"]
EdgeJump --> Algorithm["Select Algorithm<br/>(Khronos PBR Neutral default)"]
Algorithm --> Derive["Derive Parameters<br/>from image statistics"]
Derive --> Shader["Build Fragment Shader<br/>with algorithm-specific code"]
Shader --> Scene["Create Three.js Scene<br/>with shader material"]
Scene --> Mesh["Mesh-based Vertex Displacement<br/>PLANE_SEGMENTS = 160"]
Mesh --> EdgeSmooth["Apply Edge Smoothing<br/>(ring-limited mip-LOD blending with edgeJumpSmooth)"]
EdgeSmooth --> HoloEffects["Apply Holographic Effects<br/>(circle holo/firework holo)"]
HoloEffects --> Render["Render with depth parallax"]
```

**Diagram sources**
- [parallaxCore.ts:146-208](file://src/components/parallax/parallaxCore.ts#L146-L208)
- [parallaxCore.ts:535-598](file://src/components/parallax/parallaxCore.ts#L535-L598)
- [parallaxCore.ts:242-275](file://src/components/parallax/parallaxCore.ts#L242-L275)
- [parallaxCore.ts:341-399](file://src/components/parallax/parallaxCore.ts#L341-L399)
- [parallaxCore.ts:180-301](file://src/components/parallax/parallaxCore.ts#L180-L301)

**Section sources**
- [parallaxCore.ts:1-868](file://src/components/parallax/parallaxCore.ts#L1-L868)

### PreviewDeck
**Updated**: Orchestrates the deck of cards, fetches manifest data, manages current index, preloads upcoming assets, exposes enhanced tuning sliders, and integrates DynamicBackground. Features unified color algorithm dropdown control with Khronos PBR Neutral as the default and previous card navigation. **Updated**: Now implements per-card tuning override functionality that allows individual manifest cards to specify edgeSmoothCells, maxEdgeStep, and edgeJumpSmooth parameters for A/B artifact demonstrations. **Enhanced**: Improved visual comparison accuracy with fixed scaling using --actual-card-width CSS variable and new .staticImageCover class for precise vanilla reference card rendering. **New**: Added comprehensive edition selection with holographic foil effects including circle holo and firework holo variants with real-time parameter control.

Data flow:
- On mount, fetch manifest and map to PreviewCard objects
- Preload next N cards' foreground and depth images
- On swipe, update index and reset progress states
- Pass params, invertDepth, and unified colorAlgorithm (defaulting to Khronos PBR Neutral) to unified SwipeCard
- **New**: Check for per-card tuning overrides when card becomes active and apply as temporary overrides to panel state, including edgeJumpSmooth parameter
- **Enhanced**: Calculate fixed scaling with --actual-card-width CSS variable for consistent card sizing
- **Enhanced**: Render vanilla reference card with .staticImageCover class for precise object-cover styling
- **New**: Edition selection dropdown with holographic foil effect options and parameter controls

```mermaid
sequenceDiagram
participant Deck as "PreviewDeck"
participant Lib as "parallaxPreview.ts"
participant API as "Manifest API"
participant Card as "SwipeCard"
Deck->>Lib : fetchPreviewCards()
Lib->>API : GET /api/preview/parallax/manifest
API-->>Lib : Manifest with per-card tuning including edgeJumpSmooth
Lib-->>Deck : PreviewCard[] with tuning overrides
Deck->>Deck : Check for per-card tuning overrides including edgeJumpSmooth
Deck->>Deck : Apply overrides to panel state
Deck->>Deck : Calculate fixed scaling with --actual-card-width
Deck->>Deck : Render vanilla reference card with .staticImageCover
Deck->>Deck : Add edition selection with holographic effects
Deck->>Card : Render active card with overrides including edgeJumpSmooth and edition
Card-->>Deck : onSwipeProgress(progress)
Deck->>Deck : Update UI and stats
```

**Diagram sources**
- [PreviewDeck.tsx:85-92](file://src/components/preview/PreviewDeck.tsx#L85-L92)
- [PreviewDeck.tsx:100-114](file://src/components/preview/PreviewDeck.tsx#L100-L114)
- [PreviewDeck.tsx:268-287](file://src/components/preview/PreviewDeck.tsx#L268-L287)
- [parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)

**Section sources**
- [PreviewDeck.tsx:1-394](file://src/components/preview/PreviewDeck.tsx#L1-L394)

### Deck (Production)
**Updated**: Production deck component now supports parallax-specific props and motion parameters, integrating with the new ParallaxCanvas component for enhanced visual effects.

Key changes:
- Supports parallax-specific props: depthSrc, kind, params, colorAlgorithm, precomputed
- Computes topCardPrecomputed from Modal pipeline precomputed scalars
- Passes DEFAULT_MOTION_PARAMS and DEFAULT_COLOR_ALGORITHM to unified SwipeCard
- Integrates with DynamicBackground for drag velocity reactions

**Section sources**
- [Deck.tsx:1-384](file://src/components/Deck.tsx#L1-L384)

### Data Layer and API Routes
- parallaxPreview.ts: Defines types for manifest and preview cards, maps manifest entries to file URLs, and exposes default motion parameters and constants including the new maxDepth parameter and unified color algorithm options with Khronos PBR Neutral as the default. **Updated**: Now includes per-card tuning override support in the manifest structure with edgeJumpSmooth parameter. **New**: Added comprehensive card edition system with EditionId type, EDITION_SHADER_IDS mapping, and HoloParams type with five tunable fields for holographic foil effects
- Manifest API: Serves local-work/parallax/manifest.json only in development; returns 404 otherwise
- File API: Serves PNG files under local-work/parallax with path traversal protection and extension validation

```mermaid
flowchart TD
Client["Client"] --> Fetch["fetchPreviewCards()"]
Fetch --> Manifest["GET /api/preview/parallax/manifest"]
Manifest --> Read["Read local-work/parallax/manifest.json"]
Read --> Map["Map to PreviewCard[] with per-card tuning including edgeJumpSmooth"]
Map --> Client
Client --> Images["Load images via /api/preview/parallax/file/*"]
Images --> Validate["Validate path and extension"]
Validate --> Serve["Serve PNG from local-work/parallax"]
```

**Diagram sources**
- [parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [parallaxPreview.ts:48-58](file://src/lib/parallaxPreview.ts#L48-L58)
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [file route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)

**Section sources**
- [parallaxPreview.ts:1-236](file://src/lib/parallaxPreview.ts#L1-L236)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)

### Constants and Motion Parameters
- Swiping thresholds, durations, distances, and speeds are centralized in constants.ts for consistent behavior across components
- MotionParams in parallaxPreview.ts define tunable aspects such as orbit amplitude, max tilt, speed, ambient sway, float amount, depth gain, maxDepth, and maxEdgeStep for safety budget
- **Updated**: Unified ColorAlgorithm type defines ten distinct color processing algorithms with comprehensive descriptions, now defaulting to Khronos PBR Neutral for optimal color accuracy
- **New**: DEFAULT_EDGE_SMOOTH_CELLS constant (2.5) provides the default smoothing footprint size in vertex-grid cells
- **New**: DEFAULT_EDGE_JUMP_SMOOTH constant (0.06) provides the default jump-keyed smoothing threshold for scene cards with depth discontinuities
- **New**: GRAB_BUBBLE_SCALE constant (1.1) provides the bubbly grab pop effect scale for improved user feedback
- **New**: Comprehensive card edition system with EDITION_SHADER_IDS mapping and DEFAULT_HOLO_PARAMS for procedural foil rendering including circle holo and firework holo variants

Usage highlights:
- Phone-specific swipe threshold calculation considers card width ratio
- Drag intensity and swipe progress are normalized using reference distances and min/max bounds
- Default maxDepth value of 1.0 allows full depth range without compression
- **Updated**: Default color algorithm set to "pbrNeutral" (Khronos PBR Neutral) for superior color processing that preserves authoring colors below 0.76 luminance while compressing and desaturating highlights
- **New**: maxEdgeStep parameter provides safety budget (px) for predicted silhouette step/stretch amplitude to prevent visual artifacts
- **New**: DEFAULT_EDGE_SMOOTH_CELLS provides grid-relative smoothing footprint that adapts to image resolution and plane tessellation
- **New**: DEFAULT_EDGE_JUMP_SMOOTH provides jump-keyed smoothing threshold that peaks exactly at depth discontinuities regardless of alpha values
- **New**: GRAB_BUBBLE_SCALE provides bubbly grab interaction feedback for improved user experience
- **New**: Comprehensive card edition system with circle holo and firework holo variants providing procedural foil rendering with real-time parameter control

**Section sources**
- [constants.ts:1-29](file://src/lib/constants.ts#L1-L29)
- [parallaxPreview.ts:56-236](file://src/lib/parallaxPreview.ts#L56-L236)

## Unified Adaptive Color Algorithm System

**Updated**: The system now features a comprehensive unified adaptive color algorithm system that replaces the previous brightness mode system and four-algorithm approach with ten distinct algorithms, each providing sophisticated automatic color correction through per-image statistics analysis. The default algorithm has been updated to Khronos PBR Neutral for optimal color accuracy.

### Available Algorithms

The unified adaptive color algorithm system provides ten complementary algorithms, with Khronos PBR Neutral as the default:

1. **Original**: Identity processing - decodes sRGB to linear light and re-encodes to sRGB, preserving exact artwork colors
2. **Linear**: Legacy dark look - writes scene-linear values straight to canvas without sRGB re-encoding
3. **Auto Tone**: Histogram-derived gamma correction - keys median luminance to middle gray with limited gamma steps
4. **Auto Levels**: Percentile stretch - adaptive black/white points from 0.5%/99.5% luminance percentiles with hue preservation
5. **Gray World**: Adaptive white balance - equalizes per-channel linear means to kill color casts plus median-key exposure
6. **Reinhard**: Photographic tone mapping - extended operator keyed from log-average luminance with measured white point
7. **ACES**: Industry-standard filmic curve - three.js ACES implementation with adaptive median-luminance auto exposure
8. **Uncharted 2**: Game-industry curve - Hable's curve with white-point normalization and adaptive auto exposure
9. **AgX**: Blender's default mapper - preserves hue through highlights, never over-saturates with adaptive auto exposure
10. **PBR Neutral**: **Default** - Khronos standard glTF neutral mapper where authoring colors pass through untouched below 0.76 luminance, with highlights compressed and desaturated

### Implementation Details

The unified color algorithm system works through sophisticated per-image statistics analysis and adaptive parameter derivation:

- **Enhanced Image Statistics**: Each image's luminance distribution, channel sums, and log-average luminance are computed for automatic parameter derivation
- **Adaptive Parameter Calculation**: Each algorithm derives its specific parameters from the image's statistics at load time
- **Real-time Application**: Corrections are applied through shader uniforms for immediate visual feedback
- **Unified Interface**: Single `colorAlgorithm` prop replaces separate brightnessMode and grading props
- **Per-Image Optimization**: Statistics are computed once per image load, not per frame
- **Updated**: Khronos PBR Neutral provides superior default color accuracy by preserving authoring intent while automatically handling highlight compression

```mermaid
flowchart TD
Image["Input Image"] --> Stats["Compute Enhanced Statistics<br/>(histogram, channel sums, log-average)"]
Stats --> Algorithm["Select Algorithm<br/>(Khronos PBR Neutral default)"]
Algorithm --> Derive["Derive Parameters<br/>from image statistics"]
Derive --> ShaderUniforms["Apply via Shader Uniforms"]
ShaderUniforms --> Render["Render with Corrected Colors"]
```

**Diagram sources**
- [ParallaxCanvas.tsx:174-182](file://src/components/parallax/ParallaxCanvas.tsx#L174-L182)
- [parallaxCore.ts:341-399](file://src/components/parallax/parallaxCore.ts#L341-L399)
- [parallaxPreview.ts:81-106](file://src/lib/parallaxPreview.ts#L81-L106)

**Section sources**
- [ParallaxCanvas.tsx:125-178](file://src/components/parallax/ParallaxCanvas.tsx#L125-L178)
- [ParallaxCanvas.tsx:244-260](file://src/components/parallax/ParallaxCanvas.tsx#L244-L260)
- [parallaxCore.ts:242-275](file://src/components/parallax/parallaxCore.ts#L242-L275)
- [parallaxCore.ts:341-399](file://src/components/parallax/parallaxCore.ts#L341-L399)
- [PreviewDeck.tsx:83-84](file://src/components/preview/PreviewDeck.tsx#L83-L84)
- [parallaxPreview.ts:81-106](file://src/lib/parallaxPreview.ts#L81-L106)

## Per-Card Depth Clamping and Edge Jump Detection

**New Feature**: The system now includes a sophisticated per-card parallax depth clamping system with automatic edge jump detection to prevent visual artifacts during parallax rendering. This system measures silhouette depth discontinuities and automatically scales depth gain to ensure smooth, artifact-free parallax effects.

### Edge Jump Detection

The edge jump detection system analyzes depth maps to identify potential visual artifacts at silhouette boundaries:

- **Silhouette Analysis**: For cutout cards, measures p90 of depth values over the mask edge ring (pixels within Chebyshev distance 2 of the background)
- **Gradient Analysis**: For scene cards, measures p99.5 of the strongest forward-difference gradient across the entire depth map
- **Artifact Prediction**: Predicts the amplitude of staircase steps and texel stretching that would occur during parallax displacement

### Automatic Depth Gain Scaling

The system automatically scales depth gain based on edge jump measurements to prevent visual artifacts:

- **Safety Budget**: Uses `maxEdgeStep` parameter (default: 1.5px) as the maximum allowed artifact amplitude
- **Predictive Scaling**: Calculates predicted artifact amplitude as `STRENGTH_HOVER * 0.4 * gain * edgeJump * scale`
- **Dynamic Adjustment**: Applies edge clamping factor to reduce depth gain when predictions exceed safety budget
- **Preserved Feel**: Maintains the rigid float base while scaling only the depth differential term

### Implementation Details

The depth clamping system operates through several stages:

1. **Edge Jump Computation**: Measures silhouette depth discontinuity using percentile analysis
2. **Prediction Model**: Estimates artifact amplitude based on current motion parameters and depth characteristics
3. **Clamping Factor**: Calculates safety factor to keep artifacts within acceptable bounds
4. **Real-time Application**: Applies scaled depth gain to shader uniforms each frame

```mermaid
flowchart TD
DepthMap["Input Depth Map"] --> EdgeAnalysis["Compute Edge Jump<br/>(silhouette discontinuity)"]
EdgeAnalysis --> Prediction["Predict Artifact Amplitude<br/>(shift × gain × edgeJump × scale)"]
Prediction --> Compare{"Exceeds maxEdgeStep?"}
Compare --> |Yes| ScaleDown["Scale down depth gain<br/>by clamping factor"]
Compare --> |No| PassThrough["Use original depth gain"]
ScaleDown --> Apply["Apply scaled depth gain<br/>to shader uniforms"]
PassThrough --> Apply
Apply --> Render["Render with artifact-free parallax"]
```

**Diagram sources**
- [ParallaxCanvas.tsx:277-285](file://src/components/parallax/ParallaxCanvas.tsx#L277-L285)
- [parallaxCore.ts:214-281](file://src/components/parallax/parallaxCore.ts#L214-L281)
- [parallaxPreview.ts:65-69](file://src/lib/parallaxPreview.ts#L65-L69)

### Key Benefits

- **Artifact Prevention**: Eliminates visible staircase effects and texel stretching at silhouette boundaries
- **Automatic Calibration**: No manual tuning required - system adapts to each card's depth characteristics
- **Consistent Quality**: Ensures uniform parallax quality across different depth map qualities
- **Performance Optimized**: Edge jump computation runs once per image load, not per frame
- **Backward Compatible**: Works seamlessly with existing depth maps and motion parameters

**Section sources**
- [ParallaxCanvas.tsx:277-285](file://src/components/parallax/ParallaxCanvas.tsx#L277-L285)
- [parallaxCore.ts:214-281](file://src/components/parallax/parallaxCore.ts#L214-L281)
- [parallaxPreview.ts:65-69](file://src/lib/parallaxPreview.ts#L65-L69)

## Edge Smoothing System

**New Feature**: The system now includes an advanced edge smoothing system that eliminates staircase artifacts at silhouette boundaries through ring-limited mip-LOD depth blending and dual-depth sampling enhanced with edgeJumpSmooth parameter for improved scene card depth discontinuity handling. This sophisticated technique ensures smooth, continuous silhouettes regardless of the underlying depth map quality or vertex grid resolution.

### Ring-Limited Mip-LOD Depth Blending with Dual-Weighting Approach

The edge smoothing system uses a sophisticated dual-weighting blending approach that combines two depth fields:

- **Sharp Field**: The original depth map sampled at mip-level 0, providing full detail for interior regions
- **Smoothed Field**: A mip-averaged depth map sampled at a higher LOD level, providing smooth coverage-independent depth values
- **Dual Weight Calculation**: 
  - **Mask Edge Weight**: `1.0 - smoothstep(0.75, 0.95, mL.a)` - activates smoothing near mask edges for cutout cards
  - **Depth Discontinuity Weight**: `smoothstep(uEdgeJump, uEdgeJump * 2.0, abs(d0 - dL))` - activates smoothing at depth discontinuities for scene cards
- **Combined Weight**: `w = max(maskEdgeWeight, depthDiscontinuityWeight)` - ensures smoothing activates wherever needed

### Enhanced Dual-Depth Sampling Technique

The vertex shader implements enhanced dual-depth sampling with edgeJumpSmooth parameter:

1. **Primary Sample**: `texture2D(uDepth, uv)` - sharp depth for interior regions
2. **Secondary Sample**: `textureLod(uDepth, uv, uEdgeLod)` - smoothed depth for edge regions
3. **Coverage Renormalization**: `mL.r / max(mL.a, uEdgeCov)` - converts mip average to coverage-independent depth
4. **Alpha Floor Protection**: `max(mL.a, uEdgeCov)` - prevents division by zero and creates linear ramp outside silhouette
5. **EdgeJumpSmooth Integration**: `uEdgeJump` uniform controls the threshold for depth discontinuity detection

### Edge Smoothness Control

The system provides real-time control over edge smoothing through multiple parameters:

- **edgeSmoothCells**: Grid-relative footprint sizing in vertex-grid cells rather than pixels, ensuring consistent appearance across different image resolutions
- **edgeJumpSmooth**: Jump-keyed smoothing threshold in stored-depth units that peaks exactly at depth discontinuities regardless of alpha values
- **Logarithmic Scaling**: The smoothing footprint uses logarithmic scaling for intuitive control (0.1x to 10x of default)
- **Live Adjustment**: The smoothing LOD and jump threshold can be adjusted in real-time without rebuilding the Three.js scene
- **Default Values**: `DEFAULT_EDGE_SMOOTH_CELLS = 2.5` and `DEFAULT_EDGE_JUMP_SMOOTH = 0.06` provide balanced smoothing for most use cases

### Performance Optimization

**Updated**: The edge smoothing system has been optimized with a significantly reduced EDGE_COVERAGE constant from 0.3 to 0.05, providing improved edge smoothing and more consistent depth rendering. This optimization ensures that every vertex straddling the mask edge renormalizes to the full local depth while maintaining the minimum possible floor to prevent staircase reintroduction.

### Implementation Details

The enhanced edge smoothing system operates through several coordinated stages:

1. **LOD Calculation**: `edgeSmoothLod(cells, width)` computes the appropriate mip level based on grid-relative cell count
2. **Dual Sampling**: Vertex shader samples both sharp and smoothed depth fields
3. **Dual Weight Calculation**: Combines mask edge and depth discontinuity weights for comprehensive edge detection
4. **EdgeJumpSmooth Integration**: Uses uEdgeJump uniform to control depth discontinuity sensitivity
5. **Coverage Independence**: Alpha floor ensures consistent behavior even outside the silhouette boundary
6. **Real-time Updates**: Uniforms are updated each frame to respond to user adjustments

```mermaid
flowchart TD
DepthMap["Input Depth Map"] --> SharpSample["Sharp Sample<br/>(mip-0)"]
DepthMap --> SmoothSample["Smoothed Sample<br/>(mip-N)"]
SharpSample --> DualWeight["Calculate Dual Weights<br/>(mask edge + depth discontinuity)"]
SmoothSample --> DualWeight
DualWeight --> Blend["Blend Based on Combined Weight<br/>with edgeJumpSmooth threshold"]
Blend --> CoverageRenorm["Coverage Renormalization<br/>(divide by alpha with floor)"]
CoverageRenorm --> FinalDepth["Final Smoothed Depth"]
FinalDepth --> VertexDisplacement["Vertex Displacement"]
VertexDisplacement --> Render["Render with Smooth Silhouettes"]
```

**Diagram sources**
- [parallaxCore.ts:32-76](file://src/components/parallax/parallaxCore.ts#L32-L76)
- [parallaxCore.ts:524-528](file://src/components/parallax/parallaxCore.ts#L524-L528)
- [ParallaxCanvas.tsx:291-293](file://src/components/parallax/ParallaxCanvas.tsx#L291-L293)

### Key Benefits

- **Artifact Elimination**: Completely removes staircase effects and jagged silhouettes at depth discontinuities
- **Resolution Independence**: Grid-relative sizing ensures consistent appearance across different image and display resolutions
- **Performance Optimized**: Dual sampling occurs in the vertex shader with minimal CPU overhead
- **Real-time Tuning**: Users can adjust smoothing intensity and jump threshold live without scene rebuild
- **Quality Preservation**: Interior detail remains sharp while only edges receive smoothing treatment
- **Robust Fallback**: Alpha floor prevents artifacts even with imperfect depth masks
- **Optimized Coverage**: Reduced EDGE_COVERAGE constant (0.05) provides improved edge smoothing with minimal performance impact
- **Enhanced Scene Card Handling**: edgeJumpSmooth parameter specifically improves depth discontinuity detection for scene cards

### Performance Considerations

- **GPU Acceleration**: All smoothing calculations occur in the vertex shader for optimal performance
- **Minimal CPU Overhead**: LOD calculation is performed once per frame with simple logarithmic math
- **Memory Efficiency**: Reuses existing depth textures without additional allocations
- **Scalability**: Performance remains consistent regardless of image resolution due to grid-relative approach
- **Optimized Coverage**: The reduced EDGE_COVERAGE constant (0.05 vs 0.3) improves edge quality while maintaining performance
- **Enhanced Processing**: Dual-weighting approach provides more accurate edge detection without significant performance cost

**Section sources**
- [parallaxCore.ts:32-76](file://src/components/parallax/parallaxCore.ts#L32-L76)
- [parallaxCore.ts:25-28](file://src/components/parallax/parallaxCore.ts#L25-L28)
- [parallaxCore.ts:524-528](file://src/components/parallax/parallaxCore.ts#L524-L528)
- [ParallaxCanvas.tsx:291-293](file://src/components/parallax/ParallaxCanvas.tsx#L291-L293)
- [parallaxPreview.ts:82-87](file://src/lib/parallaxPreview.ts#L82-L87)

## Per-Card Tuning Override System

**New Feature**: The system now includes per-card tuning override functionality that allows individual manifest cards to specify edgeSmoothCells, maxEdgeStep, and edgeJumpSmooth parameters for A/B artifact demonstrations. This enables developers to test different tuning configurations for specific cards without modifying global settings.

### Manifest Structure

The manifest structure now supports optional per-card tuning parameters:

```json
{
  "cards": [
    {
      "name": "Example Card",
      "list": "Demo List",
      "fg": "images/card.png",
      "depth": "images/card-depth.png",
      "kind": "scene",
      "tuning": {
        "edgeSmoothCells": 3.0,
        "maxEdgeStep": 2.0,
        "edgeJumpSmooth": 0.08
      }
    }
  ]
}
```

### Override Logic

When a card becomes active in the PreviewDeck, the system checks for per-card tuning overrides and applies them as temporary overrides to the panel state:

- **edgeSmoothCells**: Overrides the global edge smoothing footprint size for the specific card
- **maxEdgeStep**: Overrides the global safety budget for predicted artifact amplitude for the specific card
- **edgeJumpSmooth**: Overrides the global jump-keyed smoothing threshold for the specific card
- **Precedence**: Per-card overrides take precedence over panel state while that card is displayed
- **Temporary**: Overrides are only active while the specific card is on top of the stack

### Implementation Details

The per-card tuning override system operates through several stages:

1. **Manifest Parsing**: The manifest structure includes optional `tuning` object with `edgeSmoothCells`, `maxEdgeStep`, and `edgeJumpSmooth` properties
2. **Active Card Detection**: When the active card changes, the system extracts any per-card tuning overrides
3. **Override Application**: The system creates temporary parameter overrides that take precedence over panel state
4. **Card-Specific Rendering**: The overridden parameters are passed to the unified SwipeCard component for that specific card
5. **State Restoration**: When the card moves off-screen, the panel state returns to normal

```mermaid
flowchart TD
Manifest["Manifest with Per-Card Tuning"] --> Parse["Parse Manifest Cards"]
Parse --> ActiveCard{"Active Card Changed?"}
ActiveCard --> |Yes| ExtractTuning["Extract Per-Card Tuning<br/>(edgeSmoothCells, maxEdgeStep, edgeJumpSmooth)"]
ExtractTuning --> ApplyOverrides["Apply Overrides to Panel State"]
ApplyOverrides --> RenderCard["Render Card with Overrides"]
ActiveCard --> |No| NormalState["Use Panel State"]
NormalState --> RenderCard
RenderCard --> Display["Display Card with Applied Overrides"]
```

**Diagram sources**
- [PreviewDeck.tsx:85-92](file://src/components/preview/PreviewDeck.tsx#L85-L92)
- [PreviewDeck.tsx:268-287](file://src/components/preview/PreviewDeck.tsx#L268-L287)
- [parallaxPreview.ts:7-16](file://src/lib/parallaxPreview.ts#L7-L16)
- [parallaxPreview.ts:22-30](file://src/lib/parallaxPreview.ts#L22-L30)

### Use Cases

- **A/B Testing**: Test different edge smoothing levels and jump thresholds for the same card to compare visual quality
- **Artifact Demonstration**: Show cards with disabled edge smoothing to demonstrate artifact presence
- **Performance Testing**: Test cards with different maxEdgeStep values to evaluate performance impact
- **Content-Specific Tuning**: Optimize tuning parameters for specific card types or content styles
- **Scene Card Optimization**: Fine-tune edgeJumpSmooth parameter specifically for scene cards with depth discontinuities

### Key Benefits

- **Flexible Testing**: Enable side-by-side comparison of different tuning configurations including edgeJumpSmooth
- **Non-Destructive**: Global panel state remains unchanged while testing per-card overrides
- **Development-Focused**: Designed specifically for development and testing workflows
- **Easy Configuration**: Simple JSON structure in manifest makes it easy to configure
- **Selective Application**: Overrides only affect the specific card they're configured for
- **Enhanced Scene Card Support**: edgeJumpSmooth parameter provides fine-grained control over scene card depth discontinuity handling

**Section sources**
- [PreviewDeck.tsx:85-92](file://src/components/preview/PreviewDeck.tsx#L85-L92)
- [PreviewDeck.tsx:268-287](file://src/components/preview/PreviewDeck.tsx#L268-L287)
- [parallaxPreview.ts:7-16](file://src/lib/parallaxPreview.ts#L7-L16)
- [parallaxPreview.ts:22-30](file://src/lib/parallaxPreview.ts#L22-L30)
- [parallaxPreview.ts:48-58](file://src/lib/parallaxPreview.ts#L48-L58)

## Enhanced User Interface

The PreviewDeck component features a significantly enhanced user interface with additional navigation controls and comparison capabilities, including improved vanilla reference card positioning and unified color algorithm selection with Khronos PBR Neutral as the default.

### Previous Card Navigation

A new "Previous card" button allows developers to step back one card in the cycle to re-inspect it, making it easier to analyze specific cards without losing their place in the sequence.

### Vanilla Raw-Image Comparison with Enhanced Positioning

A dedicated vanilla raw-image comparison card is displayed alongside the parallax card, showing the exact source artwork without any WebGL processing or color modifications. **Updated**: The positioning has been enhanced with improved right-based calculation ensuring proper anchoring at 75% size without overlap between cards. **Enhanced**: Fixed scaling using --actual-card-width CSS variable ensures consistent card sizing, while the new .staticImageCover class provides precise object-cover styling for accurate visual comparison.

**Enhanced Positioning Implementation**:
- Uses `right: calc(50% + var(--actual-card-width) / 2 + 1rem)` for precise positioning
- Anchored fully to the left of the parallax card with its right edge sitting just left of the card's left edge
- Sized at 75% of the actual card width (`width: var(--actual-card-width)`)
- Maintains proper spacing with 1rem gap between cards
- No overlap occurs between the vanilla reference card and parallax card
- **Enhanced**: Fixed scaling with --actual-card-width CSS variable ensures consistent sizing across all components

### Improved Hover Tilt Behavior

The hover tilt system has been enhanced to activate only while the cursor is over the card itself, with tilt normalized against the card rect so edges reach the full ±1 range. When outside the card, the system gracefully returns to auto-orbit mode.

### Enhanced Caption System

**Updated**: The caption system now features separate caption name elements for better organization and readability. The vanilla reference card displays a dedicated caption with "Vanilla — raw image" label, while the main card shows the card name and list information with depth map status indicators.

### Enhanced Tuning Interface

The tuning panel includes comprehensive controls for all aspects of the system:
- **Motion Parameters**: Orbit amplitude, maximum tilt, speed, ambient motion, float amount
- **Unified Color Algorithm**: Dropdown selector for ten distinct algorithms with Khronos PBR Neutral as the default choice
- **Depth Controls**: Depth gain intensity, max-depth compression, and edge step safety budget
- **Edge Smoothing**: Real-time control over edge smoothing footprint size via logarithmic slider
- **Edge Jump Smooth**: New control for jump-keyed smoothing threshold specifically for scene cards
- **Depth Inversion**: Toggle to swap near and far in depth maps
- **Edition Selection**: New dropdown for holographic foil effects with circle holo and firework holo options
- **Holographic Parameters**: Real-time controls for intensity, sheen, sparkle, pattern scale, and depth coupling
- **Holo Texture Selection**: New dropdown for selecting different heightfield algorithms (Perlin, Simplex, FBM, Ridged, Voronoi)

```mermaid
flowchart TD
UI["Enhanced UI"] --> Navigation["Previous Card Button"]
UI --> Comparison["Vanilla Raw-Image Display<br/>with Fixed Scaling & Cover Styling"]
UI --> Controls["Comprehensive Tuning Panel"]
UI --> ColorAlgo["Unified Color Algorithm<br/>Dropdown Selector (Khronos PBR Neutral default)"]
UI --> EdgeSmooth["Edge Smoothing Control<br/>(logarithmic slider)"]
UI --> EdgeJumpSmooth["Edge Jump Smooth Control<br/>(jump threshold for scene cards)"]
UI --> Edition["Edition Selection<br/>(circle holo/firework holo)"]
UI --> HoloParams["Holographic Parameters<br/>(intensity, sheen, sparkle, etc.)"]
UI --> HoloTexture["Holo Texture Selection<br/>(heightfield algorithm picker)"]
Navigation --> Workflow["Improved Development Workflow"]
Comparison --> QualityAssessment["Better Quality Assessment<br/>with Fixed Scaling & Proper Spacing"]
Controls --> FineTuning["Precise Parameter Control"]
ColorAlgo --> AlgorithmSelection["Sophisticated Color Processing<br/>With Optimal Default"]
EdgeSmooth --> SilhouetteQuality["Smooth Silhouettes<br/>Without Artifacts"]
EdgeJumpSmooth --> SceneCardQuality["Enhanced Scene Card<br/>Depth Discontinuity Handling"]
Edition --> HoloEffects["Procedural Foil Effects<br/>(circle holo/firework holo)"]
HoloParams --> HoloControl["Real-time Holographic<br/>Parameter Control"]
HoloTexture --> TextureVariety["Heightfield Algorithm Variety<br/>(Perlin, Simplex, FBM, etc.)"]
Workflow --> Productivity["Increased Developer Productivity"]
QualityAssessment --> Accuracy["More Accurate Visual Assessment<br/>With Consistent Card Sizing"]
FineTuning --> Optimization["Better Optimization Results"]
AlgorithmSelection --> VisualQuality["Enhanced Visual Fidelity<br/>With Superior Default"]
SilhouetteQuality --> ProfessionalAppearance["Professional-Quality Edges<br/>Across All Resolutions"]
SceneCardQuality --> EnhancedRendering["Improved Scene Card<br/>Rendering Quality"]
HoloEffects --> VisualEnhancement["Enhanced Visual Appeal<br/>with Holographic Foils"]
HoloControl --> InteractiveExperience["Interactive Holographic<br/>Parameter Adjustment"]
TextureVariety --> MicroReliefControl["Micro-Relief Texture Control<br/>(topographic heightfields)"]
```

**Diagram sources**
- [PreviewDeck.tsx:154-156](file://src/components/preview/PreviewDeck.tsx#L154-L156)
- [PreviewDeck.tsx:204-212](file://src/components/preview/PreviewDeck.tsx#L204-L212)
- [PreviewDeck.tsx:287-344](file://src/components/preview/PreviewDeck.tsx#L287-L344)
- [PreviewDeck.module.css:21-30](file://src/components/preview/PreviewDeck.module.css#L21-L30)
- [groups.ts:39-44](file://src/lib/tuning/groups.ts#L39-L44)

**Section sources**
- [PreviewDeck.tsx:154-156](file://src/components/preview/PreviewDeck.tsx#L154-L156)
- [PreviewDeck.tsx:204-212](file://src/components/preview/PreviewDeck.tsx#L204-L212)
- [PreviewDeck.tsx:287-344](file://src/components/preview/PreviewDeck.tsx#L287-L344)
- [PreviewDeck.module.css:21-30](file://src/components/preview/PreviewDeck.module.css#L21-L30)
- [groups.ts:39-44](file://src/lib/tuning/groups.ts#L39-L44)

## Optimized Loading Animations

The loading animations have been optimized with a reduced default scale from 1.0 to 0.3, providing a more subtle and visually pleasing loading experience.

### Scale Optimization

The default scale for loading card animations has been reduced from 1.0 to 0.3, creating a more refined and less intrusive loading indicator that doesn't dominate the screen while still providing clear visual feedback.

### Enhanced Animation Features

The loading animation system includes sophisticated features:
- **Rolling Cards**: Two stacked monochrome cards that roll apart around their bottom corners
- **Shake Bursts**: Damped vibration effects when cards are grabbed
- **Hop Sequences**: Impatient hop animations for waiting cards
- **Smooth Transitions**: Eased animations with configurable timing and easing curves
- **Release Settle Timing**: Enhanced release settle behavior controlled by resettleRatio parameter for smoother card settling

### Release Settle Timing Enhancement

**New**: The LoadingCards component now includes enhanced release settle timing controls through the resettleRatio parameter, which controls how quickly cards settle to their flat resting position after being released. This provides more natural and responsive feel to the loading animations.

### Performance Improvements

The optimized animations maintain smooth performance while providing rich visual feedback:
- Efficient use of requestAnimationFrame for smooth 60fps animations
- Minimal DOM manipulation through direct style updates
- Intelligent resource cleanup and memory management
- **Updated**: Enhanced release settle timing with resettleRatio parameter for improved animation responsiveness

```mermaid
flowchart TD
Loading["Loading State"] --> Animation["Optimized Loading Animation"]
Animation --> Scale["Reduced Scale (0.3)"]
Animation --> Effects["Visual Effects"]
Animation --> Settle["Enhanced Release Settle<br/>(resettleRatio control)"]
Scale --> Subtle["Subtle Visual Presence"]
Effects --> Shake["Shake Bursts"]
Effects --> Hop["Hop Sequences"]
Effects --> Roll["Rolling Motion"]
Settle --> NaturalFeel["Natural Settling Behavior"]
Subtle --> UX["Better User Experience"]
Shake --> Engagement["Enhanced Engagement"]
Hop --> Feedback["Clear Progress Feedback"]
Roll --> Professional["Professional Appearance"]
NaturalFeel --> SmoothTransition["Smooth Transition to Rest"]
```

**Diagram sources**
- [LoadingCards.tsx:104](file://src/components/LoadingCards.tsx#L104)
- [LoadingCards.tsx:111-128](file://src/components/LoadingCards.tsx#L111-L128)
- [LoadingCards.tsx:750-775](file://src/components/LoadingCards.tsx#L750-L775)
- [loading page.tsx:310-356](file://src/app/[lang]/preview/loading/page.tsx#L310-L356)

**Section sources**
- [LoadingCards.tsx:104](file://src/components/LoadingCards.tsx#L104)
- [LoadingCards.tsx:111-128](file://src/components/LoadingCards.tsx#L111-L128)
- [LoadingCards.tsx:750-775](file://src/components/LoadingCards.tsx#L750-L775)
- [LoadingCards.tsx:182-1157](file://src/components/LoadingCards.tsx#L182-L1157)
- [loading page.tsx:310-356](file://src/app/[lang]/preview/loading/page.tsx#L310-L356)

## Depth Compression Controls

The system includes per-image depth compression controls that provide fine-grained control over depth map intensity and range.

### Max-Depth Slider

The max-depth slider allows developers to compress strong depth maps so the near-far range never exceeds a specified threshold. This is particularly useful for depth maps generated by AI models that may produce extreme depth values.

### Implementation

The depth compression system works through several stages:

1. **Statistics Calculation**: CPU-side analysis of depth map extremes over masked foreground areas
2. **Compression Application**: Linear compression of depth values when range exceeds threshold
3. **Real-time Adjustment**: Dynamic adjustment of depth uniforms based on slider position

### Key Features

- **Per-Image Processing**: Each depth map is analyzed independently for optimal compression
- **Selective Application**: Compression only activates when depth range exceeds the threshold
- **Preserved Quality**: Maintains depth map quality while preventing extreme parallax effects

```mermaid
flowchart TD
DepthMap["Input Depth Map"] --> Stats["Compute Depth Statistics<br/>(min, range)"]
Stats --> Compare{"Range > maxDepth?"}
Compare --> |Yes| Compress["Apply Linear Compression<br/>uDepthMin, uDepthScale"]
Compare --> |No| PassThrough["Pass Through Unchanged"]
Compress --> Uniforms["Update Shader Uniforms"]
PassThrough --> Uniforms
Uniforms --> Render["Render with Compressed Depth"]
```

**Diagram sources**
- [ParallaxCanvas.tsx:260-274](file://src/components/parallax/ParallaxCanvas.tsx#L260-L274)
- [parallaxCore.ts:175-201](file://src/components/parallax/parallaxCore.ts#L175-L201)

**Section sources**
- [ParallaxCanvas.tsx:260-274](file://src/components/parallax/ParallaxCanvas.tsx#L260-L274)
- [parallaxCore.ts:175-201](file://src/components/parallax/parallaxCore.ts#L175-L201)
- [PreviewDeck.tsx:42-50](file://src/components/preview/PreviewDeck.tsx#L42-L50)
- [parallaxPreview.ts:56-75](file://src/lib/parallaxPreview.ts#L56-L75)

## Scene Handoff System

**New Feature**: The system now includes a sophisticated scene handoff system that eliminates white flash during card promotions through frozen surface registry and canvas reparenting. This system addresses a critical performance issue where promoted cards would briefly show a white background before the new Three.js scene could render its first graded frame.

### Frozen Surface Registry

The scene handoff system maintains a bounded registry of handed-off scenes that can be reused when cards are promoted from stacked positions to the top of the deck:

- **HANDED_OFF_MAX = 2**: Limits the number of cached scenes to prevent memory leaks
- **Scene Signature**: Unique identifiers based on image sources, depth sources, and rendering parameters
- **Canvas Reparenting**: WebGL contexts survive canvas element movement without recreation
- **Graceful Degradation**: Stale scenes are properly disposed when registry capacity is exceeded

### Promotion Flow

When a card is promoted from stacked to top position:

1. **Scene Deposit**: The outgoing card deposits its live Three.js scene into the registry instead of disposing it
2. **Scene Adoption**: The incoming card adopts the deposited scene if signatures match
3. **Synchronous Rendering**: The adopted scene draws one state-free frame before paint to eliminate white flash
4. **Registry Management**: Scenes are evicted from the registry when capacity is exceeded

### State-Free Rendering Architecture

The renderFrame() function provides a state-free rendering method that can be called synchronously during promotion:

- **No React Dependencies**: Operates entirely on refs and Three.js objects
- **Error Isolation**: Errors are captured in renderErrorRef to prevent crash cascades
- **Microtask Scheduling**: Ready state updates are deferred to ensure proper paint ordering
- **WebGL Context Preservation**: Canvas reparenting maintains the WebGL context across promotions

### CSS Improvements

The .canvasHost styling provides proper positioning for the effect-owned canvas node:

- **Positioned Container**: Allows canvas adoption without React reconciliation
- **Stacking Context**: Ensures adopted canvas paints above the absolute underlay
- **Event Handling**: Prevents pointer events from interfering with card interactions

```mermaid
flowchart TD
Promotion["Card Promotion"] --> Deposit["Deposit Scene to Registry"]
Deposit --> Adopt{"Signature Match?"}
Adopt --> |Yes| Reparent["Reparent Canvas Element"]
Adopt --> |No| BuildNew["Build New Scene"]
Reparent --> DrawFrame["Draw One State-Free Frame"]
DrawFrame --> HideUnderlay["Hide Flat Underlay"]
BuildNew --> AsyncBuild["Async Scene Build"]
HideUnderlay --> Complete["Complete Without White Flash"]
AsyncBuild --> Complete
```

**Diagram sources**
- [ParallaxCanvas.tsx:56-103](file://src/components/parallax/ParallaxCanvas.tsx#L56-L103)
- [ParallaxCanvas.tsx:392-408](file://src/components/parallax/ParallaxCanvas.tsx#L392-L408)
- [ParallaxCanvas.tsx:473-489](file://src/components/parallax/ParallaxCanvas.tsx#L473-L489)

### Key Benefits

- **Zero Flash Promotions**: Eliminates the ~200ms white flash that occurred during card promotions
- **Memory Management**: Bounded registry prevents unbounded memory growth
- **Performance Optimization**: Reuses existing WebGL contexts and rendered frames
- **Seamless User Experience**: Promotions appear instantaneous without visual artifacts
- **Robust Error Handling**: Graceful degradation when scene adoption fails

**Section sources**
- [ParallaxCanvas.tsx:56-103](file://src/components/parallax/ParallaxCanvas.tsx#L56-L103)
- [ParallaxCanvas.tsx:148-164](file://src/components/parallax/ParallaxCanvas.tsx#L148-L164)
- [ParallaxCanvas.tsx:195-313](file://src/components/parallax/ParallaxCanvas.tsx#L195-L313)
- [ParallaxCanvas.tsx:392-408](file://src/components/parallax/ParallaxCanvas.tsx#L392-L408)
- [ParallaxCanvas.tsx:473-489](file://src/components/parallax/ParallaxCanvas.tsx#L473-L489)
- [ParallaxCanvas.module.css:31-39](file://src/components/parallax/ParallaxCanvas.module.css#L31-L39)

## Card Edition System

**New Feature**: The system now includes a comprehensive card edition system featuring procedural holographic foil effects inspired by physical trading card foils (Pokemon holo, Balatro editions). This system provides alternate surface finishes for parallax cards through shader-based procedural generation.

### Edition Types

The edition system supports three distinct finish types:

1. **None**: Plain graded surface, exactly as authored (bit-identical render)
2. **Circle Holo (Cosmo Rings)**: Rainbow rings and star sparkles sweeping the whole face with the tilt
3. **Firework Holo (Crystal Burst)**: Crystalline radial burst foil, iridescent and grain-textured

### HoloParams System

The holographic foil effects are controlled through five tunable parameters:

- **Intensity**: Overall foil strength controlling the visibility of holographic effects
- **Sheen**: Tilt-driven specular sweep creating rainbow bands across the card surface
- **Sparkle**: Glint texture amount adding star-like sparkle effects
- **PatternScale**: Pattern frequency controlling the density of holographic patterns
- **DepthCoupling**: How much the depth parallax shifts the iridescence (near vs far catch different hues)

### Topographic Micro-Relief System

**Major Enhancement**: The system now includes a comprehensive topographic micro-relief system featuring five different heightfield algorithms that add subtle 3D variation to the holographic foil effects:

#### Heightfield Algorithms

1. **Perlin Noise**: Classic gradient noise with lattice gradients interpolated by quintic fade - the standard heightfield of 3D map generation
2. **Simplex Noise**: Perlin's simplex lattice formulation providing smoother results with fewer directional artifacts
3. **Fractal Brownian Motion (FBM)**: Layered Perlin octaves creating natural terrain-like relief through fractal summation
4. **Ridged Multifractal**: Creased octaves producing mountain-range contour relief with sharp creases
5. **Voronoi Cells**: Worley cellular distance function generating cracked/cellular terrain relief

#### Micro-Relief Implementation

The micro-relief system operates through sophisticated gradient-based distortion:

- **Heightfield Gradient Calculation**: Computes spatial derivatives of the selected heightfield algorithm
- **Reflection Coordinate Distortion**: Uses the gradient to bend reflection coordinates like a bump map
- **Depth Term Modulation**: Heightfield values modulate the depth term that drives iridescent hue shifts
- **Real-time Switching**: Heightfield algorithms can be switched in real-time without scene rebuilds

### Unified Time-Evolving Rainbow Field

**Major Architectural Change**: The system now uses a unified time-evolving rainbow field that replaces the previous per-shape coloring approach:

#### Rainbow Field Implementation

- **Global Hue Field**: Single `holoHueField()` function generates a time-varying rainbow gradient across the entire card surface
- **Time Evolution**: Field evolves over time with `uTime * 0.03` offset creating flowing iridescent effects
- **Tilt Coupling**: Field responds to card tilt with `rc.x * 1.1 + rc.y * 0.7` for realistic foil behavior
- **Depth Coupling**: Near and far artwork catch different hues through `depthTerm * uHoloDepth * 0.45`

#### Shape Masking System

Both circle holo and firework holo now act as masks over the unified rainbow field:

- **Circle Holo**: Creates sharp-edged, organically disturbed rings that mask the global rainbow field
- **Firework Holo**: Generates crystalline radial bursts that mask the same evolving rainbow gradient
- **Shared Color**: Shapes that intersect share the exact same color at shared coordinates, ensuring visual coherence

### Enhanced Visual Quality Improvements

**Significant Enhancements**:

- **Sharper Ring Borders**: Circle holo rings now use extremely tight anti-aliasing (`smoothstep(0.002, 0.004, band)`) for crisp, professional-looking edges
- **Increased Tilt Weight**: Reflection coordinate tilt weight increased from previous values to `uTilt * 1.2` for more dynamic foil response
- **Enhanced Specular Sweep**: Narrow rainbow band crossing the face with tilt response using `pow(max(0.0, 1.0 - abs((rc.x + rc.y) * 2.2)), 8.0)`
- **Improved Silver Bias**: Firework holo now includes metallic silver bias (`mix(holoRainbow(...), vec3(0.85), 0.45)`) for more realistic crystal foil appearance

### Complete Removal of Star-Glint Sparkle System

**Architectural Simplification**: The previous star-glint sparkle system has been completely removed in favor of the streamlined procedural generation approach:

- **Simplified Shader Code**: Removed complex sparkle generation logic that was computationally expensive
- **Focus on Core Effects**: Concentrated on high-quality holographic foil effects rather than scattered sparkle particles
- **Performance Improvement**: Reduced fragment shader complexity for better mobile performance
- **Visual Coherence**: Unified rainbow field provides more cohesive visual appearance than scattered sparkles

### Implementation Details

The edition system operates through several key components:

#### Shader-Based Procedural Generation

The holographic effects are implemented directly in the fragment shader with constant-bound loops for optimal mobile performance:

- **Circle Holo**: Creates concentric rainbow rings with organic disturbance that sweeps across the card face
- **Firework Holo**: Generates crystalline radial bursts with metallic silver bias and rainbow glints
- **Noise Functions**: Procedural noise for organic texture variation in ring disturbance
- **Rainbow Palette**: Cosine-based palette for smooth iridescent color cycling

#### Real-Time Parameter Control

All holographic parameters are updated via uniform writes each frame, avoiding scene rebuilds:

- **Efficient Updates**: Changes to holoParams trigger only uniform updates, not geometry reconstruction
- **Live Preview**: Real-time parameter adjustment provides immediate visual feedback
- **Tilt-Aware**: Effects respond to card tilt and depth parallax for realistic foil behavior
- **Heightfield Switching**: Real-time switching between different heightfield algorithms via `uTexture` uniform

#### Integration with Existing Rendering Pipeline

The edition system integrates seamlessly with the existing parallax rendering:

- **Single Pass**: Holographic effects are composited in the same fragment shader pass as color correction
- **No Extra Draw Calls**: Procedural generation avoids additional GPU overhead
- **Depth-Aware**: Near and far artwork catch different iridescence based on depth values
- **Alpha-Masked**: Cutout subjects maintain transparency while receiving holographic effects

### Tuning Panel Integration

The edition system is fully integrated into the development tuning panel:

- **Edition Selection**: Dropdown menu for choosing between none, circle holo, and firework holo
- **Heightfield Texture Selection**: New dropdown for selecting different heightfield algorithms (Perlin, Simplex, FBM, Ridged, Voronoi)
- **Parameter Controls**: Individual sliders for each of the five holoParams
- **Persistent Settings**: Tuning values persist across sessions through the tuning system
- **Group Organization**: Holographic parameters organized under the "Parallax / swipe card" group

### Performance Characteristics

The edition system is designed for optimal performance:

- **Constant-Bound Loops**: All procedural generation uses fixed iteration counts for predictable performance
- **GPU Acceleration**: Heavy computation occurs in the fragment shader for parallel processing
- **Conditional Execution**: Edition effects only compute when uEdition != 0
- **Mobile Optimized**: Designed to run smoothly on mobile devices with efficient algorithms
- **Streamlined Processing**: Removal of star-glint system reduces computational overhead

```mermaid
flowchart TD
Edition["Selected Edition"] --> ShaderBranch["Shader Branch Selection"]
ShaderBranch --> CircleHolo{"Circle Holo?"}
ShaderBranch --> FireworkHolo{"Firework Holo?"}
CircleHolo --> |Yes| GenerateRings["Generate Concentric Rings<br/>+ Organic Disturbance"]
CircleHolo --> |No| NextCheck
FireworkHolo --> |Yes| GenerateBursts["Generate Radial Bursts<br/>+ Crystal Texture"]
FireworkHolo --> |No| NextCheck
NextCheck --> Heightfield["Select Heightfield<br/>(Perlin/Simplex/FBM/Ridged/Voronoi)"]
Heightfield --> ComputeGradient["Compute Heightfield Gradient"]
ComputeGradient --> DistortRC["Distort Reflection Coordinates"]
DistortRC --> ApplyParams["Apply HoloParams<br/>(intensity, sheen, sparkle, scale, depth)"]
ApplyParams --> Composite["Composite with Graded Artwork"]
GenerateRings --> ApplyParams
GenerateBursts --> ApplyParams
Composite --> Render["Final Render Output"]
```

**Diagram sources**
- [parallaxCore.ts:180-390](file://src/components/parallax/parallaxCore.ts#L180-L390)
- [parallaxPreview.ts:150-211](file://src/lib/parallaxPreview.ts#L150-L211)
- [groups.ts:29-46](file://src/lib/tuning/groups.ts#L29-L46)

### Key Benefits

- **Visual Richness**: Adds premium holographic foil effects similar to physical trading cards
- **Performance Optimized**: Procedural generation avoids texture loading and extra draw calls
- **Real-Time Control**: Five tunable parameters provide fine-grained aesthetic control
- **Tilt-Aware**: Effects respond naturally to card rotation and depth parallax
- **Mobile Friendly**: Constant-bound loops ensure consistent performance across devices
- **Seamless Integration**: Works with existing parallax, color correction, and depth systems
- **Development-Focused**: Full integration with tuning panel for rapid experimentation
- **Enhanced Visual Quality**: Sharper ring borders and increased tilt weight improve overall appearance
- **Streamlined Architecture**: Unified rainbow field provides more coherent visual experience
- **Flexible Texturing**: Five heightfield algorithms offer diverse micro-relief options

**Section sources**
- [parallaxCore.ts:180-390](file://src/components/parallax/parallaxCore.ts#L180-L390)
- [parallaxPreview.ts:150-211](file://src/lib/parallaxPreview.ts#L150-L211)
- [ParallaxCanvas.tsx:245-252](file://src/components/parallax/ParallaxCanvas.tsx#L245-L252)
- [groups.ts:29-46](file://src/lib/tuning/groups.ts#L29-L46)
- [PreviewDeck.tsx:259-273](file://src/components/preview/PreviewDeck.tsx#L259-L273)

## Dependency Analysis
Coupling and cohesion:
- PreviewDeck depends on parallaxPreview for data and on unified SwipeCard for rendering
- **New**: Unified SwipeCard depends on constants for thresholds and on parallaxPreview for motion constants and shader parameters
- **New**: Unified SwipeCard now delegates Three.js rendering to ParallaxCanvas, reducing complexity and improving modularity
- **New**: ParallaxCanvas depends on parallaxCore for shared shader logic and statistics computation
- **New**: parallaxCore is a pure dependency with no React or DOM dependencies, making it reusable across components
- API routes are isolated and only accessed by parallaxPreview during development
- **Updated**: ParallaxCanvas includes internal enhanced statistics computation and unified adaptive color algorithm functionality with Khronos PBR Neutral as the default
- **Updated**: Production SwipeCard now includes sophisticated 3D hover tilt system with pointer tracking, exponential easing, and auto-orbit functionality
- External dependencies:
- Three.js for GPU-accelerated rendering and shader execution
- React hooks and refs for state and performance optimization
- Next.js API routes for serving local assets

Potential circular dependencies:
- None observed; dependencies are unidirectional from UI to data layer.

Integration points:
- Emoji context and sound effects integrated into unified SwipeCard for feedback
- DynamicBackground receives drag velocity from PreviewDeck to animate background playback rate
- **Updated**: Unified adaptive color algorithm system integrates with Three.js shader uniforms through enhanced statistics computation, defaulting to Khronos PBR Neutral
- **New**: Per-card depth clamping system integrates with parallaxCore edge jump detection for artifact prevention
- **New**: Edge smoothing system integrates with parallaxCore dual-depth sampling for silhouette quality improvement, enhanced with edgeJumpSmooth parameter
- **New**: Real-time edge smoothing controls integrate with PreviewDeck state management
- **New**: Per-card tuning override system integrates with PreviewDeck state management for temporary parameter overrides including edgeJumpSmooth
- **New**: Scene handoff system integrates with ParallaxCanvas lifecycle management for seamless card promotions
- **Enhanced**: Enhanced UI controls integrate with PreviewDeck state management with fixed scaling support
- Loading animations provide visual feedback during content loading
- **New**: Modular architecture separates interaction handling (unified SwipeCard) from Three.js rendering (ParallaxCanvas)
- **Enhanced**: CORS handling integrates with image loading to support cross-origin resources with cache poisoning prevention
- **New**: Production SwipeCard includes sophisticated 3D hover tilt system with pointer tracking, exponential easing, and auto-orbit functionality
- **Updated**: Optimized mesh-based vertex displacement rendering provides proven performance characteristics
- **New**: Unified hover tracking system via useCardHoverTracking hook eliminates dual-tracking synchronization issues
- **New**: Comprehensive card edition system integrates with parallaxCore shader system for procedural foil rendering with real-time parameter control
- **New**: Heightfield texture selection integrates with PreviewDeck state management for real-time algorithm switching

```mermaid
graph LR
PreviewDeck --> UnifiedSwipeCard
PreviewDeck --> parallaxPreview
PreviewDeck --> LoadingCards
PreviewDeck --> TuningPanel
PreviewDeck --> Groups
UnifiedSwipeCard --> ParallaxCanvas
UnifiedSwipeCard --> constants
UnifiedSwipeCard --> parallaxPreview
UnifiedSwipeCard --> HoverHook["useCardHoverTracking"]
ParallaxCanvas --> parallaxCore
ParallaxCanvas --> SceneRegistry["Scene Registry<br/>(HANDED_OFF_MAX = 2)"]
ParallaxCore --> parallaxPreview
ParallaxCore --> constants
parallaxPreview --> ManifestAPI
parallaxPreview --> FileAPI
TuningPanel --> Groups
Groups --> parallaxPreview
Deck --> UnifiedSwipeCard
Deck --> constants
Deck --> parallaxPreview
LoadingPage --> LoadingCards
```

**Diagram sources**
- [PreviewDeck.tsx:1-394](file://src/components/preview/PreviewDeck.tsx#L1-L394)
- [SwipeCard.tsx:1-784](file://src/components/SwipeCard.tsx#L1-L784)
- [ParallaxCanvas.tsx:1-607](file://src/components/parallax/ParallaxCanvas.tsx#L1-L607)
- [parallaxCore.ts:1-868](file://src/components/parallax/parallaxCore.ts#L1-L868)
- [parallaxPreview.ts:1-236](file://src/lib/parallaxPreview.ts#L1-L236)
- [constants.ts:1-29](file://src/lib/constants.ts#L1-L29)
- [groups.ts:1-127](file://src/lib/tuning/groups.ts#L1-L127)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [LoadingCards.tsx:1-1157](file://src/components/LoadingCards.tsx#L1-L1157)
- [Deck.tsx:1-384](file://src/components/Deck.tsx#L1-L384)
- [TuningPanel.tsx:1-187](file://src/components/preview/TuningPanel.tsx#L1-L187)
- [loading page.tsx:310-356](file://src/app/[lang]/preview/loading/page.tsx#L310-L356)
- [useCardHoverTracking.ts:1-72](file://src/hooks/useCardHoverTracking.ts#L1-L72)

**Section sources**
- [PreviewDeck.tsx:1-394](file://src/components/preview/PreviewDeck.tsx#L1-L394)
- [SwipeCard.tsx:1-784](file://src/components/SwipeCard.tsx#L1-L784)
- [ParallaxCanvas.tsx:1-607](file://src/components/parallax/ParallaxCanvas.tsx#L1-L607)
- [parallaxCore.ts:1-868](file://src/components/parallax/parallaxCore.ts#L1-L868)
- [parallaxPreview.ts:1-236](file://src/lib/parallaxPreview.ts#L1-L236)
- [constants.ts:1-29](file://src/lib/constants.ts#L1-L29)
- [groups.ts:1-127](file://src/lib/tuning/groups.ts#L1-L127)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [LoadingCards.tsx:1-1157](file://src/components/LoadingCards.tsx#L1-L1157)
- [Deck.tsx:1-384](file://src/components/Deck.tsx#L1-L384)
- [TuningPanel.tsx:1-187](file://src/components/preview/TuningPanel.tsx#L1-L187)
- [loading page.tsx:310-356](file://src/app/[lang]/preview/loading/page.tsx#L310-L356)
- [useCardHoverTracking.ts:1-72](file://src/hooks/useCardHoverTracking.ts#L1-L72)

## Performance Considerations
- Use of refs for per-frame mutable state avoids unnecessary React re-renders
- Change-thresholded callbacks for drag intensity and swipe progress reduce frequent state updates
- Three.js textures and geometries are disposed on cleanup to prevent memory leaks
- Preloading upcoming card images minimizes network latency during swipes
- Exponential smoothing ensures smooth animations without jarring transitions
- Development-only API routes ensure production builds do not attempt to read local files
- **Updated**: Enhanced per-image statistics computation is performed once per image load, not per frame, with efficient pixel-by-pixel analysis using lookup tables
- **Updated**: Unified adaptive color algorithm calculations use sophisticated histogram analysis with early termination and cached results, with Khronos PBR Neutral providing optimal default performance
- **New**: Edge jump detection computation runs once per image load using efficient percentile analysis, with minimal overhead for artifact prevention
- **New**: Edge smoothing computation occurs entirely in the vertex shader with minimal CPU overhead, using efficient logarithmic LOD calculations and dual-weighting approach
- **New**: Scene handoff system reduces rebuild overhead by reusing existing WebGL contexts and rendered frames during card promotions
- **Optimized**: Reduced EDGE_COVERAGE constant (0.05 vs 0.3) improves edge smoothing quality while maintaining optimal performance characteristics
- **New**: Per-card tuning override system adds minimal overhead through simple conditional checks when cards become active
- **Updated**: Optimized loading animations with reduced default scale improve initial load performance and enhanced release settle timing for better user experience
- **Enhanced**: Enhanced UI controls use efficient state management with fixed scaling to minimize re-renders and improve performance
- **Updated**: Improved vanilla reference card positioning reduces layout recalculations through efficient CSS calculations with --actual-card-width variable
- **New**: Modular architecture improves performance by separating concerns and enabling selective rendering of Three.js scenes
- **New**: Precomputed statistics support in ParallaxCanvas eliminates expensive getImageData calls in production environments
- **New**: Efficient resource disposal in parallaxCore prevents memory leaks in long-running applications
- **Enhanced**: CORS handling with anonymous mode prevents WebGL context tainting and improves cross-origin image loading performance while preventing cache poisoning
- **Improved**: Defensive error handling prevents performance degradation from repeated failed render attempts
- **New**: Production SwipeCard 3D hover tilt system uses efficient pointer tracking and exponential easing for smooth animations
- **Updated**: Optimized mesh-based vertex displacement rendering with PLANE_SEGMENTS (160) provides proven performance characteristics and efficient GPU acceleration
- **New**: Per-card depth clamping adds minimal overhead through predictive scaling rather than per-frame artifact detection
- **New**: Edge smoothing maintains consistent performance across different image resolutions due to grid-relative approach
- **New**: Scene handoff registry with bounded capacity (HANDED_OFF_MAX = 2) prevents memory leaks while maximizing reuse opportunities
- **Optimized**: The reduced EDGE_COVERAGE constant provides improved edge quality without significant performance impact, as it operates at the GPU level in the vertex shader
- **Enhanced**: Dual-weighting approach in edge smoothing provides more accurate edge detection without significant performance cost
- **Enhanced**: Fixed scaling with --actual-card-width CSS variable improves performance by eliminating redundant layout calculations and ensuring consistent card sizing across components
- **New**: Enhanced release settle timing with resettleRatio parameter provides smooth animation transitions without performance impact
- **New**: State-free renderFrame() function enables synchronous rendering during promotions without React state overhead
- **New**: Unified hover tracking system via useCardHoverTracking hook eliminates duplicate pointer event processing and reduces computational overhead
- **New**: Comprehensive card edition system uses procedural generation with constant-bound loops for optimal mobile performance
- **New**: Holographic parameters are updated via uniform writes only, avoiding scene rebuilds and maintaining smooth performance
- **Optimized**: Edition system integrates with existing rendering pipeline without additional draw calls or texture loads
- **New**: Heightfield texture switching uses efficient uniform updates without scene rebuilds
- **New**: Unified rainbow field approach reduces computational overhead compared to per-shape coloring systems
- **New**: Removal of star-glint sparkle system eliminates expensive particle generation calculations
- **Enhanced**: Micro-relief gradient calculations are optimized with small perturbation values (e = 0.02) for efficient finite difference approximation

## Troubleshooting Guide
Common issues and resolutions:
- Manifest unavailable: Ensure local-work/parallax/manifest.json exists and the environment is development; the manifest route returns 404 otherwise
- Images not loading: Verify file paths in the manifest correspond to existing PNGs under local-work/parallax; the file route validates extensions and prevents path traversal
- No depth effect: Cards without depthSrc will render without depth parallax; check kind and presence of depthSrc in the manifest
- Touch or pointer events not working: Ensure stageRef and wrapRef are correctly set and that pointer capture is applied on pointerdown
- Stuck in busy state: If m.busy remains true, interactions may be blocked; verify swipe completion logic clears swiping state and resets busy
- **Updated**: Incorrect color appearance: Try different unified color algorithms from the dropdown; Khronos PBR Neutral provides superior default color accuracy but other algorithms may be preferred for specific content types
- Excessive depth parallax: Adjust the max-depth slider to compress strong depth maps and achieve balanced parallax effects
- **Updated**: Performance issues with color algorithms: Large images may cause initial loading delays during enhanced statistics computation; consider optimizing image resolution
- Loading animations too prominent: The reduced default scale (0.3) provides better balance; adjust if needed through loading card tuning
- Previous card navigation not working: Ensure the card array has multiple cards; navigation wraps around the card collection
- **Updated**: Vanilla reference card positioning issues: The enhanced right-based calculation should prevent overlap; verify CSS variables are properly calculated and the card area container has correct dimensions. **Enhanced**: Fixed scaling with --actual-card-width CSS variable ensures consistent card sizing and proper positioning
- **Updated**: Color algorithm dropdown not functioning: Ensure the colorAlgorithm prop is properly passed and the COLOR_ALGORITHM_OPTIONS array contains valid algorithm values, with Khronos PBR Neutral as the default option
- **New**: Three.js rendering issues: Check browser WebGL support and ensure proper canvas initialization; ParallaxCanvas falls back to flat image rendering when WebGL fails
- **New**: Memory leaks in long-running applications: Ensure proper disposal of Three.js resources; parallaxCore includes disposeParallaxScene function for cleanup
- **New**: Performance degradation with many cards: Only the top interactive card renders Three.js scenes; stacked/preload cards use flat Image rendering for efficiency
- **Enhanced**: CORS-related loading failures: Images from Cloudflare r2.dev or other CORS-restricted sources will fail gracefully with automatic fallback to flat image rendering; check browser console for CORS errors. The enhanced CORS handling with crossOrigin='anonymous' prevents cache poisoning issues
- **Enhanced**: SecurityError crashes: The new defensive error handling prevents crashes from tainted images; check for "Render failed" error messages in the console
- **Updated**: Visual presentation issues: The updated cover-fit styling ensures consistent display across different screen sizes; verify CSS classes are properly applied. **Enhanced**: Fixed scaling with --actual-card-width CSS variable ensures consistent card sizing and improved visual presentation
- **New**: Production 3D hover tilt not working: Ensure depthSrc is present and card is interactive; tilt system requires both imageSrc and depthSrc to be available
- **New**: Tilt system performance issues: The production tilt system uses efficient pointer tracking and exponential easing; check for excessive DOM manipulation or memory leaks
- **Enhanced**: Cache poisoning prevention: If images fail to load due to inconsistent CORS modes, ensure all image requests use crossOrigin='anonymous' consistently across the application
- **Updated**: Mesh-based vertex displacement rendering issues: Verify that PLANE_SEGMENTS is properly configured for optimal performance; the default value of 160 provides good balance between quality and performance
- **New**: Depth clamping issues: If parallax appears too weak, check the maxEdgeStep parameter; lower values provide stricter artifact prevention but may reduce parallax intensity
- **New**: Edge jump detection performance: Large depth maps may cause initial loading delays during edge jump computation; this is normal and only occurs once per image load
- **New**: Visual artifacts despite clamping: If staircase effects still appear, increase the maxEdgeStep value slightly or reduce the depthGain parameter to further limit artifact amplitude
- **New**: Edge smoothing not effective: If silhouette edges still appear jagged, increase the edgeSmoothCells value; higher values provide more aggressive smoothing but may reduce edge sharpness
- **New**: Edge smoothing too aggressive: If edges appear overly blurred, decrease the edgeSmoothCells value; lower values preserve more edge detail but may allow some staircase artifacts
- **New**: Edge smoothing slider not responding: Ensure the edgeSmoothCells parameter is properly passed to ParallaxCanvas and that the tuning panel is correctly wired to update the value
- **New**: Performance impact from edge smoothing: While edge smoothing is GPU-accelerated, extremely high edgeSmoothCells values may impact performance on lower-end devices; monitor frame rates when adjusting
- **New**: Per-card tuning overrides not working: Verify that the manifest includes the `tuning` object with `edgeSmoothCells`, `maxEdgeStep`, and/or `edgeJumpSmooth` properties for the specific card; check that the card becomes active in the deck to trigger override application
- **New**: Per-card tuning overrides affecting wrong cards: Ensure that the manifest structure is correct and that the tuning parameters are placed within the correct card object; overrides only apply to the specific card they're defined for
- **New**: Conflicts between per-card overrides and panel state: Remember that per-card overrides take precedence over panel state while the specific card is active; switch to another card to see the panel state take effect again
- **Optimized**: Edge smoothing performance: The reduced EDGE_COVERAGE constant (0.05) provides improved edge quality without performance degradation; if you notice any performance issues, they are likely related to other factors rather than the coverage threshold
- **New**: Edge jump smooth parameter not working: Ensure the edgeJumpSmooth parameter is properly passed through the component hierarchy and that the uEdgeJump uniform is being set correctly in the vertex shader
- **New**: Scene card depth discontinuities not detected: If scene cards still show staircase artifacts, adjust the edgeJumpSmooth parameter; higher values make the system more sensitive to depth discontinuities but may cause over-smoothing in some cases
- **New**: Dual-weighting edge detection issues: If edge smoothing activates inappropriately, check the edgeJumpSmooth threshold; the dual-weighting approach uses both mask edge detection and depth discontinuity detection, so improper threshold values may cause unexpected behavior
- **New**: Performance impact from edgeJumpSmooth: While edgeJumpSmooth enhances scene card handling, extremely low values may increase computational overhead due to more frequent depth discontinuity detection; monitor performance when adjusting this parameter
- **Enhanced**: Fixed scaling issues: If cards appear inconsistently sized, verify that the --actual-card-width CSS variable is properly calculated in the cardArea container and that all child components respect this variable for consistent sizing
- **Enhanced**: Vanilla reference card display issues: If the vanilla reference card doesn't match the parallax card size, ensure the .staticImageCover class is applied and that the --actual-card-width variable is correctly calculated for proper scaling
- **New**: Loading animation release settle issues: If cards don't settle smoothly after release, adjust the resettleRatio parameter in the loading tuning controls; values below 1.0 provide faster settling while values above 1.0 create more gradual settling behavior
- **New**: Cutout artwork letterboxing problems: If cutout images appear incorrectly cropped or letterboxed, verify that the kind property is set to "cutout" for transparent artwork and that the contain CSS class is properly applied
- **New**: Stacked card rendering issues: If stacked cards appear frozen or misaligned, check that the frozen prop is properly set for non-active cards and that the precomputed statistics are correctly passed to ensure consistent graded artwork rendering
- **New**: Reveal-on-tilt overscan problems: If tilting reveals unwanted transparent areas, verify that the cover-fit crop margin calculations are working correctly and that the zoom compensation is properly applied for non-cutout artwork
- **New**: Scene handoff issues: If white flash still occurs during promotions, verify that the scene registry is functioning correctly and that canvas reparenting is happening as expected. Check browser console for WebGL context errors
- **New**: Memory pressure from scene registry: If experiencing memory issues, verify that the HANDED_OFF_MAX limit is working correctly and that stale scenes are being properly disposed when the registry reaches capacity
- **New**: Promotion adoption failures: If promoted cards fail to adopt handed-off scenes, check that the signature matching is working correctly and that the canvas element can be successfully reparented to the new host container
- **New**: State-free rendering errors: If renderFrame() encounters errors during promotion, verify that the renderErrorRef mechanism is properly capturing and displaying error messages for debugging
- **New**: Unified hover tracking issues: If parallax effects don't sync with card tilt, verify that the useCardHoverTracking hook is properly initialized and that the cardTilt prop is being passed correctly to ParallaxCanvas
- **New**: Holographic effects not appearing: Ensure the edition prop is set to a non-"none" value and that holoParams are properly configured; check that the EDITION_SHADER_IDS mapping is correct
- **New**: Holographic parameter controls not working: Verify that the holoParams object is being passed through the component hierarchy and that the uniform values are being updated each frame
- **New**: Performance issues with holographic effects: While holographic effects are optimized for mobile, extremely high intensity or sparkle values may impact performance; monitor frame rates when adjusting holographic parameters
- **New**: Edition switching causes rebuild: Edition switching should be a uniform write only; if you experience scene rebuilds, check that the edition prop is stable and not causing unnecessary re-renders
- **New**: Circle holo effects too subtle: Increase the holoIntensity parameter to make the cosmo rings more visible; adjust holoSheen for stronger rainbow sweeps
- **New**: Firework holo effects too intense: Reduce the holoIntensity parameter to soften the crystal burst effect; adjust holoSparkle to control the star-like sparkle intensity
- **New**: Holographic effects not responding to tilt: Ensure the card has proper depth information and that the depthCoupling parameter is set appropriately for your card type
- **New**: Performance issues with holographic effects on mobile: While the system is optimized for mobile, consider reducing holoIntensity and holoSparkle values for better performance on lower-end devices
- **New**: Holographic effects appear pixelated: Adjust the holoPatternScale parameter to change the frequency of holographic patterns; higher values create denser patterns but may require more GPU resources
- **New**: Heightfield texture selection not working: Ensure the holoTexture prop is properly passed to ParallaxCanvas and that the HOLO_TEXTURE_SHADER_IDS mapping is correct in parallaxPreview.ts
- **New**: Heightfield algorithm switching causes performance issues: While heightfield switching uses uniform updates, extremely high patternScale values may increase computational overhead; monitor performance when adjusting
- **New**: Micro-relief effects too subtle: Increase the holoTexture parameter in holoParams to strengthen the heightfield gradient distortion; values above 0.5 may create noticeable micro-relief effects
- **New**: Micro-relief effects too strong: Decrease the holoTexture parameter to reduce the heightfield gradient influence; values below 0.1 may make the micro-relief barely visible
- **New**: Heightfield algorithm not changing: Verify that the holoTexture state is properly managed in PreviewDeck and that the onChange handler is correctly updating the state
- **New**: Unified rainbow field not visible: Ensure that the holoHueField function is being called correctly and that the time evolution (uTime * 0.03) is providing sufficient variation
- **New**: Ring borders not sharp enough: The circle holo rings use extremely tight anti-aliasing; if borders appear soft, check that the smoothstep parameters (0.002, 0.004) are not being modified
- **New**: Tilt response too weak: The increased tilt weight (uTilt * 1.2) should provide strong tilt response; if effects seem sluggish, verify that the cardTilt prop is being updated correctly each frame
- **New**: Star-glint effects missing: The star-glint sparkle system has been completely removed; if you need sparkle effects, consider adjusting the holoSheen parameter or exploring the heightfield micro-relief system
- **New**: Performance impact from heightfield calculations: While heightfield algorithms are optimized, switching between different algorithms may have slight performance differences; monitor frame rates when experimenting with different heightfield types
- **New**: Heightfield gradient calculation issues: The gradient calculation uses finite differences with e = 0.02; if micro-relief effects appear noisy, try adjusting this value in the shader code
- **New**: Time evolution too fast or slow: The rainbow field evolves at uTime * 0.03; if the evolution speed seems incorrect, verify that the uTime uniform is being updated each frame with performance.now() / 1000

**Section sources**
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [file route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [SwipeCard.tsx:592-680](file://src/components/SwipeCard.tsx#L592-L680)
- [ParallaxCanvas.tsx:194-197](file://src/components/parallax/ParallaxCanvas.tsx#L194-L197)
- [parallaxCore.ts:597-607](file://src/components/parallax/parallaxCore.ts#L597-L607)
- [PreviewDeck.tsx:154-156](file://src/components/preview/PreviewDeck.tsx#L154-L156)
- [LoadingCards.tsx:104](file://src/components/LoadingCards.tsx#L104)
- [PreviewDeck.module.css:21-30](file://src/components/preview/PreviewDeck.module.css#L21-L30)
- [ParallaxCanvas.tsx:305-315](file://src/components/parallax/ParallaxCanvas.tsx#L305-L315)
- [parallaxCore.ts:154-167](file://src/components/parallax/parallaxCore.ts#L154-L167)
- [SwipeCard.tsx:112-646](file://src/components/SwipeCard.tsx#L112-L646)
- [parallaxCore.ts:524-528](file://src/components/parallax/parallaxCore.ts#L524-L528)
- [parallaxPreview.ts:82-87](file://src/lib/parallaxPreview.ts#L82-L87)
- [loading page.tsx:310-356](file://src/app/[lang]/preview/loading/page.tsx#L310-L356)
- [useCardHoverTracking.ts:23-71](file://src/hooks/useCardHoverTracking.ts#L23-L71)

## Conclusion
The Parallax Swipe Preview System delivers a rich, interactive card experience powered by Three.js and custom shaders. It separates concerns cleanly between UI orchestration, rendering, and data access, while providing developer-friendly tuning controls and robust error handling. Its development-only design ensures safe asset serving from local files without impacting production deployments.

**Updated**: The major architectural overhaul achieving production-preview parity with unified SwipeCard component replacing preview-only ParallaxSwipeCard significantly enhances the system's capabilities. **Additionally, the introduction of the new ParallaxCanvas component (607 lines) provides a self-contained Three.js-based 3D experience with depth-based animations, pointer-driven depth shifting, idle auto-orbit animations, and hologram floating effects.** The modular architecture separates interaction handling from Three.js rendering, improving maintainability and performance. The unified approach provides sophisticated automatic color correction through per-image statistics analysis, with algorithms ranging from simple identity processing to advanced filmic curves like ACES and Uncharted 2. **The default algorithm has been updated to Khronos PBR Neutral**, which provides superior color accuracy by preserving authoring colors below 0.76 luminance while automatically compressing and desaturating highlights, aligning with glTF standard neutral mapping. The enhanced image statistics computation system now provides richer per-image data including luminance histograms, channel sums, and log-average luminance for automatic parameter derivation. The unified `colorAlgorithm` prop simplifies the component interface while providing more powerful color processing options with an optimal default. **The most significant recent enhancement is the unified hover tracking system via useCardHoverTracking hook that eliminates dual-tracking synchronization issues between card tilt and parallax effects, ensuring perfect synchronization through centralized pointer tracking with normalized coordinates (-1 to 1 range).** **The new comprehensive card edition system with procedural holographic foil effects including circle holo (cosmo rings) and firework holo (crystal burst) variants provides enhanced visual appeal through real-time parameter control for intensity, sheen, sparkle, pattern scale, and depth coupling.** The enhanced user interface with previous card navigation, vanilla raw-image comparison with improved positioning, and unified color algorithm dropdown creates a much more productive development workflow. **The most recent enhancements include optimized loading animations with reduced default scale (0.3), enhanced release settle timing controls via the resettleRatio parameter, improved cutout artwork letterboxing with better transparent image handling, and fixes for stacked card rendering bugs including frozen graded cards and reveal-on-tilt overscan issues.** The optimized loading animations with reduced default scale provide better visual presentation without compromising performance. **Furthermore, the system now includes enhanced CORS handling for cross-origin image loading with automatic fallback mechanisms, defensive error handling to prevent crashes from tainted images, and improved visual presentation with cover-fit styling for consistent display across different screen sizes.** **Most significantly, the unified SwipeCard component now includes sophisticated 3D hover tilt behavior with pointer tracking, exponential easing, and auto-orbit functionality that was previously exclusive to the development preview component, bringing the same level of interactive sophistication to production users.** **The enhanced CORS handling with crossOrigin='anonymous' attributes throughout the image loading pipeline prevents cache poisoning issues when stacked/preloaded cards render foreground images without CORS headers, ensuring reliable cross-origin image loading across different browsers and CDN configurations.**

**Updated Rendering Approach**: The system now exclusively uses proven mesh-based vertex displacement rendering with PLANE_SEGMENTS (160) for optimal performance and reliability. This approach provides excellent parallax effects while maintaining consistent performance across devices and avoiding the complexity and potential issues associated with experimental warp rendering techniques. The mesh-based approach offers predictable behavior, efficient GPU utilization, and broad compatibility across different WebGL implementations.

**New Depth Clamping System**: **The most significant recent addition is the per-card parallax depth clamping system with automatic edge jump detection, which prevents visual artifacts during parallax rendering by measuring silhouette depth discontinuities and automatically scaling depth gain to ensure smooth, artifact-free effects.** This system analyzes depth maps to identify potential staircase effects and texel stretching at silhouette boundaries, then applies predictive scaling to keep artifacts within acceptable bounds defined by the maxEdgeStep parameter. The result is consistent, high-quality parallax effects across all card types without requiring manual tuning.

**New Edge Smoothing System**: **The most significant recent enhancement is the advanced edge smoothing system with ring-limited mip-LOD depth blending and dual-depth sampling enhanced with edgeJumpSmooth parameter, which completely eliminates staircase artifacts at silhouette boundaries through sophisticated GPU-accelerated techniques.** This system combines sharp depth sampling for interior regions with smoothed depth sampling for edge regions, using dynamic dual-weighting based on both mask edge detection and depth discontinuity analysis. The grid-relative approach ensures consistent appearance across different image resolutions, while real-time controls via the edgeSmoothCells and edgeJumpSmooth parameters allow developers to fine-tune the smoothing intensity for optimal results. **The system has been further optimized with a reduced EDGE_COVERAGE constant (0.05 vs 0.3), providing improved edge smoothing quality and more consistent depth rendering while maintaining optimal performance characteristics.**

**New Per-Card Tuning Override System**: **The most recent addition is the per-card tuning override system that allows individual manifest cards to specify edgeSmoothCells, maxEdgeStep, and edgeJumpSmooth parameters for A/B artifact demonstrations.** This system enables developers to test different tuning configurations for specific cards without modifying global settings, providing flexible testing capabilities for comparing different visual approaches. The overrides take precedence over panel state while the specific card is displayed, making it ideal for development workflows that require side-by-side comparison of different tuning parameters.

**Enhanced Visual Comparison System**: **The most significant recent enhancement is the improved visual comparison system with fixed scaling using --actual-card-width CSS variable and new .staticImageCover class for precise vanilla reference card rendering.** This system ensures that both the WebGL-enhanced parallax card and the vanilla reference card render at identical scales, enabling pixel-accurate quality assessment. The enhanced positioning system uses right-based calculation for proper anchoring, while the separate caption name element provides better organization and readability for side-by-side comparisons.

**Enhanced Loading Animation System**: **The most recent enhancement to the loading system includes optimized release settle timing controls via the resettleRatio parameter, providing more natural and responsive card settling behavior after release. The reduced default scale from 1.0 to 0.3 creates a more refined loading experience, while the enhanced release settle timing ensures smooth transitions to the resting state.**

**Improved Cutout Artwork Handling**: **Significant improvements have been made to cutout artwork letterboxing, ensuring that transparent images are properly contained within the card box without cropping the subject. The enhanced letterboxing system maintains transparency bands around cutout subjects while preventing tilting from exposing unwanted transparent areas through the subject matter.**

**New Scene Handoff System**: **The most significant recent architectural enhancement is the scene handoff system that eliminates white flash during card promotions through frozen surface registry and canvas reparenting.** This system addresses a critical performance issue where promoted cards would briefly show a white background before the new Three.js scene could render its first graded frame. By maintaining a bounded registry of handed-off scenes (HANDED_OFF_MAX = 2) and enabling canvas reparenting without WebGL context loss, the system achieves seamless promotions with zero visual artifacts. The state-free renderFrame() function enables synchronous rendering during promotion, while enhanced error handling through renderErrorRef prevents crash cascades.

**New Unified Hover Tracking System**: **The most significant architectural improvement is the unified hover tracking system via useCardHoverTracking hook that eliminates dual-tracking synchronization issues between card tilt and parallax effects.** This system centralizes pointer tracking with normalized coordinates (-1 to 1 range) and passes the cardTilt prop to ParallaxCanvas for perfect synchronization, ensuring that the parallax depth shift is always exactly in phase with the visible card rotation. This eliminates the previous issues where separate pointer trackers could drift out of sync, providing a much more cohesive and responsive user experience.

**New Comprehensive Card Edition System**: **The most significant visual enhancement is the comprehensive card edition system that provides procedural holographic foil effects through new edition and holoParams props.** This system includes circle holo (cosmo rings) and firework holo (crystal burst) variants with real-time parameter control for intensity, sheen, sparkle, pattern scale, and depth coupling. **The system has undergone a major architectural overhaul with the introduction of a unified time-evolving rainbow field that replaces the previous per-shape coloring approach, providing more coherent visual effects.** **Additionally, the system now features a comprehensive topographic micro-relief system with five heightfield algorithms (Perlin noise, Simplex noise, FBM, ridged multifractal, Voronoi cells) that add subtle 3D variation to the holographic foil effects.** **The visual quality has been significantly enhanced with sharper ring borders, increased tilt weight, and improved silver bias for more realistic crystal foil appearance.** **The complete removal of the star-glint sparkle system has streamlined the rendering pipeline while maintaining high-quality holographic effects through the unified rainbow field approach.** **New UI controls for holo texture selection allow developers to switch between different heightfield algorithms in real-time, providing extensive customization options for the micro-relief effects.**

These improvements make the system more versatile, reliable, and user-friendly for different types of content and display configurations, while maintaining backward compatibility and performance characteristics. The focused mesh-based rendering approach combined with automatic depth clamping, advanced edge smoothing with edgeJumpSmooth parameter, per-card tuning overrides, enhanced visual comparison capabilities, optimized loading animations with release settle timing, improved cutout artwork letterboxing, scene handoff system for seamless promotions, unified hover tracking for perfect synchronization, comprehensive card edition system with procedural holographic foil effects, unified time-evolving rainbow field, topographic micro-relief system with five heightfield algorithms, enhanced visual quality improvements, complete removal of star-glint sparkle system, and new UI controls for holo texture selection provides both production stability and proven quality, making it an invaluable tool for developing high-quality parallax effects with consistent results.