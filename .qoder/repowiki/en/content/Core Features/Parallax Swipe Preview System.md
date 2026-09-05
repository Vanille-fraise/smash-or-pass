# Parallax Swipe Preview System

<cite>
**Referenced Files in This Document**
- [ParallaxSwipeCard.tsx](file://src/components/preview/ParallaxSwipeCard.tsx)
- [PreviewDeck.tsx](file://src/components/preview/PreviewDeck.tsx)
- [page.tsx](file://src/app/[lang]/preview/swipe/page.tsx)
- [parallaxPreview.ts](file://src/lib/parallaxPreview.ts)
- [constants.ts](file://src/lib/constants.ts)
- [manifest/route.ts](file://src/app/api/preview/parallax/manifest/route.ts)
- [file route.ts](file://src/app/api/preview/parallax/file/[...path]/route.ts)
- [ParallaxSwipeCard.module.css](file://src/components/preview/ParallaxSwipeCard.module.css)
- [PreviewDeck.module.css](file://src/components/preview/PreviewDeck.module.css)
- [DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
</cite>

## Update Summary
**Changes Made**
- Updated default color algorithm from 'original' to 'Khronos PBR Neutral' for more appropriate default color processing
- Enhanced documentation to reflect the benefits of the new default algorithm that preserves authoring colors below 0.76 luminance while compressing and desaturating highlights
- Updated configuration references to align with glTF standard neutral mapping approach

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Unified Adaptive Color Algorithm System](#unified-adaptive-color-algorithm-system)
7. [Enhanced User Interface](#enhanced-user-interface)
8. [Optimized Loading Animations](#optimized-loading-animations)
9. [Depth Compression Controls](#depth-compression-controls)
10. [Dependency Analysis](#dependency-analysis)
11. [Performance Considerations](#performance-considerations)
12. [Troubleshooting Guide](#troubleshooting-guide)
13. [Conclusion](#conclusion)

## Introduction
This document explains the Parallax Swipe Preview System used to interactively preview cards with depth-based parallax, 3D tilt, and swipe gestures. It is a development-only feature that loads card assets from local files via API routes and renders them using Three.js for high-performance GPU-accelerated rendering. The system provides:
- A draggable, tilting card with ambient motion and auto-orbit when idle
- Depth-map-driven parallax with configurable strength and inversion
- **Updated**: Comprehensive unified adaptive color algorithm system with ten distinct algorithms, now featuring Khronos PBR Neutral as the default algorithm for optimal color processing that preserves authoring colors below 0.76 luminance while compressing and desaturating highlights
- Enhanced user interface elements including previous card navigation button, vanilla raw-image comparison card with improved positioning, enhanced hover tilt behavior
- Optimized loading animations with reduced default scale from 1.0 to 0.3
- Swipe gestures (left/right) with visual stamps and sound effects
- Real-time tuning controls for motion parameters, unified color algorithm selection, and depth compression
- A dynamic background that reacts to drag velocity

## Project Structure
The preview system spans UI components, a client-side page, data fetching helpers, and development-only API routes.

```mermaid
graph TB
Page["Page<br/>src/app/[lang]/preview/swipe/page.tsx"]
Deck["PreviewDeck<br/>src/components/preview/PreviewDeck.tsx"]
Card["ParallaxSwipeCard<br/>src/components/preview/ParallaxSwipeCard.tsx"]
Lib["parallaxPreview.ts<br/>src/lib/parallaxPreview.ts"]
Consts["constants.ts<br/>src/lib/constants.ts"]
ManifestAPI["Manifest API<br/>src/app/api/preview/parallax/manifest/route.ts"]
FileAPI["File API<br/>src/app/api/preview/parallax/file/[...path]/route.ts"]
CSS1["ParallaxSwipeCard.module.css"]
CSS2["PreviewDeck.module.css"]
BG["DynamicBackground<br/>src/components/DynamicBackground.tsx"]
Loading["LoadingCards<br/>src/components/LoadingCards.tsx"]
Page --> Deck
Deck --> Card
Deck --> Lib
Deck --> BG
Deck --> Loading
Card --> Consts
Card --> CSS1
Deck --> CSS2
Lib --> ManifestAPI
Lib --> FileAPI
```

**Diagram sources**
- [page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)
- [PreviewDeck.tsx:1-350](file://src/components/preview/PreviewDeck.tsx#L1-L350)
- [ParallaxSwipeCard.tsx:1-1063](file://src/components/preview/ParallaxSwipeCard.tsx#L1-L1063)
- [parallaxPreview.ts:1-122](file://src/lib/parallaxPreview.ts#L1-L122)
- [constants.ts:1-26](file://src/lib/constants.ts#L1-L26)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [ParallaxSwipeCard.module.css:1-121](file://src/components/preview/ParallaxSwipeCard.module.css#L1-L121)
- [PreviewDeck.module.css:1-154](file://src/components/preview/PreviewDeck.module.css#L1-L154)
- [DynamicBackground.tsx:1-45](file://src/components/DynamicBackground.tsx#L1-L45)
- [LoadingCards.tsx:1-826](file://src/components/LoadingCards.tsx#L1-L826)

**Section sources**
- [page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)
- [PreviewDeck.tsx:1-350](file://src/components/preview/PreviewDeck.tsx#L1-L350)
- [ParallaxSwipeCard.tsx:1-1063](file://src/components/preview/ParallaxSwipeCard.tsx#L1-L1063)
- [parallaxPreview.ts:1-122](file://src/lib/parallaxPreview.ts#L1-L122)
- [constants.ts:1-26](file://src/lib/constants.ts#L1-L26)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [ParallaxSwipeCard.module.css:1-121](file://src/components/preview/ParallaxSwipeCard.module.css#L1-L121)
- [PreviewDeck.module.css:1-154](file://src/components/preview/PreviewDeck.module.css#L1-L154)
- [DynamicBackground.tsx:1-45](file://src/components/DynamicBackground.tsx#L1-L45)
- [LoadingCards.tsx:1-826](file://src/components/LoadingCards.tsx#L1-L826)

## Core Components
- **Updated**: ParallaxSwipeCard: Renders a single interactive card with Three.js-based depth parallax, pointer interactions, swipe animations, stamp overlays, and a floating subject layer with shadow. Now features a unified adaptive color algorithm system with ten distinct algorithms and enhanced image statistics computation for automatic parameter derivation.
- **Updated**: PreviewDeck: Orchestrates the deck of cards, fetches manifest data, manages current index, preloads upcoming assets, exposes enhanced tuning sliders, and integrates DynamicBackground. Features unified color algorithm dropdown control with Khronos PBR Neutral as the default, previous card navigation, and vanilla raw-image comparison display with improved positioning.
- Data Layer: parallaxPreview.ts defines types and fetch functions; API routes serve manifest and image files from local-work during development.
- Styling: Module CSS for layout, transitions, and visual polish with enhanced vanilla reference card positioning.

Key responsibilities:
- Interaction handling: pointer events, thresholds, velocity tracking
- Animation loop: requestAnimationFrame for smooth motion and parallax updates
- Rendering: Three.js scene with custom shaders for depth-aware displacement
- **Updated**: Unified adaptive color algorithm system with ten algorithms working together for optimal results, now defaulting to Khronos PBR Neutral for superior color accuracy
- Enhanced user interface with navigation controls and comparison displays
- Optimized loading animations with improved visual presentation
- State management: React state for UI, refs for per-frame mutable values
- Accessibility: keyboard navigation and ARIA labels

**Section sources**
- [ParallaxSwipeCard.tsx:1-1063](file://src/components/preview/ParallaxSwipeCard.tsx#L1-L1063)
- [PreviewDeck.tsx:1-350](file://src/components/preview/PreviewDeck.tsx#L1-L350)
- [parallaxPreview.ts:1-122](file://src/lib/parallaxPreview.ts#L1-L122)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [ParallaxSwipeCard.module.css:1-121](file://src/components/preview/ParallaxSwipeCard.module.css#L1-L121)
- [PreviewDeck.module.css:1-154](file://src/components/preview/PreviewDeck.module.css#L1-L154)

## Architecture Overview
The system follows a layered architecture:
- Presentation layer: Next.js page hosts the PreviewDeck component.
- UI orchestration: PreviewDeck manages card lifecycle, user interactions, and unified color algorithm selection with Khronos PBR Neutral as the default.
- Rendering layer: ParallaxSwipeCard uses Three.js and custom GLSL shaders for parallax with adaptive color processing.
- Data layer: Client calls fetchPreviewCards which requests manifest and images via dev-only API routes.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "Page"
participant Deck as "PreviewDeck"
participant Card as "ParallaxSwipeCard"
participant Lib as "parallaxPreview.ts"
participant ManifestAPI as "Manifest API"
participant FileAPI as "File API"
User->>Page : Open preview page
Page->>Deck : Render PreviewDeck
Deck->>Lib : fetchPreviewCards()
Lib->>ManifestAPI : GET /api/preview/parallax/manifest
ManifestAPI-->>Lib : JSON manifest
Lib-->>Deck : PreviewCard[]
Deck->>Card : Mount active card with Khronos PBR Neutral default
Card->>FileAPI : Load foreground + depth PNGs
FileAPI-->>Card : Image data
Card->>Card : Initialize Three.js scene with adaptive color processing
Card->>Card : Compute per-image statistics and derive algorithm parameters
User->>Card : Pointer drag/tilt
Card->>Card : Update uniforms and transform with color algorithm
User->>Card : Release after threshold
Card->>Deck : onSwipe(direction, id)
Deck->>Deck : Update index and stats
```

**Diagram sources**
- [page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)
- [PreviewDeck.tsx:88-133](file://src/components/preview/PreviewDeck.tsx#L88-L133)
- [parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [file route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [ParallaxSwipeCard.tsx:416-509](file://src/components/preview/ParallaxSwipeCard.tsx#L416-L509)
- [ParallaxSwipeCard.tsx:683-714](file://src/components/preview/ParallaxSwipeCard.tsx#L683-L714)

## Detailed Component Analysis

### ParallaxSwipeCard
Responsibilities:
- Initialize Three.js renderer, scene, camera, shader material, and mesh
- Handle pointer events for dragging, tilting, and releasing
- Compute swipe thresholds based on viewport and card width
- Run an animation loop updating transforms, parallax uniforms, and feedback callbacks
- Manage stamp overlays and sounds for like/nope actions
- Provide imperative handle to trigger swipes programmatically
- **Updated**: Implement unified adaptive color algorithm system with ten distinct algorithms and enhanced image statistics computation, now defaulting to Khronos PBR Neutral
- Calculate per-image histograms and apply adaptive color correction through shader uniforms

Key implementation patterns:
- Refs for per-frame mutable state to avoid re-renders
- Exponential smoothing for tilt, position, rotation, and scale
- Threshold-based progress reporting to reduce render storms
- Custom vertex/fragment shaders for depth-aware parallax with adaptive color processing
- Responsive behavior for phone viewports
- **Updated**: Per-image statistics analysis including luminance histogram, channel sums, and log-average luminance for automatic parameter derivation
- Ten unified color algorithms working together for optimal results, with Khronos PBR Neutral providing superior default color accuracy

```mermaid
flowchart TD
Start(["Pointer Down"]) --> CheckBusy{"Is busy?"}
CheckBusy --> |Yes| End(["Ignore"])
CheckBusy --> |No| SetHeld["Set held=true<br/>Capture pointer"]
SetHeld --> Move["On Pointer Move<br/>Update tiltTarget and posTarget"]
Move --> Up["On Pointer Up"]
Up --> Threshold{"Abs(pos.x) >= threshold?"}
Threshold --> |Yes| BeginSwipe["beginSwipe(direction, velocity)"]
Threshold --> |No| Reset["Reset posTarget to 0"]
BeginSwipe --> Animate["Animation Loop<br/>ease out and call onSwipe"]
Reset --> End
```

**Diagram sources**
- [ParallaxSwipeCard.tsx:592-680](file://src/components/preview/ParallaxSwipeCard.tsx#L592-L680)
- [ParallaxSwipeCard.tsx:520-572](file://src/components/preview/ParallaxSwipeCard.tsx#L520-L572)
- [ParallaxSwipeCard.tsx:683-1063](file://src/components/preview/ParallaxSwipeCard.tsx#L683-L1063)

**Section sources**
- [ParallaxSwipeCard.tsx:1-1063](file://src/components/preview/ParallaxSwipeCard.tsx#L1-L1063)
- [ParallaxSwipeCard.module.css:1-121](file://src/components/preview/ParallaxSwipeCard.module.css#L1-L121)

### PreviewDeck
Responsibilities:
- Fetch and manage the list of preview cards
- Preload upcoming card images to prevent lag
- Track current index, liked/disliked counts, and swipe progress
- Expose enhanced tuning sliders for motion parameters, unified color algorithm selection, and depth compression
- Integrate DynamicBackground with drag velocity
- Provide keyboard shortcuts for swiping
- **Updated**: Manage unified color algorithm state with Khronos PBR Neutral as the default and provide comprehensive UI controls with dropdown selector
- Handle previous card navigation and vanilla raw-image comparison display with improved positioning

Data flow:
- On mount, fetch manifest and map to PreviewCard objects
- Preload next N cards' foreground and depth images
- On swipe, update index and reset progress states
- Pass params, invertDepth, and unified colorAlgorithm (defaulting to Khronos PBR Neutral) to ParallaxSwipeCard

```mermaid
sequenceDiagram
participant Deck as "PreviewDeck"
participant Lib as "parallaxPreview.ts"
participant API as "Manifest API"
participant Card as "ParallaxSwipeCard"
Deck->>Lib : fetchPreviewCards()
Lib->>API : GET /api/preview/parallax/manifest
API-->>Lib : Manifest
Lib-->>Deck : PreviewCard[]
Deck->>Deck : Preload next images
Deck->>Card : Render active card with params and Khronos PBR Neutral default
Card-->>Deck : onSwipeProgress(progress)
Deck->>Deck : Update UI and stats
```

**Diagram sources**
- [PreviewDeck.tsx:117-133](file://src/components/preview/PreviewDeck.tsx#L117-L133)
- [parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)

**Section sources**
- [PreviewDeck.tsx:1-350](file://src/components/preview/PreviewDeck.tsx#L1-L350)
- [PreviewDeck.module.css:1-154](file://src/components/preview/PreviewDeck.module.css#L1-L154)

### Data Layer and API Routes
- parallaxPreview.ts: Defines types for manifest and preview cards, maps manifest entries to file URLs, and exposes default motion parameters and constants including the new maxDepth parameter and unified color algorithm options with Khronos PBR Neutral as the default.
- Manifest API: Serves local-work/parallax/manifest.json only in development; returns 404 otherwise.
- File API: Serves PNG files under local-work/parallax with path traversal protection and extension validation.

```mermaid
flowchart TD
Client["Client"] --> Fetch["fetchPreviewCards()"]
Fetch --> Manifest["GET /api/preview/parallax/manifest"]
Manifest --> Read["Read local-work/parallax/manifest.json"]
Read --> Map["Map to PreviewCard[]"]
Map --> Client
Client --> Images["Load images via /api/preview/parallax/file/*"]
Images --> Validate["Validate path and extension"]
Validate --> Serve["Serve PNG from local-work/parallax"]
```

**Diagram sources**
- [parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [file route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)

**Section sources**
- [parallaxPreview.ts:1-122](file://src/lib/parallaxPreview.ts#L1-L122)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)

### Constants and Motion Parameters
- Swiping thresholds, durations, distances, and speeds are centralized in constants.ts for consistent behavior across components.
- MotionParams in parallaxPreview.ts define tunable aspects such as orbit amplitude, max tilt, speed, ambient sway, float amount, depth gain, and maxDepth for compression.
- **Updated**: Unified ColorAlgorithm type defines ten distinct color processing algorithms with comprehensive descriptions, now defaulting to Khronos PBR Neutral for optimal color accuracy.

Usage highlights:
- Phone-specific swipe threshold calculation considers card width ratio.
- Drag intensity and swipe progress are normalized using reference distances and min/max bounds.
- Default maxDepth value of 1.0 allows full depth range without compression.
- **Updated**: Default color algorithm set to "pbrNeutral" (Khronos PBR Neutral) for superior color processing that preserves authoring colors below 0.76 luminance while compressing and desaturating highlights.

**Section sources**
- [constants.ts:1-26](file://src/lib/constants.ts#L1-L26)
- [parallaxPreview.ts:56-122](file://src/lib/parallaxPreview.ts#L56-L122)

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
- [ParallaxSwipeCard.tsx:280-313](file://src/components/preview/ParallaxSwipeCard.tsx#L280-L313)
- [ParallaxSwipeCard.tsx:362-420](file://src/components/preview/ParallaxSwipeCard.tsx#L362-L420)
- [parallaxPreview.ts:81-106](file://src/lib/parallaxPreview.ts#L81-L106)

**Section sources**
- [ParallaxSwipeCard.tsx:125-178](file://src/components/preview/ParallaxSwipeCard.tsx#L125-L178)
- [ParallaxSwipeCard.tsx:280-420](file://src/components/preview/ParallaxSwipeCard.tsx#L280-L420)
- [PreviewDeck.tsx:83-84](file://src/components/preview/PreviewDeck.tsx#L83-L84)
- [parallaxPreview.ts:81-106](file://src/lib/parallaxPreview.ts#L81-L106)

## Enhanced User Interface

The PreviewDeck component features a significantly enhanced user interface with additional navigation controls and comparison capabilities, including improved vanilla reference card positioning and unified color algorithm selection with Khronos PBR Neutral as the default.

### Previous Card Navigation

A new "Previous card" button allows developers to step back one card in the cycle to re-inspect it, making it easier to analyze specific cards without losing their place in the sequence.

### Vanilla Raw-Image Comparison with Enhanced Positioning

A dedicated vanilla raw-image comparison card is displayed alongside the parallax card, showing the exact source artwork without any WebGL processing or color modifications. **Updated**: The positioning has been enhanced with improved right-based calculation ensuring proper anchoring at 75% size without overlap between cards.

**Enhanced Positioning Implementation**:
- Uses `right: calc(50% + var(--actual-card-width) / 2 + 1rem)` for precise positioning
- Anchored fully to the left of the parallax card with its right edge sitting just left of the card's left edge
- Sized at 75% of the actual card width (`width: calc(var(--actual-card-width) * 0.75)`)
- Maintains proper spacing with 1rem gap between cards
- No overlap occurs between the vanilla reference card and parallax card

### Improved Hover Tilt Behavior

The hover tilt system has been enhanced to activate only while the cursor is over the card itself, with tilt normalized against the card rect so edges reach the full ±1 range. When outside the card, the system gracefully returns to auto-orbit mode.

### Enhanced Tuning Interface

The tuning panel includes comprehensive controls for all aspects of the system:
- **Motion Parameters**: Orbit amplitude, maximum tilt, speed, ambient motion, float amount
- **Unified Color Algorithm**: Dropdown selector for ten distinct algorithms with Khronos PBR Neutral as the default choice
- **Depth Controls**: Depth gain intensity and max-depth compression
- **Depth Inversion**: Toggle to swap near and far in depth maps

```mermaid
flowchart TD
UI["Enhanced UI"] --> Navigation["Previous Card Button"]
UI --> Comparison["Vanilla Raw-Image Display<br/>with Improved Positioning"]
UI --> Controls["Comprehensive Tuning Panel"]
UI --> ColorAlgo["Unified Color Algorithm<br/>Dropdown Selector (Khronos PBR Neutral default)"]
Navigation --> Workflow["Improved Development Workflow"]
Comparison --> QualityAssessment["Better Quality Assessment<br/>with Proper Spacing"]
Controls --> FineTuning["Precise Parameter Control"]
ColorAlgo --> AlgorithmSelection["Sophisticated Color Processing<br/>with Optimal Default"]
Workflow --> Productivity["Increased Developer Productivity"]
QualityAssessment --> Accuracy["More Accurate Visual Assessment"]
FineTuning --> Optimization["Better Optimization Results"]
AlgorithmSelection --> VisualQuality["Enhanced Visual Fidelity<br/>with Superior Default"]
```

**Diagram sources**
- [PreviewDeck.tsx:154-156](file://src/components/preview/PreviewDeck.tsx#L154-L156)
- [PreviewDeck.tsx:204-212](file://src/components/preview/PreviewDeck.tsx#L204-L212)
- [PreviewDeck.tsx:287-344](file://src/components/preview/PreviewDeck.tsx#L287-L344)
- [PreviewDeck.module.css:21-30](file://src/components/preview/PreviewDeck.module.css#L21-L30)

**Section sources**
- [PreviewDeck.tsx:154-156](file://src/components/preview/PreviewDeck.tsx#L154-L156)
- [PreviewDeck.tsx:204-212](file://src/components/preview/PreviewDeck.tsx#L204-L212)
- [PreviewDeck.tsx:287-344](file://src/components/preview/PreviewDeck.tsx#L287-L344)
- [PreviewDeck.module.css:21-30](file://src/components/preview/PreviewDeck.module.css#L21-L30)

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

### Performance Improvements

The optimized animations maintain smooth performance while providing rich visual feedback:
- Efficient use of requestAnimationFrame for smooth 60fps animations
- Minimal DOM manipulation through direct style updates
- Intelligent resource cleanup and memory management

```mermaid
flowchart TD
Loading["Loading State"] --> Animation["Optimized Loading Animation"]
Animation --> Scale["Reduced Scale (0.3)"]
Animation --> Effects["Visual Effects"]
Scale --> Subtle["Subtle Visual Presence"]
Effects --> Shake["Shake Bursts"]
Effects --> Hop["Hop Sequences"]
Effects --> Roll["Rolling Motion"]
Subtle --> UX["Better User Experience"]
Shake --> Engagement["Enhanced Engagement"]
Hop --> Feedback["Clear Progress Feedback"]
Roll --> Professional["Professional Appearance"]
```

**Diagram sources**
- [LoadingCards.tsx:104](file://src/components/LoadingCards.tsx#L104)
- [LoadingCards.tsx:111-128](file://src/components/LoadingCards.tsx#L111-L128)

**Section sources**
- [LoadingCards.tsx:104](file://src/components/LoadingCards.tsx#L104)
- [LoadingCards.tsx:111-128](file://src/components/LoadingCards.tsx#L111-L128)
- [LoadingCards.tsx:182-826](file://src/components/LoadingCards.tsx#L182-L826)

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
- [ParallaxSwipeCard.tsx:213-239](file://src/components/preview/ParallaxSwipeCard.tsx#L213-L239)
- [ParallaxSwipeCard.tsx:973-979](file://src/components/preview/ParallaxSwipeCard.tsx#L973-L979)

**Section sources**
- [ParallaxSwipeCard.tsx:213-239](file://src/components/preview/ParallaxSwipeCard.tsx#L213-L239)
- [ParallaxSwipeCard.tsx:973-979](file://src/components/preview/ParallaxSwipeCard.tsx#L973-L979)
- [PreviewDeck.tsx:42-50](file://src/components/preview/PreviewDeck.tsx#L42-L50)
- [parallaxPreview.ts:56-75](file://src/lib/parallaxPreview.ts#L56-L75)

## Dependency Analysis
Coupling and cohesion:
- PreviewDeck depends on parallaxPreview for data and on ParallaxSwipeCard for rendering.
- ParallaxSwipeCard depends on constants for thresholds and on parallaxPreview for motion constants and shader parameters.
- API routes are isolated and only accessed by parallaxPreview during development.
- **Updated**: ParallaxSwipeCard includes internal enhanced statistics computation and unified adaptive color algorithm functionality with Khronos PBR Neutral as the default.

External dependencies:
- Three.js for GPU-accelerated rendering and shader execution
- React hooks and refs for state and performance optimization
- Next.js API routes for serving local assets

Potential circular dependencies:
- None observed; dependencies are unidirectional from UI to data layer.

Integration points:
- Emoji context and sound effects integrated into ParallaxSwipeCard for feedback
- DynamicBackground receives drag velocity from PreviewDeck to animate background playback rate
- **Updated**: Unified adaptive color algorithm system integrates with Three.js shader uniforms through enhanced statistics computation, defaulting to Khronos PBR Neutral
- Enhanced UI controls integrate with PreviewDeck state management
- Loading animations provide visual feedback during content loading

```mermaid
graph LR
PreviewDeck --> ParallaxSwipeCard
PreviewDeck --> parallaxPreview
PreviewDeck --> LoadingCards
ParallaxSwipeCard --> constants
ParallaxSwipeCard --> parallaxPreview
ParallaxSwipeCard --> ThreeJS["Three.js"]
parallaxPreview --> ManifestAPI
parallaxPreview --> FileAPI
```

**Diagram sources**
- [PreviewDeck.tsx:1-350](file://src/components/preview/PreviewDeck.tsx#L1-L350)
- [ParallaxSwipeCard.tsx:1-1063](file://src/components/preview/ParallaxSwipeCard.tsx#L1-L1063)
- [parallaxPreview.ts:1-122](file://src/lib/parallaxPreview.ts#L1-L122)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [LoadingCards.tsx:1-826](file://src/components/LoadingCards.tsx#L1-L826)

**Section sources**
- [PreviewDeck.tsx:1-350](file://src/components/preview/PreviewDeck.tsx#L1-L350)
- [ParallaxSwipeCard.tsx:1-1063](file://src/components/preview/ParallaxSwipeCard.tsx#L1-L1063)
- [parallaxPreview.ts:1-122](file://src/lib/parallaxPreview.ts#L1-L122)
- [constants.ts:1-26](file://src/lib/constants.ts#L1-L26)
- [manifest/route.ts:1-24](file://src/app/api/preview/parallax/manifest/route.ts#L1-L24)
- [file route.ts:1-45](file://src/app/api/preview/parallax/file/[...path]/route.ts#L1-L45)
- [LoadingCards.tsx:1-826](file://src/components/LoadingCards.tsx#L1-L826)

## Performance Considerations
- Use of refs for per-frame mutable state avoids unnecessary React re-renders.
- Change-thresholded callbacks for drag intensity and swipe progress reduce frequent state updates.
- Three.js textures and geometries are disposed on cleanup to prevent memory leaks.
- Preloading upcoming card images minimizes network latency during swipes.
- Exponential smoothing ensures smooth animations without jarring transitions.
- Development-only API routes ensure production builds do not attempt to read local files.
- **Updated**: Enhanced per-image statistics computation is performed once per image load, not per frame, with efficient pixel-by-pixel analysis using lookup tables.
- **Updated**: Unified adaptive color algorithm calculations use sophisticated histogram analysis with early termination and cached results, with Khronos PBR Neutral providing optimal default performance.
- Optimized loading animations with reduced default scale improve initial load performance.
- Enhanced UI controls use efficient state management to minimize re-renders.
- **Updated**: Improved vanilla reference card positioning reduces layout recalculations through efficient CSS calculations.

## Troubleshooting Guide
Common issues and resolutions:
- Manifest unavailable: Ensure local-work/parallax/manifest.json exists and the environment is development; the manifest route returns 404 otherwise.
- Images not loading: Verify file paths in the manifest correspond to existing PNGs under local-work/parallax; the file route validates extensions and prevents path traversal.
- No depth effect: Cards without depthSrc will render without depth parallax; check kind and presence of depthSrc in the manifest.
- Touch or pointer events not working: Ensure stageRef and wrapRef are correctly set and that pointer capture is applied on pointerdown.
- Stuck in busy state: If m.busy remains true, interactions may be blocked; verify swipe completion logic clears swiping state and resets busy.
- **Updated**: Incorrect color appearance: Try different unified color algorithms from the dropdown; Khronos PBR Neutral provides superior default color accuracy but other algorithms may be preferred for specific content types.
- Excessive depth parallax: Adjust the max-depth slider to compress strong depth maps and achieve balanced parallax effects.
- **Updated**: Performance issues with color algorithms: Large images may cause initial loading delays during enhanced statistics computation; consider optimizing image resolution.
- Loading animations too prominent: The reduced default scale (0.3) provides better balance; adjust if needed through loading card tuning.
- Previous card navigation not working: Ensure the card array has multiple cards; navigation wraps around the card collection.
- **Updated**: Vanilla reference card positioning issues: The enhanced right-based calculation should prevent overlap; verify CSS variables are properly calculated and the card area container has correct dimensions.
- **Updated**: Color algorithm dropdown not functioning: Ensure the colorAlgorithm prop is properly passed and the COLOR_ALGORITHM_OPTIONS array contains valid algorithm values, with Khronos PBR Neutral as the default option.

**Section sources**
- [manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [file route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [ParallaxSwipeCard.tsx:592-680](file://src/components/preview/ParallaxSwipeCard.tsx#L592-L680)
- [ParallaxSwipeCard.tsx:683-714](file://src/components/preview/ParallaxSwipeCard.tsx#L683-L714)
- [ParallaxSwipeCard.tsx:213-239](file://src/components/preview/ParallaxSwipeCard.tsx#L213-L239)
- [PreviewDeck.tsx:154-156](file://src/components/preview/PreviewDeck.tsx#L154-L156)
- [LoadingCards.tsx:104](file://src/components/LoadingCards.tsx#L104)
- [PreviewDeck.module.css:21-30](file://src/components/preview/PreviewDeck.module.css#L21-L30)

## Conclusion
The Parallax Swipe Preview System delivers a rich, interactive card experience powered by Three.js and custom shaders. It separates concerns cleanly between UI orchestration, rendering, and data access, while providing developer-friendly tuning controls and robust error handling. Its development-only design ensures safe asset serving from local files without impacting production deployments.

**Updated**: The major architectural overhaul replacing the brightness mode system and four-algorithm color grading with a unified adaptive color algorithm system featuring ten distinct algorithms significantly enhances the system's capabilities. The unified approach provides sophisticated automatic color correction through per-image statistics analysis, with algorithms ranging from simple identity processing to advanced filmic curves like ACES and Uncharted 2. **The default algorithm has been updated to Khronos PBR Neutral**, which provides superior color accuracy by preserving authoring colors below 0.76 luminance while automatically compressing and desaturating highlights, aligning with glTF standard neutral mapping. The enhanced image statistics computation system now provides richer per-image data including luminance histograms, channel sums, and log-average luminance for automatic parameter derivation. The unified `colorAlgorithm` prop simplifies the component interface while providing more powerful color processing options with an optimal default. The enhanced user interface with previous card navigation, vanilla raw-image comparison with improved positioning, and unified color algorithm dropdown creates a much more productive development workflow. The optimized loading animations with reduced default scale provide better visual presentation without compromising performance. These improvements make the system more versatile, reliable, and user-friendly for different types of content and display configurations, while maintaining backward compatibility and performance characteristics.