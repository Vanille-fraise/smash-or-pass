# Hero Section Animations

<cite>
**Referenced Files in This Document**
- [page.tsx](file://src/app/[lang]/home/page.tsx)
- [HomeHero.module.css](file://src/app/[lang]/home/HomeHero.module.css)
- [DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [globals.css](file://src/app/globals.css)
- [easing.ts](file://src/lib/easing.ts)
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
This document explains the hero section animations on the home page, focusing on three coordinated effects:
- A sweeping gradient glint across the title text.
- A continuous purple arc that traces the search input’s rounded border using SVG stroke-dash animation.
- A drifting mesh-gradient background layer behind the hero content.

These animations are additive and designed to be visually rich while remaining accessible and performant. They respect reduced-motion preferences and avoid layout thrashing by relying on CSS transforms and GPU-friendly properties.

## Project Structure
The hero section lives under the localized home route and composes a few focused components and styles:
- The page component renders the hero UI and injects the animated background.
- Module-scoped CSS defines the title sweep and the input ring sweep.
- A reusable dynamic background component drives the ambient mesh drift.
- Global CSS provides the shared mesh-drift keyframes used by the background.

```mermaid
graph TB
Home["Home Page<br/>src/app/[lang]/home/page.tsx"] --> TitleGlint["Title Gradient Sweep<br/>HomeHero.module.css"]
Home --> SearchRing["Search Input Ring Sweep<br/>HomeHero.module.css"]
Home --> DynamicBg["Dynamic Background<br/>src/components/DynamicBackground.tsx"]
DynamicBg --> MeshDrift["Mesh Drift Keyframes<br/>src/app/globals.css"]
Home --> Easing["Easing Curves (reference)<br/>src/lib/easing.ts"]
```

**Diagram sources**
- [page.tsx:158-198](file://src/app/[lang]/home/page.tsx#L158-L198)
- [HomeHero.module.css:24-94](file://src/app/[lang]/home/HomeHero.module.css#L24-L94)
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:46-70](file://src/app/globals.css#L46-L70)
- [easing.ts:1-14](file://src/lib/easing.ts#L1-L14)

**Section sources**
- [page.tsx:158-198](file://src/app/[lang]/home/page.tsx#L158-L198)
- [HomeHero.module.css:1-102](file://src/app/[lang]/home/HomeHero.module.css#L1-L102)
- [DynamicBackground.tsx:1-122](file://src/components/DynamicBackground.tsx#L1-L122)
- [globals.css:46-70](file://src/app/globals.css#L46-L70)
- [easing.ts:1-14](file://src/lib/easing.ts#L1-L14)

## Core Components
- Home Page Hero: Renders the title, subtitle, search input with an SVG border-sweep overlay, and the animated background. It also manages scroll-depth analytics and search debouncing.
- Title Gradient Sweep: Uses layered gradients and a background-position animation to create a glint that travels across the title text.
- Search Input Ring Sweep: Draws an SVG path matching the input’s pill shape and animates its stroke-dasharray/dashoffset to produce a continuous arc that fills and drains around the perimeter.
- Dynamic Background: Generates multiple radial gradients and applies a slow drift animation; playback rate is adjustable via a velocity prop.
- Mesh Drift Keyframes: Global keyframes defining the slow translation loop for the background mesh.

**Section sources**
- [page.tsx:158-198](file://src/app/[lang]/home/page.tsx#L158-L198)
- [HomeHero.module.css:24-94](file://src/app/[lang]/home/HomeHero.module.css#L24-L94)
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:46-70](file://src/app/globals.css#L46-L70)

## Architecture Overview
The hero animations are orchestrated at the page level and delegated to CSS-driven effects. JavaScript is used only to:
- Build and update the SVG path to match the input’s dimensions.
- Inject the background component with colors and motion speed.
- Track user interactions and scroll depth for analytics.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "Home Page"
participant CSS as "Module CSS"
participant BG as "DynamicBackground"
participant GlobalCSS as "Global CSS"
User->>Page : Opens home page
Page->>CSS : Apply title gradient sweep
Page->>CSS : Attach SVG ring path to input
Page->>BG : Render with colors and velocity
BG->>GlobalCSS : Use mesh-drift animation
Note over CSS,BG : All animations are CSS-driven and GPU-friendly
```

**Diagram sources**
- [page.tsx:158-198](file://src/app/[lang]/home/page.tsx#L158-L198)
- [HomeHero.module.css:24-94](file://src/app/[lang]/home/HomeHero.module.css#L24-L94)
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:46-70](file://src/app/globals.css#L46-L70)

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
- [HomeHero.module.css:24-47](file://src/app/[lang]/home/HomeHero.module.css#L24-L47)

**Section sources**
- [HomeHero.module.css:24-47](file://src/app/[lang]/home/HomeHero.module.css#L24-L47)

### Search Input Ring Sweep
- Purpose: Draw a continuous purple arc that grows around the pill-shaped input, then drains back to nothing without reversing.
- Technique:
  - An SVG path is computed to match the input’s bounding box and rounded corners.
  - The path uses pathLength=1 so dash units map directly to the perimeter.
  - A custom property --ring-u ramps from 0 to 2 over one cycle.
  - stroke-dasharray and stroke-dashoffset derive head/tail lengths from --ring-u, ensuring uniform speed along the entire perimeter.
- Timing: Shares the same easing and duration as the title sweep for visual cohesion.
- Accessibility: Disabled when prefers-reduced-motion is active.

```mermaid
flowchart TD
Init(["Mount Input"]) --> Measure["Measure wrapper size"]
Measure --> BuildPath["Build SVG pill path<br/>M/H/A commands"]
BuildPath --> Observe["ResizeObserver keeps path synced"]
Observe --> Animate["Animate --ring-u 0→2"]
Animate --> Derive["Derive dasharray/dashoffset<br/>from --ring-u"]
Derive --> Visual["Purple arc fills then drains"]
Visual --> End(["Loop repeats"])
```

**Diagram sources**
- [page.tsx:48-66](file://src/app/[lang]/home/page.tsx#L48-L66)
- [HomeHero.module.css:49-94](file://src/app/[lang]/home/HomeHero.module.css#L49-L94)

**Section sources**
- [page.tsx:48-66](file://src/app/[lang]/home/page.tsx#L48-L66)
- [HomeHero.module.css:49-94](file://src/app/[lang]/home/HomeHero.module.css#L49-L94)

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
- [globals.css:46-70](file://src/app/globals.css#L46-L70)

**Section sources**
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:46-70](file://src/app/globals.css#L46-L70)

### Animation Timing and Easing
- The module CSS uses a cubic-bezier curve for both the title sweep and the ring sweep to ensure consistent feel.
- The project exposes shared easing functions for other parts of the app; the hero animations reference the same conceptual curve family.

**Section sources**
- [HomeHero.module.css:1-13](file://src/app/[lang]/home/HomeHero.module.css#L1-L13)
- [easing.ts:1-14](file://src/lib/easing.ts#L1-L14)

## Dependency Analysis
- The home page imports the DynamicBackground component and module CSS for hero styling.
- The ring sweep depends on a ResizeObserver to keep the SVG path synchronized with the input’s dimensions.
- The mesh drift relies on global keyframes defined in the application’s global stylesheet.
- No runtime JS is required for the animations themselves; all motion is driven by CSS.

```mermaid
graph LR
Page["Home Page"] --> Styles["HomeHero.module.css"]
Page --> DnB["DynamicBackground.tsx"]
DnB --> GCSS["globals.css"]
Styles --> Reduced["prefers-reduced-motion"]
```

**Diagram sources**
- [page.tsx:158-198](file://src/app/[lang]/home/page.tsx#L158-L198)
- [HomeHero.module.css:96-101](file://src/app/[lang]/home/HomeHero.module.css#L96-L101)
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:46-70](file://src/app/globals.css#L46-L70)

**Section sources**
- [page.tsx:158-198](file://src/app/[lang]/home/page.tsx#L158-L198)
- [HomeHero.module.css:96-101](file://src/app/[lang]/home/HomeHero.module.css#L96-L101)
- [DynamicBackground.tsx:28-71](file://src/components/DynamicBackground.tsx#L28-L71)
- [globals.css:46-70](file://src/app/globals.css#L46-L70)

## Performance Considerations
- Prefer CSS animations and transforms to avoid layout thrashing.
- Use requestAnimationFrame for any JS-driven measurements (e.g., scroll tracking), but not for rendering animations.
- Keep SVG overlays lightweight; compute paths only when needed and use ResizeObserver to minimize reflows.
- Respect prefers-reduced-motion to disable animations for users who prefer reduced motion.
- Avoid heavy filters on large elements; the background blur is applied to a dedicated layer and kept subtle.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Glint not visible: Ensure the title element has the gradient class applied and that no parent overrides background-image.
- Ring sweep misaligned: Verify the SVG path is being recalculated on resize and that the wrapper ref is attached to the correct container.
- Arc speed inconsistent: Confirm the pathLength attribute is set and that the dash calculations derive from the shared --ring-u variable.
- Background not moving: Check that the animate-mesh-drift class is present and that global keyframes are loaded.
- Animations blocked: If prefers-reduced-motion is enabled, animations will be disabled intentionally.

**Section sources**
- [HomeHero.module.css:49-94](file://src/app/[lang]/home/HomeHero.module.css#L49-L94)
- [globals.css:46-70](file://src/app/globals.css#L46-L70)

## Conclusion
The hero section combines three complementary animations—title glint, input ring sweep, and mesh drift—to deliver a polished, immersive experience. The implementation favors declarative CSS animations for performance and accessibility, with minimal JavaScript limited to DOM measurement and configuration. The design is modular, allowing each effect to be tuned independently while maintaining a cohesive timing language.

[No sources needed since this section summarizes without analyzing specific files]