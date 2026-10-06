# Interactive Components

<cite>
**Referenced Files in This Document**
- [Deck.tsx](file://src/components/Deck.tsx)
- [Deck.module.css](file://src/components/Deck.module.css)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [Badge.tsx](file://src/components/Badge.tsx)
- [TextButton.tsx](file://src/components/TextButton.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [LoadingCards.module.css](file://src/components/LoadingCards.module.css)
- [PreviewDeck.tsx](file://src/components/preview/PreviewDeck.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [ParallaxCanvas.module.css](file://src/components/parallax/ParallaxCanvas.module.css)
- [parallaxCore.ts](file://src/components/parallax/parallaxCore.ts)
- [parallaxPreview.ts](file://src/lib/parallaxPreview.ts)
- [constants.ts](file://src/lib/constants.ts)
- [easing.ts](file://src/lib/easing.ts)
</cite>

## Update Summary
**Changes Made**
- Enhanced stacked card zoom animation reliability with CSS compositor transitions for smooth scaling during main-thread stalls
- Improved button/keyboard swipe handling with isSwipeCommitted flag for immediate visual feedback
- Optimized WebGL scene build performance through frozen surface rendering and scene handoff mechanisms
- Implemented sophisticated image warming mechanism using warmedUrlsRef to prevent duplicate network requests
- Enhanced overall animation smoothness across all interactive components with GPU-accelerated transforms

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
This document provides comprehensive documentation for the interactive components that handle user engagement and data presentation. It focuses on the Deck component's swipeable card interface, including gesture handling, animation transitions, and state management. It also details the SwipeCard component's individual card behavior, touch interactions, and visual feedback. Additionally, it covers utility components such as Badge for status indicators, TextButton for consistent button styling, CopyLinkButton for clipboard functionality, and the enhanced LoadingCards component for sophisticated loading animations with interactive capabilities. The guide includes prop interfaces, event handlers, animation configurations, accessibility features, usage examples, performance optimization techniques, and integration patterns with parent components.

## Project Structure
The interactive components are organized under src/components, with associated stylesheets colocated alongside their modules. State management for the deck is encapsulated in a custom hook located under src/hooks. The loading experience has been significantly enhanced with a sophisticated animated card rotation system that supports interactive grab/swipe/stamp gestures while maintaining seamless rolling animations through wrapper slots. The foil system has been completely redesigned to use WebGL shaders instead of CSS overlays.

```mermaid
graph TB
subgraph "Components"
Deck["Deck.tsx"]
DeckCSS["Deck.module.css"]
SwipeCard["SwipeCard.tsx"]
SwipeCardCSS["SwipeCard.module.css"]
Badge["Badge.tsx"]
TextButton["TextButton.tsx"]
CopyLinkButton["CopyLinkButton.tsx"]
LoadingCards["LoadingCards.tsx"]
LoadingCardsCSS["LoadingCards.module.css"]
PreviewDeck["PreviewDeck.tsx"]
ParallaxCanvas["ParallaxCanvas.tsx"]
end
subgraph "Hooks"
UseDeck["useDeck.ts"]
end
subgraph "Libraries"
ParallaxCore["parallaxCore.ts"]
ParallaxPreview["parallaxPreview.ts"]
Constants["constants.ts"]
Easing["easing.ts"]
end
Deck --> SwipeCard
Deck --> UseDeck
Deck --> LoadingCards
PreviewDeck --> LoadingCards
SwipeCard --> ParallaxCanvas
ParallaxCanvas --> ParallaxCore
ParallaxCore --> ParallaxPreview
SwipeCard --> Constants
SwipeCard --> Easing
```

**Diagram sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Badge.tsx](file://src/components/Badge.tsx)
- [TextButton.tsx](file://src/components/TextButton.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [PreviewDeck.tsx](file://src/components/preview/PreviewDeck.tsx)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [parallaxCore.ts](file://src/components/parallax/parallaxCore.ts)
- [parallaxPreview.ts](file://src/lib/parallaxPreview.ts)
- [constants.ts](file://src/lib/constants.ts)
- [easing.ts](file://src/lib/easing.ts)

**Section sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Badge.tsx](file://src/components/Badge.tsx)
- [TextButton.tsx](file://src/components/TextButton.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [PreviewDeck.tsx](file://src/components/preview/PreviewDeck.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)

## Core Components
This section outlines the primary interactive components and their responsibilities:

- Deck: Orchestrates the swipeable card stack, manages gestures, animations, and state transitions, and exposes callbacks to parent components. Now includes enhanced loading states with sophisticated animated card rotation supporting interactive grab/swipe/stamp gestures. **Updated**: Features improved stacked card zoom animation reliability through CSS compositor transitions for smooth scaling even during main-thread stalls, and enhanced image warming mechanism using warmedUrlsRef for URL tracking.
- SwipeCard: Renders an individual card with touch/mouse interactions, visual feedback (e.g., rotation, opacity), and accessibility attributes. Supports both regular swipe operations and grab-only mode for loading scenarios. **Updated**: Now includes comprehensive 3D hover tilt functionality with sophisticated pointer tracking, requestAnimationFrame animation loops, idle auto-orbit mechanisms, and proper CSS perspective transforms for immersive card interaction. **Updated**: Simplified foil system using single 'foil' prop with FoilId type that integrates directly with WebGL parallax rendering. **Enhanced**: Improved entry ramp mechanism using easeInOutCubic easing for smoother animation transitions and better grab-and-drag mechanics with enhanced scale handling.
- Badge: Displays concise status or metadata labels with semantic markup and accessible color contrast.
- TextButton: Provides consistent button styling and keyboard navigation support.
- CopyLinkButton: Implements clipboard copy operations with user feedback and error handling.
- LoadingCards: Provides sophisticated animated loading states with rotating card visuals that support interactive grab/swipe/stamp gestures while maintaining seamless rolling animations through wrapper slots. **Updated**: Now uses transform-based scaling instead of width-based sizing to prevent corner rendering issues.
- ParallaxCanvas: **New** - WebGL-based parallax rendering component that handles depth-mapped image displacement, adaptive grading, and integrated holographic foil effects through fragment shaders.

Key implementation aspects include:
- Gesture handling via pointer/touch events and transform-based animations.
- Declarative state management through React hooks and local component state.
- CSS modules for scoped styling and animation keyframes.
- Accessibility attributes such as aria-* roles, labels, and focus management.
- Enhanced loading experiences with contextually appropriate animations and interactive feedback.
- Sophisticated mathematical calculations for optimal card contact angles and smooth animations.
- **Updated**: Comprehensive 3D hover tilt system with window-level pointer tracking, smooth interpolation using exponential decay, and synchronized auto-orbit motion matching parallax canvas behavior.
- **Updated**: Optimized rendering structure with innerContent wrapper for proper border-radius handling and transform-based scaling for LoadingCards.
- **New**: WebGL shader-based foil system integrated directly into the parallax rendering pipeline, replacing complex DOM overlay approaches with efficient GPU-accelerated fragment shaders.
- **New**: Single 'foil' prop accepting FoilId type that maps to GLSL shader recipes for various holographic effects.
- **Enhanced**: Smoother entry ramp mechanism using easeInOutCubic easing for more natural animation transitions and improved grab-and-drag mechanics with better scale handling for responsive cursor tracking.
- **Updated**: Enhanced stacked card zoom animation reliability through CSS compositor transitions with `transition: transform 90ms ease-out` and `will-change: transform` properties, making animations immune to main-thread stalls.

**Section sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Badge.tsx](file://src/components/Badge.tsx)
- [TextButton.tsx](file://src/components/TextButton.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)

## Architecture Overview
The Deck component composes multiple SwipeCard instances and coordinates their lifecycle using the useDeck hook. Each SwipeCard handles its own interaction state and renders visual feedback. Utility components like Badge and TextButton are embedded within cards or controls to enhance UX. CopyLinkButton integrates with the browser's Clipboard API to provide share actions. The loading experience is now unified across components using the enhanced LoadingCards component for consistent animated feedback with interactive capabilities. The foil system has been completely redesigned to use WebGL shaders integrated into the parallax rendering pipeline instead of separate DOM overlays.

```mermaid
sequenceDiagram
participant Parent as "Parent Component"
participant Deck as "Deck.tsx"
participant Hook as "useDeck.ts"
participant Card as "SwipeCard.tsx"
participant Loader as "LoadingCards.tsx"
participant Canvas as "ParallaxCanvas.tsx"
participant Shader as "parallaxCore.ts"
participant Clipboard as "Clipboard API"
Parent->>Deck : Render with items and callbacks
Deck->>Hook : Initialize deck state and gestures
alt Loading State
Deck->>Loader : Show animated loading cards with grab/swipe/stamp
Loader-->>Deck : Provide interactive loading feedback
else Active Card
Deck->>Card : Mount top card with props
Card->>Card : Handle pointer/touch events with enhanced scale handling
Card->>Card : Initialize 3D hover tilt system with easeInOutCubic easing
Card->>Canvas : Mount parallax with foil prop and subject shadow
Canvas->>Shader : Build WebGL scene with foil textures
Shader-->>Canvas : Return Three.js scene with shader uniforms
Card->>Card : Start requestAnimationFrame loop with refined drag intensity
Card->>Card : Track pointer position for tilt with responsive feedback
Card->>Canvas : Publish cardTilt for parallax depth shift
Canvas->>Shader : Update uFoil uniform based on foil prop
Shader-->>Canvas : Render holographic effects via fragment shaders
Card-->>Deck : Emit action (swipe/discard/review)
Deck->>Hook : Update state and trigger animations
Deck-->>Parent : Invoke callback with result
Parent->>Deck : Provide next item if needed
Deck->>Card : Unmount previous card with exit animation
Card->>Clipboard : Optional copy link action
Clipboard-->>Card : Success/Error feedback
end
```

**Diagram sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [parallaxCore.ts](file://src/components/parallax/parallaxCore.ts)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)

## Detailed Component Analysis

### Deck Component
Responsibilities:
- Manages the current card index and queue of items.
- Handles gesture input (pointer down/move/up) to compute drag distance and direction.
- Applies CSS transforms for smooth slide and rotation transitions.
- Emits events to parent components upon completion of a swipe or discard action.
- Coordinates card mounting/unmounting and animation sequencing.
- **Enhanced**: Provides sophisticated loading states using the enhanced LoadingCards component with interactive grab/swipe/stamp capabilities instead of simple spinners.
- **Updated**: Features improved stacked card zoom animation reliability through CSS compositor transitions that ensure smooth scaling even during main-thread stalls when promoting cards from preload to active state.
- **Updated**: Implements sophisticated image warming mechanism using warmedUrlsRef to track and preload upcoming card images, preventing duplicate network requests and ensuring smooth card promotion.

Prop Interface (summary):
- items: Array of card data objects.
- renderItem: Function to render each card instance.
- onSwipeRight/onSwipeLeft/onSwipeUp/onSwipeDown: Callbacks invoked when a swipe completes.
- onDiscard/onReview: Callbacks for explicit actions.
- animationDuration: Number controlling transition timing.
- threshold: Distance required to trigger a swipe.
- disabled: Boolean to disable interactions.

State Management:
- Tracks active card index, drag offset, and animation flags.
- Uses requestAnimationFrame or CSS transitions for performant updates.
- **Updated**: Integrates enhanced LoadingCards for sophisticated loading feedback during data fetching and authentication with interactive capabilities.
- **Updated**: Manages stacked card scaling with CSS custom properties that leverage compositor transitions for reliable animation performance.
- **Updated**: Implements warmedUrlsRef Set to track preloaded URLs and prevent duplicate image loading during card warmup phase.

Accessibility:
- Keyboard navigation support for moving between cards.
- ARIA roles and labels for screen readers.
- Focus management when cards change.
- **Enhanced**: LoadingCards includes proper role="status" and aria-label attributes with interactive feedback.

Animation Configuration:
- Transform properties for translateX/Y and rotate.
- Easing functions defined in CSS modules.
- Staggered exit animations for removed cards.
- **New**: Sophisticated card rotation animation with interactive grab/swipe/stamp support for loading states.
- **Updated**: Enhanced stacked card zoom animation using `transition: transform 90ms ease-out` and `will-change: transform` for reliable compositor-driven scaling.

Usage Example Pattern:
- Wrap your content in Deck and pass a renderItem function that returns a SwipeCard-like element.
- Implement callbacks to persist user decisions and update the dataset.
- **Updated**: Loading states automatically display enhanced animated card rotation with interactive feedback during data fetching.
- **Updated**: Stacked card scaling animations are now handled by CSS compositor transitions for improved reliability during card promotion.

**Section sources**
- [Deck.tsx:32-464](file://src/components/Deck.tsx#L32-L464)
- [Deck.module.css:1-102](file://src/components/Deck.module.css#L1-L102)

#### Deck Interaction Flow
```mermaid
flowchart TD
Start(["Pointer Down"]) --> TrackMove["Track Pointer Move with Scale Handling"]
TrackMove --> ComputeOffset["Compute Drag Offset"]
ComputeOffset --> ApplyTransform["Apply Transform Styles"]
ApplyTransform --> PointerUp{"Pointer Up?"}
PointerUp --> |No| TrackMove
PointerUp --> |Yes| CheckThreshold{"Distance > Threshold?"}
CheckThreshold --> |Yes| TriggerAction["Trigger Swipe Action"]
CheckThreshold --> |No| ResetPosition["Reset Position"]
TriggerAction --> AnimateOut["Animate Out Card"]
AnimateOut --> NextCard["Mount Next Card"]
NextCard --> CompositorTransition["Apply CSS Compositor Transitions"]
CompositorTransition --> SmoothScale["Smooth Scale Animation"]
ResetPosition --> End(["Idle"])
SmoothScale --> End
```

**Diagram sources**
- [Deck.tsx:85-148](file://src/components/Deck.tsx#L85-L148)
- [Deck.module.css:24-37](file://src/components/Deck.module.css#L24-L37)

### Enhanced LoadingCards Component
**Enhanced Component** - Sophisticated loading indicator with advanced card rotation animation supporting interactive grab/swipe/stamp gestures.

Purpose:
- Provides visually engaging loading states that match the card aesthetic of the application.
- Replaces simple spinner indicators with contextual card rotation animations that support user interaction.
- Ensures consistent loading experience across all deck-based components with enhanced interactivity.

Implementation Details:
- Uses two stacked cards (black and white) that roll apart around their bottom corners with precise mathematical calculations.
- Implements sophisticated grab/swipe/stamp interactions while maintaining seamless rolling animations through wrapper slots.
- Leverages requestAnimationFrame for smooth 60fps animations with responsive design support.
- Automatically adapts to container sizes using ResizeObserver with optimized performance.
- **Updated**: Now uses transform-based scaling instead of width-based sizing to prevent corner rendering issues during animations.

Technical Features:
- **Interactive Grab Mode**: Cards respond to user grabs by pausing rolling animation and providing visual feedback.
- **Mathematical Precision**: Calculates minimum contact angles based on card dimensions and corner radius for optimal card contact.
- **Performance Optimization**: Uses DOM transforms exclusively for GPU-accelerated animations with efficient state management.
- **Responsive Design**: Dynamically adjusts animation parameters based on container width with real-time updates.
- **Accessibility**: Includes proper ARIA attributes for screen reader support with interactive feedback.
- **Visual Quality**: Transform-based scaling prevents corner rendering artifacts during animations.

Animation Phases:
1. **Rolling Phase**: Cards rotate outward from center with ease-in-out cubic timing and seamless z-order swapping.
2. **Grab Phase**: When grabbed, cards pause rolling, shake with layered sine waves, and the other card settles flat with impatient hopping.
3. **Release Phase**: Cards settle back to rolling animation with smooth transitions and maintained state.

Integration:
- Exported with `LOADING_CARDS_WIDTH_CSS` constant for consistent sizing across components.
- Used in both Deck and PreviewDeck components for unified enhanced loading experience.
- Configured with aspect ratio matching actual swipe cards (3:4) and grab-only mode for interactive loading.

**Section sources**
- [LoadingCards.tsx:1-826](file://src/components/LoadingCards.tsx#L1-L826)
- [LoadingCards.module.css:1-26](file://src/components/LoadingCards.module.css#L1-L26)

### SwipeCard Component
Responsibilities:
- Renders a single card with media, text, and metadata.
- Captures pointer/touch events to enable dragging and swiping.
- Applies visual feedback based on drag progress (opacity, rotation).
- Exposes accessibility attributes and keyboard interactions.
- **Enhanced**: Supports grab-only mode for loading scenarios where cards should be interactive but not swipable.

**Updated 3D Hover Tilt Functionality**:
- **Comprehensive Pointer Tracking**: Window-level pointer event listeners track mouse position relative to card boundaries for precise tilt calculation.
- **RequestAnimationFrame Animation Loop**: Smooth 60fps animation loop with delta time calculations for frame-rate independent motion.
- **Idle Auto-Orbit Mechanism**: Continuous subtle rotation when not actively hovered, using identical math to ParallaxCanvas for synchronized motion.
- **CSS Perspective Transforms**: Proper 3D perspective setup with rotateX/rotateY transforms applied to innerContent element.
- **Smooth Interpolation**: Exponential decay smoothing for natural-feeling tilt transitions with configurable parameters.
- **Ambient Sway**: Additional subtle breathing motion that enhances the organic feel of card movement.

**Updated Visual Refinements**:
- **Restored White Background**: Implemented proper white background with innerContent wrapper structure for consistent design specification compliance.
- **InnerContent Wrapper Structure**: Added dedicated innerContent wrapper div for proper border-radius handling and overflow management.
- **Optimized Rendering Structure**: Enhanced component structure with nested wrapper elements for better visual consistency and maintainability.

**Updated Prop Interface**:
- id: Unique identifier for the card.
- name: Display name for the card.
- imageSrc?: Optional image URL for card content.
- onSwipe: Callback function for swipe actions with direction parameter.
- disabled?: Boolean to disable interactions.
- priority?: Boolean for image loading priority.
- onDrag?: Callback for drag intensity feedback.
- onSwipeProgress?: Callback for swipe progress tracking.
- monochrome?: "black" | "white" for monochrome mode.
- grabOnly?: Boolean to enable grab-only mode without swipe functionality.
- onGrabChange?: Callback to notify when card grab state changes.
- depthSrc?: Depth map source for parallax effects.
- kind?: Type of parallax card ("cutout" | "scene").
- params?: Motion parameters for tilt and orbit behavior.
- colorAlgorithm?: Color processing algorithm for parallax rendering.
- precomputed?: Precomputed parallax data for performance optimization.
- **Updated**: foil?: FoilId - Single prop accepting FoilId type for WebGL shader-based holographic effects, replacing multiple holo-related props.
- **Enhanced**: dragScale?: number - Scale factor for responsive cursor tracking during drag operations.
- **Enhanced**: showSubjectShadow?: boolean - Enable subject shadow effects for cutout-style cards.

**Interaction Behavior**:
- Prevents default scrolling during drag.
- Uses transform-based movement for smooth performance.
- Triggers action callbacks when thresholds are exceeded.
- **Enhanced**: In grab-only mode, supports full interaction feedback without triggering swipe actions.
- **Updated**: 3D hover tilt activates only for interactive parallax cards with depth maps enabled.
- **Enhanced**: Improved grab-and-drag mechanics with better scale handling through dragScale prop for responsive cursor tracking.

**Visual Feedback**:
- Dynamic opacity and rotation based on drag distance.
- Highlight states for hover/focus.
- **Enhanced**: Stamp animation for right swipes with sound effects and emoji triggers.
- **Updated**: Improved visual quality with restored white background and proper border-radius handling through innerContent wrapper.
- **New**: Real-time 3D tilt response to pointer position with smooth interpolation and ambient motion.
- **New**: WebGL shader-based foil system providing holographic effects through fragment shaders integrated into parallax rendering.
- **Updated**: Enhanced foil integration with direct WebGL uniform updates for optimal performance.
- **Enhanced**: Smoother entry ramp mechanism using easeInOutCubic easing for more natural animation transitions.

**Accessibility**:
- Semantic HTML structure with appropriate headings and descriptions.
- aria-live regions for dynamic updates.
- Keyboard shortcuts for common actions.
- **Enhanced**: Proper ARIA attributes for interactive loading states.

**Rendering Structure**:
- **Updated**: Main card container wraps content in innerContent div for proper border-radius and overflow handling.
- Monochrome mode uses direct div with backgroundColor for optimal performance.
- Image/placeholder logic is handled within the innerContent wrapper.
- Stamp overlays are conditionally rendered only when not in grab-only mode.
- **New**: Conditional ParallaxCanvas rendering when depthSrc is provided, with foil prop passed directly to WebGL shader system.
- **New**: 3D perspective transforms applied to card container with innerContent receiving rotateX/rotateY transforms.
- **Updated**: Enhanced foil integration through direct WebGL uniform updates instead of DOM overlay manipulation.
- **Enhanced**: Subject shadow handling for cutout-style cards with improved visual depth effects.

**Usage Example Pattern**:
- Render SwipeCard inside renderItem of Deck with isActive set according to index.
- Handle onAction to integrate with parent logic.
- **Enhanced**: Use grabOnly mode for loading scenarios with onGrabChange for state synchronization.
- **Updated**: Enable foil effects by passing foil prop with FoilId value (e.g., "regular-holo", "reverse-holo", etc.) which maps to WebGL shader recipes.
- **Enhanced**: Configure dragScale prop for responsive cursor tracking in scaled card containers.
- **Enhanced**: Enable showSubjectShadow for cutout-style cards to improve visual depth perception.

**Section sources**
- [SwipeCard.tsx:1-783](file://src/components/SwipeCard.tsx#L1-L783)
- [SwipeCard.module.css:1-150](file://src/components/SwipeCard.module.css#L1-L150)

#### SwipeCard 3D Hover Tilt System with Enhanced Easing
```mermaid
flowchart TD
HoverEnter["Pointer Enters Card"] --> TrackPosition["Track Pointer Position"]
TrackPosition --> CalculateTilt["Calculate Tilt Targets"]
CalculateTilt --> StartLoop["Start Animation Loop"]
StartLoop --> FrameUpdate["Frame Update"]
FrameUpdate --> EntryRamp["Entry Ramp with easeInOutCubic"]
EntryRamp --> AutoOrbit["Auto-Orbit When Not Hovering"]
FrameUpdate --> SmoothInterp["Smooth Interpolation"]
SmoothInterp --> ApplyTransform["Apply rotateX/rotateY"]
ApplyTransform --> PublishTilt["Publish cardTilt to ParallaxCanvas"]
PublishTilt --> UpdateFoil["Update WebGL uFoil Uniform"]
UpdateFoil --> RenderShader["Render Holographic Effects"]
RenderShader --> NextFrame["Next Frame"]
NextFrame --> FrameUpdate
AutoOrbit --> NextFrame
HoverLeave["Pointer Leaves Card"] --> ResetTargets["Reset Tilt Targets"]
ResetTargets --> ContinueOrbit["Continue Auto-Orbit"]
ContinueOrbit --> NextFrame
```

**Diagram sources**
- [SwipeCard.tsx:589-652](file://src/components/SwipeCard.tsx#L589-L652)
- [SwipeCard.module.css:3-19](file://src/components/SwipeCard.module.css#L3-L19)
- [easing.ts:8-9](file://src/lib/easing.ts#L8-L9)

### Enhanced ParallaxCanvas Component
**Updated Component** - WebGL-based parallax rendering component with integrated holographic foil effects through fragment shaders.

Purpose:
- Provides high-performance parallax rendering using WebGL and Three.js.
- Integrates holographic foil effects directly into the fragment shader pipeline.
- Handles depth-mapped image displacement, adaptive grading, and subject shadows.
- **Updated**: Completely redesigned foil system using WebGL shaders instead of DOM overlays.

**Updated Implementation Details**:
- **WebGL Shader Integration**: Foil effects are now computed in the fragment shader using GLSL recipes, eliminating DOM manipulation overhead.
- **Single Source of Truth**: Card tilt is driven by SwipeCard's published cardTilt ref, ensuring perfect synchronization between visible tilt and parallax depth shift.
- **Optimized Texture Management**: Foil textures are loaded once per page and cached module-level for repeat cards.
- **Adaptive Grading**: Per-image color statistics drive adaptive tone mapping and exposure control.
- **Promotion Handoff**: Scenes are handed off between mounted instances to avoid rebuild flicker during card promotion.
- **Frozen Surface Support**: Stacked cards render frozen at rest pose for instant visual continuity.
- **Enhanced**: Improved subject shadow handling for cutout-style cards with better depth perception.

**Updated Technical Features**:
- **GPU-Accelerated Rendering**: All foil calculations happen in the fragment shader for maximum performance.
- **Depth-Aware Effects**: Foil effects wrap the depth-warped 3D surface, maintaining spatial coherence.
- **Alpha Masking**: Foil effects are properly masked to the silhouette using depth map alpha channels.
- **Real-time Uniform Updates**: uFoil uniform updated each frame based on tilt and time for dynamic holographic effects.
- **Fallback Handling**: Graceful degradation to flat images when WebGL fails or textures fail to load.
- **Memory Management**: Efficient disposal of WebGL resources and scene handoff to prevent memory leaks.
- **Enhanced**: Better subject shadow rendering for cutout-style cards with improved visual depth.

**Foil Types Supported**:
- Regular holo, reverse holo, cosmos holo
- Secret rare, V full art variants
- All mapped to specific GLSL shader recipes via FoilId enum

**Integration**:
- Receives foil prop from SwipeCard and maps it to WebGL shader uniforms.
- Shares tilt data through cardTilt ref for synchronized parallax and foil effects.
- Loads foil textures asynchronously and caches them for performance.
- **Updated**: Completely eliminates DOM overlay approach in favor of native WebGL rendering.
- **Enhanced**: Improved subject shadow support for cutout-style cards with better depth perception.

**Section sources**
- [ParallaxCanvas.tsx:1-601](file://src/components/parallax/ParallaxCanvas.tsx#L1-L601)
- [ParallaxCanvas.module.css:1-92](file://src/components/parallax/ParallaxCanvas.module.css#L1-L92)
- [parallaxCore.ts:287-467](file://src/components/parallax/parallaxCore.ts#L287-L467)

### Enhanced Foil System
**Updated System** - WebGL shader-based holographic foil system integrated directly into the parallax rendering pipeline.

Purpose:
- Provides holographic foil effects through GPU-accelerated fragment shaders.
- Eliminates DOM manipulation overhead by computing effects directly in WebGL.
- Maintains perfect synchronization with card tilt and parallax depth shifts.
- **Updated**: Replaces complex CSS overlay system with efficient WebGL shader recipes.

**Updated Implementation Details**:
- **GLSL Shader Recipes**: Each foil type is implemented as a GLSL function that computes holographic effects based on UV coordinates, tilt, and time.
- **Texture-Based Effects**: Foil textures (glitter, geometric, illusion, cosmos starfield) are loaded once and reused across all cards.
- **Uniform-Driven Control**: uFoil uniform selects the active shader recipe, uTilt provides tilt data for specular highlights.
- **Depth-Aware Rendering**: Foil effects wrap the depth-warped surface, maintaining spatial coherence with parallax movement.
- **Alpha Masking**: Effects are properly masked to card silhouette using depth map alpha channels.
- **Performance Optimized**: All calculations happen on GPU with minimal CPU overhead.

**Updated Technical Features**:
- **Shader Recipe System**: Each foil type has a dedicated GLSL function (foilRegular, foilCosmos, foilReverse, etc.).
- **Specular Highlights**: Real-time specular reflection calculation based on card tilt angle.
- **Hue Cycling**: Dynamic color cycling that responds to viewing angle changes.
- **Blend Modes**: Sophisticated blending operations (overlay, hard light, screen) for authentic holographic appearance.
- **Memory Efficient**: Shared texture cache prevents redundant texture uploads.
- **Error Resilient**: Graceful fallback to plain rendering when WebGL fails.

**Foil Types Mapped**:
- "none" → shaderId: 0 (no foil)
- "regular-holo" → shaderId: 1 (classic rainbow streaks)
- "cosmos-holo" → shaderId: 2 (starfield layers with rainbow base)
- "reverse-holo" → shaderId: 3 (geometric pattern across card face)
- "secret-rare" → shaderId: 4 (gold glitter with cone-shaped highlights)
- "v-full-art" → shaderId: 5 (prismatic sweep with artwork preservation)

**Integration**:
- Foil prop from SwipeCard maps to FOIL_SHADER_IDS for WebGL uniform selection.
- Tilt data from cardTilt ref drives specular highlight positioning.
- Time-based animation creates dynamic shimmering effects.
- **Updated**: Completely replaces DOM overlay approach with native WebGL rendering.

**Section sources**
- [parallaxCore.ts:287-467](file://src/components/parallax/parallaxCore.ts#L287-L467)
- [parallaxPreview.ts:144-188](file://src/lib/parallaxPreview.ts#L144-L188)
- [ParallaxCanvas.tsx:237-239](file://src/components/parallax/ParallaxCanvas.tsx#L237-L239)

### Badge Component
Purpose:
- Displays concise status indicators or metadata labels.

Prop Interface (summary):
- label: String content.
- variant: Enum for color/style variants.
- size: Enum for sizing options.
- onClick: Optional click handler.

Accessibility:
- Uses semantic elements and aria attributes where applicable.
- Ensures sufficient color contrast.

Usage Example Pattern:
- Embed within card headers or footers to show moderation status, type, or tags.

**Section sources**
- [Badge.tsx:1-18](file://src/components/Badge.tsx#L1-L18)

### TextButton Component
Purpose:
- Provides consistent button styling and keyboard navigation.

Prop Interface (summary):
- label: Button text.
- onClick: Click handler.
- variant: Style variant.
- disabled: Boolean to disable interaction.
- ariaLabel: Accessible label override.

Accessibility:
- Focus ring and keyboard activation.
- Proper role and tabindex attributes.

Usage Example Pattern:
- Use for secondary actions within cards or toolbars.

**Section sources**
- [TextButton.tsx:1-29](file://src/components/TextButton.tsx#L1-L29)

### CopyLinkButton Component
Purpose:
- Copies a provided link to the clipboard and shows feedback.

Prop Interface (summary):
- url: Link to copy.
- onSuccess: Callback on successful copy.
- onError: Callback on failure.
- label: Button text.

Behavior:
- Invokes navigator.clipboard.writeText with error handling.
- Displays temporary success/error messages.

Accessibility:
- Announces copy status via aria-live.
- Keyboard accessible.

Usage Example Pattern:
- Place within card actions or share menus.

**Section sources**
- [CopyLinkButton.tsx:1-60](file://src/components/CopyLinkButton.tsx#L1-L60)

### Enhanced PreviewDeck Component
**Enhanced** - Significantly improved with consistent loading animation using the enhanced LoadingCards component and simplified foil system.

Responsibilities:
- Provides preview functionality for parallax swipe cards.
- Manages motion parameter tuning and depth map inversion.
- **Enhanced**: Uses enhanced LoadingCards for sophisticated loading states with interactive grab/swipe/stamp capabilities.
- **Updated**: Implements simplified foil system using single 'foil' prop that maps to WebGL shader recipes.

Loading State Implementation:
- **Enhanced**: Replaced basic loading indicators with sophisticated LoadingCards animation that supports user interaction.
- Maintains consistent visual language with main Deck component while adding interactive capabilities.
- Provides better user feedback during data fetching and initialization with engaging animations.

Integration Points:
- Imports enhanced LoadingCards component for unified interactive loading experience.
- Uses LOADING_CARDS_WIDTH_CSS for consistent sizing across components.
- **Updated**: Implements foil selection through dropdown UI with FoilId values that map to WebGL shader recipes.
- Maintains existing functionality while significantly improving loading UX with interactivity.

**Section sources**
- [PreviewDeck.tsx:64-357](file://src/components/preview/PreviewDeck.tsx#L64-L357)

### useDeck Hook
Purpose:
- Encapsulates deck state and gesture logic for the Deck component.

Responsibilities:
- Maintains current index, drag offsets, and animation flags.
- Computes thresholds and triggers actions.
- Provides helper methods for advancing or resetting the deck.
- **Enhanced**: Works seamlessly with enhanced LoadingCards for improved interactive loading states.

Integration:
- Consumed by Deck to coordinate rendering and interactions.
- **Enhanced**: Provides enhanced loading state management that integrates with the sophisticated LoadingCards component.

**Section sources**
- [useDeck.ts:1-172](file://src/hooks/useDeck.ts#L1-L172)

## Dependency Analysis
The following diagram illustrates how components depend on each other and external APIs:

```mermaid
graph LR
Deck["Deck.tsx"] --> SwipeCard["SwipeCard.tsx"]
Deck --> UseDeck["useDeck.ts"]
Deck --> LoadingCards["LoadingCards.tsx"]
PreviewDeck["PreviewDeck.tsx"] --> LoadingCards
PreviewDeck --> SwipeCard
LoadingCards --> SwipeCard
SwipeCard --> Badge["Badge.tsx"]
SwipeCard --> TextButton["TextButton.tsx"]
SwipeCard --> CopyLinkButton["CopyLinkButton.tsx"]
SwipeCard --> ParallaxCanvas["ParallaxCanvas.tsx"]
SwipeCard --> Easing["easing.ts"]
ParallaxCanvas --> ParallaxCore["parallaxCore.ts"]
ParallaxCore --> ParallaxPreview["parallaxPreview.ts"]
CopyLinkButton --> ClipboardAPI["Browser Clipboard API"]
LoadingCards --> CSSModules["CSS Modules"]
```

**Diagram sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Badge.tsx](file://src/components/Badge.tsx)
- [TextButton.tsx](file://src/components/TextButton.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [PreviewDeck.tsx](file://src/components/preview/PreviewDeck.tsx)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [parallaxCore.ts](file://src/components/parallax/parallaxCore.ts)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [parallaxPreview.ts](file://src/lib/parallaxPreview.ts)
- [constants.ts](file://src/lib/constants.ts)
- [easing.ts](file://src/lib/easing.ts)

**Section sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Badge.tsx](file://src/components/Badge.tsx)
- [TextButton.tsx](file://src/components/TextButton.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [PreviewDeck.tsx](file://src/components/preview/PreviewDeck.tsx)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)

## Performance Considerations
- Prefer transform-based animations over layout-affecting properties to avoid reflows.
- Debounce or throttle high-frequency pointer move events if necessary.
- Use CSS modules for scoped styles and minimize runtime style calculations.
- Avoid unnecessary re-renders by memoizing renderItem and stable references for callbacks.
- Limit the number of simultaneously mounted cards; only render the active and next card when possible.
- Ensure images are optimized and lazy-loaded to reduce initial payload.
- **Enhanced**: LoadingCards uses requestAnimationFrame for optimal performance with sophisticated mathematical calculations optimized for container dimension changes.
- **Enhanced**: Mathematical calculations in LoadingCards are optimized to run only when container dimensions change, with efficient state management for grab/swipe/stamp interactions.
- **Enhanced**: Wrapper slot approach separates rolling animations from individual card transforms for optimal performance.
- **Updated**: InnerContent wrapper structure in SwipeCard improves border-radius handling and reduces visual artifacts during animations.
- **Updated**: Transform-based scaling in LoadingCards prevents corner rendering issues and maintains visual consistency across different screen sizes.
- **Updated**: Restored white background implementation ensures proper design specification compliance and consistent visual appearance.
- **New**: 3D hover tilt system uses requestAnimationFrame for smooth 60fps animations with exponential decay interpolation for natural motion.
- **New**: Window-level pointer tracking avoids expensive DOM queries by caching card boundaries and using efficient hit testing.
- **New**: Idle auto-orbit mechanism runs continuously but with minimal CPU overhead through delta time calculations and exponential smoothing.
- **New**: Perspective transforms are applied only to interactive cards with depth maps, reducing unnecessary 3D rendering overhead.
- **New**: WebGL shader-based foil system eliminates DOM manipulation overhead while providing superior visual quality through GPU acceleration.
- **New**: Shared texture cache for foil textures prevents redundant texture uploads and reduces memory usage.
- **New**: Scene handoff mechanism prevents rebuild flicker during card promotion and optimizes WebGL context reuse.
- **New**: Adaptive grading system computes per-image color statistics only once and caches results for performance.
- **New**: Frozen surface rendering allows stacked cards to show processed images instantly without animation overhead.
- **Enhanced**: Smoother entry ramp mechanism using easeInOutCubic easing reduces animation jank and provides more natural motion curves.
- **Enhanced**: Improved grab-and-drag mechanics with dragScale prop optimize cursor tracking accuracy across different screen sizes and zoom levels.
- **Enhanced**: Refined drag intensity calculations provide responsive feedback that adapts to different device types and screen resolutions.
- **Enhanced**: Subject shadow handling for cutout-style cards improves visual depth perception without significant performance impact.
- **Updated**: Enhanced stacked card zoom animation reliability through CSS compositor transitions with `transition: transform 90ms ease-out` and `will-change: transform` properties, making animations immune to main-thread stalls during card promotion and ensuring smooth scaling even when the main thread becomes busy.
- **Updated**: Sophisticated image warming mechanism using warmedUrlsRef prevents duplicate network requests and ensures smooth card promotion by preloading both foreground and depth images for upcoming cards.

## Troubleshooting Guide
Common issues and resolutions:
- Gestures not triggering: Verify pointer/touch event listeners are attached and preventDefault is called appropriately.
- Animations jittery: Ensure transforms are used and avoid heavy computations during drag frames.
- Clipboard errors: Check browser permissions and fallback messaging for unsupported environments.
- Accessibility problems: Confirm aria attributes and keyboard navigation paths are present and functional.
- State desynchronization: Validate that callbacks update parent state correctly and do not cause stale closures.
- **Enhanced**: Loading animation issues: Ensure LoadingCards container has proper dimensions and check for CSS conflicts affecting card positioning.
- **Enhanced**: Responsive loading problems: Verify that ResizeObserver is working correctly and container widths are properly calculated.
- **Enhanced**: Interactive loading issues: Check that grabOnly mode is properly configured and onGrabChange callbacks are functioning.
- **Enhanced**: Animation phase issues: Verify that rolling phases (out/hold/in) are transitioning correctly and z-order swaps are happening at the right time.
- **Updated**: Border-radius rendering issues: If experiencing visual artifacts with card borders, ensure the innerContent wrapper structure is properly applied and check for CSS conflicts affecting overflow handling.
- **Updated**: Corner rendering problems: For LoadingCards corner issues, verify that transform-based scaling is being used instead of width-based sizing and check for any conflicting CSS rules.
- **Updated**: Background color inconsistencies: Ensure the restored white background implementation is properly applied and check for theme-related CSS overrides.
- **New**: 3D hover tilt not working: Verify that depthSrc is provided, card is not disabled, and innerContent ref is properly attached.
- **New**: Tilt animation stuttering: Check for excessive DOM queries in pointer move handlers and ensure requestAnimationFrame cleanup on unmount.
- **New**: Auto-orbit not functioning: Verify that tiltEnabled flag is true and orbit parameters are properly configured in motion params.
- **New**: Perspective transforms not visible: Ensure CSS perspective is set on card container and innerContent has will-change: transform for GPU acceleration.
- **New**: WebGL foil not displaying: Verify that foil prop is set to a valid FoilId value, card has depthSrc, and WebGL context is available.
- **New**: Parallax canvas errors: Check for WebGL availability, texture loading failures, and proper error handling with fallback to flat images.
- **New**: Foil texture loading issues: Verify that foil textures are accessible and properly cached. Check network requests for /foil/img/ resources.
- **New**: Shader compilation errors: Check browser console for WebGL shader compilation errors and verify GLSL syntax compatibility.
- **New**: Memory leaks: Ensure proper disposal of WebGL resources and scene handoff when components unmount.
- **New**: Performance issues with foil: Monitor WebGL context creation and texture upload performance. Consider disabling foil for low-end devices.
- **Enhanced**: Entry ramp animation issues: Verify that easeInOutCubic easing is properly imported and entryRamp parameter is configured correctly in motion params.
- **Enhanced**: Drag scale tracking problems: Check that dragScale prop is properly passed to SwipeCard and that pointer events are calculating deltas correctly.
- **Enhanced**: Responsive drag feedback issues: Verify that getDragFeedbackIntensity function is adapting to different screen sizes and device types.
- **Enhanced**: Subject shadow rendering problems: Ensure showSubjectShadow prop is enabled for cutout-style cards and depth maps are properly loaded.
- **Updated**: Stacked card zoom animation issues: Verify that CSS custom property `--stacked-card-scale` is being set correctly and that the `transition: transform 90ms ease-out` and `will-change: transform` properties are not being overridden by conflicting styles.
- **Updated**: Card promotion glitches: Check that the stacked card scaling animation is running smoothly during card promotion and that main-thread stalls are not interrupting the animation flow.
- **Updated**: Compositor transition conflicts: Ensure that no JavaScript-based animations are interfering with the CSS compositor transitions for stacked card scaling.
- **Updated**: Image warming issues: Verify that warmedUrlsRef is properly clearing when activeList changes and that image preloading is working for both imageSrc and depthSrc URLs.
- **Updated**: Duplicate network requests: Check that the Set-based URL tracking in warmedUrlsRef is preventing duplicate image loads during card warmup phase.

**Section sources**
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [parallaxCore.ts](file://src/components/parallax/parallaxCore.ts)
- [easing.ts](file://src/lib/easing.ts)
- [Deck.module.css:24-37](file://src/components/Deck.module.css#L24-L37)

## Conclusion
The interactive components form a cohesive system for engaging users through swipeable cards and accessible utilities. By leveraging gesture-driven animations, clear state management, robust accessibility practices, and significantly enhanced loading experiences with interactive capabilities, developers can deliver responsive and inclusive experiences. The enhanced LoadingCards component provides sophisticated animated feedback with grab/swipe/stamp interactions that matches the application's visual language while maintaining excellent performance. The wrapper slot approach ensures that individual card interactions remain smooth while the overall loading animation continues seamlessly. 

**Updated**: The recent addition of comprehensive 3D hover tilt functionality to the SwipeCard component represents a significant enhancement to the user experience. This production-ready feature includes sophisticated pointer tracking with window-level event listeners, smooth requestAnimationFrame-based animation loops, idle auto-orbit mechanisms that synchronize with parallax canvas behavior, and proper CSS perspective transforms for authentic 3D card interaction. The tilt system activates only for interactive parallax cards with depth maps, ensuring optimal performance while delivering immersive visual feedback. The exponential decay interpolation provides natural-feeling motion transitions, while ambient sway adds organic breathing motion that enhances the overall card presence.

**Updated**: The most significant architectural improvement is the complete redesign of the foil system from CSS-based DOM overlays to WebGL shader-based rendering integrated directly into the parallax pipeline. The new single 'foil' prop accepting FoilId type eliminates the complexity of managing multiple holo-related props and separate DOM overlay components. The WebGL shader approach provides superior performance through GPU acceleration, eliminates DOM manipulation overhead, and maintains perfect synchronization with card tilt and parallax depth shifts. The shader-based system supports all previously available foil types (regular holo, reverse holo, cosmos holo, secret rare, V full art) while offering better visual quality and more efficient resource management through shared texture caching.

**Enhanced**: The latest improvements bring even greater refinement to the card interaction experience. The smoother entry ramp mechanism using easeInOutCubic easing provides more natural animation transitions that feel organic and responsive to user interactions. The improved grab-and-drag mechanics with better scale handling ensure accurate cursor tracking across different screen sizes and zoom levels, making the cards feel more intuitive and predictable. The refined drag intensity calculations provide responsive feedback that adapts intelligently to different device types and screen resolutions, ensuring consistent user experience across all platforms. The enhanced subject shadow handling for cutout-style cards improves visual depth perception and makes the cards appear more three-dimensional and lifelike.

**Updated**: The most recent enhancement focuses on improving stacked card zoom animation reliability through CSS compositor transitions. By implementing `transition: transform 90ms ease-out` and `will-change: transform` properties on the stacked card, the scaling animations are now immune to main-thread stalls that occur during card promotion and scene building. This ensures that the stacked card behind the active card maintains smooth scaling transitions even when the main thread becomes busy, preventing visual glitches and providing a more polished user experience during card transitions.

**Updated**: The sophisticated image warming mechanism using warmedUrlsRef represents another significant performance improvement. This system tracks URLs in a Set to prevent duplicate network requests while preloading both foreground and depth images for upcoming cards. This ensures that when cards are promoted from preload to active state, they render immediately with their graded artwork and parallax effects, eliminating the flash of flat underlay that previously occurred during scene builds.

These improvements bring the production experience in line with development previews, offering users a more engaging and responsive card interaction model that feels alive and responsive to their presence. The implementation maintains backward compatibility while providing a foundation for future enhancements to the card interaction model. Follow the usage patterns and performance recommendations outlined here to integrate these enhanced components effectively into parent applications.