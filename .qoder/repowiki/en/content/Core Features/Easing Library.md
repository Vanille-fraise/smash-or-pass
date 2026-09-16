# Easing Library

<cite>
**Referenced Files in This Document**
- [easing.ts](file://src/lib/easing.ts)
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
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
This document describes the Easing Library used across the application to provide consistent motion feel for animations and interactions. The library centralizes easing curves so that changes propagate uniformly to all consumers, including loading animations and editor panel scrolling.

## Project Structure
The Easing Library is a small, focused module that exports reusable easing functions. It is consumed by:
- Loading animation component for card rolling and release settle
- Editor page for smooth panel scrolling and press-and-hold scale transitions

```mermaid
graph TB
A["src/lib/easing.ts"] --> B["src/components/LoadingCards.tsx"]
A --> C["src/app/[lang]/edit/page.tsx"]
```

**Diagram sources**
- [easing.ts:1-13](file://src/lib/easing.ts#L1-L13)
- [LoadingCards.tsx:1-10](file://src/components/LoadingCards.tsx#L1-L10)
- [edit/page.tsx:40-60](file://src/app/[lang]/edit/page.tsx#L40-L60)

**Section sources**
- [easing.ts:1-13](file://src/lib/easing.ts#L1-L13)
- [LoadingCards.tsx:1-10](file://src/components/LoadingCards.tsx#L1-L10)
- [edit/page.tsx:40-60](file://src/app/[lang]/edit/page.tsx#L40-L60)

## Core Components
- easeInOutCubic: Symmetric cubic ease-in-out used for smooth start and stop phases (e.g., loader roll feel and scroll smoothing).
- easeOutCubic: Decelerating cubic ease used for release settle where motion slows to a stop.

These are the single source of truth for the app’s smoothing feel. Changing a curve here updates both the loading animation and list-editor panel scroll consistently.

**Section sources**
- [easing.ts:1-13](file://src/lib/easing.ts#L1-L13)

## Architecture Overview
The architecture is intentionally minimal: a pure function library with no state or side effects, imported wherever motion needs to be smoothed. Consumers drive their own timing loops and apply the easing curves to normalized progress values.

```mermaid
sequenceDiagram
participant UI as "UI Layer"
participant LC as "LoadingCards.tsx"
participant EP as "edit/page.tsx"
participant EL as "easing.ts"
Note over UI,EL : Consumer drives time and applies easing
UI->>LC : requestAnimationFrame loop
LC->>EL : easeInOutCubic(t), easeOutCubic(t)
EL-->>LC : eased value
LC-->>UI : updated transforms
UI->>EP : programmatic scroll animation
EP->>EL : easeInOutCubic(t)
EL-->>EP : eased value
EP-->>UI : updated scrollTop
```

**Diagram sources**
- [LoadingCards.tsx:180-190](file://src/components/LoadingCards.tsx#L180-L190)
- [LoadingCards.tsx:900-1100](file://src/components/LoadingCards.tsx#L900-L1100)
- [edit/page.tsx:960-980](file://src/app/[lang]/edit/page.tsx#L960-L980)
- [easing.ts:6-13](file://src/lib/easing.ts#L6-L13)

## Detailed Component Analysis

### Easing Functions
- easeInOutCubic
  - Behavior: symmetric ease-in-out; slow at start and end, fast in middle.
  - Usage: global scroll-smoothing curve and loader’s “smoothInOut” roll feel.
- easeOutCubic
  - Behavior: decelerating ease; fast start, slowing to a stop.
  - Usage: release settle where motion eases back to rest.

Complexity: O(1) per call; constant-time math operations suitable for high-frequency animation loops.

**Section sources**
- [easing.ts:6-13](file://src/lib/easing.ts#L6-L13)

### Loading Animation Integration
- Roll easing selection:
  - Chooses between linear, smoothOut (t^power), and smoothInOut (easeInOutCubic).
  - Uses easeInOutCubic when “smoothInOut” is selected.
- Release settle:
  - Applies easeOutCubic to decay motion back to flat rest pose after releasing a grabbed card.

```mermaid
flowchart TD
Start(["Frame tick"]) --> ChooseCurve["Select roll easing<br/>linear | t^power | easeInOutCubic"]
ChooseCurve --> ApplyRoll["Apply eased angle to cards"]
ApplyRoll --> IsHeld{"Card grabbed?"}
IsHeld --> |No| ContinueRoll["Continue rolling cycle"]
IsHeld --> |Yes| Pendulum["Pendulum swing driven by cursor"]
Pendulum --> Release{"Released?"}
Release --> |No| ContinueRoll
Release --> Settle["Compute resettle duration<br/>and apply easeOutCubic"]
Settle --> Resume["Resume rolling"]
ContinueRoll --> End(["Next frame"])
Resume --> End
```

**Diagram sources**
- [LoadingCards.tsx:180-190](file://src/components/LoadingCards.tsx#L180-L190)
- [LoadingCards.tsx:740-820](file://src/components/LoadingCards.tsx#L740-L820)
- [LoadingCards.tsx:900-1100](file://src/components/LoadingCards.tsx#L900-L1100)

**Section sources**
- [LoadingCards.tsx:180-190](file://src/components/LoadingCards.tsx#L180-L190)
- [LoadingCards.tsx:740-820](file://src/components/LoadingCards.tsx#L740-L820)
- [LoadingCards.tsx:900-1100](file://src/components/LoadingCards.tsx#L900-L1100)

### Editor Panel Scroll Integration
- Smooth scroll:
  - Animates scrollTop from one position to another using easeInOutCubic over a fixed duration.
  - Prevents user scroll conflicts by tracking programmatic vs. user-driven scrolls.
- Press-and-hold scale transition:
  - Scales a card up on hold and eases back down on release using easeInOutCubic.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "edit/page.tsx"
participant Ease as "easing.ts"
User->>Page : Open/close panel
Page->>Page : Record saved scrollTop
Page->>Ease : easeInOutCubic(t)
Ease-->>Page : eased progress
Page->>Page : el.scrollTop = from + (to-from)*ease
Note over Page : On close, restore saved scrollTop unless user scrolled while open
```

**Diagram sources**
- [edit/page.tsx:960-980](file://src/app/[lang]/edit/page.tsx#L960-L980)
- [edit/page.tsx:990-1005](file://src/app/[lang]/edit/page.tsx#L990-L1005)
- [edit/page.tsx:200-235](file://src/app/[lang]/edit/page.tsx#L200-L235)
- [easing.ts:6-13](file://src/lib/easing.ts#L6-L13)

**Section sources**
- [edit/page.tsx:960-980](file://src/app/[lang]/edit/page.tsx#L960-L980)
- [edit/page.tsx:990-1005](file://src/app/[lang]/edit/page.tsx#L990-L1005)
- [edit/page.tsx:200-235](file://src/app/[lang]/edit/page.tsx#L200-L235)

## Dependency Analysis
- Consumers depend only on exported easing functions; there are no internal dependencies within the library.
- Coupling is low: consumers manage their own timing loops and apply easing to normalized progress.
- Cohesion is high: the library encapsulates motion curves in one place, ensuring consistent feel.

```mermaid
graph LR
EL["easing.ts"] --> LC["LoadingCards.tsx"]
EL --> EP["edit/page.tsx"]
```

**Diagram sources**
- [easing.ts:1-13](file://src/lib/easing.ts#L1-L13)
- [LoadingCards.tsx:1-10](file://src/components/LoadingCards.tsx#L1-L10)
- [edit/page.tsx:40-60](file://src/app/[lang]/edit/page.tsx#L40-L60)

**Section sources**
- [easing.ts:1-13](file://src/lib/easing.ts#L1-L13)
- [LoadingCards.tsx:1-10](file://src/components/LoadingCards.tsx#L1-L10)
- [edit/page.tsx:40-60](file://src/app/[lang]/edit/page.tsx#L40-L60)

## Performance Considerations
- Each easing function performs constant-time arithmetic; negligible overhead per frame.
- Consumers should continue to use requestAnimationFrame-based loops and clamp dt to avoid large jumps.
- Avoid recalculating easing unnecessarily; pass normalized progress directly into the function each frame.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Inconsistent easing feel:
  - Ensure all consumers import from the shared easing module rather than duplicating implementations.
- Scroll snapping or stutter:
  - Verify that programmatic scroll uses the same easing curve and that user-driven scrolls do not conflict during animations.
- Release settle feels abrupt:
  - Confirm that easeOutCubic is applied to the correct normalized progress and that duration scales with travel amplitude.

**Section sources**
- [easing.ts:1-13](file://src/lib/easing.ts#L1-L13)
- [edit/page.tsx:960-980](file://src/app/[lang]/edit/page.tsx#L960-L980)
- [LoadingCards.tsx:900-1100](file://src/components/LoadingCards.tsx#L900-L1100)

## Conclusion
The Easing Library provides a minimal, centralized set of easing curves that unify motion feel across the application. By importing these functions, consumers achieve consistent, smooth animations for both loading interactions and editor panel scrolling without duplicating logic.

[No sources needed since this section summarizes without analyzing specific files]