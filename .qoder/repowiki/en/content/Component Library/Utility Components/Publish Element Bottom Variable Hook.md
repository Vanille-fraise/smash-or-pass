# Publish Element Bottom Variable Hook

<cite>
**Referenced Files in This Document**
- [usePublishElementBottomVar.ts](file://src/hooks/usePublishElementBottomVar.ts)
- [edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
- [smashed/page.tsx](file://src/app/[lang]/smashed/page.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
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
This document explains the `usePublishElementBottomVar` hook, a small but important utility that publishes an element’s bottom edge as a CSS custom property on the document root. It is used by dashboard pages so their header height can be consumed by sibling layout components such as the sidebar and top navigation.

The hook:
- Accepts a CSS variable name.
- Returns a callback ref to attach to an element.
- Computes the element’s full border-box bottom as `offsetTop + offsetHeight`.
- Writes that value into a root-level CSS variable (for example, `--list-header-height`).
- Re-computes on initial mount, when the element resizes, and when the window resizes.
- Cleans up observers and listeners when the element is detached or the ref changes.

## Project Structure
The hook lives under `src/hooks`, while its consumers are Next.js client pages under `src/app/[lang]`. A related pattern for publishing a navbar height exists in `src/components/TopNav.tsx`.

```mermaid
graph TB
Hook["usePublishElementBottomVar<br/>src/hooks/usePublishElementBottomVar.ts"] --> EditPage["Edit Page<br/>src/app/[lang]/edit/page.tsx"]
Hook --> SmashedPage["Smashed Lists Page<br/>src/app/[lang]/smashed/page.tsx"]
TopNav["TopNav<br/>src/components/TopNav.tsx"] --> RootCSS["document.documentElement<br/>CSS variables"]
EditPage --> RootCSS
SmashedPage --> RootCSS
```

**Diagram sources**
- [usePublishElementBottomVar.ts:13-39](file://src/hooks/usePublishElementBottomVar.ts#L13-L39)
- [edit/page.tsx:323-330](file://src/app/[lang]/edit/page.tsx#L323-L330)
- [smashed/page.tsx:45-52](file://src/app/[lang]/smashed/page.tsx#L45-L52)
- [TopNav.tsx:121-140](file://src/components/TopNav.tsx#L121-L140)

**Section sources**
- [usePublishElementBottomVar.ts:1-41](file://src/hooks/usePublishElementBottomVar.ts#L1-L41)
- [edit/page.tsx:323-330](file://src/app/[lang]/edit/page.tsx#L323-L330)
- [smashed/page.tsx:45-52](file://src/app/[lang]/smashed/page.tsx#L45-L52)
- [TopNav.tsx:121-140](file://src/components/TopNav.tsx#L121-L140)

## Core Components
- `usePublishElementBottomVar`: A React hook returning a stable callback ref. When attached to an element, it publishes the element’s bottom coordinate as a CSS variable on `document.documentElement`. It uses a `ResizeObserver` and a window resize listener to keep the variable current.
- Edit page: Uses the hook to publish `--list-header-height` from its list editor header.
- Smashed lists page: Uses the same hook to publish `--list-header-height` from its review header.
- TopNav: Demonstrates a similar pattern by publishing `--navbar-height` using a `ResizeObserver` directly inside the component.

**Section sources**
- [usePublishElementBottomVar.ts:5-12](file://src/hooks/usePublishElementBottomVar.ts#L5-L12)
- [usePublishElementBottomVar.ts:13-39](file://src/hooks/usePublishElementBottomVar.ts#L13-L39)
- [edit/page.tsx:323-330](file://src/app/[lang]/edit/page.tsx#L323-L330)
- [smashed/page.tsx:45-52](file://src/app/[lang]/smashed/page.tsx#L45-L52)
- [TopNav.tsx:121-140](file://src/components/TopNav.tsx#L121-L140)

## Architecture Overview
The hook encapsulates DOM observation and CSS variable publication. Pages call the hook once per header element and attach the returned callback ref to the header container. Consumers read the published CSS variable through styles or layout logic.

```mermaid
sequenceDiagram
participant Page as "Page Component"
participant Hook as "usePublishElementBottomVar"
participant El as "Header Element"
participant RO as "ResizeObserver"
participant Doc as "document.documentElement"
Page->>Hook : Call with varName
Hook-->>Page : Return callback ref
Page->>El : Attach callback ref
El->>Hook : Callback invoked with element
Hook->>Doc : Set CSS variable = offsetTop + offsetHeight
El->>RO : Observe element
RO-->>Hook : Resize event
Hook->>Doc : Update CSS variable
Window->>Hook : Resize event
Hook->>Doc : Update CSS variable
El->>Hook : Detach / cleanup
Hook->>RO : Disconnect observer
Hook->>Window : Remove resize listener
```

**Diagram sources**
- [usePublishElementBottomVar.ts:16-39](file://src/hooks/usePublishElementBottomVar.ts#L16-L39)
- [edit/page.tsx:323-330](file://src/app/[lang]/edit/page.tsx#L323-L330)
- [smashed/page.tsx:45-52](file://src/app/[lang]/smashed/page.tsx#L45-L52)

## Detailed Component Analysis

### usePublishElementBottomVar Hook
Responsibilities:
- Provide a stable callback ref via `useCallback`.
- Compute and publish the element’s bottom edge as a CSS variable.
- Subscribe to element resizing and window resizing.
- Clean up all subscriptions when the element changes or unmounts.

Key behaviors:
- The computed value is `offsetTop + offsetHeight`, representing the element’s full border-box bottom relative to its positioned ancestor.
- The variable is written to `document.documentElement.style.setProperty(varName, ...)`.
- A `ResizeObserver` watches the element; a window `resize` listener also triggers re-publishing.
- Cleanup disconnects the observer and removes the window listener.

Complexity:
- Time complexity per update: O(1).
- Space complexity: O(1) additional state plus one observer and one event listener.

Error handling:
- If no element is provided, the callback returns early without side effects.
- Cleanup is idempotent because the previous cleanup function is overwritten before attaching new listeners.

```mermaid
flowchart TD
Start(["Attach Ref"]) --> CheckEl["Element Provided?"]
CheckEl --> |No| Exit["Return Early"]
CheckEl --> |Yes| Publish["Compute Bottom = offsetTop + offsetHeight<br/>Set CSS Variable"]
Publish --> Observe["Create ResizeObserver and observe element"]
Observe --> Listen["Add window 'resize' listener"]
Listen --> Idle["Idle until resize or detach"]
Idle --> Resize{"Resize Event?"}
Resize --> |Yes| Republish["Recompute and set CSS Variable"]
Resize --> |No| Idle
Idle --> Detach{"Detach or ref changed?"}
Detach --> |Yes| Cleanup["Disconnect observer<br/>Remove window listener"]
Detach --> |No| Idle
Cleanup --> End(["Done"])
Exit --> End
```

**Diagram sources**
- [usePublishElementBottomVar.ts:16-39](file://src/hooks/usePublishElementBottomVar.ts#L16-L39)

**Section sources**
- [usePublishElementBottomVar.ts:5-12](file://src/hooks/usePublishElementBottomVar.ts#L5-L12)
- [usePublishElementBottomVar.ts:13-39](file://src/hooks/usePublishElementBottomVar.ts#L13-L39)

### Edit Page Usage
The edit page:
- Imports the hook.
- Calls it with `--list-header-height`.
- Attaches the returned ref to the header container.
- Enables other layout parts to align content beneath the header based on the published variable.

```mermaid
sequenceDiagram
participant Edit as "Edit Page"
participant Hook as "usePublishElementBottomVar"
participant Header as "Header Element"
participant CSS as "CSS Variable --list-header-height"
Edit->>Hook : usePublishElementBottomVar("--list-header-height")
Hook-->>Edit : setHeaderRef
Edit->>Header : ref={setHeaderRef}
Header->>Hook : Callback invoked
Hook->>CSS : Set --list-header-height
```

**Diagram sources**
- [edit/page.tsx:22](file://src/app/[lang]/edit/page.tsx#L22)
- [edit/page.tsx:323-330](file://src/app/[lang]/edit/page.tsx#L323-L330)

**Section sources**
- [edit/page.tsx:22](file://src/app/[lang]/edit/page.tsx#L22)
- [edit/page.tsx:323-330](file://src/app/[lang]/edit/page.tsx#L323-L330)

### Smashed Lists Page Usage
The smashed lists page follows the same pattern:
- Imports the hook.
- Publishes `--list-header-height` from its review header.
- Allows consistent alignment across the dashboard layout.

```mermaid
sequenceDiagram
participant Smashed as "Smashed Lists Page"
participant Hook as "usePublishElementBottomVar"
participant Header as "Review Header"
participant CSS as "CSS Variable --list-header-height"
Smashed->>Hook : usePublishElementBottomVar("--list-header-height")
Hook-->>Smashed : setHeaderRef
Smashed->>Header : ref={setHeaderRef}
Header->>Hook : Callback invoked
Hook->>CSS : Set --list-header-height
```

**Diagram sources**
- [smashed/page.tsx:22](file://src/app/[lang]/smashed/page.tsx#L22)
- [smashed/page.tsx:45-52](file://src/app/[lang]/smashed/page.tsx#L45-L52)

**Section sources**
- [smashed/page.tsx:22](file://src/app/[lang]/smashed/page.tsx#L22)
- [smashed/page.tsx:45-52](file://src/app/[lang]/smashed/page.tsx#L45-L52)

### Related Pattern in TopNav
TopNav demonstrates a similar approach by publishing `--navbar-height` using a `ResizeObserver` bound to the navbar container. While not using the hook, it illustrates the same goal: keeping a CSS variable synchronized with dynamic layout dimensions.

```mermaid
flowchart TD
NavMount["TopNav Mount"] --> Setup["Observe navbar container"]
Setup --> Resize["On resize, compute height"]
Resize --> Publish["Set --navbar-height on document.documentElement"]
NavUnmount["TopNav Unmount"] --> Cleanup["Disconnect observer"]
```

**Diagram sources**
- [TopNav.tsx:121-140](file://src/components/TopNav.tsx#L121-L140)

**Section sources**
- [TopNav.tsx:121-140](file://src/components/TopNav.tsx#L121-L140)

## Dependency Analysis
- The hook depends only on React primitives (`useCallback`, `useRef`) and browser APIs (`ResizeObserver`, `window.addEventListener`).
- Consumer pages depend on the hook to publish layout-related CSS variables.
- Layout consumers (sidebar, top nav, or other components) read these variables to adjust positioning or spacing.

```mermaid
graph LR
React["React Hooks"] --> Hook["usePublishElementBottomVar"]
Browser["Browser APIs"] --> Hook
Hook --> EditPage
Hook --> SmashedPage
EditPage --> LayoutConsumers["Layout Consumers"]
SmashedPage --> LayoutConsumers
```

**Diagram sources**
- [usePublishElementBottomVar.ts:1-41](file://src/hooks/usePublishElementBottomVar.ts#L1-L41)
- [edit/page.tsx:323-330](file://src/app/[lang]/edit/page.tsx#L323-L330)
- [smashed/page.tsx:45-52](file://src/app/[lang]/smashed/page.tsx#L45-L52)

**Section sources**
- [usePublishElementBottomVar.ts:1-41](file://src/hooks/usePublishElementBottomVar.ts#L1-L41)
- [edit/page.tsx:323-330](file://src/app/[lang]/edit/page.tsx#L323-L330)
- [smashed/page.tsx:45-52](file://src/app/[lang]/smashed/page.tsx#L45-L52)

## Performance Considerations
- The hook performs minimal work per resize: a constant-time computation and a single style property write.
- Using `ResizeObserver` avoids expensive layout thrashing compared to repeatedly reading scroll positions.
- The window resize listener ensures responsiveness during viewport changes.
- Cleanup prevents memory leaks by disconnecting observers and removing listeners.

Recommendations:
- Keep the observed element stable to avoid unnecessary re-subscriptions.
- Avoid animating the observed element’s size too frequently if performance becomes critical.
- Consider debouncing heavy consumers of the CSS variable if many components react to every change.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Variable not updating:
  - Ensure the element has a positioned ancestor context where `offsetTop` is meaningful.
  - Verify the element is actually rendered and attached to the DOM before measurement.
- Memory leaks:
  - Confirm the ref is properly attached and detached; the hook cleans up automatically, but ensure the element is not kept alive indefinitely outside React’s lifecycle.
- Incorrect height:
  - Remember the hook computes `offsetTop + offsetHeight`, which includes borders. If you need content height only, adjust your layout expectations accordingly.
- Multiple headers:
  - Each header should publish to its own variable name to avoid conflicts.

**Section sources**
- [usePublishElementBottomVar.ts:5-12](file://src/hooks/usePublishElementBottomVar.ts#L5-L12)
- [usePublishElementBottomVar.ts:16-39](file://src/hooks/usePublishElementBottomVar.ts#L16-L39)

## Conclusion
`usePublishElementBottomVar` is a focused utility that bridges React component lifecycles and CSS variables. By publishing an element’s bottom edge to the document root, it enables consistent layout alignment across dashboard pages and components. Its design is simple, efficient, and easy to reuse wherever dynamic element sizing must influence global layout.

[No sources needed since this section summarizes without analyzing specific files]