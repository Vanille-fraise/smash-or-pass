# Parallax Swipe Preview System

<cite>
**Referenced Files in This Document**
- [Card.tsx](file://src/components/Card.tsx)
- [Card.module.css](file://src/components/Card.module.css)
- [Deck.tsx](file://src/components/Deck.tsx)
- [PreviewDeck.tsx](file://src/components/preview/PreviewDeck.tsx)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [parallaxCore.ts](file://src/components/parallax/parallaxCore.ts)
- [parallaxPreview.ts](file://src/lib/parallaxPreview.ts)
- [constants.ts](file://src/lib/constants.ts)
- [TuningPanel.tsx](file://src/components/preview/TuningPanel.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [TopNav.module.css](file://src/components/TopNav.module.css)
- [edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
- [types.ts](file://src/lib/tuning/types.ts)
- [writeDefaults.ts](file://src/lib/tuning/writeDefaults.ts)
- [manifest/route.ts](file://src/app/api/preview/parallax/manifest/route.ts)
- [file route.ts](file://src/app/api/preview/parallax/file/[...path]/route.ts)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [loading page.tsx](file://src/app/[lang]/preview/loading/page.tsx)
- [useCardHoverTracking.ts](file://src/hooks/useCardHoverTracking.ts)
- [useDeviceTiltTracking.ts](file://src/hooks/useDeviceTiltTracking.ts)
- [useMotionPermission.ts](file://src/hooks/useMotionPermission.ts)
- [deviceMotion.ts](file://src/lib/deviceMotion.ts)
- [easing.ts](file://src/lib/easing.ts)
- [ParallaxCanvas.module.css](file://src/components/parallax/ParallaxCanvas.module.css)
- [Deck.module.css](file://src/components/Deck.module.css)
</cite>

## Update Summary
**Changes Made**
- **Refactored SwipeCard into unified Card component**: Replaced the previous SwipeCard component with a new unified Card component that supports multiple variants (swipe, preview, review) while maintaining backward compatibility
- **Enhanced variant system**: Added support for different card display modes including interactive swipe cards, static preview cards, and read-only review cards with verdict stamps
- **Improved component architecture**: The new Card component consolidates all card functionality into a single, more maintainable component with better prop management
- **Updated Deck and PreviewDeck components**: Both deck components now use the unified Card component instead of the previous SwipeCard implementation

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
14. [Enhanced Error Recovery System](#enhanced-error-recovery-system)
15. [Device Motion Integration](#device-motion-integration)
16. [Critical Swipe Interaction Bug Fix](#critical-swipe-interaction-bug-fix)
17. [Enhanced Card Display with Description Text](#enhanced-card-display-with-description-text)
18. [Typography Enhancements](#typography-enhancements)
19. [Dependency Analysis](#dependency-analysis)
20. [Performance Considerations](#performance-considerations)
21. [Troubleshooting Guide](#troubleshooting-guide)
22. [Conclusion](#conclusion)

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
- **New**: Device motion integration supporting both pointer hover (desktop) and device orientation (mobile) input methods with conditional routing based on viewport and user preferences
- **New**: WebGL shader-based foil system providing holographic effects through GLSL recipes composited within the parallax pass with proper 3D surface wrapping
- **Enhanced**: Improved mathematical accuracy for card tilt response with optimized shader-based calculations
- **Updated**: Critical border regression fixes with dynamic zoom calculations to prevent black borders during tilt interactions on cards with low-margin axes
- **Latest Fix**: Resolved critical bug where per-frame zoom calculations on low-crop-margin axes caused unwanted card surface scaling during live tilt movements by reverting to constant overscan zoom behavior
- **Most Recent Enhancement**: Restored parallax strength easing mechanism with exponential decay function (time constant 6dt) for smoother orbit/hover transitions and enhanced hover-entry snap/bump effect
- **Enhanced**: Grab bubble scale system with configurable touch interaction feedback and improved mobile navigation layering with proper z-index hierarchy
- **Latest Enhancement**: Enhanced smooth card promotion entry animations with easeInOutCubic easing functions for improved transition quality and better orbit phase management for X/Y axes
- **Updated**: Enhanced scene card settling behavior with improved initial positioning (1 plane unit size), refined idle orbit system with natural speed transitions, and increased ambient sway animations by 20% for more pronounced movement
- **Enhanced**: Robust error recovery system preventing cards from becoming wedged or unresponsive during build errors
- **Latest Enhancement**: Enhanced preloading strategy with depth map preloading and improved parallax precomputation using useMemo hooks for optimized performance
- **Critical Fix**: Resolved critical swipe interaction bug where button and keyboard swipes failed to properly scale stacked cards during fast swiping operations by implementing immediate swipe commitment via synchronous state updates
- **New**: Enhanced card display with description text rendering capability added to swipe deck interface, including description prop threading through component hierarchy and styling for readability over artwork
- **Latest Typography Enhancement**: Enlarged overlay titles and relaxed description limits for improved readability and information density
- **Updated**: Refactored SwipeCard into unified Card component with swipe variant maintaining backward compatibility while gaining new preview and review capabilities

## Project Structure
The preview system spans UI components, a client-side page, data fetching helpers, and development-only API routes with unified architecture supporting both production and preview environments.

```mermaid
graph TB
Page["Page<br/>src/app/[lang]/preview/swipe/page.tsx"]
Deck["PreviewDeck<br/>src/components/preview/PreviewDeck.tsx"]
ProductionDeck["Deck<br/>src/components/Deck.tsx"]
Card["Card<br/>src/components/Card.tsx"]
ParallaxCanvas["ParallaxCanvas<br/>src/components/parallax/ParallaxCanvas.tsx"]
ParallaxCore["parallaxCore<br/>src/components/parallax/parallaxCore.ts"]
Lib["parallaxPreview.ts<br/>src/lib/parallaxPreview.ts"]
Consts["constants.ts<br/>src/lib/constants.ts"]
ManifestAPI["Manifest API<br/>src/app/api/preview/parallax/manifest/route.ts"]
FileAPI["File API<br/>src/app/api/preview/parallax/file/[...path]/route.ts"]
Tuning["TuningPanel<br/>src/components/preview/TuningPanel.tsx"]
Loading["LoadingCards<br/>src/components/LoadingCards.tsx"]
HoverHook["useCardHoverTracking<br/>src/hooks/useCardHoverTracking.ts"]
DeviceTilt["useDeviceTiltTracking<br/>src/hooks/useDeviceTiltTracking.ts"]
MotionPerm["useMotionPermission<br/>src/hooks/useMotionPermission.ts"]
DeviceMotion["deviceMotion<br/>src/lib/deviceMotion.ts"]
TopNav["TopNav<br/>src/components/TopNav.tsx"]
EditPage["Edit Page<br/>src/app/[lang]/edit/page.tsx"]
Easing["easing.ts<br/>src/lib/easing.ts"]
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
Card --> DeviceTilt
Card --> MotionPerm
MotionPerm --> DeviceMotion
ParallaxCanvas --> Card
TopNav --> EditPage
EditPage --> Card
Card --> Easing
ParallaxCanvas --> Easing
```

**Diagram sources**
- [page.tsx:1-13](file://src/app/[lang]/preview/swipe/page.tsx#L1-L13)
- [PreviewDeck.tsx:1-373](file://src/components/preview/PreviewDeck.tsx#L1-L373)
- [Deck.tsx:1-458](file://src/components/Deck.tsx#L1-L458)
- [Card.tsx:1-904](file://src/components/Card.tsx#L1-L904)
- [ParallaxCanvas.tsx:1-648](file://src/components/parallax/ParallaxCanvas.tsx#L1-L648)
- [parallaxCore.ts:1-892](file://src/components/parallax/parallaxCore.ts#L1-L892)
- [parallaxPreview.ts:1-243](file://src/lib/parallaxPreview.ts#L1-L243)
- [constants.ts:1-69](file://src/lib/constants.ts#L1-L69)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [TuningPanel.tsx:1-229](file://src/components/preview/TuningPanel.tsx#L1-L229)
- [LoadingCards.tsx:1-1157](file://src/components/LoadingCards.tsx#L1-L1157)
- [useCardHoverTracking.ts:1-72](file://src/hooks/useCardHoverTracking.ts#L1-L72)
- [useDeviceTiltTracking.ts:1-180](file://src/hooks/useDeviceTiltTracking.ts#L1-L180)
- [useMotionPermission.ts:1-28](file://src/hooks/useMotionPermission.ts#L1-L28)
- [deviceMotion.ts:1-117](file://src/lib/deviceMotion.ts#L1-L117)
- [TopNav.tsx:1-408](file://src/components/TopNav.tsx#L1-L408)
- [edit/page.tsx:1-1654](file://src/app/[lang]/edit/page.tsx#L1-L1654)
- [easing.ts:1-14](file://src/lib/easing.ts#L1-L14)

**Section sources**
- [page.tsx:1-13](file://src/app/[lang]/preview/swipe/page.tsx#L1-L13)
- [PreviewDeck.tsx:1-373](file://src/components/preview/PreviewDeck.tsx#L1-L373)
- [Deck.tsx:1-458](file://src/components/Deck.tsx#L1-L458)
- [Card.tsx:1-904](file://src/components/Card.tsx#L1-L904)
- [ParallaxCanvas.tsx:1-648](file://src/components/parallax/ParallaxCanvas.tsx#L1-L648)
- [parallaxCore.ts:1-892](file://src/components/parallax/parallaxCore.ts#L1-L892)
- [parallaxPreview.ts:1-243](file://src/lib/parallaxPreview.ts#L1-L243)
- [constants.ts:1-69](file://src/lib/constants.ts#L1-L69)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [TuningPanel.tsx:1-229](file://src/components/preview/TuningPanel.tsx#L1-L229)
- [LoadingCards.tsx:1-1157](file://src/components/LoadingCards.tsx#L1-L1157)
- [useCardHoverTracking.ts:1-72](file://src/hooks/useCardHoverTracking.ts#L1-L72)
- [useDeviceTiltTracking.ts:1-180](file://src/hooks/useDeviceTiltTracking.ts#L1-L180)
- [useMotionPermission.ts:1-28](file://src/hooks/useMotionPermission.ts#L1-L28)
- [deviceMotion.ts:1-117](file://src/lib/deviceMotion.ts#L1-L117)
- [TopNav.tsx:1-408](file://src/components/TopNav.tsx#L1-L408)
- [edit/page.tsx:1-1654](file://src/app/[lang]/edit/page.tsx#L1-L1654)
- [easing.ts:1-14](file://src/lib/easing.ts#L1-L14)

## Core Components
- **Updated**: Unified Card component that serves both production and preview environments, providing sophisticated 3D hover tilt behavior with pointer tracking, exponential easing, and auto-orbit functionality previously exclusive to development preview. **Enhanced**: Now includes comprehensive description text rendering capability with gradient overlays, drop shadows, and line clamping for optimal readability over artwork. **Latest Typography Enhancement**: Features enlarged overlay titles (`text-2xl`) and relaxed description limits (`line-clamp-4`) for improved readability and information density. **New**: Supports multiple display variants including "swipe" (interactive), "preview" (static editor), and "review" (read-only verdict card).
- **Updated**: ParallaxCanvas: Self-contained Three.js-based parallax surface providing depth-based animations, pointer-driven depth shifting, idle auto-orbit animations, and enhanced visual effects. Features precomputed statistics support for production optimization, fallback image rendering with enhanced CORS handling, optimized mesh-based vertex displacement rendering, per-card depth clamping with edge jump detection, and advanced edge smoothing with ring-limited mip-LOD depth blending enhanced by edgeJumpSmooth parameter. **Enhanced**: Now includes robust error recovery system that prevents cards from becoming wedged during build errors
- **Updated**: WebGL shader-based foil system: Holographic foil effects are now computed directly within the parallax fragment shader using GLSL recipes, eliminating DOM manipulation overhead while providing superior 3D surface wrapping and depth awareness. **Enhanced**: Pattern rendering now properly pins to vUv coordinates for authentic surface printing appearance
- **Updated**: PreviewDeck: Orchestrates the deck of cards, fetches manifest data, manages current index, preloads upcoming assets, exposes enhanced tuning sliders, and integrates DynamicBackground. Features unified color algorithm dropdown control with Khronos PBR Neutral as the default and previous card navigation, plus edge smoothing controls and foil selection. **Updated**: Fixed missing description prop propagation to ensure consistent behavior with production environment.
- **Updated**: Deck: Production deck component now supports parallax-specific props and motion parameters, integrating with the new ParallaxCanvas component for enhanced visual effects. **Enhanced**: Now includes enhanced preloading strategy with depth map preloading and improved parallax precomputation using useMemo hooks. **Updated**: Properly passes description prop to Card components for consistent text overlay rendering.
- Data Layer: parallaxPreview.ts defines types and fetch functions; API routes serve manifest and image files from local-work during development
- Styling: Module CSS for layout, transitions, and visual polish with enhanced vanilla reference card positioning and improved cover-fit styling. **Enhanced**: Added comprehensive description text styling with gradient overlays, drop shadows, and line clamping for optimal readability. **Latest Typography Enhancement**: Enlarged overlay titles and relaxed description limits for improved visual hierarchy and content presentation.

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
- **Updated**: Production Card now includes sophisticated 3D hover tilt system with pointer tracking, exponential easing, and auto-orbit functionality
- **New**: Unified hover tracking system via useCardHoverTracking hook that eliminates dual-tracking synchronization issues between card tilt and parallax effects
- **New**: Device motion integration supporting both pointer hover (desktop) and device orientation (mobile) input methods with conditional routing based on viewport and user preferences
- **New**: WebGL shader-based foil system providing holographic effects through GLSL recipes with superior 3D surface wrapping and vUv coordinate pinning
- **Enhanced**: Improved mathematical accuracy for card tilt response with optimized shader-based calculations
- **Updated**: Critical border regression fixes with dynamic zoom calculations to prevent black borders during tilt interactions on cards with low-margin axes
- **Latest Enhancement**: Fixed critical bug where per-frame zoom calculations on low-crop-margin axes caused unwanted card surface scaling during live tilt movements by reverting to constant overscan zoom behavior
- **Most Recent Enhancement**: Restored parallax strength easing mechanism with exponential decay function (time constant 6dt) for smoother orbit/hover transitions and enhanced hover-entry snap/bump effect
- **Enhanced**: Grab bubble scale system with configurable touch interaction feedback and improved mobile navigation layering with proper z-index hierarchy
- **Latest Enhancement**: Enhanced smooth card promotion entry animations with easeInOutCubic easing functions for improved transition quality and better orbit phase management
- **Updated**: Enhanced scene card settling behavior with improved initial positioning (1 plane unit size), refined idle orbit system with natural speed transitions, and increased ambient sway animations by 20% for more pronounced movement
- **Enhanced**: Robust error recovery system preventing cards from becoming wedged during build errors, ensuring graceful recovery on next card attempt
- **Latest Enhancement**: Enhanced preloading strategy with depth map preloading and improved parallax precomputation using useMemo hooks for optimized performance
- **Critical Fix**: Resolved critical swipe interaction bug where button and keyboard swipes failed to properly scale stacked cards during fast swiping operations by implementing immediate swipe commitment via synchronous state updates instead of relying on requestAnimationFrame-based progress animation
- **New**: Enhanced card display with description text rendering capability, including gradient overlays, drop shadows, and line clamping for optimal readability over artwork
- **Latest Typography Enhancement**: Enlarged overlay titles (`text-2xl`) and relaxed description limits (`line-clamp-4`) for improved readability and information density
- Enhanced user interface with navigation controls and comparison displays
- **Updated**: Optimized loading animations with reduced default scale from 1.0 to 0.3 and enhanced release settle timing controls
- State management: React state for UI, refs for per-frame mutable values
- Accessibility: keyboard navigation and ARIA labels

**Section sources**
- [Card.tsx:1-904](file://src/components/Card.tsx#L1-L904)
- [ParallaxCanvas.tsx:1-648](file://src/components/parallax/ParallaxCanvas.tsx#L1-L648)
- [parallaxCore.ts:1-892](file://src/components/parallax/parallaxCore.ts#L1-L892)
- [PreviewDeck.tsx:1-373](file://src/components/preview/PreviewDeck.tsx#L1-L373)
- [Deck.tsx:1-458](file://src/components/Deck.tsx#L1-L458)
- [parallaxPreview.ts:1-243](file://src/lib/parallaxPreview.ts#L1-L243)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [TopNav.tsx:1-408](file://src/components/TopNav.tsx#L1-L408)
- [TopNav.module.css:1-93](file://src/components/TopNav.module.css#L1-L93)
- [edit/page.tsx:1-1654](file://src/app/[lang]/edit/page.tsx#L1-L1654)

## Architecture Overview
The system follows a layered architecture with enhanced modularity and production-preview parity:
- Presentation layer: Next.js page hosts the PreviewDeck component
- UI orchestration: PreviewDeck manages card lifecycle, user interactions, and unified color algorithm selection with Khronos PBR Neutral as the default
- **Updated**: Proven rendering layer: ParallaxCanvas provides self-contained Three.js rendering with shared parallaxCore for shader logic and statistics computation, using optimized mesh-based vertex displacement rendering with per-card depth clamping and advanced edge smoothing enhanced by edgeJumpSmooth parameter
- **Updated**: Integration layer: Both production (Card/Deck) and preview (PreviewDeck) components consume the same unified Card and ParallaxCanvas for consistent rendering
- **Updated**: WebGL shader-based foil layer: Holographic effects are now computed directly within the parallax fragment shader using GLSL recipes, providing superior 3D surface wrapping and eliminating DOM manipulation overhead with proper vUv coordinate pinning
- Data layer: Client calls fetchPreviewCards which requests manifest and images via dev-only API routes
- **Enhanced**: Preloading layer: Enhanced preloading strategy with depth map preloading and improved parallax precomputation using useMemo hooks for optimized performance
- **Critical Fix**: Synchronized swipe commitment layer: Immediate state updates ensure consistent behavior across all swipe input methods regardless of WebGL rendering load
- **New**: Enhanced card display layer: Description text rendering with gradient overlays, drop shadows, and line clamping for optimal readability over artwork
- **Latest Typography Enhancement**: Enhanced typography layer: Enlarged overlay titles and relaxed description limits for improved visual hierarchy and information density

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "Page"
participant Deck as "PreviewDeck/Deck"
participant Card as "Card"
participant HoverHook as "useCardHoverTracking"
participant DeviceTilt as "useDeviceTiltTracking"
participant MotionPerm as "useMotionPermission"
participant Canvas as "ParallaxCanvas"
participant Core as "parallaxCore"
participant Lib as "parallaxPreview.ts"
participant ManifestAPI as "Manifest API"
participant FileAPI as "File API"
participant Tuning as "Tuning Panel"
participant TopNav as "TopNav"
participant Easing as "easing.ts"
User->>Page : Open preview page
Page->>Deck : Render unified deck component
Deck->>Lib : fetchPreviewCards()
Lib->>ManifestAPI : GET /api/preview/parallax/manifest
ManifestAPI-->>Lib : JSON manifest with per-card tuning
Lib-->>Deck : PreviewCard[] with tuning overrides
Deck->>Deck : Compute parallax precomputed with useMemo
Deck->>Card : Mount unified Card component with description
Card->>MotionPerm : Check motion permission status
MotionPerm-->>Card : Permission state (granted/not-needed/unsupported)
Card->>DeviceTilt : Initialize device tilt tracking (if enabled)
DeviceTilt-->>Card : Device orientation data (-1 to 1 range)
Card->>HoverHook : Initialize unified hover tracking
HoverHook-->>Card : Normalized pointer coordinates (-1 to 1)
Card->>Canvas : Render ParallaxCanvas with cardTilt prop
Card->>Card : Render description text overlay with gradient and shadow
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
TopNav->>TopNav : Initialize with proper z-index hierarchy
User->>Canvas : Pointer hover/tilt or device orientation
Canvas->>Core : Update uniforms and transform with color algorithm, depth clamping, and edge smoothing including edgeJumpSmooth
Core->>Core : Apply WebGL shader-based foil effect with 3D surface wrapping and vUv coordinate pinning
User->>Tuning : Adjust tuning parameters
Tuning->>Canvas : Update shader uniforms with new values
User->>Card : Release after threshold OR Button/Keyboard Swipe
Card->>Deck : onSwipe(direction, id) with immediate progress commitment
Deck->>Deck : Update index and stats with synchronized stacked card scaling
Card->>Easing : Apply easeInOutCubic for smooth transitions
Canvas->>Easing : Use easing functions for promotion entry animations
```

**Diagram sources**
- [page.tsx:1-13](file://src/app/[lang]/preview/swipe/page.tsx#L1-L13)
- [PreviewDeck.tsx:85-92](file://src/components/preview/PreviewDeck.tsx#L85-L92)
- [PreviewDeck.tsx:100-114](file://src/components/preview/PreviewDeck.tsx#L100-L114)
- [PreviewDeck.tsx:312-339](file://src/components/preview/PreviewDeck.tsx#L312-L339)
- [Card.tsx:718-741](file://src/components/Card.tsx#L718-L741)
- [Card.tsx:815-820](file://src/components/Card.tsx#L815-L820)
- [useDeviceTiltTracking.ts:59-180](file://src/hooks/useDeviceTiltTracking.ts#L59-L180)
- [useMotionPermission.ts:13-28](file://src/hooks/useMotionPermission.ts#L13-L28)
- [deviceMotion.ts:45-117](file://src/lib/deviceMotion.ts#L45-L117)
- [ParallaxCanvas.tsx:162-199](file://src/components/parallax/ParallaxCanvas.tsx#L162-L199)
- [parallaxCore.ts:287-467](file://src/components/parallax/parallaxCore.ts#L287-L467)
- [parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [file route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [useCardHoverTracking.ts:23-71](file://src/hooks/useCardHoverTracking.ts#L23-L71)
- [TuningPanel.tsx:129-229](file://src/components/preview/TuningPanel.tsx#L129-L229)
- [TopNav.tsx:78-97](file://src/components/TopNav.tsx#L78-L97)
- [easing.ts:6-13](file://src/lib/easing.ts#L6-L13)

## Detailed Component Analysis

### Unified Card Component
**Updated Component**: The unified Card component now serves both production and preview environments, providing sophisticated 3D hover tilt behavior with pointer tracking, exponential easing, and auto-orbit functionality previously exclusive to development preview. **Enhanced**: Now includes comprehensive description text rendering capability with gradient overlays, drop shadows, and line clamping for optimal readability over artwork. **Latest Typography Enhancement**: Features enlarged overlay titles (`text-2xl`) and relaxed description limits (`line-clamp-4`) for improved readability and information density. **Latest Enhancement**: Improved orbit phase management with better X/Y axis synchronization and enhanced smooth transitions using easeInOutCubic easing functions. **Updated**: Enhanced scene card settling behavior with improved initial positioning (1 plane unit size) and refined idle orbit system with natural speed transitions for seamless integration into rightward orbit flow. **New**: Supports multiple display variants including "swipe" (interactive playing deck), "preview" (static editor card), and "review" (read-only verdict card with stamp).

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
- **New**: Device motion integration with conditional routing based on viewport detection and user preferences
- **New**: Device orientation tracking with neutral pose capture and stillness recalibration
- **Updated**: Bubbly grab pop effect with configurable GRAB_BUBBLE_SCALE parameter (default: 1.0649) for improved user feedback during drag interactions
- **Updated**: Unified hover tracking via useCardHoverTracking hook that eliminates dual-tracking synchronization issues
- **Enhanced**: Improved tilt-to-foil mapping with optimized shader-based calculations for consistent visual appearance
- **Latest Enhancement**: Enhanced smooth card promotion entry animations with easeInOutCubic easing functions for improved transition quality
- **Updated**: Enhanced scene card settling with improved initial positioning and refined orbit phase management for seamless rightward orbit integration
- **Critical Fix**: Implemented immediate swipe commitment via synchronous state updates in triggerSwipe method to ensure proper stacked card scaling during fast swiping operations
- **New**: Enhanced description text rendering with gradient overlays, drop shadows, and line clamping for optimal readability over artwork
- **Latest Typography Enhancement**: Enlarged overlay titles (`text-2xl`) and relaxed description limits (`line-clamp-4`) for improved readability and information density
- **New**: Multiple display variant support with swipe (interactive), preview (static), and review (verdict stamp) modes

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
- **New**: Conditional input routing - uses device orientation on mobile when enabled, falls back to pointer hover on desktop
- **New**: Device motion permission handling with iOS 13+ prompt support and session-scoped permission state
- **Updated**: Centralized pointer tracking with normalized coordinates (-1 to 1 range) ensures perfect synchronization between card body tilt and parallax depth shifts
- **Enhanced**: Configurable grab bubble scale system with ref-based target scale management for smooth animations
- **Latest Enhancement**: Improved orbit phase management with better X/Y axis synchronization and enhanced smooth transitions
- **Updated**: Enhanced scene card settling behavior with 1 plane unit initial positioning and refined idle orbit speed transitions
- **Critical Fix**: Immediate swipe progress commitment via `onSwipeProgress?.(SWIPE_PROGRESS_MAX)` before WebGL scene build to ensure stacked card scaling works even when main thread is stalled
- **New**: Description text overlay rendering with gradient backgrounds, drop shadows, and line clamping for optimal readability
- **Latest Typography Enhancement**: Enlarged overlay titles (`text-2xl`) and relaxed description limits (`line-clamp-4`) provide improved visual hierarchy and content presentation
- **New**: Variant-based rendering logic that switches between swipe, preview, and review display modes

```mermaid
flowchart TD
Start(["Pointer Down"]) --> CheckBusy{"Is busy?"}
CheckBusy --> |Yes| End(["Ignore"])
CheckBusy --> |No| SetHeld["Set held=true<br/>Capture pointer"]
SetHeld --> Move["On Pointer Move<br/>Update tiltTarget and posTarget"]
Move --> ViewportCheck{"Mobile viewport?"}
ViewportCheck --> |Yes| DeviceTilt["Use Device Orientation<br/>(if enabled & permitted)"]
ViewportCheck --> |No| HoverTrack["useCardHoverTracking<br/>Normalized coords (-1 to 1)"]
DeviceTilt --> TiltCalc["Calculate Enhanced Tilt"]
HoverTrack --> TiltCalc
TiltCalc --> GrabBubble["Apply Grab Bubble Scale<br/>(GRAB_BUBBLE_SCALE = 1.0649)"]
GrabBubble --> OrbitPhase["Enhanced Orbit Phase Management<br/>X/Y Axis Synchronization"]
OrbitPhase --> SceneSettle["Enhanced Scene Card Settling<br/>(1 plane unit initial position)"]
SceneSettle --> Up["On Pointer Up"]
Up --> Threshold{"Abs(pos.x) >= threshold?"}
Threshold --> |Yes| BeginSwipe["beginSwipe(direction, velocity)<br/>Immediate progress commitment"]
Threshold --> |No| Reset["Reset posTarget to 0"]
BeginSwipe --> Animate["Animation Loop<br/>ease out and call onSwipe"]
Reset --> End
Animate --> Easing["Apply easeInOutCubic<br/>for smooth transitions"]
Easing --> FoilUpdate["Update ParallaxCanvas<br/>with foil shader parameters"]
FoilUpdate --> ShaderCalc["Apply WebGL shader-based foil effect<br/>with vUv coordinate pinning"]
ShaderCalc --> DescriptionRender["Render Description Text<br/>with gradient overlay and shadow"]
DescriptionRender --> TypographyEnhancement["Apply Typography Enhancements<br/>(text-2xl titles, line-clamp-4)"]
TypographyEnhancement --> VariantCheck{"Check Card Variant"}
VariantCheck --> |swipe| InteractiveMode["Interactive Swipe Mode"]
VariantCheck --> |preview| StaticMode["Static Preview Mode"]
VariantCheck --> |review| ReviewMode["Review Verdict Mode"]
InteractiveMode --> End
StaticMode --> End
ReviewMode --> End
```

**Diagram sources**
- [Card.tsx:592-680](file://src/components/Card.tsx#L592-L680)
- [Card.tsx:520-572](file://src/components/Card.tsx#L520-L572)
- [Card.tsx:683-1063](file://src/components/Card.tsx#L683-L1063)
- [Card.tsx:815-820](file://src/components/Card.tsx#L815-L820)
- [useDeviceTiltTracking.ts:59-180](file://src/hooks/useDeviceTiltTracking.ts#L59-L180)
- [useCardHoverTracking.ts:23-71](file://src/hooks/useCardHoverTracking.ts#L23-L71)
- [edit/page.tsx:181-239](file://src/app/[lang]/edit/page.tsx#L181-L239)
- [easing.ts:6-13](file://src/lib/easing.ts#L6-L13)

**Section sources**
- [Card.tsx:1-904](file://src/components/Card.tsx#L1-L904)
- [edit/page.tsx:181-239](file://src/app/[lang]/edit/page.tsx#L181-L239)

### ParallaxCanvas
**Updated Component**: Self-contained Three.js-based parallax surface that owns everything about the animated image including the scene, pointer-driven depth shift, idle auto-orbit, ambient hologram float, and soft subject shadow. Deliberately knows nothing about swiping, dragging the card body, stamps, emoji or sound - the surrounding card keeps owning those. **Latest Enhancement**: Enhanced smooth card promotion entry animations with easeInOutCubic easing functions for improved transition quality and better scene handoff mechanisms during card promotions. **Updated**: Enhanced scene card settling behavior with improved initial positioning and refined idle orbit system for natural speed transitions. **Enhanced**: Now includes robust error recovery system that prevents cards from becoming wedged during build errors by keeping the canvas host mounted and allowing graceful recovery on next card attempt.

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
- **Latest Enhancement**: Enhanced smooth card promotion entry animations with easeInOutCubic easing functions for improved transition quality
- **Updated**: Enhanced scene card settling with improved initial positioning (1 plane unit size) and refined idle orbit speed transitions
- **Enhanced**: Robust error recovery system preventing cards from becoming wedged during build errors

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
- **Latest Enhancement**: Enhanced smooth card promotion entry animations with easeInOutCubic easing functions for improved transition quality
- **Updated**: Enhanced scene card settling behavior with improved initial positioning and refined idle orbit system
- **Enhanced**: Robust error recovery system keeps canvas host mounted during build errors, preventing component wedging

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
Shadow --> Promotion["Enhanced Promotion Entry<br/>easeInOutCubic easing"]
Promotion --> SceneSettle["Enhanced Scene Card Settling<br/>(1 plane unit initial position)"]
SceneSettle --> Render["Render Three.js scene with error handling"]
Render --> ErrorCheck{"Render successful?"}
ErrorCheck --> |Yes| Continue["Continue animation"]
ErrorCheck --> |No| Fallback["Show flat image fallback<br/>Keep canvas host mounted"]
Fallback --> Recovery["Allow graceful recovery<br/>on next card attempt"]
Recovery --> Continue
```

**Diagram sources**
- [ParallaxCanvas.tsx:118-152](file://src/components/parallax/ParallaxCanvas.tsx#L118-L152)
- [ParallaxCanvas.tsx:223-354](file://src/components/parallax/ParallaxCanvas.tsx#L223-L354)
- [ParallaxCanvas.tsx:305-315](file://src/components/parallax/ParallaxCanvas.tsx#L305-L315)
- [ParallaxCanvas.tsx:267-298](file://src/components/parallax/ParallaxCanvas.tsx#L267-L298)
- [parallaxCore.ts:287-467](file://src/components/parallax/parallaxCore.ts#L287-L467)
- [easing.ts:6-13](file://src/lib/easing.ts#L6-L13)

**Section sources**
- [ParallaxCanvas.tsx:1-648](file://src/components/parallax/ParallaxCanvas.tsx#L1-L648)

### PreviewDeck
**Updated**: Orchestrates the deck of cards, fetches manifest data, manages current index, preloads upcoming assets, exposes enhanced tuning sliders, and integrates DynamicBackground. Features unified color algorithm dropdown control with Khronos PBR Neutral as the default and previous card navigation. **Updated**: Now implements per-card tuning override functionality that allows individual manifest cards to specify edgeSmoothCells, maxEdgeStep, and edgeJumpSmooth parameters for A/B artifact demonstrations. **Enhanced**: Improved visual comparison accuracy with fixed scaling using --actual-card-width CSS variable and new .staticImageCover class for precise vanilla reference card rendering. **New**: Added comprehensive foil selection with WebGL shader-based holographic effects including multiple foil variants with real-time parameter control. **New**: Integrated simplified tuning system focused on core parallax parameters. **Updated**: Fixed missing description prop propagation to ensure consistent behavior with production environment.

Data flow:
- On mount, fetch manifest and map to PreviewCard objects
- Preload next N cards' foreground and depth images
- On swipe, update index and reset progress states
- Pass params, invertDepth, and unified colorAlgorithm (defaulting to Khronos PBR Neutral) to unified Card
- **New**: Check for per-card tuning overrides when card becomes active and apply as temporary overrides to panel state, including edgeJumpSmooth parameter
- **Enhanced**: Calculate fixed scaling with --actual-card-width CSS variable for consistent card sizing
- **Enhanced**: Render vanilla reference card with .staticImageCover class for precise object-cover styling
- **New**: Foil selection dropdown with WebGL shader-based holographic effect options
- **New**: Simplified tuning panel integration focused on core parallax parameters
- **Updated**: Pass description prop to Card for consistent text overlay rendering

```mermaid
sequenceDiagram
Deck as "PreviewDeck"
Lib as "parallaxPreview.ts"
API as "Manifest API"
Card as "Card"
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
Deck->>Card : Render active card with overrides including edgeJumpSmooth, foil, and description
Card->>Canvas : Render ParallaxCanvas with foil shader parameters and vUv pinning
Card->>Card : Render description text overlay with gradient and shadow
Canvas->>Core : Initialize WebGL scene with foil shaders
Core->>Core : Apply shader-based foil effect with 3D surface wrapping and vUv coordinate pinning
Card-->>Deck : onSwipeProgress(progress)
Deck->>Deck : Update UI and stats
```

**Diagram sources**
- [PreviewDeck.tsx:85-92](file://src/components/preview/PreviewDeck.tsx#L85-L92)
- [PreviewDeck.tsx:100-114](file://src/components/preview/PreviewDeck.tsx#L100-L114)
- [PreviewDeck.tsx:312-339](file://src/components/preview/PreviewDeck.tsx#L312-L339)
- [parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [PreviewDeck.tsx:347-396](file://src/components/preview/PreviewDeck.tsx#L347-L396)
- [parallaxCore.ts:287-467](file://src/components/parallax/parallaxCore.ts#L287-L467)

**Section sources**
- [PreviewDeck.tsx:1-373](file://src/components/preview/PreviewDeck.tsx#L1-L373)

### Deck (Production)
**Updated**: Production deck component now supports parallax-specific props and motion parameters, integrating with the new ParallaxCanvas component for enhanced visual effects. **Enhanced**: Now includes enhanced preloading strategy with depth map preloading and improved parallax precomputation using useMemo hooks for optimized performance. **Updated**: Properly passes description prop to Card components for consistent text overlay rendering.

Key changes:
- Supports parallax-specific props: depthSrc, kind, params, colorAlgorithm, precomputed
- Computes topCardPrecomputed from Modal pipeline precomputed scalars using useMemo hooks
- Passes DEFAULT_MOTION_PARAMS and DEFAULT_COLOR_ALGORITHM to unified Card
- Integrates with DynamicBackground for drag velocity reactions
- **Enhanced**: Implements enhanced preloading strategy with depth map preloading to prevent network latency during card promotions
- **Enhanced**: Uses useMemo hooks for computing parallax precomputed scalars to avoid redundant calculations
- **Enhanced**: Implements image warming system for both foreground and depth maps to ensure smooth card transitions
- **Critical Fix**: Ensures proper stacked card scaling through CSS transform transitions that work even when main thread is stalled by WebGL scene builds
- **Updated**: Passes description prop to Card components for consistent text overlay rendering

**Section sources**
- [Deck.tsx:1-458](file://src/components/Deck.tsx#L1-L458)

### Data Layer and API Routes
- parallaxPreview.ts: Defines types for manifest and preview cards, maps manifest entries to file URLs, and exposes default motion parameters and constants including the new maxDepth parameter and unified color algorithm options with Khronos PBR Neutral as the default. **Updated**: Now includes per-card tuning override support in the manifest structure with edgeJumpSmooth parameter. **New**: Added comprehensive foil system with FoilId type, FOIL_OPTIONS mapping, and WebGL shader-based foil variants. **Enhanced**: Added FOIL_SHADER_IDS mapping for shader recipe selection. **Updated**: Enhanced ambient sway animations with SWAY_GAIN increased from 1.2 to 1.44 (20% increase) for more pronounced movement.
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
- [parallaxPreview.ts:1-243](file://src/lib/parallaxPreview.ts#L1-L243)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)

### Constants and Motion Parameters
- Swiping thresholds, durations, distances, and speeds are centralized in constants.ts for consistent behavior across components
- MotionParams in parallaxPreview.ts define tunable aspects such as orbit amplitude, max tilt, speed, ambient sway, float amount, depth gain, maxDepth, and maxEdgeStep for safety budget
- **Updated**: Unified ColorAlgorithm type defines ten distinct color processing algorithms with comprehensive descriptions, now defaulting to Khronos PBR Neutral for optimal color accuracy
- **New**: DEFAULT_EDGE_SMOOTH_CELLS constant (2.5) provides the default smoothing footprint size in vertex-grid cells
- **New**: DEFAULT_EDGE_JUMP_SMOOTH constant (0.06) provides the default jump-keyed smoothing threshold for scene cards with depth discontinuities
- **New**: GRAB_BUBBLE_SCALE constant (1.0649) provides the bubbly grab pop effect scale for improved user feedback
- **New**: Comprehensive foil system with FOIL_OPTIONS array defining multiple WebGL shader-based foil variants and FOIL_SHADER_IDS mapping
- **Enhanced**: Foil driver constants for WebGL shader adaptation including shader recipe IDs and texture paths for holographic effects
- **Updated**: COVER_CROP_EPSILON constant (2 pixels) enables critical border regression fixes by identifying low-crop-margin axes that need dynamic zoom calculations
- **Latest Enhancement**: COVER_CROP_EPSILON constant now works with constant overscan zoom behavior to restore expected parallax feel
- **Most Recent Enhancement**: STRENGTH_ORBIT (30) and STRENGTH_HOVER (8) constants define parallax strength levels with exponential decay easing for smooth transitions
- **New**: Device motion constants including DEVICE_TILT_SATURATION_DEG (10°), DEVICE_TILT_STILL_RECAL_MS (3000ms), DEVICE_TILT_STILL_EPS_DEG (1°), and DEVICE_TILT_STILL_DEADZONE (0.05)
- **Updated**: Enhanced ambient sway animations with SWAY_GAIN increased from 1.2 to 1.44 (20% increase) for more pronounced movement
- **Updated**: Updated SWAY_FREQ constant to 1.44 for enhanced ambient motion frequency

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
- **New**: Device motion configuration constants provide saturation, stillness detection, and recalibration parameters for mobile device orientation tracking
- **Updated**: Enhanced ambient sway animations with SWAY_GAIN = 1.44 and SWAY_FREQ = 1.44 for 20% increase in movement intensity

**Section sources**
- [constants.ts:1-69](file://src/lib/constants.ts#L1-L69)
- [parallaxPreview.ts:61-243](file://src/lib/parallaxPreview.ts#L61-L243)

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
- [parallaxPreview.ts:167-188](file://src/lib/parallaxPreview.ts#L167-188)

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
- [parallaxPreview.ts:167-188](file://src/lib/parallaxPreview.ts#L167-188)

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
Comparison --> QualityAssessment["Better Quality Assessment<br/>With Fixed Scaling & Proper Spacing"]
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
- [PreviewDeck.tsx:312-339](file://src/components/preview/PreviewDeck.tsx#L312-L339)
- [PreviewDeck.module.css:21-30](file://src/components/preview/PreviewDeck.module.css#L21-L30)
- [groups.ts:39-44](file://src/lib/tuning/groups.ts#L39-L44)
- [PreviewDeck.tsx:347-396](file://src/components/preview/PreviewDeck.tsx#L347-L396)

**Section sources**
- [PreviewDeck.tsx:154-156](file://src/components/preview/PreviewDeck.tsx#L154-L156)
- [PreviewDeck.tsx:204-212](file://src/components/preview/PreviewDeck.tsx#L204-L212)
- [PreviewDeck.tsx:312-339](file://src/components/preview/PreviewDeck.tsx#L312-L339)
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

**New Feature**: The system now includes a sophisticated scene handoff system that eliminates white flash during card promotions through frozen surface registry and canvas reparenting. This system addresses a critical performance issue where promoted cards would briefly show a white background before the new Three.js scene could render its first graded frame. **Latest Enhancement**: Enhanced smooth card promotion entry animations with easeInOutCubic easing functions for improved transition quality and better scene handoff mechanisms during card promotions.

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
DrawFrame --> Easing["Apply easeInOutCubic<br/>for smooth entry"]
Easing --> HideUnderlay["Hide Flat Underlay"]
BuildNew --> AsyncBuild["Async Scene Build"]
HideUnderlay --> Complete["Complete Without White Flash"]
AsyncBuild --> Complete
```

**Diagram sources**
- [ParallaxCanvas.tsx:56-103](file://src/components/parallax/ParallaxCanvas.tsx#L56-L103)
- [ParallaxCanvas.tsx:392-408](file://src/components/parallax/ParallaxCanvas.tsx#L392-L408)
- [ParallaxCanvas.tsx:473-489](file://src/components/parallax/ParallaxCanvas.tsx#L473-L489)
- [easing.ts:6-13](file://src/lib/easing.ts#L6-L13)

### Key Benefits

- **Zero Flash Promotions**: Eliminates the ~200ms white flash that occurred during card promotions
- **Memory Management**: Bounded registry prevents unbounded memory growth
- **Performance Optimization**: Reuses existing WebGL contexts and rendered frames
- **Seamless User Experience**: Promotions appear instantaneous without visual artifacts
- **Robust Error Handling**: Graceful degradation when scene adoption fails
- **Latest Enhancement**: Enhanced smooth card promotion entry animations with easeInOutCubic easing functions for improved transition quality

**Section sources**
- [ParallaxCanvas.tsx:56-103](file://src/components/parallax/ParallaxCanvas.tsx#L56-L103)
- [ParallaxCanvas.tsx:148-164](file://src/components/parallax/ParallaxCanvas.tsx#L148-L164)
- [ParallaxCanvas.tsx:195-313](file://src/components/parallax/ParallaxCanvas.tsx#L195-L313)
- [ParallaxCanvas.tsx:392-408](file://src/components/parallax/ParallaxCanvas.tsx#L392-L408)
- [ParallaxCanvas.tsx:473-489](file://src/components/parallax/ParallaxCanvas.tsx#L473-L489)
- [ParallaxCanvas.module.css:31-39](file://src/components/parallax/ParallaxCanvas.module.css#L31-L39)

## Enhanced Error Recovery System

**New Feature**: The system now includes a robust error recovery system that prevents cards from becoming wedged or unresponsive during build errors. This enhancement addresses a critical issue where improper canvas host unmounting during build errors could cause the component to become permanently stuck in an error state.

### Robust Canvas Host Management

The enhanced error recovery system ensures that the canvas host container remains mounted even when build errors occur:

- **Persistent Host Container**: The canvas host div (`canvasHostRef`) stays mounted throughout the component lifecycle, preventing component wedging
- **Graceful Error Handling**: Build/render failures are caught and handled without tearing down the entire component structure
- **Automatic Recovery**: When a new card is attempted, the system can rebuild successfully using the always-mounted host container
- **Underlay System Integration**: The existing flat image underlay system serves as the fallback mechanism, eliminating the need for redundant error handling

### Error Isolation and Recovery Flow

The error recovery system operates through several key mechanisms:

1. **Try-Catch Protection**: Build operations are wrapped in try-catch blocks to prevent unhandled exceptions
2. **State Preservation**: Component state remains intact even when build operations fail
3. **Resource Cleanup**: Failed builds properly clean up partial resources without affecting the host container
4. **Next Attempt Readiness**: The component is immediately ready to attempt building the next card

### Enhanced CSS Styling

The CSS styling has been improved to provide consistent flat image fallback behavior:

- **Consistent Underlay Display**: The flat image underlay provides reliable fallback rendering when WebGL fails
- **Proper Z-Index Layering**: The underlay image stacks correctly beneath the canvas host
- **Responsive Fallback**: The fallback system works across different screen sizes and orientations
- **Visual Consistency**: The flat image fallback maintains the same aspect ratio and positioning as the WebGL version

### Implementation Details

The enhanced error recovery system integrates seamlessly with the existing component architecture:

- **Non-Invasive Changes**: Error recovery is implemented without disrupting existing functionality
- **Minimal Performance Impact**: Error handling adds negligible overhead to normal operation
- **Backward Compatibility**: Existing error handling patterns continue to work as expected
- **Enhanced Debugging**: Error states are more visible and easier to diagnose

```mermaid
flowchart TD
BuildStart["Start Build Process"] --> TryBuild["Attempt WebGL Scene Build"]
TryBuild --> Success{"Build Successful?"}
Success --> |Yes| Render["Render WebGL Scene"]
Success --> |No| CatchError["Catch Build Error"]
CatchError --> PreserveHost["Keep Canvas Host Mounted"]
PreserveHost --> ShowUnderlay["Show Flat Image Underlay"]
ShowUnderlay --> ReadyForNext["Ready for Next Card Attempt"]
ReadyForNext --> NextCard["Next Card Build Attempt"]
NextCard --> TryBuild
Render --> Complete["Complete Successfully"]
```

**Diagram sources**
- [ParallaxCanvas.tsx:436-502](file://src/components/parallax/ParallaxCanvas.tsx#L436-L502)
- [ParallaxCanvas.tsx:624-647](file://src/components/parallax/ParallaxCanvas.tsx#L624-L647)
- [ParallaxCanvas.module.css:41-55](file://src/components/parallax/ParallaxCanvas.module.css#L41-L55)

### Key Benefits

- **Prevents Component Wedging**: Cards no longer become permanently stuck in error states
- **Graceful Degradation**: System continues to function even when WebGL rendering fails
- **Improved User Experience**: Users can continue interacting with other cards when one card encounters errors
- **Better Debugging**: Error states are more visible and don't block overall application functionality
- **Robust Error Handling**: Multiple layers of error protection ensure system stability
- **Consistent Fallback Behavior**: Flat image fallback provides reliable alternative rendering

**Section sources**
- [ParallaxCanvas.tsx:436-502](file://src/components/parallax/ParallaxCanvas.tsx#L436-L502)
- [ParallaxCanvas.tsx:624-647](file://src/components/parallax/ParallaxCanvas.tsx#L624-L647)
- [ParallaxCanvas.module.css:41-55](file://src/components/parallax/ParallaxCanvas.module.css#L41-L55)

## Device Motion Integration

**New Feature**: The system now includes comprehensive device motion integration supporting both pointer hover (desktop) and device orientation (mobile) input methods with conditional routing based on viewport and user preferences. This enhancement provides a native mobile experience where users can control card tilt by physically tilting their device.

### Device Orientation Tracking

The device motion system uses the DeviceOrientation API to track physical device movement and translate it into card tilt controls:

- **Neutral Pose Capture**: Automatically captures the initial device orientation as the neutral position when the card mounts
- **Stillness Recalibration**: If the device remains still for 3 seconds while tilted, automatically recalibrates the neutral pose
- **Axis Rotation Handling**: Properly handles device rotation (portrait, landscape, and intermediate orientations)
- **Saturation Control**: Configurable saturation angle (10° default) determines when maximum tilt is reached
- **Deadzone Filtering**: Small movements below 0.05 threshold are filtered to prevent jitter

### Permission Management

The system includes sophisticated permission handling for iOS 13+ devices that require explicit user permission:

- **Session-Scoped Permissions**: Permissions are cached per browser session
- **User Gesture Required**: Permission prompts must be triggered from user interactions
- **Graceful Fallback**: Falls back to pointer-based input when device orientation is unavailable or denied
- **Cross-Platform Support**: Handles Android, iOS <= 12, and iOS 13+ differently based on platform capabilities

### Conditional Input Routing

The Card component intelligently routes input based on multiple factors:

```mermaid
flowchart TD
Input["User Input"] --> ViewportCheck{"Mobile viewport?"}
ViewportCheck --> |No| PointerInput["Pointer hover input"]
ViewportCheck --> |Yes| MotionEnabled{"Motion enabled?"}
MotionEnabled --> |No| PointerInput
MotionEnabled --> |Yes| PermissionCheck{"Permission granted?"}
PermissionCheck --> |No| PointerInput
PermissionCheck --> |Yes| DeviceInput["Device orientation input"]
PointerInput --> CardTilt["Card tilt calculation"]
DeviceInput --> CardTilt
CardTilt --> Parallax["Parallax depth shift"]
```

**Diagram sources**
- [Card.tsx:148-169](file://src/components/Card.tsx#L148-L169)
- [useDeviceTiltTracking.ts:59-180](file://src/hooks/useDeviceTiltTracking.ts#L59-L180)
- [useMotionPermission.ts:13-28](file://src/hooks/useMotionPermission.ts#L13-L28)
- [deviceMotion.ts:45-117](file://src/lib/deviceMotion.ts#L45-L117)

### User Interface Integration

The TopNav component includes a motion toggle button for mobile devices:

- **Contextual Visibility**: Only shown on mobile viewports (≤768px)
- **Permission-Aware**: Shows crossed-out icon when permission is denied or unsupported
- **iOS Prompt Handling**: Automatically triggers permission prompt when needed
- **State Persistence**: Remembers user preference across sessions

### Technical Implementation

The device motion system consists of several key components:

1. **useDeviceTiltTracking Hook**: Manages device orientation event listeners and tilt calculation
2. **useMotionPermission Hook**: Provides reactive permission state management
3. **deviceMotion Library**: Core permission handling and platform detection
4. **Constants Configuration**: Saturation angles, deadzones, and recalibration timing

### Key Benefits

- **Native Mobile Experience**: Provides intuitive physical control that matches user expectations
- **Seamless Fallback**: Automatically falls back to pointer input when device orientation is unavailable
- **Performance Optimized**: Minimal CPU overhead with efficient event handling
- **Cross-Platform Compatibility**: Handles different iOS versions and Android implementations
- **User Control**: Clear UI for enabling/disabling motion controls
- **Accessibility**: Maintains full functionality for users who prefer traditional input methods

**Section sources**
- [Card.tsx:148-169](file://src/components/Card.tsx#L148-L169)
- [useDeviceTiltTracking.ts:1-180](file://src/hooks/useDeviceTiltTracking.ts#L1-L180)
- [useMotionPermission.ts:1-28](file://src/hooks/useMotionPermission.ts#L1-L28)
- [deviceMotion.ts:1-117](file://src/lib/deviceMotion.ts#L1-L117)
- [TopNav.tsx:314-362](file://src/components/TopNav.tsx#L314-L362)
- [constants.ts:44-69](file://src/lib/constants.ts#L44-L69)

## Critical Swipe Interaction Bug Fix

**Critical Fix**: Resolved a fundamental issue where button and keyboard swipes failed to properly scale stacked cards during fast swiping operations. The problem occurred because the previous implementation relied on requestAnimationFrame-based progress animation that could be starved by WebGL rendering operations, causing the stacked card to remain small when promoted.

### Root Cause Analysis

The bug manifested when users performed fast swipes using buttons or keyboard shortcuts. During these operations:

1. **Main Thread Stall**: The promoted card's synchronous WebGL scene build could stall the main thread
2. **rAF Starvation**: The requestAnimationFrame loop responsible for setting stacked card scale couldn't execute
3. **CSS Transition Failure**: The CSS transform transition that should animate the scale change never received the necessary state updates
4. **Visual Glitch**: The promoted card appeared small initially before eventually correcting itself

### Solution Implementation

The fix implements immediate swipe commitment via synchronous state updates instead of relying on rAF-based progress animation:

```mermaid
flowchart TD
ButtonPress["Button/Keyboard Swipe"] --> ImmediateCommit["Immediate Progress Commit<br/>onSwipeProgress(SWIPE_PROGRESS_MAX)]
ImmediateCommit --> CSSTransition["CSS Transform Transition<br/>--stacked-card-scale: 1"]
CSSTransition --> Compositor["Compositor Layer Animation"]
Compositor --> MainThreadStall{"Main Thread Stalled?"}
MainThreadStall --> |Yes| Continue["Continue Animation<br/>via CSS Transitions"]
MainThreadStall --> |No| WebGLBuild["WebGL Scene Build"]
WebGLBuild --> Continue
Continue --> Promotion["Card Promotion"]
Promotion --> Complete["Complete Without Visual Glitch"]
```

**Diagram sources**
- [Card.tsx:718-741](file://src/components/Card.tsx#L718-L741)
- [Deck.tsx:357-380](file://src/components/Deck.tsx#L357-L380)
- [Deck.module.css:24-37](file://src/components/Deck.module.css#L24-L37)

### Key Implementation Details

1. **Synchronous Progress Commit**: The `triggerSwipe` method now immediately calls `onSwipeProgress?.(SWIPE_PROGRESS_MAX)` before any WebGL operations
2. **CSS Transform Transitions**: The stacked card uses CSS transitions (`transition: transform 90ms ease-out`) that operate on the compositor layer
3. **Compositor Layer Animation**: CSS transforms run on the GPU compositor, independent of main thread activity
4. **Will-Change Optimization**: The `.stackedCard` class uses `will-change: transform` to promote the element to its own layer

### Benefits of the Fix

- **Consistent Behavior**: All swipe input methods (drag, button, keyboard) now behave identically
- **Reliable Scaling**: Stacked cards always scale to full size during swipes, regardless of WebGL load
- **Simplified Codebase**: Removes complex rAF machinery that was prone to race conditions
- **Better Performance**: Leverages GPU compositor for smooth animations without CPU intervention
- **Improved User Experience**: Eliminates visual glitches during fast swiping operations

### Technical Architecture

The solution leverages modern browser capabilities:

- **Compositor Layers**: CSS transforms run on the GPU compositor layer, bypassing main thread JavaScript
- **Hardware Acceleration**: `will-change: transform` promotes elements to their own layers for optimal performance
- **Synchronous State Updates**: Immediate state changes ensure UI consistency even during heavy processing
- **Declarative Animations**: CSS transitions provide smooth animations without complex JavaScript animation loops

**Section sources**
- [Card.tsx:718-741](file://src/components/Card.tsx#L718-L741)
- [Deck.tsx:357-380](file://src/components/Deck.tsx#L357-L380)
- [Deck.module.css:24-37](file://src/components/Deck.module.css#L24-L37)

## Enhanced Card Display with Description Text

**New Feature**: The system now includes comprehensive description text rendering capability added to the swipe deck interface, including description prop threading through component hierarchy and styling for readability over artwork. This enhancement provides rich contextual information about cards while maintaining visual appeal and readability.

### Description Prop Threading

The description prop has been properly threaded through the component hierarchy to ensure consistent behavior between preview and production environments:

- **Card Props**: Added optional `description?: string` property to the CardProps interface
- **Production Deck**: Already properly passes `description={topCard.description}` and `description={nextCard.description}` to Card components
- **PreviewDeck**: Fixed missing description prop propagation to ensure consistent behavior with production environment
- **Component Rendering**: Description text is conditionally rendered only when provided, maintaining backward compatibility

### Enhanced Text Overlay System

The description text overlay system provides sophisticated visual presentation with multiple styling enhancements:

- **Gradient Background**: Semi-transparent black gradient overlay (`bg-gradient-to-t from-black/60 to-transparent`) ensures text readability over any artwork
- **Drop Shadows**: Text drop shadows (`drop-shadow`) enhance contrast against various background colors
- **Line Clamping**: Maximum of 4 lines with ellipsis truncation (`line-clamp-4`) prevents text overflow
- **Typography**: Medium weight text (`font-normal`) with tight line height (`leading-snug`) for optimal readability
- **Color**: Semi-transparent white text (`text-white/80`) provides subtle yet readable contrast
- **Spacing**: Minimal top margin (`mt-0.5`) ensures compact layout while maintaining separation from card name

### Implementation Details

The description rendering is integrated into the existing overlay system:

1. **Conditional Rendering**: Description is only rendered when the `description` prop is provided and the card is not in monochrome mode
2. **Overlay Integration**: Description appears below the card name within the existing overlay container
3. **Responsive Design**: Text styling adapts to different screen sizes and card dimensions
4. **Performance**: Text rendering is lightweight and doesn't impact the overall card performance

### Styling Architecture

The description text styling leverages Tailwind CSS utility classes for consistent and maintainable design:

```css
.description {
  @apply mt-0.5 text-sm font-normal leading-snug text-white/80 drop-shadow line-clamp-4;
}
```

This provides:
- **Compact Layout**: Minimal vertical spacing for dense information display
- **Readable Typography**: Appropriate font size, weight, and line height for comfortable reading
- **High Contrast**: Semi-transparent white text with drop shadows for optimal visibility
- **Content Safety**: Line clamping prevents layout breaking with long descriptions

### Key Benefits

- **Rich Context**: Provides additional information about cards without cluttering the interface
- **Consistent Experience**: Same behavior across preview and production environments
- **Visual Appeal**: Elegant overlay design that complements the card artwork
- **Performance**: Lightweight implementation with minimal performance impact
- **Maintainability**: Clean separation of concerns with dedicated styling classes
- **Accessibility**: Proper semantic HTML structure with conditional rendering

```mermaid
flowchart TD
CardData["Card Data with Description"] --> ComponentTree["Component Tree"]
ComponentTree --> Card["Card Component"]
Card --> DescriptionCheck{"Has description?"}
DescriptionCheck --> |Yes| OverlayRender["Render Description Overlay"]
DescriptionCheck --> |No| SkipRender["Skip Description"]
OverlayRender --> GradientBg["Apply Gradient Background"]
GradientBg --> DropShadow["Apply Drop Shadow"]
GradientBg --> LineClamp["Apply Line Clamping"]
GradientBg --> Typography["Apply Typography Styles"]
Typography --> FinalDisplay["Final Description Display"]
```

**Diagram sources**
- [Card.tsx:54-57](file://src/components/Card.tsx#L54-L57)
- [Card.tsx:133](file://src/components/Card.tsx#L133)
- [Card.tsx:815-820](file://src/components/Card.tsx#L815-L820)
- [Card.module.css:56-58](file://src/components/Card.module.css#L56-L58)
- [Deck.tsx:361-362](file://src/components/Deck.tsx#L361-L362)
- [Deck.tsx:383-384](file://src/components/Deck.tsx#L383-L384)

### Usage Examples

The description feature can be used in various scenarios:

- **Card Metadata**: Display card titles, subtitles, or brief descriptions
- **Game Information**: Show game rules, character abilities, or card effects
- **Artwork Context**: Provide artist credits, collection information, or lore descriptions
- **User Guidance**: Offer hints, tips, or instructional text for interactive cards

**Section sources**
- [Card.tsx:54-57](file://src/components/Card.tsx#L54-L57)
- [Card.tsx:133](file://src/components/Card.tsx#L133)
- [Card.tsx:815-820](file://src/components/Card.tsx#L815-L820)
- [Card.module.css:56-58](file://src/components/Card.module.css#L56-L58)
- [Deck.tsx:361-362](file://src/components/Deck.tsx#L361-L362)
- [Deck.tsx:383-384](file://src/components/Deck.tsx#L383-L384)
- [PreviewDeck.tsx:312-339](file://src/components/preview/PreviewDeck.tsx#L312-L339)

## Typography Enhancements

**New Feature**: The system now includes comprehensive typography enhancements that improve visual hierarchy and information density for card overlays. These enhancements focus on enlarging overlay titles and relaxing description limits to provide better readability and content presentation.

### Enlarged Overlay Titles

The overlay title system has been enhanced with larger typography for improved visual prominence:

- **Placeholder Text**: Updated from `text-lg` to `text-2xl` for enhanced visual hierarchy in placeholder states
- **Card Names**: Maintained at `text-2xl` with `font-semibold` and `drop-shadow` for optimal readability over artwork
- **Visual Hierarchy**: Larger titles create stronger visual distinction between card names and descriptive text

### Relaxed Description Limits

The description text system now supports more content with relaxed constraints:

- **Line Clamping**: Increased from `line-clamp-2` to `line-clamp-4` to accommodate longer descriptions
- **Information Density**: Allows up to 4 lines of description text while maintaining readability
- **Content Flexibility**: Supports richer card metadata, game rules, or contextual information

### Enhanced Typography System

The typography enhancements work together to create a more effective information hierarchy:

- **Title Emphasis**: Larger titles draw attention to card identity
- **Description Capacity**: Relaxed limits allow comprehensive card information
- **Visual Balance**: Maintains optimal spacing and contrast for readability
- **Responsive Design**: Adapts to different screen sizes while preserving hierarchy

### Implementation Details

The typography system is implemented through CSS modules with Tailwind utilities:

```css
.placeholderText {
  @apply text-zinc-200 text-2xl font-semibold;
}

.name {
  @apply text-white text-2xl font-semibold drop-shadow;
}

.description {
  @apply mt-0.5 text-sm font-normal leading-snug text-white/80 drop-shadow line-clamp-4;
}
```

### Key Benefits

- **Improved Readability**: Larger titles and relaxed description limits enhance content consumption
- **Better Visual Hierarchy**: Clear distinction between card names and descriptive content
- **Enhanced Information Density**: More comprehensive card information without sacrificing readability
- **Consistent Design**: Unified typography system across all card states
- **Performance**: Lightweight CSS-based implementation with minimal performance impact

```mermaid
flowchart TD
TypographySystem["Typography System"] --> TitleEnhancement["Enlarged Overlay Titles<br/>(text-2xl)"]
TypographySystem --> DescriptionEnhancement["Relaxed Description Limits<br/>(line-clamp-4)"]
TitleEnhancement --> VisualHierarchy["Improved Visual Hierarchy"]
DescriptionEnhancement --> InformationDensity["Enhanced Information Density"]
VisualHierarchy --> BetterUX["Better User Experience"]
InformationDensity --> RicherContent["Richer Card Content"]
BetterUX --> OverallImprovement["Overall System Improvement"]
RicherContent --> OverallImprovement
```

**Diagram sources**
- [Card.module.css:44-57](file://src/components/Card.module.css#L44-L57)
- [Card.tsx:815-820](file://src/components/Card.tsx#L815-L820)

### Usage Examples

The typography enhancements benefit various card types:

- **Game Cards**: Support longer rule descriptions and ability text
- **Artwork Cards**: Accommodate artist credits and collection information
- **Interactive Cards**: Enable detailed instructions and contextual guidance
- **Metadata-Rich Cards**: Display comprehensive card properties and attributes

**Section sources**
- [Card.module.css:44-57](file://src/components/Card.module.css#L44-L57)
- [Card.tsx:815-820](file://src/components/Card.tsx#L815-L820)

## Dependency Analysis
Coupling and cohesion:
- PreviewDeck depends on parallaxPreview for data and on unified Card for rendering
- **Updated**: Unified Card depends on constants for thresholds and on parallaxPreview for motion constants and shader parameters
- **Updated**: Unified Card now delegates Three.js rendering to ParallaxCanvas and WebGL shader-based foil effects to parallaxCore, reducing complexity and improving modularity
- **Updated**: ParallaxCanvas depends on parallaxCore for shared shader logic, statistics computation, and WebGL shader-based foil implementation with vUv coordinate pinning
- API routes are isolated and only accessed by parallaxPreview during development
- **Updated**: ParallaxCanvas includes internal enhanced statistics computation and unified adaptive color algorithm functionality with Khronos PBR Neutral as the default
- **Updated**: Production Card now includes sophisticated 3D hover tilt system with pointer tracking, exponential easing, and auto-orbit functionality
- External dependencies:
- Three.js for GPU-accelerated rendering and shader execution
- React hooks and refs for state and performance optimization
- Next.js API routes for serving local assets
- **New**: DeviceOrientation API for mobile device motion tracking
- **New**: Web Permissions API for iOS 13+ device orientation access

Potential circular dependencies:
- None observed; dependencies are unidirectional from UI to data layer.

Integration points:
- Emoji context and sound effects integrated into unified Card for feedback
- DynamicBackground receives drag velocity from PreviewDeck to animate background playback rate
- **Updated**: Unified adaptive color algorithm system integrates with Three.js shader uniforms through enhanced statistics computation, defaulting to Khronos PBR Neutral
- **New**: WebGL shader-based foil system integrates with parallaxCore GLSL recipes for holographic effects with superior 3D surface integration and vUv coordinate pinning
- **New**: Per-card depth clamping system integrates with parallaxCore edge jump detection for artifact prevention
- **New**: Edge smoothing system integrates with parallaxCore dual-depth sampling for silhouette quality improvement, enhanced with edgeJumpSmooth parameter
- **New**: Real-time edge smoothing controls integrate with PreviewDeck state management
- **New**: Scene handoff system integrates with ParallaxCanvas lifecycle management for seamless card promotions
- **Enhanced**: Enhanced UI controls integrate with PreviewDeck state management with fixed scaling support
- Loading animations provide visual feedback during content loading
- **New**: Modular architecture separates interaction handling (unified Card) from Three.js rendering (ParallaxCanvas) and WebGL shader effects (parallaxCore)
- **Enhanced**: CORS handling integrates with image loading to support cross-origin resources with cache poisoning prevention
- **New**: Production Card includes sophisticated 3D hover tilt system with pointer tracking, exponential easing, and auto-orbit functionality
- **Updated**: Optimized mesh-based vertex displacement rendering provides proven performance characteristics
- **New**: Unified hover tracking system via useCardHoverTracking hook eliminates dual-tracking synchronization issues
- **New**: Device motion integration provides alternative input method for mobile devices with conditional routing
- **New**: WebGL shader-based foil system provides holographic effects through GLSL recipes with superior 3D surface wrapping and vUv coordinate pinning
- **New**: Simplified tuning system focuses on core parallax parameters
- **Updated**: Dynamic zoom calculations integrate with border regression fixes to prevent black borders during tilt interactions
- **Latest Enhancement**: Constant overscan zoom behavior integrates with COVER_CROP_EPSILON for consistent parallax feel
- **Most Recent Enhancement**: Exponential decay easing integrates with parallax strength constants for smooth orbit/hover transitions
- **Enhanced**: Grab bubble scale system integrates with touch interaction handlers for improved user feedback
- **Enhanced**: Mobile navigation layering integrates with TopNav component for consistent overlay behavior
- **Latest Enhancement**: Enhanced smooth card promotion entry animations integrate with easeInOutCubic easing functions for improved transition quality
- **Updated**: Enhanced scene card settling behavior integrates with improved initial positioning and refined orbit phase management
- **Enhanced**: Robust error recovery system integrates with component lifecycle management to prevent wedging during build errors
- **Latest Enhancement**: Enhanced preloading strategy integrates with depth map preloading and improved parallax precomputation using useMemo hooks for optimized performance
- **Critical Fix**: Synchronized swipe commitment integrates with CSS transform transitions for reliable stacked card scaling regardless of WebGL load
- **New**: Enhanced card display with description text rendering integrates with component hierarchy for consistent text overlay presentation
- **Latest Typography Enhancement**: Typography system integrates with CSS modules and Tailwind utilities for consistent visual hierarchy and information density

```mermaid
graph LR
PreviewDeck --> UnifiedCard
PreviewDeck --> parallaxPreview
PreviewDeck --> LoadingCards
PreviewDeck --> TuningPanel
PreviewDeck --> Groups
PreviewDeck --> Types
PreviewDeck --> WriteDefaults
UnifiedCard --> ParallaxCanvas
UnifiedCard --> constants
UnifiedCard --> parallaxPreview
UnifiedCard --> HoverHook["useCardHoverTracking"]
UnifiedCard --> DeviceTilt["useDeviceTiltTracking"]
UnifiedCard --> MotionPerm["useMotionPermission"]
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
Deck --> UnifiedCard
Deck --> constants
Deck --> parallaxPreview
LoadingPage --> LoadingCards
TopNav --> EditPage
TopNav --> MotionPerm
EditPage --> UnifiedCard
MotionPerm --> DeviceMotion
DeviceTilt --> DeviceMotion
UnifiedCard --> Easing["easing.ts"]
ParallaxCanvas --> Easing
```

**Diagram sources**
- [PreviewDeck.tsx:1-373](file://src/components/preview/PreviewDeck.tsx#L1-L373)
- [Card.tsx:1-904](file://src/components/Card.tsx#L1-L904)
- [ParallaxCanvas.tsx:1-648](file://src/components/parallax/ParallaxCanvas.tsx#L1-L648)
- [parallaxCore.ts:1-892](file://src/components/parallax/parallaxCore.ts#L1-L892)
- [parallaxPreview.ts:1-243](file://src/lib/parallaxPreview.ts#L1-L243)
- [constants.ts:1-69](file://src/lib/constants.ts#L1-L69)
- [groups.ts:1-247](file://src/lib/tuning/groups.ts#L1-L247)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [LoadingCards.tsx:1-1157](file://src/components/LoadingCards.tsx#L1-L1157)
- [Deck.tsx:1-458](file://src/components/Deck.tsx#L1-L458)
- [TuningPanel.tsx:1-229](file://src/components/preview/TuningPanel.tsx#L1-L229)
- [loading page.tsx:310-356](file://src/app/[lang]/preview/loading/page.tsx#L310-L356)
- [useCardHoverTracking.ts:1-72](file://src/hooks/useCardHoverTracking.ts#L1-L72)
- [useDeviceTiltTracking.ts:1-180](file://src/hooks/useDeviceTiltTracking.ts#L1-L180)
- [useMotionPermission.ts:1-28](file://src/hooks/useMotionPermission.ts#L1-L28)
- [deviceMotion.ts:1-117](file://src/lib/deviceMotion.ts#L1-L117)
- [types.ts:1-100](file://src/lib/tuning/types.ts#L1-L100)
- [writeDefaults.ts:1-150](file://src/lib/tuning/writeDefaults.ts#L1-L150)
- [TopNav.tsx:1-408](file://src/components/TopNav.tsx#L1-L408)
- [edit/page.tsx:1-1654](file://src/app/[lang]/edit/page.tsx#L1-L1654)
- [easing.ts:1-14](file://src/lib/easing.ts#L1-L14)

**Section sources**
- [PreviewDeck.tsx:1-373](file://src/components/preview/PreviewDeck.tsx#L1-L373)
- [Card.tsx:1-904](file://src/components/Card.tsx#L1-L904)
- [ParallaxCanvas.tsx:1-648](file://src/components/parallax/ParallaxCanvas.tsx#L1-L648)
- [parallaxCore.ts:1-892](file://src/components/parallax/parallaxCore.ts#L1-L892)
- [parallaxPreview.ts:1-243](file://src/lib/parallaxPreview.ts#L1-L243)
- [constants.ts:1-69](file://src/lib/constants.ts#L1-L69)
- [groups.ts:1-247](file://src/lib/tuning/groups.ts#L1-L247)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [LoadingCards.tsx:1-1157](file://src/components/LoadingCards.tsx#L1-L1157)
- [Deck.tsx:1-458](file://src/components/Deck.tsx#L1-L458)
- [TuningPanel.tsx:1-229](file://src/components/preview/TuningPanel.tsx#L1-L229)
- [loading page.tsx:310-356](file://src/app/[lang]/preview/loading/page.tsx#L310-L356)
- [useCardHoverTracking.ts:1-72](file://src/hooks/useCardHoverTracking.ts#L1-L72)
- [useDeviceTiltTracking.ts:1-180](file://src/hooks/useDeviceTiltTracking.ts#L1-L180)
- [useMotionPermission.ts:1-28](file://src/hooks/useMotionPermission.ts#L1-L28)
- [deviceMotion.ts:1-117](file://src/lib/deviceMotion.ts#L1-L117)
- [types.ts:1-100](file://src/lib/tuning/types.ts#L1-L100)
- [writeDefaults.ts:1-150](file://src/lib/tuning/writeDefaults.ts#L1-L150)
- [TopNav.tsx:1-408](file://src/components/TopNav.tsx#L1-L408)
- [edit/page.tsx:1-1654](file://src/app/[lang]/edit/page.tsx#L1-L1654)
- [easing.ts:1-14](file://src/lib/easing.ts#L1-L14)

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
- **New**: Production Card 3D hover tilt system uses efficient pointer tracking and exponential easing for smooth animations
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
- **New**: Device motion integration uses efficient event listeners with minimal CPU overhead and automatic cleanup
- **New**: WebGL shader-based foil system provides significant performance benefits through GPU acceleration and elimination of DOM manipulation overhead
- **Enhanced**: Improved mathematical accuracy for tilt response with optimized shader calculations reduces computational overhead while maintaining visual quality
- **New**: Simplified tuning system reduces computational overhead by focusing on core parallax parameters
- **New**: Reduced memory footprint through elimination of complex DOM structures and efficient WebGL resource management
- **Enhanced**: Browser compatibility and performance across different devices and platforms
- **Updated**: Dynamic zoom calculations for border regression fixes operate efficiently with minimal performance impact
- **Latest Enhancement**: Constant overscan zoom behavior eliminates per-frame zoom calculation overhead, improving overall performance and consistency
- **Most Recent Enhancement**: Exponential decay easing with time constant 6dt provides smooth parallax strength transitions with minimal computational overhead
- **Enhanced**: Grab bubble scale system uses efficient ref-based animations with minimal DOM manipulation overhead
- **Enhanced**: Mobile navigation layering with proper z-index hierarchy prevents layout recalculation issues and improves rendering performance
- **New**: Device motion permission checking is lightweight and only runs once per session initialization
- **New**: Conditional input routing prevents unnecessary device orientation event listeners when not needed
- **Latest Enhancement**: Enhanced smooth card promotion entry animations with easeInOutCubic easing functions provide improved transition quality with minimal performance impact
- **Updated**: Enhanced ambient sway animations with SWAY_GAIN = 1.44 provide more pronounced movement while maintaining optimal performance characteristics
- **Enhanced**: Robust error recovery system adds minimal overhead through efficient try-catch blocks and state preservation
- **Latest Enhancement**: Enhanced preloading strategy with depth map preloading eliminates network latency during card promotions and improves overall performance
- **New**: useMemo hooks for parallax precomputation reduce redundant calculations and improve rendering efficiency
- **Enhanced**: Image warming system for both foreground and depth maps ensures smooth card transitions without network delays
- **Critical Fix**: CSS transform transitions for stacked card scaling operate on GPU compositor layer, eliminating main thread dependency and improving performance during WebGL-heavy operations
- **New**: Enhanced card display with description text rendering uses lightweight CSS styling and conditional rendering for minimal performance impact
- **Latest Typography Enhancement**: Typography improvements use efficient CSS-based styling with minimal performance overhead while enhancing visual hierarchy and information density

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
- **New**: Grab bubble scale issues: If touch interactions don't show the expected bubble effect, verify that the GRAB_BUBBLE_SCALE constant (1.0649) is properly imported and that the grabBubbleScale prop is correctly passed to Card components
- **New**: Mobile navigation layering issues: If TopNav overlays appear incorrectly stacked, verify that the z-index hierarchy is maintained (container: z-[55], overlay: z-40, panel: z-50). Check that the CSS classes are properly applied and that no parent containers are overriding the z-index values
- **New**: Press-and-hold interaction problems: If the press-and-hold feature in the edit interface doesn't work, verify that the TouchSensor is properly configured and that the grab bubble animations are triggered correctly
- **New**: Touch interaction performance issues: If touch interactions feel sluggish, check that the grab bubble animations are using efficient requestAnimationFrame loops and that DOM manipulation is minimized
- **Enhanced**: Navigation menu overlap issues: If the mobile navigation menu overlaps with other UI elements, verify that the overlay z-index (z-40) is properly positioned below the panel (z-50) and that the container (z-[55]) stays on top
- **New**: Device motion not working on mobile: Ensure the device supports device orientation events and that permissions are granted. Check the motion toggle in the mobile menu to enable motion controls
- **New**: iOS 13+ permission prompt not appearing: The permission prompt must be triggered from a user gesture. Ensure the motion toggle button is being clicked and that the needsPermissionPrompt() check is returning true
- **New**: Device orientation events not firing: Verify that the device actually has orientation sensors and that the browser supports the DeviceOrientation API. Check browser console for any permission-related errors
- **New**: Card tilt feels inverted or backwards: The device orientation system automatically handles axis rotation for different screen orientations. If tilt feels incorrect, check that the screen orientation is being detected properly
- **New**: Motion toggle not visible on mobile: Ensure the viewport width is ≤768px and that the motion feature is enabled in user settings. Check that the motion permission status is being properly evaluated
- **New**: Performance impact from device motion: While device motion events are lightweight, ensure that the motion feature is disabled when not needed. Check that event listeners are properly cleaned up when components unmount
- **New**: Device motion conflicts with pointer input: The system automatically routes to the appropriate input method based on viewport and permissions. If both seem active, verify that the conditional routing logic is working correctly
- **Latest Enhancement**: Smooth promotion entry animation issues: If card promotions don't show smooth transitions, verify that the easeInOutCubic easing functions are properly applied during scene handoff. Check that the promotion entry animations are using the correct easing curves for improved transition quality
- **Latest Enhancement**: Orbit phase management issues: If orbit animations feel disconnected between X and Y axes, verify that the enhanced orbit phase management is properly synchronized. Check that the phase calculations are maintaining proper coordination between horizontal and vertical orbit movements
- **Latest Enhancement**: Enhanced scene handoff issues: If scene promotions still show visual glitches, verify that the enhanced scene handoff mechanisms are properly coordinating canvas reparenting and state-free rendering. Check that the Three.js scene adoption is working correctly with improved transition quality
- **Updated**: Enhanced scene card settling issues: If scene cards don't settle properly during promotions, verify that the improved initial positioning (1 plane unit size) is working correctly. Check that the SCENE_ENTRY_SHIFT constant is properly applied and that the entryRamp easing is functioning as expected
- **Updated**: Ambient sway animation issues: If ambient sway animations feel too subtle or too pronounced, verify that the SWAY_GAIN constant (1.44) is properly applied. The 20% increase from the original 1.2 should provide more pronounced movement while maintaining smooth transitions
- **Updated**: Idle orbit system issues: If idle orbit animations feel unnatural or disconnected, verify that the enhanced orbit phase management is properly synchronized between X and Y axes. Check that the natural speed transitions are working correctly for seamless scene card integration into rightward orbit flow
- **New**: Card wedging during build errors: If a card becomes unresponsive after a build error, verify that the enhanced error recovery system is keeping the canvas host mounted. The component should automatically recover on the next card attempt without requiring a page refresh
- **New**: Persistent error states: If cards remain in error states, check that the try-catch blocks in the build process are properly catching and handling exceptions. The enhanced error recovery system should prevent permanent wedging
- **New**: Fallback display issues: If the flat image fallback isn't showing during WebGL errors, verify that the underlay system is properly configured and that the CSS styling is correct. The enhanced error recovery relies on the existing underlay system for fallback rendering
- **New**: Error recovery performance: If error recovery seems slow, check that the component is properly cleaning up failed build attempts and preparing for the next card. The enhanced system should provide immediate recovery capability
- **New**: Preloading performance issues: If cards are experiencing network delays during promotions, verify that the enhanced preloading strategy is properly warming up both foreground and depth images. Check that the image warming system is using crossOrigin='anonymous' for CORS compatibility
- **New**: useMemo hook performance: If parallax precomputation is causing performance issues, verify that the useMemo hooks are properly memoizing the computed values. Check that the dependency arrays are correctly specified to avoid unnecessary recomputations
- **New**: Card stack rendering issues: If stacked cards are not rendering correctly, verify that the frozen surface rendering is working properly. Check that the precomputed statistics are being passed correctly to stacked cards
- **New**: Depth map preloading issues: If depth maps are not being preloaded correctly, verify that the image warming system is targeting both foreground and depth images. Check that the preload URLs are correctly formatted and accessible
- **Critical Fix**: Fast-swiped card promotion issues: If stacked cards appear small during fast button/keyboard swipes, verify that the immediate swipe commitment is working correctly. The fix ensures `onSwipeProgress?.(SWIPE_PROGRESS_MAX)` is called synchronously before WebGL operations, allowing CSS transform transitions to handle the scaling on the compositor layer even when the main thread is stalled
- **New**: Description text not displaying: Verify that the description prop is being passed correctly to Card components and that the card data includes the description field
- **New**: Description text overlapping with card name: Check that the description styling is properly applied and that the overlay gradient is providing sufficient contrast
- **New**: Description text not readable over artwork: Verify that the gradient background and drop shadow styling are working correctly to ensure text readability
- **New**: Description prop not working in preview: Ensure that the PreviewDeck component is passing the description prop to Card components, matching the production behavior
- **New**: Typography issues with overlay titles: If overlay titles appear too small or lack visual hierarchy, verify that the `text-2xl` class is properly applied to placeholder and name elements. Check that the CSS module classes are correctly imported and applied
- **New**: Description text truncation issues: If descriptions are being truncated too early, verify that the `line-clamp-4` class is properly applied. The relaxed limit should allow up to 4 lines of description text while maintaining readability
- **New**: Typography performance issues: If typography enhancements are causing performance problems, check that the CSS classes are using efficient Tailwind utilities and that there are no excessive reflows or repaints
- **New**: Responsive typography issues: If typography doesn't adapt well to different screen sizes, verify that the CSS classes are responsive-friendly and that the overlay system maintains proper spacing across devices
- **New**: Card variant issues: If the card is not displaying in the expected mode (swipe, preview, or review), verify that the variant prop is correctly set and that the component is rendering the appropriate display mode
- **New**: Review card verdict stamp not showing: Ensure that the verdict prop is properly set for review cards and that the verdictLabel prop is provided for localized text
- **New**: Preview card not rendering statically: Verify that the variant prop is set to "preview" and that the card is not receiving interactive props that would enable swipe functionality

**Section sources**
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [file route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [Card.tsx:592-680](file://src/components/Card.tsx#L592-L680)
- [ParallaxCanvas.tsx:194-197](file://src/components/parallax/ParallaxCanvas.tsx#L194-L197)
- [parallaxCore.ts:597-607](file://src/components/parallax/parallaxCore.ts#L597-L607)
- [PreviewDeck.tsx:154-156](file://src/components/preview/PreviewDeck.tsx#L154-L156)
- [LoadingCards.tsx:104](file://src/components/LoadingCards.tsx#L104)
- [PreviewDeck.module.css:21-30](file://src/components/preview/PreviewDeck.module.css#L21-L30)
- [ParallaxCanvas.tsx:305-315](file://src/components/parallax/ParallaxCanvas.tsx#L305-L315)
- [parallaxCore.ts:154-167](file://src/components/parallax/parallaxCore.ts#L154-L167)
- [Card.tsx:112-646](file://src/components/Card.tsx#L112-L646)
- [parallaxCore.ts:524-528](file://src/components/parallax/parallaxCore.ts#L524-L528)
- [parallaxPreview.ts:82-87](file://src/lib/parallaxPreview.ts#L82-L87)
- [loading page.tsx:310-356](file://src/app/[lang]/preview/loading/page.tsx#L310-L356)
- [useCardHoverTracking.ts:23-71](file://src/hooks/useCardHoverTracking.ts#L23-L71)
- [useDeviceTiltTracking.ts:59-180](file://src/hooks/useDeviceTiltTracking.ts#L59-L180)
- [useMotionPermission.ts:13-28](file://src/hooks/useMotionPermission.ts#L13-L28)
- [deviceMotion.ts:45-117](file://src/lib/deviceMotion.ts#L45-L117)
- [TuningPanel.tsx:129-229](file://src/components/preview/TuningPanel.tsx#L129-L229)
- [groups.ts:177-242](file://src/lib/tuning/groups.ts#L177-L242)
- [TopNav.tsx:314-362](file://src/components/TopNav.tsx#L314-L362)
- [TopNav.module.css:1-93](file://src/components/TopNav.module.css#L1-L93)
- [edit/page.tsx:181-239](file://src/app/[lang]/edit/page.tsx#L181-L239)
- [easing.ts:6-13](file://src/lib/easing.ts#L6-L13)

## Conclusion
The Parallax Swipe Preview System delivers a rich, interactive card experience powered by Three.js and custom shaders, now enhanced with a streamlined WebGL shader-based foil overlay system. The system separates concerns cleanly between UI orchestration, rendering, and data access, while providing developer-friendly tuning controls and robust error handling. Its development-only design ensures safe asset serving from local files without impacting production deployments.

**Updated**: The major architectural overhaul achieving production-preview parity with unified Card component replacing preview-only ParallaxSwipeCard significantly enhances the system's capabilities. **Additionally, the introduction of the new ParallaxCanvas component (648 lines) provides a self-contained Three.js-based 3D experience with depth-based animations, pointer-driven depth shifting, idle auto-orbit animations, and enhanced visual effects.** **Most significantly, the complete removal of the complex DOM/CSS-based foil overlay system in favor of a streamlined WebGL shader-based foil architecture provides better performance, improved 3D surface integration, and superior depth awareness while delivering visually similar holographic effects with proper vUv coordinate pinning for authentic surface printing appearance.** The modular architecture separates interaction handling from Three.js rendering and WebGL shader effects, improving maintainability and performance. The unified approach provides sophisticated automatic color correction through per-image statistics analysis, with algorithms ranging from simple identity processing to advanced filmic curves like ACES and Uncharted 2. **The default algorithm has been updated to Khronos PBR Neutral**, which provides superior color accuracy by preserving authoring colors below 0.76 luminance while automatically compressing and desaturating highlights, aligning with glTF standard neutral mapping. The enhanced image statistics computation system now provides richer per-image data including luminance histograms, channel sums, and log-average luminance for automatic parameter derivation. The unified `colorAlgorithm` prop simplifies the component interface while providing more powerful color processing options with an optimal default. **The most significant recent enhancement is the unified hover tracking system via useCardHoverTracking hook that eliminates dual-tracking synchronization issues between card tilt and parallax effects, ensuring perfect synchronization through centralized pointer tracking with normalized coordinates (-1 to 1 range).** **The new WebGL shader-based foil system provides holographic effects through GLSL recipes composited within the parallax pass, offering superior 3D surface wrapping, depth awareness, and performance improvements compared to the previous DOM/CSS-based approach, with proper vUv coordinate pinning for authentic surface printing appearance.** The enhanced user interface with previous card navigation, vanilla raw-image comparison with improved positioning, and unified color algorithm dropdown creates a much more productive development workflow. **The most recent enhancements include optimized loading animations with reduced default scale (0.3), enhanced release settle timing controls via the resettleRatio parameter, improved cutout artwork letterboxing with better transparent image handling, and fixes for stacked card rendering bugs including frozen graded cards and reveal-on-tilt overscan issues.** The optimized loading animations with reduced default scale provide better visual presentation without compromising performance. **Furthermore, the system now includes enhanced CORS handling for cross-origin image loading with automatic fallback mechanisms, defensive error handling to prevent crashes from tainted images, and improved visual presentation with cover-fit styling for consistent display across different screen sizes.** **Most significantly, the unified Card component now includes sophisticated 3D hover tilt behavior with pointer tracking, exponential easing, and auto-orbit functionality that was previously exclusive to the development preview component, bringing the same level of interactive sophistication to production users.** **The enhanced CORS handling with crossOrigin='anonymous' attributes throughout the image loading pipeline prevents cache poisoning issues when stacked/preloaded cards render foreground images without CORS headers, ensuring reliable cross-origin image loading across different browsers and CDN configurations.**

**Updated Rendering Approach**: The system now exclusively uses proven mesh-based vertex displacement rendering with PLANE_SEGMENTS (160) for optimal performance and reliability. This approach provides excellent parallax effects while maintaining consistent performance across devices and avoiding the complexity and potential issues associated with experimental warp rendering techniques. The mesh-based approach offers predictable behavior, efficient GPU utilization, and broad compatibility across different WebGL implementations.

**New WebGL Shader-Based Foil System**: **The most significant architectural change is the complete replacement of the DOM/CSS-based foil overlay system with a WebGL shader-based foil architecture that provides holographic effects through GLSL recipes composited within the parallax fragment pass, with proper vUv coordinate pinning for authentic surface printing appearance.** This approach eliminates DOM manipulation overhead while delivering superior 3D surface wrapping, depth awareness, and performance. The system supports multiple foil variants (regular holo, reverse holo, cosmos holo, etc.) through shader recipe selection, with real-time parameter updates driven by the same tilt source as the parallax system. **Enhanced**: Implemented improved mathematical accuracy for card tilt response with optimized shader-based calculations for consistent visual appearance and proper vUv coordinate pinning.

**New Depth Clamping System**: **The most significant recent addition is the per-card parallax depth clamping system with automatic edge jump detection, which prevents visual artifacts during parallax rendering by measuring silhouette depth discontinuities and automatically scaling depth gain to ensure smooth, artifact-free effects.** This system analyzes depth maps to identify potential staircase effects and texel stretching at silhouette boundaries, then applies predictive scaling to keep artifacts within acceptable bounds defined by the maxEdgeStep parameter. The result is consistent, high-quality parallax effects across all card types without requiring manual tuning.

**New Edge Smoothing System**: **The most significant recent enhancement is the advanced edge smoothing system with ring-limited mip-LOD depth blending and dual-depth sampling enhanced with edgeJumpSmooth parameter, which completely eliminates staircase artifacts at silhouette boundaries through sophisticated GPU-accelerated techniques.** This system combines sharp depth sampling for interior regions with smoothed depth sampling for edge regions, using dynamic dual-weighting based on both mask edge detection and depth discontinuity analysis. The grid-relative approach ensures consistent appearance across different image resolutions, while real-time controls via the edgeSmoothCells and edgeJumpSmooth parameters allow developers to fine-tune the smoothing intensity for optimal results. **The system has been further optimized with a reduced EDGE_COVERAGE constant (0.05 vs 0.3), providing improved edge smoothing quality and more consistent depth rendering while maintaining optimal performance characteristics.**

**Enhanced Visual Comparison System**: **The most significant recent enhancement is the improved visual comparison system with fixed scaling using --actual-card-width CSS variable and new .staticImageCover class for precise vanilla reference card rendering.** This system ensures that both the WebGL-enhanced parallax card and the vanilla reference card render at identical scales, enabling pixel-accurate quality assessment. The enhanced positioning system uses right-based calculation for proper anchoring, while the separate caption name element provides better organization and readability for side-by-side comparisons.

**Enhanced Loading Animation System**: **The most recent enhancement to the loading system includes optimized release settle timing controls via the resettleRatio parameter, providing more natural and responsive card settling behavior after release. The reduced default scale from 1.0 to 0.3 creates a more refined loading experience, while the enhanced release settle timing ensures smooth transitions to the resting state.**

**Improved Cutout Artwork Handling**: **Significant improvements have been made to cutout artwork letterboxing, ensuring that transparent images are properly contained within the card box without cropping the subject. The enhanced letterboxing system maintains transparency bands around cutout subjects while preventing tilting from exposing unwanted transparent areas through the subject matter.**

**New Scene Handoff System**: **The most significant recent architectural enhancement is the scene handoff system that eliminates white flash during card promotions through frozen surface registry and canvas reparenting.** This system addresses a critical performance issue where promoted cards would briefly show a white background before the new Three.js scene could render its first graded frame. By maintaining a bounded registry of handed-off scenes (HANDED_OFF_MAX = 2) and enabling canvas reparenting without WebGL context loss, the system achieves seamless promotions with zero visual artifacts. The state-free renderFrame() function enables synchronous rendering during promotion, while enhanced error handling through renderErrorRef prevents crash cascades. **Latest Enhancement**: Enhanced smooth card promotion entry animations with easeInOutCubic easing functions for improved transition quality and better scene handoff mechanisms during card promotions.

**New Unified Hover Tracking System**: **The most significant architectural improvement is the unified hover tracking system via useCardHoverTracking hook that eliminates dual-tracking synchronization issues between card tilt and parallax effects.** This system centralizes pointer tracking with normalized coordinates (-1 to 1 range) and passes the cardTilt prop to ParallaxCanvas for perfect synchronization, ensuring that the parallax depth shift is always exactly in phase with the visible card rotation. This eliminates the previous issues where separate pointer trackers could drift out of sync, providing a much more cohesive and responsive user experience.

**Critical Border Regression Fixes**: **The most significant recent fix addresses black borders appearing during tilt interactions on cards with low-margin axes through dynamic zoom calculations.** The system now uses the COVER_CROP_EPSILON constant (2 pixels) to identify low-margin axes that need dynamic zoom compensation. When cards have insufficient crop margins to hide tilt displacement, the system dynamically calculates the required zoom to prevent the card body from being exposed as dark borders. This fix is particularly important for landscape cards that crop only horizontally, leaving the vertical axis without margin to hide tilt displacement.

**Latest Critical Bug Fix**: **The most recent critical fix resolves per-frame zoom calculations on low-crop-margin axes that were causing unwanted card surface scaling during live tilt movements.** The fix reverts to constant overscan zoom behavior to restore expected parallax feel and smooth swipe gestures. This ensures consistent zoom behavior across all tilt interactions while maintaining the protective benefits of the COVER_CROP_EPSILON constant for preventing black borders.

**Most Recent Enhancement - Parallax Strength Easing**: **The most significant recent enhancement is the restoration of the parallax strength easing mechanism with an exponential decay function using time constant 6dt for smooth orbit/hover transitions.** This implementation brings back the characteristic hover-entry snap/bump effect and livelier idle orbit behavior through the formula `m.strength += (strengthTarget - m.strength) * (1 - Math.exp(-6 * dt))`. The system now smoothly transitions between STRENGTH_ORBIT (30) and STRENGTH_HOVER (8) values, providing more natural and responsive parallax effects that enhance the overall user experience.

**Enhanced Grab Bubble Scale System**: **The most recent enhancement introduces a configurable grab bubble scale system with GRAB_BUBBLE_SCALE constant (1.0649) that provides improved touch interaction feedback.** This system includes sophisticated press-and-hold animations with ramp-up phases, bump effects, and smooth release transitions that enhance the tactile feel of card interactions. The grab bubble scale can be customized per component instance while maintaining consistent behavior across the application.

**Improved Mobile Navigation Layering**: **The most significant recent improvement to the mobile interface is the enhanced TopNav component with proper z-index hierarchy (container: z-[55], overlay: z-40, panel: z-50) that ensures consistent overlay behavior across different screen sizes and device orientations.** This fix resolves layering conflicts that previously caused navigation menus to appear behind other UI elements or fail to properly overlay content.

**New Device Motion Integration**: **The most significant recent addition is the comprehensive device motion integration supporting both pointer hover (desktop) and device orientation (mobile) input methods with conditional routing based on viewport and user preferences.** This enhancement provides a native mobile experience where users can control card tilt by physically tilting their device, with sophisticated permission handling for iOS 13+ devices and automatic fallback to pointer input when device orientation is unavailable or denied.

**Latest Enhancement - Smooth Card Promotion Entry Animations**: **The most recent enhancement introduces enhanced smooth card promotion entry animations with easeInOutCubic easing functions for improved transition quality during card promotions and better orbit phase management for X/Y axes.** This enhancement provides smoother transitions between different motion states and better synchronization between horizontal and vertical orbit movements, resulting in more polished and professional-looking card promotions.

**Updated Scene Card Settling Enhancements**: **The most recent enhancement includes improved scene card settling behavior with enhanced initial positioning (1 plane unit size), refined idle orbit system with natural speed transitions, and increased ambient sway animations by 20% for more pronounced movement.** These improvements provide better visual alignment during card promotions, smoother orbit transitions, and more engaging ambient motion that enhances the overall user experience.

**Enhanced Error Recovery System**: **The most significant recent enhancement is the robust error recovery system that prevents cards from becoming wedged or unresponsive during build errors.** This system keeps the canvas host container mounted even when build errors occur, allowing graceful recovery on the next card attempt. The enhanced error handling eliminates the need for redundant loadError fallback mechanisms while maintaining the same error handling behavior through the existing underlay system. **The improved CSS styling ensures consistent flat image fallback display when WebGL rendering fails, providing a reliable user experience even in error conditions.**

**Latest Enhancement - Enhanced Preloading Strategy**: **The most significant recent enhancement is the enhanced preloading strategy with depth map preloading and improved parallax precomputation using useMemo hooks for optimized performance.** This system warms up both foreground and depth images for upcoming cards to prevent network latency during promotions, while useMemo hooks optimize the computation of parallax scalars to avoid redundant calculations. The image warming system uses crossOrigin='anonymous' for CORS compatibility and ensures smooth card transitions without visual artifacts.

**Critical Fix - Swipe Interaction Reliability**: **The most critical recent fix addresses the fundamental issue where button and keyboard swipes failed to properly scale stacked cards during fast swiping operations.** This fix implements immediate swipe commitment via synchronous state updates instead of relying on requestAnimationFrame-based progress animation that could be starved by WebGL rendering operations. The solution leverages CSS transform transitions that operate on the GPU compositor layer, ensuring reliable scaling behavior regardless of main thread activity. This resolves the 'fast-swiped card promoted still small' bug while simplifying the codebase by removing complex rAF machinery.

**New Enhancement - Enhanced Card Display with Description Text**: **The most recent enhancement adds comprehensive description text rendering capability to the swipe deck interface, including description prop threading through component hierarchy and styling for readability over artwork.** This enhancement provides rich contextual information about cards while maintaining visual appeal through gradient overlays, drop shadows, and line clamping. The description feature is properly integrated into the component architecture, ensuring consistent behavior between preview and production environments.

**Latest Typography Enhancement - Improved Visual Hierarchy**: **The most recent typography enhancement introduces enlarged overlay titles (`text-2xl`) and relaxed description limits (`line-clamp-4`) for improved readability and information density.** These typography improvements enhance the visual hierarchy of card overlays, making card names more prominent while allowing for more comprehensive description content. The typography system provides better information density without sacrificing readability, creating a more effective user experience for card browsing and interaction.

These improvements make the system more versatile, reliable, and user-friendly for different types of content and display configurations, while maintaining backward compatibility and performance characteristics. The focused mesh-based rendering approach combined with automatic depth clamping, advanced edge smoothing with edgeJumpSmooth parameter, enhanced visual comparison capabilities, optimized loading animations with release settle timing, improved cutout artwork letterboxing, scene handoff system for seamless promotions, unified hover tracking for perfect synchronization, **the new WebGL shader-based foil system that replaces complex DOM manipulation with efficient GLSL recipes, enhanced with improved mathematical accuracy for tilt response and proper vUv coordinate pinning for authentic surface printing appearance, critical border regression fixes with dynamic zoom calculations, the latest critical bug fix reverting to constant overscan zoom behavior, the restored parallax strength easing mechanism with exponential decay function for smooth orbit/hover transitions, the enhanced grab bubble scale system for improved touch interactions, improved mobile navigation layering with proper z-index hierarchy, the new device motion integration for native mobile tilt control, the latest enhancement of smooth card promotion entry animations with easeInOutCubic easing functions for improved transition quality and better orbit phase management, the updated scene card settling behavior with improved initial positioning and refined idle orbit system, the enhanced error recovery system that prevents cards from becoming wedged during build errors, the enhanced preloading strategy with depth map preloading and improved parallax precomputation using useMemo hooks for optimized performance, the critical swipe interaction bug fix that ensures reliable stacked card scaling through CSS transform transitions, the new enhanced card display with description text rendering capability for rich contextual information, and the latest typography enhancements with enlarged overlay titles and relaxed description limits for improved visual hierarchy and information density** provides both production stability and proven quality, making it an invaluable tool for developing high-quality parallax effects with consistent results.

**Updated Performance Characteristics**: **The complete removal of the DOM/CSS-based foil overlay system and transition to WebGL shader-based implementation provides significant performance improvements including reduced CPU usage, eliminated DOM manipulation overhead, better GPU utilization, and superior 3D surface integration.** The WebGL shader-based approach leverages GPU parallelism for complex calculations while eliminating the complexity of DOM manipulation and CSS transform overhead. **Enhanced**: The improved mathematical accuracy for tilt response with optimized shader calculations provides better visual consistency while reducing computational overhead. **Updated**: The vUv coordinate pinning eliminates pattern sliding artifacts while maintaining performance benefits. **Latest Enhancement**: The constant overscan zoom behavior eliminates per-frame zoom calculation overhead, improving overall performance and consistency. **Most Recent Enhancement**: The exponential decay easing with time constant 6dt provides smooth parallax strength transitions with minimal computational overhead while enhancing the overall user experience. **Enhanced**: The grab bubble scale system uses efficient ref-based animations with minimal DOM manipulation overhead, while the improved mobile navigation layering prevents layout recalculation issues and improves rendering performance. **New**: The device motion integration uses efficient event listeners with minimal CPU overhead and automatic cleanup, providing native mobile control without performance penalties. **Latest Enhancement**: The enhanced smooth card promotion entry animations with easeInOutCubic easing functions provide improved transition quality with minimal performance impact while enhancing the overall user experience. **Updated**: The enhanced ambient sway animations with SWAY_GAIN = 1.44 provide more pronounced movement while maintaining optimal performance characteristics. **Enhanced**: The robust error recovery system adds minimal overhead through efficient try-catch blocks and state preservation, preventing performance degradation from error conditions. **Latest Enhancement**: The enhanced preloading strategy with depth map preloading eliminates network latency during card promotions while useMemo hooks optimize parallax precomputation for improved rendering efficiency. **Critical Fix**: The CSS transform transitions for stacked card scaling operate on the GPU compositor layer, eliminating main thread dependency and providing reliable performance during WebGL-heavy operations. **New**: The enhanced card display with description text rendering uses lightweight CSS styling and conditional rendering for minimal performance impact. **Latest Typography Enhancement**: The typography improvements use efficient CSS-based styling with minimal performance overhead while enhancing visual hierarchy and information density.

**Updated Maintenance Benefits**: **The new WebGL shader-based architecture provides easier maintenance through standard shader programming practices, better debugging capabilities using WebGL inspector tools, and simpler modification processes for adding new foil variants through GLSL functions rather than complex DOM manipulation.** The enhanced tilt response system eliminates the need for complex DOM-based glare layers while maintaining visual quality through sophisticated shader-based effects. **Updated**: The vUv coordinate pinning ensures patterns stay glued to the card surface like real ink, providing authentic surface printing appearance that matches real holographic cards. **Latest Enhancement**: The constant overscan zoom behavior simplifies maintenance by removing complex per-frame zoom calculation logic while maintaining the protective benefits for low-crop-margin axes. **Most Recent Enhancement**: The exponential decay easing mechanism provides smooth parallax strength transitions with minimal maintenance overhead while delivering enhanced user experience through natural-feeling hover interactions. **Enhanced**: The grab bubble scale system provides consistent touch interaction feedback through configurable parameters while maintaining clean separation between animation logic and user interaction handling. **Enhanced**: The improved mobile navigation layering ensures consistent overlay behavior across different devices and screen sizes without requiring complex media query logic or conditional styling. **New**: The device motion integration provides a clean abstraction layer for handling different platform capabilities and permission requirements, making it easier to maintain and extend mobile-specific functionality. **Latest Enhancement**: The enhanced smooth card promotion entry animations with easeInOutCubic easing functions provide improved transition quality while maintaining clean separation between promotion logic and animation easing, making the system easier to maintain and customize. **Updated**: The enhanced scene card settling behavior with improved initial positioning and refined orbit phase management provides better maintainability through clearer motion parameters and more predictable animation behavior. **Enhanced**: The robust error recovery system simplifies maintenance by eliminating complex error state management and providing automatic recovery mechanisms that reduce the need for manual intervention. **Latest Enhancement**: The enhanced preloading strategy with depth map preloading and improved parallax precomputation using useMemo hooks provides better maintainability through optimized resource management and reduced computational overhead. **Critical Fix**: The simplified swipe interaction system eliminates complex rAF machinery while providing more reliable behavior through CSS transform transitions, making the codebase easier to maintain and debug. **New**: The enhanced card display with description text rendering provides clean separation of concerns with dedicated styling classes and conditional rendering, making it easier to maintain and customize the text overlay presentation. **Latest Typography Enhancement**: The typography improvements provide clean separation of concerns with dedicated CSS classes and Tailwind utilities, making it easier to maintain and customize the visual hierarchy and information density without affecting other system components.

**Updated Component Architecture**: **The most significant architectural change is the refactoring of the SwipeCard component into a unified Card component that supports multiple display variants (swipe, preview, review) while maintaining backward compatibility.** This consolidation improves code maintainability and provides a more flexible component architecture that can handle different card display modes. The new Card component inherits all the sophisticated 3D hover tilt behavior, parallax effects, and WebGL shader-based foil system from the previous SwipeCard implementation while adding support for static preview and review modes with verdict stamps. **This architectural improvement makes the system more versatile and easier to maintain while preserving all existing functionality and performance characteristics.**