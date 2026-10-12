# Hero Section Animations

<cite>
**Referenced Files in This Document**
- [page.tsx](file://src/app/[lang]/home/page.tsx)
- [HomeHero.module.css](file://src/app/[lang]/home/HomeHero.module.css)
- [DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [globals.css](file://src/app/globals.css)
- [easing.ts](file://src/lib/easing.ts)
</cite>

## Update Summary
**Changes Made**
- Updated Search Input Ring Sweep section to document the performance optimization replacing complex math-function opacity calculations with plain numeric keyframes
- Enhanced Technical Implementation details to reflect the simplified opacity system for better browser compatibility and rendering performance
- Added detailed explanation of the optimized overlay visibility system using direct numeric opacity values instead of CSS math operations
- Updated performance considerations to address the improved rendering performance through simplified opacity calculations
- Revised animation timing documentation to include the enhanced opacity handling with direct numeric keyframe values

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
This document explains the hero section animations on the home page, focusing on three coordinated effects:
- A sweeping gradient glint across the title text.
- An enhanced animated border sweep using a refined SVG stroke system with optimized overlay visibility management for better performance.
- A drifting mesh-gradient background layer behind the hero content.

These animations are additive and designed to be visually rich while remaining accessible and performant. They respect reduced-motion preferences and avoid layout thrashing by relying on CSS transforms and GPU-friendly properties. The search interface now features sophisticated multi-layered SVG animations with complex keyframe timing, shared 6-second ramps using cubic-bezier easing, and an optimized overlay visibility system that eliminates dot artifacts from SVG round caps during idle states through efficient numeric opacity keyframes.

## Project Structure
The hero section lives under the localized home route and composes a few focused components and styles:
- The page component renders the hero UI and injects the animated background.
- Module-scoped CSS defines the title sweep and the enhanced input ring sweep with optimized overlay visibility management.
- A reusable dynamic background component drives the ambient mesh drift.
- Global CSS provides the shared mesh-drift keyframes used by the background.

```mermaid
graph TB
Home["Home Page<br/>src/app/[lang]/home/page.tsx"] --> TitleGlint["Title Gradient Sweep<br/>HomeHero.module.css"]
Home --> SearchRing["Enhanced Search Input Ring Sweep<br/>HomeHero.module.css"]
Home --> DynamicBg["Dynamic Background<br/>src/components/DynamicBackground.tsx"]
DynamicBg --> MeshDrift["Mesh Drift Keyframes<br/>src/app/globals.css"]
Home --> Easing["Easing Curves (reference)<br/>src/lib/easing.ts"]
SearchRing --> OptimizedOpacity["Optimized Opacity System<br/>Plain Numeric Keyframes"]
OptimizedOpacity --> PerformanceGain["Performance Optimization<br/>Simplified Rendering"]
```

**Diagram sources**
- [page.tsx:25-27](file://src/app/[lang]/home/page.tsx#L25-L27)
- [page.tsx:228-240](file://src/app/[lang]/home/page.tsx#L228-L240)
- [HomeHero.module.css:72-96](file://src/app/[lang]/home/HomeHero.module.css#L72-L96)
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:49-74](file://src/app/globals.css#L49-L74)
- [easing.ts:1-14](file://src/lib/easing.ts#L1-L14)

**Section sources**
- [page.tsx:25-27](file://src/app/[lang]/home/page.tsx#L25-L27)
- [page.tsx:228-240](file://src/app/[lang]/home/page.tsx#L228-L240)
- [HomeHero.module.css:72-96](file://src/app/[lang]/home/HomeHero.module.css#L72-L96)
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:49-74](file://src/app/globals.css#L49-L74)
- [easing.ts:1-14](file://src/lib/easing.ts#L1-L14)

## Core Components
- Home Page Hero: Renders the title, subtitle, search input with an enhanced SVG border-sweep overlay featuring optimized overlay visibility management, and the animated background. It also manages scroll-depth analytics and search debouncing.
- Title Gradient Sweep: Uses layered gradients and a background-position animation to create a glint that travels across the title text.
- Enhanced Search Input Ring Sweep: Draws a sophisticated purple arc around the pill-shaped input using an SVG stroke system with optimized overlay visibility control that eliminates dot artifacts from SVG round caps during idle states through efficient numeric opacity keyframes.
- Dynamic Background: Generates multiple radial gradients and applies a slow drift animation; playback rate is adjustable via a velocity prop.
- Mesh Drift Keyframes: Global keyframes defining the slow translation loop for the background mesh.

**Section sources**
- [page.tsx:25-27](file://src/app/[lang]/home/page.tsx#L25-L27)
- [page.tsx:228-240](file://src/app/[lang]/home/page.tsx#L228-L240)
- [HomeHero.module.css:72-96](file://src/app/[lang]/home/HomeHero.module.css#L72-L96)
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:49-74](file://src/app/globals.css#L49-L74)

## Architecture Overview
The hero animations are orchestrated at the page level and delegated to CSS-driven effects. JavaScript is used only to:
- Build and update the SVG path to match the input's dimensions.
- Generate the optimized overlay visibility system for artifact elimination.
- Inject the background component with colors and motion speed.
- Track user interactions and scroll depth for analytics.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "Home Page"
participant CSS as "Module CSS"
participant BG as "DynamicBackground"
participant GlobalCSS as "Global CSS"
participant OptimizedOpacity as "Optimized Opacity System"
participant PerformanceEngine as "Rendering Engine"
User->>Page : Opens home page
Page->>OptimizedOpacity : Initialize numeric opacity keyframes
Page->>PerformanceEngine : Configure simplified rendering pipeline
Page->>CSS : Apply title gradient sweep
Page->>CSS : Attach optimized ring path to input
Page->>BG : Render with colors and velocity
BG->>GlobalCSS : Use mesh-drift animation
Note over CSS,BG : All animations are CSS-driven and GPU-friendly
Note over OptimizedOpacity,PerformanceEngine : Plain numeric opacity eliminates math calculations for better performance
```

**Diagram sources**
- [page.tsx:25-27](file://src/app/[lang]/home/page.tsx#L25-L27)
- [page.tsx:228-240](file://src/app/[lang]/home/page.tsx#L228-L240)
- [HomeHero.module.css:72-96](file://src/app/[lang]/home/HomeHero.module.css#L72-L96)
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:49-74](file://src/app/globals.css#L49-L74)

## Detailed Component Analysis

### Title Gradient Sweep
- Purpose: Create a subtle glint that sweeps across the title text once per cycle.
- Technique: Two stacked linear gradients; the top layer contains a white band that moves from off-left to off-right via background-position animation.
- Timing: Uses a cubic ease curve for smooth acceleration/deceleration.
- Accessibility: Disabled when prefers-reduced-motion is active.

```mermaid
flowchart TD
Start(["Render Title"]) --> Layering["Layer two gradients:<br/>glint + base"]
Layering --> Animate["Animate background-position<br/>from off-left to off-right"]
Animate --> Loop{"Cycle repeats?"}
Loop --> |Yes| Animate
Loop --> |No| End(["Idle until next cycle"])
```

**Diagram sources**
- [HomeHero.module.css:25-48](file://src/app/[lang]/home/HomeHero.module.css#L25-L48)

**Section sources**
- [HomeHero.module.css:25-48](file://src/app/[lang]/home/HomeHero.module.css#L25-L48)

### Enhanced Search Input Ring Sweep with Optimized Opacity
- Purpose: Draw a sophisticated tapered purple arc that grows around the pill-shaped input using an SVG stroke system with optimized overlay visibility management, then drains back to nothing without reversing, creating enhanced visual polish through efficient artifact elimination.
- Advanced Technique:
  - **Optimized Opacity System**: Implements efficient numeric opacity keyframes using `opacity: 0` and `opacity: 1` values instead of complex CSS math operations, eliminating computational overhead for better browser compatibility.
  - **SVG Round Cap Artifact Elimination**: The numeric opacity values specifically target the problematic moments when both idle holds (u=0 at rest, u=2 at the end of the drain) have zero visible dash, preventing dot artifacts from SVG round caps.
  - **Direct Keyframe Control**: Uses explicit opacity values in keyframes (`opacity: 0` for idle states, `opacity: 1` for active states) rather than calculated expressions, ensuring consistent rendering across all browsers.
  - **Smart Idle State Detection**: Automatically detects when the arc is completely drained or not yet started, hiding the overlay through direct opacity values to maintain clean visual presentation.
  - **Path Synchronization**: Maintains a single measured pill path that the SVG references, updated via ResizeObserver for responsive behavior.
  - **Complex Keyframe Animations**: Shared 6-second ramp using cubic-bezier easing where the arc grows from a point until the ring is full, then drains back to nothing.
- Timing: Shares the same easing and duration as the title sweep for visual cohesion, using cubic-bezier(0.65, 0, 0.35, 1).
- Accessibility: Disabled when prefers-reduced-motion is active.

```mermaid
flowchart TD
Init(["Mount Input"]) --> Measure["Measure wrapper size"]
Measure --> BuildPath["Build SVG pill path<br/>M/H/A commands"]
BuildPath --> Observe["ResizeObserver keeps path synced"]
Observe --> SetOpacity["Set numeric opacity<br/>0 for idle, 1 for active"]
SetOpacity --> DetectIdle["Detect idle states<br/>(u=0 or u=2)"]
DetectIdle --> HideOverlay["Hide overlay during<br/>zero-length dash states"]
HideOverlay --> ApplyKeyframes["Apply complex keyframe animations<br/>Shared 6-second ramp with cubic-bezier easing"]
ApplyKeyframes --> Animate["Animate --ring-u 0→2"]
Animate --> Derive["Derive complex dash calculations<br/>from --ring-u"]
Derive --> Visual["Tapered purple arc fills then drains<br/>with smooth transitions and no artifacts"]
Visual --> End(["Loop repeats"])
```

**Diagram sources**
- [page.tsx:25-27](file://src/app/[lang]/home/page.tsx#L25-L27)
- [page.tsx:228-240](file://src/app/[lang]/home/page.tsx#L228-L240)
- [HomeHero.module.css:72-96](file://src/app/[lang]/home/HomeHero.module.css#L72-L96)

**Section sources**
- [page.tsx:25-27](file://src/app/[lang]/home/page.tsx#L25-L27)
- [page.tsx:228-240](file://src/app/[lang]/home/page.tsx#L228-L240)
- [HomeHero.module.css:72-96](file://src/app/[lang]/home/HomeHero.module.css#L72-L96)

### Dynamic Background Mesh Drift
- Purpose: Provide a soft, ambient moving backdrop behind the hero content.
- Technique:
  - Multiple radial gradients are composed into a single background image.
  - A container element is animated with a global mesh-drift keyframe.
  - Playback rate can be adjusted via a velocity prop to make the drift faster or slower.
- Performance: Uses transform-based animation and blur filters; pointer-events disabled to avoid interaction overhead.

```mermaid
flowchart TD
Props["Receive colors and velocity"] --> Normalize["Normalize color array"]
Normalize --> Compose["Compose radial gradients"]
Compose --> Render["Render fixed container with animated class"]
Render --> Animate["Apply mesh-drift keyframes"]
Animate --> Rate["Adjust playbackRate based on velocity"]
Rate --> Idle["Idle loop continues"]
```

**Diagram sources**
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:49-74](file://src/app/globals.css#L49-L74)

**Section sources**
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:49-74](file://src/app/globals.css#L49-L74)

### Animation Timing and Easing
- The module CSS uses a cubic-bezier curve for both the title sweep and the ring sweep to ensure consistent feel.
- The project exposes shared easing functions for other parts of the app; the hero animations reference the same conceptual curve family.
- Enhanced animations now feature a shared 6-second ramp with cubic-bezier(0.65, 0, 0.35, 1) easing for smooth, natural motion.
- The optimized opacity system maintains consistent timing with the main animation phases, ensuring smooth transitions between visible and hidden states.

**Section sources**
- [HomeHero.module.css:1-13](file://src/app/[lang]/home/HomeHero.module.css#L1-L13)
- [easing.ts:1-14](file://src/lib/easing.ts#L1-L14)

## Dependency Analysis
- The home page imports the DynamicBackground component and module CSS for hero styling.
- The optimized ring sweep depends on a ResizeObserver to keep the SVG path synchronized with the input's dimensions.
- The mesh drift relies on global keyframes defined in the application's global stylesheet.
- No runtime JS is required for the animations themselves; all motion is driven by CSS.
- The optimized opacity system operates entirely through direct numeric keyframes, eliminating the need for complex CSS calculations.

```mermaid
graph LR
Page["Home Page"] --> Styles["HomeHero.module.css"]
Page --> DnB["DynamicBackground.tsx"]
DnB --> GCSS["globals.css"]
Styles --> Reduced["prefers-reduced-motion"]
Styles --> OptimizedSystem["Optimized Opacity System"]
Styles --> ComplexTiming["Complex Keyframe Timing<br/>Shared 6-Second Ramp"]
OptimizedSystem --> PerformanceBoost["Performance Enhancement<br/>Numeric Keyframes"]
```

**Diagram sources**
- [page.tsx:25-27](file://src/app/[lang]/home/page.tsx#L25-L27)
- [page.tsx:228-240](file://src/app/[lang]/home/page.tsx#L228-L240)
- [HomeHero.module.css:72-96](file://src/app/[lang]/home/HomeHero.module.css#L72-L96)
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:49-74](file://src/app/globals.css#L49-L74)

**Section sources**
- [page.tsx:25-27](file://src/app/[lang]/home/page.tsx#L25-L27)
- [page.tsx:228-240](file://src/app/[lang]/home/page.tsx#L228-L240)
- [HomeHero.module.css:72-96](file://src/app/[lang]/home/HomeHero.module.css#L72-L96)
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:49-74](file://src/app/globals.css#L49-L74)

## Performance Considerations
- Prefer CSS animations and transforms to avoid layout thrashing.
- Use requestAnimationFrame for any JS-driven measurements (e.g., scroll tracking), but not for rendering animations.
- Keep SVG overlays lightweight; compute paths only when needed and use ResizeObserver to minimize reflows.
- The optimized opacity system significantly improves performance by using direct numeric values instead of complex CSS math operations, reducing computational overhead.
- Respect prefers-reduced-motion to disable animations for users who prefer reduced motion.
- Avoid heavy filters on large elements; the background blur is applied to a dedicated layer and kept subtle.
- The numeric opacity approach eliminates CSS math function calculations, providing better browser compatibility and rendering performance.
- The shared 6-second ramp with cubic-bezier easing ensures smooth performance across all animated layers.
- Complex keyframe animations are optimized for GPU acceleration and maintain consistent frame rates.
- The artifact elimination system operates entirely within CSS keyframes, avoiding any additional JavaScript processing overhead.
- Direct numeric opacity values provide more predictable rendering behavior across different browsers and devices.

## Troubleshooting Guide
- Glint not visible: Ensure the title element has the gradient class applied and that no parent overrides background-image.
- Ring sweep misaligned: Verify the SVG path is being recalculated on resize and that the wrapper ref is attached to the correct container.
- Arc speed inconsistent: Confirm the pathLength attribute is set and that the dash calculations derive from the shared --ring-u variable.
- Overlay not hiding during idle states: Check that the numeric opacity values (`opacity: 0` and `opacity: 1`) are properly applied in the keyframes and that the CSS custom property --ring-u is animating correctly.
- Dot artifacts still visible: Verify that the optimized opacity system is working by checking if the opacity transitions smoothly between 0 and 1 values during idle states.
- Background not moving: Check that the animate-mesh-drift class is present and that global keyframes are loaded.
- Animations blocked: If prefers-reduced-motion is enabled, animations will be disabled intentionally.
- Keyframe timing issues: Ensure the shared 6-second ramp is properly configured with cubic-bezier easing for smooth transitions.
- Complex animation stalling: Verify that the arc growth and drain phases are correctly sequenced within the keyframe timeline.
- Performance issues: Check that the numeric opacity keyframes are being used instead of complex CSS math operations for optimal rendering performance.

**Section sources**
- [HomeHero.module.css:72-96](file://src/app/[lang]/home/HomeHero.module.css#L72-L96)
- [globals.css:49-74](file://src/app/globals.css#L49-L74)

## Conclusion
The hero section combines three complementary animations—title glint, enhanced input ring sweep with optimized overlay visibility management, and mesh drift—to deliver a polished, immersive experience. The enhanced search input border sweep now features a sophisticated optimized opacity system that intelligently manages SVG round cap artifacts through efficient numeric keyframes and direct opacity values. This system automatically hides the overlay during idle states when the dash length is zero, eliminating visual artifacts while maintaining smooth transitions and significantly improving rendering performance. The implementation favors declarative CSS animations for performance and accessibility, with minimal JavaScript limited to DOM measurement and configuration. The design is modular, allowing each effect to be tuned independently while maintaining a cohesive timing language with shared 6-second ramps and cubic-bezier easing. The optimized animation system ensures smooth, GPU-accelerated performance while providing rich visual feedback to users with enhanced performance characteristics and artifact elimination.