# Parallax Swipe Preview System

<cite>
**Referenced Files in This Document**
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [PreviewDeck.tsx](file://src/components/preview/PreviewDeck.tsx)
- [page.tsx](file://src/app/[lang]/preview/swipe/page.tsx)
- [parallaxPreview.ts](file://src/lib/parallaxPreview.ts)
- [constants.ts](file://src/lib/constants.ts)
- [TuningPanel.tsx](file://src/components/preview/TuningPanel.tsx)
- [types.ts](file://src/lib/tuning/types.ts)
- [writeDefaults.ts](file://src/lib/tuning/writeDefaults.ts)
- [manifest/route.ts](file://src/app/api/preview/parallax/manifest/route.ts)
- [file route.ts](file://src/app/api/preview/parallax/file/[...path]/route.ts)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [loading page.tsx](file://src/app/[lang]/preview/loading/page.tsx)
- [useCardHoverTracking.ts](file://src/hooks/useCardHoverTracking.ts)
- [parallaxCore.ts](file://src/components/parallax/parallaxCore.ts)
</cite>

## Update Summary
**Changes Made**
- **Restored parallax strength easing mechanism**: Implemented exponential decay function with time constant of 6dt for smooth orbit/hover transitions
- **Enhanced hover-entry snap/bump effect**: Restored the characteristic snap and bump when transitioning from orbit to hover states
- **Improved idle orbit behavior**: Enhanced liveliness through optimized exponential decay calculations for more natural motion
- **Updated parallax strength calculation**: Applied 13a4587 formula for consistent and responsive parallax effects

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Unified Adaptive Color Algorithm System](#unified-adaptive-color-algorithm-system)
7. [Per-Card Depth Clamping and Edge Jump Detection](#per-card-depth-clamping-and-edge-jump-detection)
8. [Edge Smoothing System](#edge-smoothing-system)
9. [WebGL Shader-Based Foil System](#webgl-shader-based-foil-system)
10. [Enhanced User Interface](#enhanced-user-interface)
11. [Optimized Loading Animations](#optimized-loading-animations)
12. [Depth Compression Controls](#depth-compression-controls)
13. [Scene Handoff System](#scene-handoff-system)
14. [Dependency Analysis](#dependency-analysis)
15. [Performance Considerations](#performance-considerations)
16. [Troubleshooting Guide](#troubleshooting-guide)
17. [Conclusion](#conclusion)

## Introduction
This document explains the Parallax Swipe Preview System used to interactively preview cards with depth-based parallax, 3D tilt, and swipe gestures. The system has undergone a major architectural overhaul to replace the previous DOM/CSS-based foil overlay system with a more efficient WebGL shader-based approach. It provides:
- A draggable, tilting card with ambient motion and auto-orbit when idle
- Depth-map-driven parallax with configurable strength and inversion
- Comprehensive unified adaptive color algorithm system with ten distinct algorithms, featuring Khronos PBR Neutral as the default algorithm for optimal color processing
- Per-card parallax depth clamping system with edge jump detection that automatically scales depth gain to prevent visual artifacts during parallax rendering
- Advanced edge smoothing system with ring-limited mip-LOD depth blending and dual-depth sampling that eliminates staircase artifacts at silhouette boundaries
- Self-contained ParallaxCanvas component providing Three.js-based 3D experiences with depth-based animations, pointer-driven depth shifting, idle auto-orbit animations, and enhanced visual effects
- **Updated**: Complete replacement of DOM/CSS-based foil overlay system with WebGL shader-based holographic effects integrated directly into the parallax fragment pass
- **Updated**: Enhanced motion parameters including entryRamp for smooth auto-orbit transitions and bubbly grab interaction with GRAB_BUBBLE_SCALE for improved user feedback
- **Updated**: Improved release settling physics with resettleRatio parameter for more natural loading card behavior
- **New**: Unified hover tracking system via useCardHoverTracking hook that eliminates dual-tracking synchronization issues between card tilt and parallax effects
- **New**: WebGL shader-based foil system providing holographic effects through GLSL recipes composited within the parallax pass with proper 3D surface wrapping
- **Enhanced**: Improved mathematical accuracy for card tilt response with optimized shader-based calculations
- **Updated**: Critical border regression fixes with dynamic zoom calculations to prevent black borders during tilt interactions on cards with low-margin axes
- **Latest Fix**: Resolved critical bug where per-frame zoom calculations on low-crop-margin axes caused unwanted card surface scaling during live tilt movements by reverting to constant overscan zoom behavior
- **Most Recent Enhancement**: Restored parallax strength easing mechanism with exponential decay function (time constant 6dt) for smoother orbit/hover transitions and enhanced hover-entry snap/bump effect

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
Deck --> Tuning
Deck --> Loading
ParallaxCanvas --> ParallaxCore
ParallaxCanvas --> Lib
ParallaxCanvas --> Consts
Lib --> ManifestAPI
Lib --> FileAPI
Tuning --> Loading
Card --> HoverHook
ParallaxCanvas --> Card
```

**Diagram sources**
- [page.tsx:1-13](file://src/app/[lang]/preview/swipe/page.tsx#L1-L13)
- [PreviewDeck.tsx:1-497](file://src/components/preview/PreviewDeck.tsx#L1-L497)
- [Deck.tsx:1-384](file://src/components/Deck.tsx#L1-L384)
- [SwipeCard.tsx:1-795](file://src/components/SwipeCard.tsx#L1-L795)
- [ParallaxCanvas.tsx:1-611](file://src/components/parallax/ParallaxCanvas.tsx#L1-L611)
- [parallaxCore.ts:1-889](file://src/components/parallax/parallaxCore.ts#L1-L889)
- [parallaxPreview.ts:1-213](file://src/lib/parallaxPreview.ts#L1-L213)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [TuningPanel.tsx:1-229](file://src/components/preview/TuningPanel.tsx#L1-L229)
- [LoadingCards.tsx:1-1157](file://src/components/LoadingCards.tsx#L1-L1157)
- [useCardHoverTracking.ts:1-72](file://src/hooks/useCardHoverTracking.ts#L1-L72)

**Section sources**
- [page.tsx:1-13](file://src/app/[lang]/preview/swipe/page.tsx#L1-L13)
- [PreviewDeck.tsx:1-497](file://src/components/preview/PreviewDeck.tsx#L1-L497)
- [Deck.tsx:1-384](file://src/components/Deck.tsx#L1-L384)
- [SwipeCard.tsx:1-795](file://src/components/SwipeCard.tsx#L1-L795)
- [ParallaxCanvas.tsx:1-611](file://src/components/parallax/ParallaxCanvas.tsx#L1-L611)
- [parallaxCore.ts:1-889](file://src/components/parallax/parallaxCore.ts#L1-L889)
- [parallaxPreview.ts:1-213](file://src/lib/parallaxPreview.ts#L1-L213)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [TuningPanel.tsx:1-229](file://src/components/preview/TuningPanel.tsx#L1-L229)
- [LoadingCards.tsx:1-1157](file://src/components/LoadingCards.tsx#L1-L1157)
- [useCardHoverTracking.ts:1-72](file://src/hooks/useCardHoverTracking.ts#L1-L72)

## Core Components
- **Updated**: Unified SwipeCard component that serves both production and preview environments, providing sophisticated 3D hover tilt behavior with pointer tracking, exponential easing, and auto-orbit functionality previously exclusive to development preview
- **Updated**: ParallaxCanvas: Self-contained Three.js-based parallax surface providing depth-based animations, pointer-driven depth shifting, idle auto-orbit animations, and enhanced visual effects. Features precomputed statistics support for production optimization, fallback image rendering with enhanced CORS handling, optimized mesh-based vertex displacement rendering, per-card depth clamping with edge jump detection, and advanced edge smoothing with ring-limited mip-LOD depth blending enhanced by edgeJumpSmooth parameter
- **Updated**: WebGL shader-based foil system: Holographic foil effects are now computed directly within the parallax fragment shader using GLSL recipes, eliminating DOM manipulation overhead while providing superior 3D surface wrapping and depth awareness. **Enhanced**: Pattern rendering now properly pins to vUv coordinates for authentic surface printing appearance
- **Updated**: PreviewDeck: Orchestrates the deck of cards, fetches manifest data, manages current index, preloads upcoming assets, exposes enhanced tuning sliders, and integrates DynamicBackground. Features unified color algorithm dropdown control with Khronos PBR Neutral as the default and previous card navigation, plus edge smoothing controls and foil selection
- **Updated**: Deck: Production deck component now supports parallax-specific props and motion parameters, integrating with the new ParallaxCanvas component for enhanced visual effects
- Data Layer: parallaxPreview.ts defines types and fetch functions; API routes serve manifest and image files from local-work during development
- Styling: Module CSS for layout, transitions, and visual polish with enhanced vanilla reference card positioning and improved cover-fit styling

Key responsibilities:
- Interaction handling: pointer events, thresholds, velocity tracking
- Animation loop: requestAnimationFrame for smooth motion and parallax updates
- Rendering: Three.js scene with custom shaders for depth-aware displacement using proven mesh-based vertex displacement
- **Updated**: Unified adaptive color algorithm system with ten algorithms working together for optimal results, now defaulting to Khronos PBR Neutral for superior color accuracy
- **Updated**: WebGL shader-based foil system providing holographic effects through GLSL recipes composited within the parallax pass with proper 3D surface wrapping and vUv coordinate pinning
- **New**: Per-card depth clamping system with automatic edge jump detection to prevent visual artifacts during parallax rendering
- **New**: Advanced edge smoothing system with ring-limited mip-LOD depth blending and dual-depth sampling to eliminate staircase artifacts at silhouette boundaries, enhanced with edgeJumpSmooth parameter for improved scene card handling
- **New**: Real-time tuning controls via edgeSmoothCells and edgeJumpSmooth parameters for adjusting smoothing footprint size and jump-keyed smoothing threshold
- **New**: Scene handoff system that eliminates white flash during card promotions through frozen surface registry and canvas reparenting
- **Enhanced**: Robust CORS handling for cross-origin image loading with automatic fallback mechanisms and cache poisoning prevention
- **Improved**: Defensive error handling preventing crashes from tainted images or security errors
- **Updated**: Production SwipeCard now includes sophisticated 3D hover tilt system with pointer tracking, exponential easing, and auto-orbit functionality
- **New**: Unified hover tracking system via useCardHoverTracking hook that eliminates dual-tracking synchronization issues between card tilt and parallax effects
- **Enhanced**: WebGL shader-based foil system with multiple foil variants, real-time parameter control, and superior 3D surface integration
- **Updated**: Critical border regression fixes with dynamic zoom calculations to prevent black borders during tilt interactions on cards with low-margin axes
- **Latest Enhancement**: Fixed critical bug where per-frame zoom calculations on low-crop-margin axes caused unwanted card surface scaling during live tilt movements by reverting to constant overscan zoom behavior
- **Most Recent Enhancement**: Restored parallax strength easing mechanism with exponential decay function (time constant 6dt) for smoother orbit/hover transitions and enhanced hover-entry snap/bump effect
- Enhanced user interface with navigation controls and comparison displays
- **Updated**: Optimized loading animations with reduced default scale from 1.0 to 0.3 and enhanced release settle timing controls
- State management: React state for UI, refs for per-frame mutable values
- Accessibility: keyboard navigation and ARIA labels

**Section sources**
- [SwipeCard.tsx:1-795](file://src/components/SwipeCard.tsx#L1-L795)
- [ParallaxCanvas.tsx:1-611](file://src/components/parallax/ParallaxCanvas.tsx#L1-L611)
- [parallaxCore.ts:1-889](file://src/components/parallax/parallaxCore.ts#L1-L889)
- [PreviewDeck.tsx:1-497](file://src/components/preview/PreviewDeck.tsx#L1-L497)
- [Deck.tsx:1-384](file://src/components/Deck.tsx#L1-L384)
- [parallaxPreview.ts:1-213](file://src/lib/parallaxPreview.ts#L1-L213)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)

## Architecture Overview
The system follows a layered architecture with enhanced modularity and production-preview parity:
- Presentation layer: Next.js page hosts the PreviewDeck component
- UI orchestration: PreviewDeck manages card lifecycle, user interactions, and unified color algorithm selection with Khronos PBR Neutral as the default
- **Updated**: Proven rendering layer: ParallaxCanvas provides self-contained Three.js rendering with shared parallaxCore for shader logic and statistics computation, using optimized mesh-based vertex displacement rendering with per-card depth clamping and advanced edge smoothing enhanced by edgeJumpSmooth parameter
- **Updated**: Integration layer: Both production (SwipeCard/Deck) and preview (PreviewDeck) components consume the same unified SwipeCard and ParallaxCanvas for consistent rendering
- **Updated**: WebGL shader-based foil layer: Holographic effects are now computed directly within the parallax fragment shader using GLSL recipes, providing superior 3D surface wrapping and eliminating DOM manipulation overhead with proper vUv coordinate pinning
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
participant Tuning as "Tuning Panel"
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
Canvas->>Core : Initialize WebGL scene with foil shaders
Core->>Core : Compute foil recipe based on selected variant with vUv pinning
Canvas->>Lib : Load foreground + depth PNGs with crossOrigin
FileAPI-->>Canvas : Image data or CORS error
Canvas->>Canvas : Compute statistics, edge jump, and derive grading uniforms
Canvas->>Canvas : Apply edge smoothing with ring-limited mip-LOD blending and edgeJumpSmooth
Deck->>Tuning : Initialize dynamic tuning panel
Tuning->>Tuning : Load per-option formula parameters
Tuning->>Tuning : Apply section-based grouping and filtering
Canvas->>Canvas : Run animation loop with orbit + float effects + depth clamping + edge smoothing
Canvas->>Canvas : Scene handoff - deposit/adopt scenes to eliminate white flash
User->>Canvas : Pointer hover/tilt
Canvas->>Core : Update uniforms and transform with color algorithm, depth clamping, and edge smoothing including edgeJumpSmooth
Core->>Core : Apply WebGL shader-based foil effect with 3D surface wrapping and vUv coordinate pinning
User->>Tuning : Adjust tuning parameters
Tuning->>Canvas : Update shader uniforms with new values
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
- [parallaxCore.ts:287-467](file://src/components/parallax/parallaxCore.ts#L287-L467)
- [parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [file route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [useCardHoverTracking.ts:23-71](file://src/hooks/useCardHoverTracking.ts#L23-L71)
- [TuningPanel.tsx:129-229](file://src/components/preview/TuningPanel.tsx#L129-L229)

## Detailed Component Analysis

### Unified SwipeCard Component
**Updated Component**: The unified SwipeCard component now serves both production and preview environments, providing sophisticated 3D hover tilt behavior with pointer tracking, exponential easing, and auto-orbit functionality previously exclusive to development preview.

Responsibilities:
- Initialize Three.js renderer, scene, camera, shader material, and mesh
- Handle pointer events for dragging, tilting, and releasing
- Compute swipe thresholds based on viewport and card width
- Run an animation loop updating transforms, parallax uniforms, and feedback callbacks
- Manage stamp overlays and sounds for like/nope actions
- **Updated**: Implement unified adaptive color algorithm system with ten distinct algorithms and enhanced image statistics computation, now defaulting to Khronos PBR Neutral
- **Updated**: Integrate ParallaxCanvas component for Three.js rendering instead of direct Three.js management
- **Updated**: Pass foil parameter to ParallaxCanvas for WebGL shader-based holographic effects with vUv coordinate pinning
- Calculate per-image histograms and apply adaptive color correction through shader uniforms
- **Updated**: Pass edgeJumpSmooth parameter to ParallaxCanvas for improved scene card depth discontinuity handling
- **Updated**: Sophisticated 3D hover tilt system with pointer tracking, exponential easing, and auto-orbit functionality
- **Updated**: Bubbly grab pop effect with GRAB_BUBBLE_SCALE for improved user feedback during drag interactions
- **Updated**: Unified hover tracking via useCardHoverTracking hook that eliminates dual-tracking synchronization issues
- **Enhanced**: Improved tilt-to-foil mapping with optimized shader-based calculations for consistent visual appearance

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
- **Updated**: WebGL shader-based foil integration with superior 3D surface wrapping, depth awareness, and vUv coordinate pinning
- **Updated**: Centralized pointer tracking with normalized coordinates (-1 to 1 range) ensures perfect synchronization between card body tilt and parallax depth shifts

```mermaid
flowchart TD
Start(["Pointer Down"]) --> CheckBusy{"Is busy?"}
CheckBusy --> |Yes| End(["Ignore"])
CheckBusy --> |No| SetHeld["Set held=true<br/>Capture pointer"]
SetHeld --> Move["On Pointer Move<br/>Update tiltTarget and posTarget"]
Move --> HoverTrack["useCardHoverTracking<br/>Normalized coords (-1 to 1)"]
HoverTrack --> TiltCalc["Calculate Enhanced Tilt"]
TiltCalc --> Up["On Pointer Up"]
Up --> Threshold{"Abs(pos.x) >= threshold?"}
Threshold --> |Yes| BeginSwipe["beginSwipe(direction, velocity)"]
Threshold --> |No| Reset["Reset posTarget to 0"]
BeginSwipe --> Animate["Animation Loop<br/>ease out and call onSwipe"]
Reset --> End
Animate --> FoilUpdate["Update ParallaxCanvas<br/>with foil shader parameters"]
FoilUpdate --> ShaderCalc["Apply WebGL shader-based foil effect<br/>with vUv coordinate pinning"]
ShaderCalc --> End
```

**Diagram sources**
- [SwipeCard.tsx:592-680](file://src/components/SwipeCard.tsx#L592-L680)
- [SwipeCard.tsx:520-572](file://src/components/SwipeCard.tsx#L520-L572)
- [SwipeCard.tsx:683-1063](file://src/components/SwipeCard.tsx#L683-L1063)
- [useCardHoverTracking.ts:23-71](file://src/hooks/useCardHoverTracking.ts#L23-L71)

**Section sources**
- [SwipeCard.tsx:1-795](file://src/components/SwipeCard.tsx#L1-L795)

### ParallaxCanvas
**Updated Component**: Self-contained Three.js-based parallax surface that owns everything about the animated image including the scene, pointer-driven depth shift, idle auto-orbit, ambient hologram float, and soft subject shadow. Deliberately knows nothing about swiping, dragging the card body, stamps, emoji or sound - the surrounding card keeps owning those.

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
- **New**: WebGL shader-based foil system integration with proper 3D surface wrapping and vUv coordinate pinning
- **Updated**: Critical border regression fixes with dynamic zoom calculations to prevent black borders during tilt interactions
- **Latest Fix**: Resolved critical bug where per-frame zoom calculations on low-crop-margin axes caused unwanted card surface scaling during live tilt movements by reverting to constant overscan zoom behavior
- **Most Recent Enhancement**: Restored parallax strength easing mechanism with exponential decay function (time constant 6dt) for smoother orbit/hover transitions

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
- **New**: WebGL shader-based foil compositing within parallax fragment pass with vUv coordinate pinning
- **Updated**: Dynamic zoom calculations to prevent black borders on cards with low-margin axes during tilt interactions
- **Latest Enhancement**: Constant overscan zoom behavior restores expected parallax feel and smooth swipe gestures
- **Most Recent Enhancement**: Exponential decay function with time constant 6dt provides smooth parallax strength transitions between orbit and hover states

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
AutoOrbit --> StrengthEasing["Apply exponential decay easing<br/>(time constant 6dt)"]
UseHover --> StrengthEasing
StrengthEasing --> DepthClamp["Apply depth clamping with edge jump detection"]
DepthClamp --> EdgeSmooth["Apply edge smoothing with ring-limited mip-LOD blending and edgeJumpSmooth"]
EdgeSmooth --> BorderFix["Apply dynamic zoom calculations<br/>to prevent black borders"]
BorderFix --> FoilShader["Apply WebGL shader-based foil effect<br/>with vUv coordinate pinning"]
FoilShader --> UpdateUniforms["Update Three.js uniforms"]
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
- [ParallaxCanvas.tsx:267-298](file://src/components/parallax/ParallaxCanvas.tsx#L267-L298)
- [parallaxCore.ts:287-467](file://src/components/parallax/parallaxCore.ts#L287-L467)

**Section sources**
- [ParallaxCanvas.tsx:1-611](file://src/components/parallax/ParallaxCanvas.tsx#L1-L611)

### PreviewDeck
**Updated**: Orchestrates the deck of cards, fetches manifest data, manages current index, preloads upcoming assets, exposes enhanced tuning sliders, and integrates DynamicBackground. Features unified color algorithm dropdown control with Khronos PBR Neutral as the default and previous card navigation. **Updated**: Now implements per-card tuning override functionality that allows individual manifest cards to specify edgeSmoothCells, maxEdgeStep, and edgeJumpSmooth parameters for A/B artifact demonstrations. **Enhanced**: Improved visual comparison accuracy with fixed scaling using --actual-card-width CSS variable and new .staticImageCover class for precise vanilla reference card rendering. **New**: Added comprehensive foil selection with WebGL shader-based holographic effects including multiple foil variants with real-time parameter control. **New**: Integrated simplified tuning system focused on core parallax parameters.

Data flow:
- On mount, fetch manifest and map to PreviewCard objects
- Preload next N cards' foreground and depth images
- On swipe, update index and reset progress states
- Pass params, invertDepth, and unified colorAlgorithm (defaulting to Khronos PBR Neutral) to unified SwipeCard
- **New**: Check for per-card tuning overrides when card becomes active and apply as temporary overrides to panel state, including edgeJumpSmooth parameter
- **Enhanced**: Calculate fixed scaling with --actual-card-width CSS variable for consistent card sizing
- **Enhanced**: Render vanilla reference card with .staticImageCover class for precise object-cover styling
- **New**: Foil selection dropdown with WebGL shader-based holographic effect options
- **New**: Simplified tuning panel integration focused on core parallax parameters

```mermaid
sequenceDiagram
Deck as "PreviewDeck"
Lib as "parallaxPreview.ts"
API as "Manifest API"
Card as "SwipeCard"
Canvas as "ParallaxCanvas"
Core as "parallaxCore"
Tuning as "Tuning Panel"
Deck->>Lib : fetchPreviewCards()
Lib->>API : GET /api/preview/parallax/manifest
API-->>Lib : Manifest with per-card tuning including edgeJumpSmooth
Lib-->>Deck : PreviewCard[] with tuning overrides
Deck->>Deck : Check for per-card tuning overrides including edgeJumpSmooth
Deck->>Deck : Apply overrides to panel state
Deck->>Deck : Calculate fixed scaling with --actual-card-width
Deck->>Deck : Render vanilla reference card with .staticImageCover
Deck->>Deck : Add foil selection with WebGL shader effects
Deck->>Tuning : Initialize simplified tuning panel
Tuning->>Tuning : Load core parallax parameters
Deck->>Card : Render active card with overrides including edgeJumpSmooth and foil
Card->>Canvas : Render ParallaxCanvas with foil shader parameters and vUv pinning
Canvas->>Core : Initialize WebGL scene with foil shaders
Core->>Core : Apply shader-based foil effect with 3D surface wrapping and vUv coordinate pinning
Card-->>Deck : onSwipeProgress(progress)
Deck->>Deck : Update UI and stats
```

**Diagram sources**
- [PreviewDeck.tsx:85-92](file://src/components/preview/PreviewDeck.tsx#L85-L92)
- [PreviewDeck.tsx:100-114](file://src/components/preview/PreviewDeck.tsx#L100-L114)
- [PreviewDeck.tsx:268-287](file://src/components/preview/PreviewDeck.tsx#L268-L287)
- [parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [PreviewDeck.tsx:347-396](file://src/components/preview/PreviewDeck.tsx#L347-L396)
- [parallaxCore.ts:287-467](file://src/components/parallax/parallaxCore.ts#L287-L467)

**Section sources**
- [PreviewDeck.tsx:1-497](file://src/components/preview/PreviewDeck.tsx#L1-L497)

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
- parallaxPreview.ts: Defines types for manifest and preview cards, maps manifest entries to file URLs, and exposes default motion parameters and constants including the new maxDepth parameter and unified color algorithm options with Khronos PBR Neutral as the default. **Updated**: Now includes per-card tuning override support in the manifest structure with edgeJumpSmooth parameter. **New**: Added comprehensive foil system with FoilId type, FOIL_OPTIONS mapping, and WebGL shader-based foil variants. **Enhanced**: Added FOIL_SHADER_IDS mapping for shader recipe selection.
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
- [parallaxPreview.ts:1-213](file://src/lib/parallaxPreview.ts#L1-L213)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)

### Constants and Motion Parameters
- Swiping thresholds, durations, distances, and speeds are centralized in constants.ts for consistent behavior across components
- MotionParams in parallaxPreview.ts define tunable aspects such as orbit amplitude, max tilt, speed, ambient sway, float amount, depth gain, maxDepth, and maxEdgeStep for safety budget
- **Updated**: Unified ColorAlgorithm type defines ten distinct color processing algorithms with comprehensive descriptions, now defaulting to Khronos PBR Neutral for optimal color accuracy
- **New**: DEFAULT_EDGE_SMOOTH_CELLS constant (2.5) provides the default smoothing footprint size in vertex-grid cells
- **New**: DEFAULT_EDGE_JUMP_SMOOTH constant (0.06) provides the default jump-keyed smoothing threshold for scene cards with depth discontinuities
- **New**: GRAB_BUBBLE_SCALE constant (1.1) provides the bubbly grab pop effect scale for improved user feedback
- **New**: Comprehensive foil system with FOIL_OPTIONS array defining multiple WebGL shader-based foil variants and FOIL_SHADER_IDS mapping
- **Enhanced**: Foil driver constants for WebGL shader adaptation including shader recipe IDs and texture paths for holographic effects
- **Updated**: COVER_CROP_EPSILON constant (2 pixels) enables critical border regression fixes by identifying low-crop-margin axes that need dynamic zoom calculations
- **Latest Enhancement**: COVER_CROP_EPSILON constant now works with constant overscan zoom behavior to restore expected parallax feel
- **Most Recent Enhancement**: STRENGTH_ORBIT (30) and STRENGTH_HOVER (8) constants define parallax strength levels with exponential decay easing for smooth transitions

Usage highlights:
- Phone-specific swipe threshold calculation considers card width ratio
- Drag intensity and swipe progress are normalized using reference distances and min/max bounds
- Default maxDepth value of 1.0 allows full depth range without compression
- **Updated**: Default color algorithm set to "pbrNeutral" (Khronos PBR Neutral) for superior color processing that preserves authoring colors below 0.76 luminance while compressing and desaturating highlights
- **New**: maxEdgeStep parameter provides safety budget (px) for predicted silhouette step/stretch amplitude to prevent visual artifacts
- **New**: DEFAULT_EDGE_SMOOTH_CELLS provides grid-relative smoothing footprint that adapts to image resolution and plane tessellation
- **New**: DEFAULT_EDGE_JUMP_SMOOTH provides jump-keyed smoothing threshold that peaks exactly at depth discontinuities regardless of alpha values
- **New**: GRAB_BUBBLE_SCALE provides bubbly grab interaction feedback for improved user experience
- **Enhanced**: Comprehensive WebGL shader-based foil system with multiple variants providing holographic effects through GLSL recipes with real-time parameter control and superior 3D surface integration
- **Enhanced**: FOIL_SHADER_IDS mapping provides shader recipe selection for different foil variants
- **Enhanced**: FOIL_TEXTURE_PATHS provides texture resources for shader-based foil effects
- **Updated**: COVER_CROP_EPSILON enables dynamic zoom calculations to prevent black borders during tilt interactions on cards with low-margin axes
- **Latest Enhancement**: Constant overscan zoom behavior restores expected parallax feel and smooth swipe gestures
- **Most Recent Enhancement**: Exponential decay easing with time constant 6dt provides smooth parallax strength transitions between orbit and hover states

**Section sources**
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)
- [parallaxPreview.ts:61-213](file://src/lib/parallaxPreview.ts#L61-L213)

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

## WebGL Shader-Based Foil System

**New Feature**: The system now includes a comprehensive WebGL shader-based foil system that replaces the previous DOM/CSS-based foil overlay approach with GLSL recipes composited directly within the parallax fragment pass. This approach provides superior 3D surface wrapping, depth awareness, and performance while delivering visually similar holographic effects. **Enhanced**: Implemented improved mathematical accuracy for card tilt response with optimized shader-based calculations and proper vUv coordinate pinning for authentic surface printing appearance.

### Foil Variants

The WebGL shader-based foil system supports multiple holographic finish variants:

1. **None**: Plain graded surface, exactly as authored (no foil overlay)
2. **Regular Holo**: Classic rainbow holo streaks masked to the artwork
3. **Cosmos Holo**: Starfield layers drifting over the rainbow foil
4. **Reverse Holo**: Reverse-holo geometric pattern across the whole card face
5. **Secret Rare**: Gold glitter secret-art foil
6. **V Full Art**: V full-art ultra-rare prismatic foil

### Shader-Based Implementation

The foil system operates through GLSL shader recipes within the parallax fragment pass:

- **Foil Recipes**: Each foil variant is implemented as a GLSL function in parallaxCore.ts
- **Texture Samplers**: Uses vendored pokemon-cards-css image assets (glitter, geometric, illusion, cosmos starfield)
- **3D Surface Wrapping**: Foil effects properly wrap around depth-warped 3D surfaces
- **Depth Awareness**: Foil effects respond to parallax displacement and depth information
- **Alpha Masking**: Foil effects are alpha-masked to the silhouette for proper alignment
- **Enhanced**: Removed problematic glare layer that caused overexposure issues
- **Updated**: Pattern rendering now properly pins to vUv coordinates for authentic surface printing appearance

### Enhanced Mathematical Accuracy

**New**: The shader-based foil system includes sophisticated mathematical constraints for improved tilt response:

- **Optimized Shader Calculations**: Efficient GLSL implementations for holographic effects
- **Proper 3D Integration**: Foil effects respond correctly to card tilt and parallax displacement
- **Real-time Updates**: Shader uniforms update each frame with tilt data
- **Performance Optimized**: GPU-accelerated calculations with minimal CPU overhead
- **Updated**: vUv coordinate pinning ensures patterns stay glued to the card surface like real ink

### Performance Benefits

The WebGL shader-based approach offers significant performance improvements:

- **Eliminated DOM Manipulation**: No DOM manipulation overhead compared to CSS-based approach
- **Better GPU Utilization**: Leverages GPU parallelism for complex calculations
- **Reduced Memory Usage**: Single-pass rendering instead of multiple DOM layers
- **Faster Rendering**: Direct shader execution without CSS transform overhead
- **Superior 3D Integration**: Proper depth awareness and surface wrapping
- **Enhanced**: Improved mathematical accuracy reduces computational overhead while maintaining visual quality
- **Updated**: vUv coordinate pinning eliminates pattern sliding artifacts during tilt interactions

### Integration with Parallax System

The shader-based foil system integrates seamlessly with the existing parallax rendering:

- **Single Pass Rendering**: Foil effects computed within the parallax fragment pass
- **Depth-Aware**: Foil effects respond to depth displacement and parallax movement
- **Real-time Updates**: Shader uniforms update each frame with tilt and motion data
- **Cutout Support**: Proper masking for cutout artwork to align foil with subject
- **Enhanced**: Improved 3D surface wrapping ensures foil effects follow the warped geometry
- **Updated**: vUv coordinate pinning maintains authentic surface printing appearance

```mermaid
flowchart TD
FoilSelection["Selected Foil Variant"] --> ShaderRecipe["Select GLSL Recipe<br/>(shaderId mapping)"]
ShaderRecipe --> TextureSamplers["Bind Foil Textures<br/>(glitter, geometric, etc.)"]
TextureSamplers --> ShaderCalc["Execute Shader Recipe<br/>with tilt and depth data"]
ShaderCalc --> SurfaceWrap["Apply 3D Surface Wrapping"]
SurfaceWrap --> DepthAware["Apply Depth Awareness"]
DepthAware --> AlphaMask["Apply Alpha Masking"]
AlphaMask --> UVPin["Apply vUv Coordinate Pinning<br/>for authentic surface printing"]
UVPin --> Composite["Composite with Parallax Output"]
Composite --> FinalEffect["Final Holographic Effect"]
```

**Diagram sources**
- [parallaxCore.ts:287-467](file://src/components/parallax/parallaxCore.ts#L287-L467)
- [parallaxPreview.ts:167-188](file://src/lib/parallaxPreview.ts#L167-L188)

### Key Benefits

- **Performance**: Significantly reduced CPU usage and eliminated DOM manipulation overhead
- **3D Integration**: Superior depth awareness and proper surface wrapping
- **Compatibility**: Works across all WebGL-capable browsers
- **Maintainability**: Easier to modify and extend through shader programming
- **Flexibility**: Easy to add new foil variants through GLSL functions
- **Integration**: Seamless integration with existing parallax system
- **Accessibility**: Better screen reader support and accessibility compliance
- **Enhanced**: Improved mathematical accuracy prevents visual artifacts and maintains consistent appearance across tilt range
- **Updated**: vUv coordinate pinning provides authentic surface printing appearance that matches real holographic cards

**Section sources**
- [parallaxCore.ts:287-467](file://src/components/parallax/parallaxCore.ts#L287-L467)
- [parallaxPreview.ts:167-188](file://src/lib/parallaxPreview.ts#L167-L188)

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
- **Foil Selection**: New dropdown for WebGL shader-based holographic foil effects with multiple variants
- **Simplified Controls**: Streamlined interface focused on core parallax parameters

```mermaid
flowchart TD
UI["Enhanced UI"] --> Navigation["Previous Card Button"]
UI --> Comparison["Vanilla Raw-Image Display<br/>with Fixed Scaling & Cover Styling"]
UI --> Controls["Comprehensive Tuning Panel"]
UI --> ColorAlgo["Unified Color Algorithm<br/>Dropdown Selector (Khronos PBR Neutral default)"]
UI --> EdgeSmooth["Edge Smoothing Control<br/>(logarithmic slider)"]
UI --> EdgeJumpSmooth["Edge Jump Smooth Control<br/>(jump threshold for scene cards)"]
UI --> Foil["Foil Selection<br/>(WebGL shader-based variants)"]
UI --> SimplifiedControls["Simplified Parameter Controls"]
Navigation --> Workflow["Improved Development Workflow"]
Comparison --> QualityAssessment["Better Quality Assessment<br/>with Fixed Scaling & Proper Spacing"]
Controls --> FineTuning["Precise Parameter Control"]
ColorAlgo --> AlgorithmSelection["Sophisticated Color Processing<br/>With Optimal Default"]
EdgeSmooth --> SilhouetteQuality["Smooth Silhouettes<br/>Without Artifacts"]
EdgeJumpSmooth --> SceneCardQuality["Enhanced Scene Card<br/>Depth Discontinuity Handling"]
Foil --> HoloEffects["WebGL Shader-Based Holographic Effects<br/>(multiple variants with vUv pinning)"]
SimplifiedControls --> StreamlinedInterface["Streamlined User Interface<br/>(focused on core parameters)"]
Workflow --> Productivity["Increased Developer Productivity"]
QualityAssessment --> Accuracy["More Accurate Visual Assessment<br/>With Consistent Card Sizing"]
FineTuning --> Optimization["Better Optimization Results"]
AlgorithmSelection --> VisualQuality["Enhanced Visual Fidelity<br/>With Superior Default"]
SilhouetteQuality --> ProfessionalAppearance["Professional-Quality Edges<br/>Across All Resolutions"]
SceneCardQuality --> EnhancedRendering["Improved Scene Card<br/>Rendering Quality"]
HoloEffects --> PerformanceBenefits["Better Performance<br/>and 3D Integration"]
StreamlinedInterface --> EaseOfUse["Improved User Experience<br/>with Simplified Controls"]
```

**Diagram sources**
- [PreviewDeck.tsx:154-156](file://src/components/preview/PreviewDeck.tsx#L154-L156)
- [PreviewDeck.tsx:204-212](file://src/components/preview/PreviewDeck.tsx#L204-L212)
- [PreviewDeck.tsx:287-344](file://src/components/preview/PreviewDeck.tsx#L287-L344)
- [PreviewDeck.module.css:21-30](file://src/components/preview/PreviewDeck.module.css#L21-L30)
- [groups.ts:39-44](file://src/lib/tuning/groups.ts#L39-L44)
- [PreviewDeck.tsx:347-396](file://src/components/preview/PreviewDeck.tsx#L347-L396)

**Section sources**
- [PreviewDeck.tsx:154-156](file://src/components/preview/PreviewDeck.tsx#L154-L156)
- [PreviewDeck.tsx:204-212](file://src/components/preview/PreviewDeck.tsx#L204-L212)
- [PreviewDeck.tsx:287-344](file://src/components/preview/PreviewDeck.tsx#L287-L344)
- [PreviewDeck.module.css:21-30](file://src/components/preview/PreviewDeck.module.css#L21-L30)
- [groups.ts:39-44](file://src/lib/tuning/groups.ts#L39-L44)
- [PreviewDeck.tsx:347-396](file://src/components/preview/PreviewDeck.tsx#L347-L396)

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

## Dependency Analysis
Coupling and cohesion:
- PreviewDeck depends on parallaxPreview for data and on unified SwipeCard for rendering
- **Updated**: Unified SwipeCard depends on constants for thresholds and on parallaxPreview for motion constants and shader parameters
- **Updated**: Unified SwipeCard now delegates Three.js rendering to ParallaxCanvas and WebGL shader-based foil effects to parallaxCore, reducing complexity and improving modularity
- **Updated**: ParallaxCanvas depends on parallaxCore for shared shader logic, statistics computation, and WebGL shader-based foil implementation with vUv coordinate pinning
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
- **New**: WebGL shader-based foil system integrates with parallaxCore GLSL recipes for holographic effects with superior 3D surface integration and vUv coordinate pinning
- **New**: Per-card depth clamping system integrates with parallaxCore edge jump detection for artifact prevention
- **New**: Edge smoothing system integrates with parallaxCore dual-depth sampling for silhouette quality improvement, enhanced with edgeJumpSmooth parameter
- **New**: Real-time edge smoothing controls integrate with PreviewDeck state management
- **New**: Scene handoff system integrates with ParallaxCanvas lifecycle management for seamless card promotions
- **Enhanced**: Enhanced UI controls integrate with PreviewDeck state management with fixed scaling support
- Loading animations provide visual feedback during content loading
- **New**: Modular architecture separates interaction handling (unified SwipeCard) from Three.js rendering (ParallaxCanvas) and WebGL shader effects (parallaxCore)
- **Enhanced**: CORS handling integrates with image loading to support cross-origin resources with cache poisoning prevention
- **New**: Production SwipeCard includes sophisticated 3D hover tilt system with pointer tracking, exponential easing, and auto-orbit functionality
- **Updated**: Optimized mesh-based vertex displacement rendering provides proven performance characteristics
- **New**: Unified hover tracking system via useCardHoverTracking hook eliminates dual-tracking synchronization issues
- **New**: WebGL shader-based foil system provides holographic effects through GLSL recipes with superior 3D surface wrapping and vUv coordinate pinning
- **New**: Simplified tuning system focuses on core parallax parameters
- **Updated**: Dynamic zoom calculations integrate with border regression fixes to prevent black borders during tilt interactions
- **Latest Enhancement**: Constant overscan zoom behavior integrates with COVER_CROP_EPSILON for consistent parallax feel
- **Most Recent Enhancement**: Exponential decay easing integrates with parallax strength constants for smooth orbit/hover transitions

```mermaid
graph LR
PreviewDeck --> UnifiedSwipeCard
PreviewDeck --> parallaxPreview
PreviewDeck --> LoadingCards
PreviewDeck --> TuningPanel
PreviewDeck --> Groups
PreviewDeck --> Types
PreviewDeck --> WriteDefaults
UnifiedSwipeCard --> ParallaxCanvas
UnifiedSwipeCard --> constants
UnifiedSwipeCard --> parallaxPreview
UnifiedSwipeCard --> HoverHook["useCardHoverTracking"]
ParallaxCanvas --> ParallaxCore
ParallaxCanvas --> SceneRegistry["Scene Registry<br/>(HANDED_OFF_MAX = 2)"]
ParallaxCore --> parallaxPreview
ParallaxCore --> constants
parallaxPreview --> ManifestAPI
parallaxPreview --> FileAPI
TuningPanel --> Groups
TuningPanel --> Types
TuningPanel --> WriteDefaults
Groups --> parallaxPreview
Deck --> UnifiedSwipeCard
Deck --> constants
Deck --> parallaxPreview
LoadingPage --> LoadingCards
```

**Diagram sources**
- [PreviewDeck.tsx:1-497](file://src/components/preview/PreviewDeck.tsx#L1-L497)
- [SwipeCard.tsx:1-795](file://src/components/SwipeCard.tsx#L1-L795)
- [ParallaxCanvas.tsx:1-611](file://src/components/parallax/ParallaxCanvas.tsx#L1-L611)
- [parallaxCore.ts:1-889](file://src/components/parallax/parallaxCore.ts#L1-L889)
- [parallaxPreview.ts:1-213](file://src/lib/parallaxPreview.ts#L1-L213)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)
- [groups.ts:1-247](file://src/lib/tuning/groups.ts#L1-L247)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [LoadingCards.tsx:1-1157](file://src/components/LoadingCards.tsx#L1-L1157)
- [Deck.tsx:1-384](file://src/components/Deck.tsx#L1-L384)
- [TuningPanel.tsx:1-229](file://src/components/preview/TuningPanel.tsx#L1-L229)
- [loading page.tsx:310-356](file://src/app/[lang]/preview/loading/page.tsx#L310-L356)
- [useCardHoverTracking.ts:1-72](file://src/hooks/useCardHoverTracking.ts#L1-L72)
- [types.ts:1-100](file://src/lib/tuning/types.ts#L1-L100)
- [writeDefaults.ts:1-150](file://src/lib/tuning/writeDefaults.ts#L1-L150)

**Section sources**
- [PreviewDeck.tsx:1-497](file://src/components/preview/PreviewDeck.tsx#L1-L497)
- [SwipeCard.tsx:1-795](file://src/components/SwipeCard.tsx#L1-L795)
- [ParallaxCanvas.tsx:1-611](file://src/components/parallax/ParallaxCanvas.tsx#L1-L611)
- [parallaxCore.ts:1-889](file://src/components/parallax/parallaxCore.ts#L1-L889)
- [parallaxPreview.ts:1-213](file://src/lib/parallaxPreview.ts#L1-L213)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)
- [groups.ts:1-247](file://src/lib/tuning/groups.ts#L1-L247)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [LoadingCards.tsx:1-1157](file://src/components/LoadingCards.tsx#L1-L1157)
- [Deck.tsx:1-384](file://src/components/Deck.tsx#L1-L384)
- [TuningPanel.tsx:1-229](file://src/components/preview/TuningPanel.tsx#L1-L229)
- [loading page.tsx:310-356](file://src/app/[lang]/preview/loading/page.tsx#L310-L356)
- [useCardHoverTracking.ts:1-72](file://src/hooks/useCardHoverTracking.ts#L1-L72)
- [types.ts:1-100](file://src/lib/tuning/types.ts#L1-L100)
- [writeDefaults.ts:1-150](file://src/lib/tuning/writeDefaults.ts#L1-L150)

## Performance Considerations
- Use of refs for per-frame mutable state avoids unnecessary React re-renders
- Change-thresholded callbacks for drag intensity and swipe progress reduce frequent state updates
- Three.js textures and geometries are disposed on cleanup to prevent memory leaks
- Preloading upcoming card images minimizes network latency during swipes
- Exponential smoothing ensures smooth animations without jarring transitions
- Development-only API routes ensure production builds do not attempt to read local files
- **Updated**: Enhanced per-image statistics computation is performed once per image load, not per frame, with efficient pixel-by-pixel analysis using lookup tables
- **Updated**: Unified adaptive color algorithm calculations use sophisticated histogram analysis with early termination and cached results, with Khronos PBR Neutral providing optimal default performance
- **New**: WebGL shader-based foil system provides significant performance improvements by eliminating DOM manipulation overhead and leveraging GPU acceleration with vUv coordinate pinning
- **New**: Edge jump detection computation runs once per image load using efficient percentile analysis, with minimal overhead for artifact prevention
- **New**: Edge smoothing computation occurs entirely in the vertex shader with minimal CPU overhead, using efficient logarithmic LOD calculations and dual-weighting approach
- **New**: Scene handoff system reduces rebuild overhead by reusing existing WebGL contexts and rendered frames during card promotions
- **Optimized**: Reduced EDGE_COVERAGE constant (0.05 vs 0.3) improves edge smoothing quality while maintaining optimal performance characteristics
- **New**: Per-card tuning override system adds minimal overhead through simple conditional checks when cards become active
- **Updated**: Optimized loading animations with reduced default scale improve initial load performance and enhanced release settle timing for better user experience
- **Enhanced**: Enhanced UI controls use efficient state management with fixed scaling to minimize re-renders and improve performance
- **Updated**: Improved vanilla reference card positioning reduces layout recalculations through efficient CSS calculations with --actual-card-width variable
- **New**: Modular architecture improves performance by separating concerns and enabling selective rendering of Three.js scenes and WebGL shader effects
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
- **New**: WebGL shader-based foil system provides significant performance benefits through GPU acceleration and elimination of DOM manipulation overhead
- **Enhanced**: Improved mathematical accuracy for tilt response with optimized shader calculations reduces computational overhead while maintaining visual quality
- **New**: Simplified tuning system reduces computational overhead by focusing on core parallax parameters
- **New**: Reduced memory footprint through elimination of complex DOM structures and efficient WebGL resource management
- **Enhanced**: Browser compatibility and performance across different devices and platforms
- **Updated**: Dynamic zoom calculations for border regression fixes operate efficiently with minimal performance impact
- **Latest Enhancement**: Constant overscan zoom behavior eliminates per-frame zoom calculation overhead, improving overall performance and consistency
- **Most Recent Enhancement**: Exponential decay easing with time constant 6dt provides smooth parallax strength transitions with minimal computational overhead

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
- **New**: WebGL shader-based foil overlay issues: If holographic effects don't appear, verify that the foil prop is set to a valid variant and that the WebGL context is properly initialized
- **New**: Foil variant not displaying: Check that the shader recipe ID is correctly mapped and that the corresponding GLSL function is being executed
- **New**: Performance issues with foil overlay: While WebGL shader-based foils are generally more performant than DOM manipulation, ensure that the card isn't triggering excessive WebGL context switches
- **New**: Cutout artwork foil alignment: If foil effects don't align properly with cutout artwork, verify that the cutout prop is set correctly and that the alpha masking is working properly
- **New**: Browser compatibility issues: Some older browsers may not support certain WebGL features used in the foil system; check for WebGL support and provide appropriate fallbacks
- **New**: Mobile performance considerations: While WebGL shader-based foils are more performant than DOM manipulation, test on mobile devices to ensure smooth performance
- **New**: Debugging foil effects: Use browser developer tools to inspect the WebGL context and shader uniforms being applied to foil elements
- **New**: Foil overlay stacking issues: If foil effects appear behind or in front of the parallax canvas, verify the z-index and stacking context are correctly configured
- **New**: WebGL shader compilation errors: If foil effects fail to render, check the browser console for WebGL shader compilation errors and verify that all required textures are loaded
- **Enhanced**: Foil tilt response issues: If foil effects appear distorted during extreme tilts, verify that the shader calculations are handling tilt angles correctly and that the 3D surface wrapping is working properly
- **Enhanced**: Overexposure issues: If cards appear too bright during tilt settling, check that the problematic glare layer has been properly removed and that the enhanced shader calculations are preventing extreme values
- **Updated**: Black borders during tilt interactions: If black borders appear during tilt interactions on cards with low-margin axes, verify that the dynamic zoom calculations are working correctly. The COVER_CROP_EPSILON constant (2 pixels) identifies low-margin axes that need dynamic zoom to prevent borders. Check that the zoom calculations in ParallaxCanvas are properly compensating for tilt displacement
- **Updated**: Foil pattern alignment issues: If holographic foil patterns appear to slide or shift during tilt interactions, verify that the vUv coordinate pinning is working correctly. The foil patterns should remain glued to the card surface like real ink, not slide across it. Check the foilRC() function and vUv usage in the shader calculations
- **Updated**: Border regression on landscape cards: If landscape cards show vertical borders during tilt, verify that the dynamic zoom calculations are accounting for the fact that landscape cards crop only horizontally, leaving the vertical axis without margin to hide tilt displacement
- **Latest Fix**: Per-frame zoom calculation issues: If experiencing unwanted card surface scaling during live tilt movements, verify that the constant overscan zoom behavior is properly implemented. The fix reverts dynamic per-frame zoom calculations to restore expected parallax feel and smooth swipe gestures
- **Most Recent Issue**: Parallax strength transition problems: If parallax strength transitions feel abrupt or unnatural, verify that the exponential decay function with time constant 6dt is properly implemented. Check that STRENGTH_ORBIT (30) and STRENGTH_HOVER (8) constants are correctly applied and that the easing calculation `m.strength += (strengthTarget - m.strength) * (1 - Math.exp(-6 * dt))` is executing correctly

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
- [TuningPanel.tsx:129-229](file://src/components/preview/TuningPanel.tsx#L129-L229)
- [groups.ts:177-242](file://src/lib/tuning/groups.ts#L177-L242)

## Conclusion
The Parallax Swipe Preview System delivers a rich, interactive card experience powered by Three.js and custom shaders, now enhanced with a streamlined WebGL shader-based foil overlay system. The system separates concerns cleanly between UI orchestration, rendering, and data access, while providing developer-friendly tuning controls and robust error handling. Its development-only design ensures safe asset serving from local files without impacting production deployments.

**Updated**: The major architectural overhaul achieving production-preview parity with unified SwipeCard component replacing preview-only ParallaxSwipeCard significantly enhances the system's capabilities. **Additionally, the introduction of the new ParallaxCanvas component (611 lines) provides a self-contained Three.js-based 3D experience with depth-based animations, pointer-driven depth shifting, idle auto-orbit animations, and enhanced visual effects.** **Most significantly, the complete removal of the complex DOM/CSS-based foil overlay system in favor of a streamlined WebGL shader-based foil architecture provides better performance, improved 3D surface integration, and superior depth awareness while delivering visually similar holographic effects with proper vUv coordinate pinning for authentic surface printing appearance.** The modular architecture separates interaction handling from Three.js rendering and WebGL shader effects, improving maintainability and performance. The unified approach provides sophisticated automatic color correction through per-image statistics analysis, with algorithms ranging from simple identity processing to advanced filmic curves like ACES and Uncharted 2. **The default algorithm has been updated to Khronos PBR Neutral**, which provides superior color accuracy by preserving authoring colors below 0.76 luminance while automatically compressing and desaturating highlights, aligning with glTF standard neutral mapping. The enhanced image statistics computation system now provides richer per-image data including luminance histograms, channel sums, and log-average luminance for automatic parameter derivation. The unified `colorAlgorithm` prop simplifies the component interface while providing more powerful color processing options with an optimal default. **The most significant recent enhancement is the unified hover tracking system via useCardHoverTracking hook that eliminates dual-tracking synchronization issues between card tilt and parallax effects, ensuring perfect synchronization through centralized pointer tracking with normalized coordinates (-1 to 1 range).** **The new WebGL shader-based foil system provides holographic effects through GLSL recipes composited within the parallax pass, offering superior 3D surface wrapping, depth awareness, and performance improvements compared to the previous DOM/CSS-based approach, with proper vUv coordinate pinning for authentic surface printing appearance.** The enhanced user interface with previous card navigation, vanilla raw-image comparison with improved positioning, and unified color algorithm dropdown creates a much more productive development workflow. **The most recent enhancements include optimized loading animations with reduced default scale (0.3), enhanced release settle timing controls via the resettleRatio parameter, improved cutout artwork letterboxing with better transparent image handling, and fixes for stacked card rendering bugs including frozen graded cards and reveal-on-tilt overscan issues.** The optimized loading animations with reduced default scale provide better visual presentation without compromising performance. **Furthermore, the system now includes enhanced CORS handling for cross-origin image loading with automatic fallback mechanisms, defensive error handling to prevent crashes from tainted images, and improved visual presentation with cover-fit styling for consistent display across different screen sizes.** **Most significantly, the unified SwipeCard component now includes sophisticated 3D hover tilt behavior with pointer tracking, exponential easing, and auto-orbit functionality that was previously exclusive to the development preview component, bringing the same level of interactive sophistication to production users.** **The enhanced CORS handling with crossOrigin='anonymous' attributes throughout the image loading pipeline prevents cache poisoning issues when stacked/preloaded cards render foreground images without CORS headers, ensuring reliable cross-origin image loading across different browsers and CDN configurations.**

**Updated Rendering Approach**: The system now exclusively uses proven mesh-based vertex displacement rendering with PLANE_SEGMENTS (160) for optimal performance and reliability. This approach provides excellent parallax effects while maintaining consistent performance across devices and avoiding the complexity and potential issues associated with experimental warp rendering techniques. The mesh-based approach offers predictable behavior, efficient GPU utilization, and broad compatibility across different WebGL implementations.

**New WebGL Shader-Based Foil System**: **The most significant architectural change is the complete replacement of the DOM/CSS-based foil overlay system with a WebGL shader-based foil architecture that provides holographic effects through GLSL recipes composited within the parallax fragment pass, with proper vUv coordinate pinning for authentic surface printing appearance.** This approach eliminates DOM manipulation overhead while delivering superior 3D surface wrapping, depth awareness, and performance. The system supports multiple foil variants (regular holo, reverse holo, cosmos holo, etc.) through shader recipe selection, with real-time parameter updates driven by the same tilt source as the parallax system. **Enhanced**: Implemented improved mathematical accuracy for card tilt response with optimized shader-based calculations for consistent visual appearance and proper vUv coordinate pinning.

**New Depth Clamping System**: **The most significant recent addition is the per-card parallax depth clamping system with automatic edge jump detection, which prevents visual artifacts during parallax rendering by measuring silhouette depth discontinuities and automatically scaling depth gain to ensure smooth, artifact-free effects.** This system analyzes depth maps to identify potential staircase effects and texel stretching at silhouette boundaries, then applies predictive scaling to keep artifacts within acceptable bounds defined by the maxEdgeStep parameter. The result is consistent, high-quality parallax effects across all card types without requiring manual tuning.

**New Edge Smoothing System**: **The most significant recent enhancement is the advanced edge smoothing system with ring-limited mip-LOD depth blending and dual-depth sampling enhanced with edgeJumpSmooth parameter, which completely eliminates staircase artifacts at silhouette boundaries through sophisticated GPU-accelerated techniques.** This system combines sharp depth sampling for interior regions with smoothed depth sampling for edge regions, using dynamic dual-weighting based on both mask edge detection and depth discontinuity analysis. The grid-relative approach ensures consistent appearance across different image resolutions, while real-time controls via the edgeSmoothCells and edgeJumpSmooth parameters allow developers to fine-tune the smoothing intensity for optimal results. **The system has been further optimized with a reduced EDGE_COVERAGE constant (0.05 vs 0.3), providing improved edge smoothing quality and more consistent depth rendering while maintaining optimal performance characteristics.**

**Enhanced Visual Comparison System**: **The most significant recent enhancement is the improved visual comparison system with fixed scaling using --actual-card-width CSS variable and new .staticImageCover class for precise vanilla reference card rendering.** This system ensures that both the WebGL-enhanced parallax card and the vanilla reference card render at identical scales, enabling pixel-accurate quality assessment. The enhanced positioning system uses right-based calculation for proper anchoring, while the separate caption name element provides better organization and readability for side-by-side comparisons.

**Enhanced Loading Animation System**: **The most recent enhancement to the loading system includes optimized release settle timing controls via the resettleRatio parameter, providing more natural and responsive card settling behavior after release. The reduced default scale from 1.0 to 0.3 creates a more refined loading experience, while the enhanced release settle timing ensures smooth transitions to the resting state.**

**Improved Cutout Artwork Handling**: **Significant improvements have been made to cutout artwork letterboxing, ensuring that transparent images are properly contained within the card box without cropping the subject. The enhanced letterboxing system maintains transparency bands around cutout subjects while preventing tilting from exposing unwanted transparent areas through the subject matter.**

**New Scene Handoff System**: **The most significant recent architectural enhancement is the scene handoff system that eliminates white flash during card promotions through frozen surface registry and canvas reparenting.** This system addresses a critical performance issue where promoted cards would briefly show a white background before the new Three.js scene could render its first graded frame. By maintaining a bounded registry of handed-off scenes (HANDED_OFF_MAX = 2) and enabling canvas reparenting without WebGL context loss, the system achieves seamless promotions with zero visual artifacts. The state-free renderFrame() function enables synchronous rendering during promotion, while enhanced error handling through renderErrorRef prevents crash cascades.

**New Unified Hover Tracking System**: **The most significant architectural improvement is the unified hover tracking system via useCardHoverTracking hook that eliminates dual-tracking synchronization issues between card tilt and parallax effects.** This system centralizes pointer tracking with normalized coordinates (-1 to 1 range) and passes the cardTilt prop to ParallaxCanvas for perfect synchronization, ensuring that the parallax depth shift is always exactly in phase with the visible card rotation. This eliminates the previous issues where separate pointer trackers could drift out of sync, providing a much more cohesive and responsive user experience.

**Critical Border Regression Fixes**: **The most significant recent fix addresses black borders appearing during tilt interactions on cards with low-margin axes through dynamic zoom calculations.** The system now uses the COVER_CROP_EPSILON constant (2 pixels) to identify low-margin axes that need dynamic zoom compensation. When cards have insufficient crop margins to hide tilt displacement, the system dynamically calculates the required zoom to prevent the card body from being exposed as dark borders. This fix is particularly important for landscape cards that crop only horizontally, leaving the vertical axis without margin to hide tilt displacement.

**Latest Critical Bug Fix**: **The most recent critical fix resolves per-frame zoom calculations on low-crop-margin axes that were causing unwanted card surface scaling during live tilt movements.** The fix reverts to constant overscan zoom behavior to restore expected parallax feel and smooth swipe gestures. This ensures consistent zoom behavior across all tilt interactions while maintaining the protective benefits of the COVER_CROP_EPSILON constant for preventing black borders.

**Most Recent Enhancement - Parallax Strength Easing**: **The most significant recent enhancement is the restoration of the parallax strength easing mechanism with an exponential decay function using time constant 6dt for smooth orbit/hover transitions.** This implementation brings back the characteristic hover-entry snap/bump effect and livelier idle orbit behavior through the formula `m.strength += (strengthTarget - m.strength) * (1 - Math.exp(-6 * dt))`. The system now smoothly transitions between STRENGTH_ORBIT (30) and STRENGTH_HOVER (8) values, providing more natural and responsive parallax effects that enhance the overall user experience.

These improvements make the system more versatile, reliable, and user-friendly for different types of content and display configurations, while maintaining backward compatibility and performance characteristics. The focused mesh-based rendering approach combined with automatic depth clamping, advanced edge smoothing with edgeJumpSmooth parameter, enhanced visual comparison capabilities, optimized loading animations with release settle timing, improved cutout artwork letterboxing, scene handoff system for seamless promotions, unified hover tracking for perfect synchronization, **the new WebGL shader-based foil system that replaces complex DOM manipulation with efficient GLSL recipes, enhanced with improved mathematical accuracy for tilt response and proper vUv coordinate pinning for authentic surface printing appearance, critical border regression fixes with dynamic zoom calculations, the latest critical bug fix reverting to constant overscan zoom behavior, and the restored parallax strength easing mechanism with exponential decay function for smooth orbit/hover transitions** provides both production stability and proven quality, making it an invaluable tool for developing high-quality parallax effects with consistent results.

**Updated Performance Characteristics**: **The complete removal of the DOM/CSS-based foil overlay system and transition to WebGL shader-based implementation provides significant performance improvements including reduced CPU usage, eliminated DOM manipulation overhead, better GPU utilization, and superior 3D surface integration.** The WebGL shader-based approach leverages GPU parallelism for complex calculations while eliminating the complexity of DOM manipulation and CSS transform overhead. **Enhanced**: The improved mathematical accuracy for tilt response with optimized shader calculations provides better visual consistency while reducing computational overhead. **Updated**: The vUv coordinate pinning eliminates pattern sliding artifacts while maintaining performance benefits. **Latest Enhancement**: The constant overscan zoom behavior eliminates per-frame zoom calculation overhead, improving overall performance and consistency. **Most Recent Enhancement**: The exponential decay easing with time constant 6dt provides smooth parallax strength transitions with minimal computational overhead while enhancing the overall user experience.

**Updated Maintenance Benefits**: **The new WebGL shader-based architecture provides easier maintenance through standard shader programming practices, better debugging capabilities using WebGL inspector tools, and simpler modification processes for adding new foil variants through GLSL functions rather than complex DOM manipulation.** The enhanced tilt response system eliminates the need for complex DOM-based glare layers while maintaining visual quality through sophisticated shader-based effects. **Updated**: The vUv coordinate pinning ensures patterns stay glued to the card surface like real ink, providing authentic surface printing appearance that matches real holographic cards. **Latest Enhancement**: The constant overscan zoom behavior simplifies maintenance by removing complex per-frame zoom calculation logic while maintaining the protective benefits for low-crop-margin axes. **Most Recent Enhancement**: The exponential decay easing mechanism provides smooth parallax strength transitions with minimal maintenance overhead while delivering enhanced user experience through natural-feeling hover interactions.