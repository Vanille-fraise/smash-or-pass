# Entrance Animation System

<cite>
**Referenced Files in This Document**
- [entranceAnimation.ts](file://src/lib/entranceAnimation.ts)
- [globals.css](file://src/app/globals.css)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [home/page.tsx](file://src/app/[lang]/home/page.tsx)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [smashed/page.tsx](file://src/app/[lang]/smashed/page.tsx)
- [edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
- [ListEditorPanel.tsx](file://src/components/editor/ListEditorPanel.tsx)
- [StepsSidebar.tsx](file://src/components/list-creation/StepsSidebar.tsx)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive documentation for the new `useEntranceOnce` hook with session-based gating functionality
- Updated architecture overview to include the new session management layer
- Enhanced component usage examples to demonstrate the new hook integration
- Added troubleshooting guidance for session-based animation behavior
- Updated performance considerations to reflect the new in-memory registry system

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Session-Based Animation Gating](#session-based-animation-gating)
7. [Dependency Analysis](#dependency-analysis)
8. [Performance Considerations](#performance-considerations)
9. [Troubleshooting Guide](#troubleshooting-guide)
10. [Conclusion](#conclusion)

## Introduction
This document explains the Entrance Animation System used across the application to provide a consistent, staggered fade-up entrance for lists and grids. The system centralizes timing constants and provides helpers that compute per-item animation delays so cascading animations remain uniform and predictable. It now includes session-based gating to prevent repetitive animations during component re-renders and navigation.

## Project Structure
The entrance animation system is implemented as a small library module with CSS keyframes, utility functions, and session management, consumed by multiple UI components and pages:

- Library module defines shared timing constants, helper functions, and session-based gating logic.
- Global CSS defines the keyframes and base animation class.
- Components and pages apply the animation class and pass index-based styles to achieve staggered entry.
- Session registry tracks which elements have already played their entrance animation during the current browser session.

```mermaid
graph TB
A["Library<br/>src/lib/entranceAnimation.ts"] --> B["Global Styles<br/>src/app/globals.css"]
C["SidebarItem.tsx"] --> A
D["PlayListLink.tsx"] --> B
E["Home Page<br/>src/app/[lang]/home/page.tsx"] --> A
F["DeckRecap.tsx"] --> A
G["Smashed Page<br/>src/app/[lang]/smashed/page.tsx"] --> A
H["Edit Page<br/>src/app/[lang]/edit/page.tsx"] --> A
I["ListEditorPanel.tsx"] --> A
J["StepsSidebar.tsx"] --> A
E --> D
F --> D
```

**Diagram sources**
- [entranceAnimation.ts:1-42](file://src/lib/entranceAnimation.ts#L1-L42)
- [globals.css:76-98](file://src/app/globals.css#L76-L98)
- [SidebarItem.tsx:8-31](file://src/components/layout/SidebarItem.tsx#L8-L31)
- [PlayListLink.tsx:12-22](file://src/components/PlayListLink.tsx#L12-L22)
- [home/page.tsx:275-285](file://src/app/[lang]/home/page.tsx#L275-L285)
- [DeckRecap.tsx:305-315](file://src/components/DeckRecap.tsx#L305-L315)
- [smashed/page.tsx:330-340](file://src/app/[lang]/smashed/page.tsx#L330-L340)
- [edit/page.tsx:33](file://src/app/[lang]/edit/page.tsx#L33)
- [ListEditorPanel.tsx:272](file://src/components/editor/ListEditorPanel.tsx#L272)
- [StepsSidebar.tsx:83](file://src/components/list-creation/StepsSidebar.tsx#L83)

**Section sources**
- [entranceAnimation.ts:1-42](file://src/lib/entranceAnimation.ts#L1-L42)
- [globals.css:76-98](file://src/app/globals.css#L76-L98)

## Core Components
- Shared timing constants and helper:
  - Exports two constants controlling cascade step and cap.
  - Provides a function that returns inline styles with an animation-delay based on item index.
- Session-based gating hook:
  - Tracks which elements have already played their entrance animation during the current browser session.
  - Uses an in-memory registry keyed by unique identifiers to prevent repetitive animations.
- Global CSS:
  - Defines the fade-up keyframes and the .animate-fade-up class.
  - Respects reduced motion preferences.

Key responsibilities:
- Centralize timing so all consumers use identical cadence.
- Cap long lists/grids to prevent excessive total delay.
- Provide a simple API for components to apply staggered entrance.
- Prevent repetitive animations through session-based gating.

**Updated** The system now includes the `useEntranceOnce` hook that provides session-based gating for fade-up animations, preventing repetitive animations when components are re-rendered or navigated between lists.

**Section sources**
- [entranceAnimation.ts:1-42](file://src/lib/entranceAnimation.ts#L1-L42)
- [globals.css:76-98](file://src/app/globals.css#L76-L98)

## Architecture Overview
The system follows a clear separation of concerns with an additional session management layer:
- Session management layer (in-memory registry): tracks which elements have animated during the current browser session.
- Library layer (entranceAnimation.ts): pure logic for computing animation delays and session gating.
- Presentation layer (CSS): animation definition and accessibility handling.
- Consumer layers (components/pages): render items with the animation class and computed inline style.

```mermaid
sequenceDiagram
participant Comp as "Consumer Component"
participant Hook as "useEntranceOnce"
participant Registry as "Session Registry"
participant Lib as "entranceAnimation.ts"
participant CSS as "globals.css"
participant DOM as "DOM Element"
Comp->>Hook : useEntranceOnce(key)
Hook->>Registry : hasAnimated(key)?
Registry-->>Hook : boolean
Hook->>Lib : fadeUpStaggerStyle(index)
Lib-->>Hook : { animationDelay }
Hook-->>Comp : animate boolean
Comp->>DOM : className="... animate-fade-up"<br/>style={animationDelay}
DOM->>CSS : @keyframes fade-up + .animate-fade-up
CSS-->>DOM : Animate opacity and translateY with delay
```

**Diagram sources**
- [entranceAnimation.ts:16-42](file://src/lib/entranceAnimation.ts#L16-L42)
- [globals.css:78-92](file://src/app/globals.css#L78-L92)

## Detailed Component Analysis

### Library Module: entranceAnimation.ts
Responsibilities:
- Define shared constants for stagger step and maximum staggered items.
- Compute per-item animation delay while clamping to a safe range.
- Manage session-based animation gating through an in-memory registry.

Behavioral notes:
- The delay saturates after a fixed number of items to keep large grids responsive.
- The helper returns a React CSSProperties object suitable for inline styles.
- The session registry persists across component re-renders but resets on page reload.
- Keys are used to uniquely identify animated collections (e.g., "smashed-sidebar", "recap:" + reviewId).

```mermaid
flowchart TD
Start(["fadeUpStaggerStyle(index)"]) --> ClampIndex["Clamp index to [0..maxItems]"]
ClampIndex --> ComputeDelay["Compute delay = slot * 25ms"]
ComputeDelay --> ReturnStyle["Return { animationDelay }"]
ReturnStyle --> End(["Done"])
Start2(["useEntranceOnce(key)"]) --> CheckRegistry["Check if key already animated"]
CheckRegistry --> StateUpdate["Update state based on registry"]
StateUpdate --> MarkAnimated["Mark key as animated after commit"]
MarkAnimated --> ReturnAnimate["Return animate boolean"]
```

**Diagram sources**
- [entranceAnimation.ts:9-14](file://src/lib/entranceAnimation.ts#L9-L14)
- [entranceAnimation.ts:35-42](file://src/lib/entranceAnimation.ts#L35-L42)

**Section sources**
- [entranceAnimation.ts:1-42](file://src/lib/entranceAnimation.ts#L1-L42)

### Session Management Layer
The session management layer provides critical functionality for preventing repetitive animations:

- **In-memory registry**: Uses a Set to store keys of elements that have already animated during the current browser session.
- **SSR compatibility**: Returns null on server side to avoid hydration mismatches.
- **Session isolation**: Each browser session gets its own registry instance.
- **Key-based tracking**: Unique identifiers ensure different collections don't interfere with each other.

**Section sources**
- [entranceAnimation.ts:16-28](file://src/lib/entranceAnimation.ts#L16-L28)

### Global CSS: globals.css
Responsibilities:
- Define the fade-up keyframes (opacity and vertical translation).
- Apply a cubic-bezier easing and duration to .animate-fade-up.
- Disable animation when user prefers reduced motion.

Accessibility:
- Honors prefers-reduced-motion to avoid animations for sensitive users.

**Section sources**
- [globals.css:76-98](file://src/app/globals.css#L76-L98)

### SidebarItem.tsx
Usage pattern:
- Accepts an optional entranceIndex prop.
- When provided, applies the .animate-fade-up class and passes fadeUpStaggerStyle(entranceIndex) as inline style.
- Enables a top-to-bottom cascade for sidebar list entries.

Props and behavior:
- entranceIndex controls stagger position.
- If undefined, no entrance animation is applied.

**Section sources**
- [SidebarItem.tsx:8-31](file://src/components/layout/SidebarItem.tsx#L8-L31)
- [SidebarItem.tsx:78-90](file://src/components/layout/SidebarItem.tsx#L78-L90)

### PlayListLink.tsx
Usage pattern:
- Accepts a style prop forwarded to the underlying Link element.
- Designed to receive fadeUpStaggerStyle(index) from parent grids to participate in the cascade.

Integration:
- Works seamlessly with any grid or list that maps over items and supplies both the animation class and computed style.

**Section sources**
- [PlayListLink.tsx:12-22](file://src/components/PlayListLink.tsx#L12-L22)
- [PlayListLink.tsx:71-75](file://src/components/PlayListLink.tsx#L71-L75)

### Home Page: src/app/[lang]/home/page.tsx
Usage pattern:
- Maps over lists and renders each item with:
  - className including animate-fade-up
  - style set via fadeUpStaggerStyle(index)
- Ensures a smooth, staggered entrance for the home grid.

**Section sources**
- [home/page.tsx:275-285](file://src/app/[lang]/home/page.tsx#L275-L285)

### DeckRecap.tsx
Usage pattern:
- Uses `useEntranceOnce("recap:" + reviewId)` to gate entrance animations per review.
- Renders a grid of cards where each card container uses animate-fade-up and receives fadeUpStaggerStyle(index).
- Creates a cascading reveal effect for recap items that plays only once per review session.

**Updated** Now integrates the session-based gating hook to prevent repetitive animations when navigating between different reviews.

**Section sources**
- [DeckRecap.tsx:59](file://src/components/DeckRecap.tsx#L59)
- [DeckRecap.tsx:320](file://src/components/DeckRecap.tsx#L320)

### Smashed Page: src/app/[lang]/smashed/page.tsx
Usage pattern:
- Uses separate hooks for sidebar (`useEntranceOnce("smashed-sidebar")`) and grid (`useEntranceOnce("smashed-grid:" + selectedId)`).
- Displays selected review items in a responsive grid with session-based gating.
- Each item container applies animate-fade-up and fadeUpStaggerStyle(index) for staggered entrance.

**Updated** Implements dual gating strategy: sidebar animates once per session, while individual review grids animate once per selected review.

**Section sources**
- [smashed/page.tsx:62-63](file://src/app/[lang]/smashed/page.tsx#L62-L63)
- [smashed/page.tsx:338](file://src/app/[lang]/smashed/page.tsx#L338)

### Edit Page: src/app/[lang]/edit/page.tsx
Usage pattern:
- Uses `useEntranceOnce("edit-sidebar")` to gate sidebar entrance animations.
- Applies conditional rendering based on the animate boolean returned by the hook.

**Section sources**
- [edit/page.tsx:33](file://src/app/[lang]/edit/page.tsx#L33)
- [edit/page.tsx:107](file://src/app/[lang]/edit/page.tsx#L107)

### ListEditorPanel.tsx
Usage pattern:
- Uses `useEntranceOnce("list-editor:" + list.id)` to gate entrance animations per list editor panel.
- Animates the entire panel content with staggered effects for nested items.

**Section sources**
- [ListEditorPanel.tsx:272](file://src/components/editor/ListEditorPanel.tsx#L272)
- [ListEditorPanel.tsx:1422](file://src/components/editor/ListEditorPanel.tsx#L1422)
- [ListEditorPanel.tsx:1455](file://src/components/editor/ListEditorPanel.tsx#L1455)

### StepsSidebar.tsx
Usage pattern:
- Uses `useEntranceOnce("list-creation-sidebar")` to gate sidebar entrance animations.
- Ensures the creation steps sidebar animates only once per session.

**Section sources**
- [StepsSidebar.tsx:83](file://src/components/list-creation/StepsSidebar.tsx#L83)
- [StepsSidebar.tsx:102](file://src/components/list-creation/StepsSidebar.tsx#L102)

## Session-Based Animation Gating

### Overview
The `useEntranceOnce` hook provides sophisticated session-based gating for fade-up animations, addressing common UX issues where animations replay unnecessarily during component re-renders or navigation between similar content.

### Key Features
- **Session Persistence**: Animations play once per browser session, not per component mount.
- **Key-Based Isolation**: Different collections can have independent animation states using unique keys.
- **Dynamic Re-evaluation**: Hooks automatically re-evaluate when keys change (e.g., switching between reviews).
- **SSR Compatibility**: Gracefully handles server-side rendering without hydration mismatches.

### Implementation Details
The hook maintains an in-memory registry that tracks which keys have already triggered animations:

```mermaid
flowchart TD
Component["Component renders"] --> HookCall["useEntranceOnce(key)"]
HookCall --> CheckRegistry{"Has key<br/>already animated?"}
CheckRegistry --> |No| AllowAnimation["Return true<br/>Allow animation"]
CheckRegistry --> |Yes| BlockAnimation["Return false<br/>Block animation"]
AllowAnimation --> MarkKey["Mark key as animated"]
BlockAnimation --> SkipAnimation["Skip animation"]
```

**Diagram sources**
- [entranceAnimation.ts:35-42](file://src/lib/entranceAnimation.ts#L35-L42)

### Usage Patterns
Components typically use the hook in one of these patterns:

1. **Single Collection**: One hook call per major UI section
   ```typescript
   const animateSidebar = useEntranceOnce("sidebar-key");
   ```

2. **Dynamic Collections**: Keys include dynamic identifiers
   ```typescript
   const animateGrid = useEntranceOnce("grid:" + itemId);
   ```

3. **Conditional Rendering**: Combine with existing animation logic
   ```typescript
   <div className={animate ? "animate-fade-up" : ""}>
     {/* Content */}
   </div>
   ```

**Section sources**
- [entranceAnimation.ts:35-42](file://src/lib/entranceAnimation.ts#L35-L42)
- [smashed/page.tsx:62-63](file://src/app/[lang]/smashed/page.tsx#L62-L63)
- [DeckRecap.tsx:59](file://src/components/DeckRecap.tsx#L59)

## Dependency Analysis
The entrance animation system has minimal coupling with enhanced session management:
- Consumers depend only on the helper function, hook, and global CSS class.
- No runtime state is shared between unrelated components; timing is purely functional.
- Session registry is isolated within the library module.

```mermaid
graph LR
Lib["entranceAnimation.ts"] --> |exports| Const["FADE_UP_STAGGER_STEP_MS = 25ms"]
Lib --> |exports| Helper["fadeUpStaggerStyle()"]
Lib --> |exports| Hook["useEntranceOnce()"]
Lib --> |manages| Registry["Session Registry"]
CSS["globals.css"] --> |defines| Keyframes["@keyframes fade-up"]
CSS --> |defines| Class[".animate-fade-up"]
Sidebar["SidebarItem.tsx"] --> Lib
Home["home/page.tsx"] --> Lib
Recap["DeckRecap.tsx"] --> Lib
Smashed["smashed/page.tsx"] --> Lib
Edit["edit/page.tsx"] --> Lib
Editor["ListEditorPanel.tsx"] --> Lib
Steps["StepsSidebar.tsx"] --> Lib
Home --> CSS
Recap --> CSS
Smashed --> CSS
```

**Diagram sources**
- [entranceAnimation.ts:1-42](file://src/lib/entranceAnimation.ts#L1-L42)
- [globals.css:76-98](file://src/app/globals.css#L76-L98)
- [SidebarItem.tsx:8-31](file://src/components/layout/SidebarItem.tsx#L8-L31)
- [home/page.tsx:275-285](file://src/app/[lang]/home/page.tsx#L275-L285)
- [DeckRecap.tsx:59](file://src/components/DeckRecap.tsx#L59)
- [smashed/page.tsx:62-63](file://src/app/[lang]/smashed/page.tsx#L62-L63)
- [edit/page.tsx:33](file://src/app/[lang]/edit/page.tsx#L33)
- [ListEditorPanel.tsx:272](file://src/components/editor/ListEditorPanel.tsx#L272)
- [StepsSidebar.tsx:83](file://src/components/list-creation/StepsSidebar.tsx#L83)

**Section sources**
- [entranceAnimation.ts:1-42](file://src/lib/entranceAnimation.ts#L1-L42)
- [globals.css:76-98](file://src/app/globals.css#L76-L98)

## Performance Considerations
- Stagger cap prevents long lists from accumulating excessive delays, keeping perceived load time reasonable.
- Using CSS animations avoids JavaScript-driven frame loops for entrance effects.
- Inline animation-delay is lightweight and computed once per item.
- Reduced motion support ensures performance and comfort for sensitive users.
- Session registry uses efficient Set operations for O(1) lookups and insertions.
- In-memory storage avoids unnecessary network requests or localStorage overhead.
- SSR compatibility eliminates hydration-related performance penalties.
- **Updated** The refined 25ms stagger step provides better visual rhythm while maintaining optimal performance, balancing between subtle and pronounced stagger effects.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Items not animating:
  - Ensure the element has the animate-fade-up class.
  - Verify fadeUpStaggerStyle(index) is passed as inline style.
  - Check that useEntranceOnce returns true (not blocked by session registry).
- Cascades look uneven:
  - Confirm indices are sequential starting at zero.
  - Check that the same helper is used consistently across consumers.
- Animations disabled unexpectedly:
  - Check if prefers-reduced-motion is active in the browser settings.
  - Verify the session registry hasn't already marked the key as animated.
- Long lists feel sluggish:
  - The built-in cap should handle it; verify you are not overriding animationDelay elsewhere.
- Timing feels too fast/slow:
  - The stagger step is currently set to 25ms; adjust FADE_UP_STAGGER_STEP_MS in entranceAnimation.ts if needed.
- Animations replaying on navigation:
  - Ensure unique keys are used for different content collections.
  - Check that keys properly distinguish between different instances of similar components.
- Session registry not working:
  - Verify the hook is being called with stable keys.
  - Check that keys are not changing unintentionally due to unstable references.

**Section sources**
- [entranceAnimation.ts:1-42](file://src/lib/entranceAnimation.ts#L1-L42)
- [globals.css:94-98](file://src/app/globals.css#L94-L98)

## Conclusion
The Entrance Animation System provides a simple, centralized way to create consistent, staggered fade-up entrances across the app. By separating timing logic from presentation and leveraging CSS animations, it remains performant, accessible, and easy to extend. The addition of session-based gating through the `useEntranceOnce` hook addresses common UX issues where animations replay unnecessarily, providing a smoother user experience during navigation and component re-renders.

**Updated** The recent refinement of the stagger step from 20ms to 25ms enhances the visual impact of staggered entrances, particularly noticeable in playlist thumbnail grids, while the new session-based gating system prevents repetitive animations and improves overall user experience.

[No sources needed since this section summarizes without analyzing specific files]