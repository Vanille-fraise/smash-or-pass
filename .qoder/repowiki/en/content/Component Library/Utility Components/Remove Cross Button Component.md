# Remove Cross Button Component

<cite>
**Referenced Files in This Document**
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [edit/page.tsx (new i18n route)](file://src/app/[lang]/edit/page.tsx)
- [edit/page.tsx (legacy route)](file://src/app/edit/page.tsx)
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
This document explains the Remove Cross Button component, its purpose, usage patterns, and how it fits into the application’s image removal flows. The component provides a consistent, hover-revealed “X” control used to remove images from previews and list items. It is consumed by both the shared ImagePreview component and the edit page where users manage cards.

## Project Structure
The Remove Cross Button lives under components and is imported by:
- ImagePreview for removing uploaded or previewed images
- The new i18n-enabled edit page for removing list items and clearing the preview image

```mermaid
graph TB
subgraph "Components"
RCB["RemoveCrossButton.tsx"]
IP["ImagePreview.tsx"]
end
subgraph "Pages"
EditNew["app/[lang]/edit/page.tsx"]
EditLegacy["app/edit/page.tsx"]
end
IP --> RCB
EditNew --> RCB
EditLegacy -.->|"uses inline cross button"| RCB
```

**Diagram sources**
- [RemoveCrossButton.tsx:1-32](file://src/components/RemoveCrossButton.tsx#L1-L32)
- [ImagePreview.tsx:1-50](file://src/components/ImagePreview.tsx#L1-L50)
- [edit/page.tsx (new i18n route):1580-1590](file://src/app/[lang]/edit/page.tsx#L1580-L1590)
- [edit/page.tsx (new i18n route):1776-1785](file://src/app/[lang]/edit/page.tsx#L1776-L1785)

**Section sources**
- [RemoveCrossButton.tsx:1-32](file://src/components/RemoveCrossButton.tsx#L1-L32)
- [ImagePreview.tsx:1-50](file://src/components/ImagePreview.tsx#L1-L50)
- [edit/page.tsx (new i18n route):1580-1590](file://src/app/[lang]/edit/page.tsx#L1580-L1590)
- [edit/page.tsx (new i18n route):1776-1785](file://src/app/[lang]/edit/page.tsx#L1776-L1785)

## Core Components
- RemoveCrossButton: A small, accessible button that renders an X icon. It is visually hidden until the nearest ancestor with Tailwind’s group class is hovered. It supports click handling, optional pointer-down interception, and analytics attributes.

Key responsibilities:
- Provide a reusable remove control with consistent styling and behavior
- Expose props for title, click handler, optional pointer-down handler, and analytics metadata
- Integrate with Tailwind’s group-hover pattern for reveal-on-hover UX

Props:
- title: Accessibility label for the button
- onClick: Required click handler
- onPointerDown: Optional handler to intercept pointer events (e.g., to prevent drag start)
- analyticsId: Optional analytics event identifier
- analyticsRef: Optional analytics reference (e.g., item id)

Styling highlights:
- Absolute positioning at top-right corner
- Hidden by default; revealed via group-hover
- Semi-transparent background with hover state
- Small SVG cross icon centered inside

**Section sources**
- [RemoveCrossButton.tsx:3-9](file://src/components/RemoveCrossButton.tsx#L3-L9)
- [RemoveCrossButton.tsx:14-31](file://src/components/RemoveCrossButton.tsx#L14-L31)

## Architecture Overview
The component participates in two primary flows:
- Removing an image from a preview (via ImagePreview)
- Deleting a card from the edit grid or clearing the current preview image

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "Edit Page"
participant Preview as "ImagePreview"
participant RCB as "RemoveCrossButton"
User->>RCB : Hover over image container
Note over RCB : Reveal cross via group-hover
User->>RCB : Click "X"
alt In ImagePreview
RCB-->>Preview : onClick(onRemove)
Preview-->>Page : onRemove callback
else In Edit Page
RCB-->>Page : onClick(delete/clear handler)
end
Page-->>User : UI updates (image removed or item deleted)
```

**Diagram sources**
- [ImagePreview.tsx:35-46](file://src/components/ImagePreview.tsx#L35-L46)
- [edit/page.tsx (new i18n route):1585-1588](file://src/app/[lang]/edit/page.tsx#L1585-L1588)
- [edit/page.tsx (new i18n route):1776-1785](file://src/app/[lang]/edit/page.tsx#L1776-L1785)

## Detailed Component Analysis

### RemoveCrossButton Component
- Purpose: Provide a consistent, accessible remove control for images across the app.
- Behavior:
  - Renders a button with an X icon
  - Uses absolute positioning to overlay near the top-right of its parent
  - Hidden by default; shown when the nearest ancestor has the group class and is hovered
  - Supports optional pointer-down interception to avoid interfering with drag interactions
  - Passes through analytics attributes for tracking

```mermaid
classDiagram
class RemoveCrossButton {
+string title
+onClick(e)
+onPointerDown(e)
+analyticsId
+analyticsRef
}
```

**Diagram sources**
- [RemoveCrossButton.tsx:3-9](file://src/components/RemoveCrossButton.tsx#L3-L9)
- [RemoveCrossButton.tsx:14-31](file://src/components/RemoveCrossButton.tsx#L14-L31)

**Section sources**
- [RemoveCrossButton.tsx:1-32](file://src/components/RemoveCrossButton.tsx#L1-L32)

### Usage in ImagePreview
- When allowRemove and onRemove are provided, ImagePreview shows either:
  - A full-screen overlay for circular variants, or
  - The RemoveCrossButton for square variants
- The remove action triggers the parent-provided onRemove callback

```mermaid
flowchart TD
Start(["Render ImagePreview"]) --> CheckAllow["Check allowRemove && onRemove"]
CheckAllow --> |No| End(["No remove control"])
CheckAllow --> |Yes| IsCircle{"Variant is circle?"}
IsCircle --> |Yes| OverlayBtn["Render overlay remove button"]
IsCircle --> |No| UseRCB["Render RemoveCrossButton"]
OverlayBtn --> End
UseRCB --> End
```

**Diagram sources**
- [ImagePreview.tsx:13-15](file://src/components/ImagePreview.tsx#L13-L15)
- [ImagePreview.tsx:35-46](file://src/components/ImagePreview.tsx#L35-L46)

**Section sources**
- [ImagePreview.tsx:1-50](file://src/components/ImagePreview.tsx#L1-L50)

### Usage in Edit Page (New i18n Route)
- Clearing the preview image:
  - RemoveCrossButton calls handleImageChange(undefined) to clear the selected image
- Deleting a card from the grid:
  - RemoveCrossButton calls handleDeleteItem(id, name)
  - onPointerDown is used to stop propagation and prevent accidental drag starts

```mermaid
sequenceDiagram
participant User as "User"
participant Edit as "Edit Page"
participant RCB as "RemoveCrossButton"
User->>RCB : Click "X" on preview
RCB-->>Edit : handleImageChange(undefined)
Edit-->>User : Preview cleared
User->>RCB : Click "X" on grid item
RCB-->>Edit : handleDeleteItem(id, name)
Edit-->>User : Item removed from grid
```

**Diagram sources**
- [edit/page.tsx (new i18n route):1585-1588](file://src/app/[lang]/edit/page.tsx#L1585-L1588)
- [edit/page.tsx (new i18n route):1776-1785](file://src/app/[lang]/edit/page.tsx#L1776-L1785)

**Section sources**
- [edit/page.tsx (new i18n route):1585-1588](file://src/app/[lang]/edit/page.tsx#L1585-L1588)
- [edit/page.tsx (new i18n route):1776-1785](file://src/app/[lang]/edit/page.tsx#L1776-L1785)

### Legacy Edit Page Contrast
- The legacy edit page uses an inline delete button rather than RemoveCrossButton.
- This demonstrates why RemoveCrossButton was introduced: to unify the remove control across the app.

**Section sources**
- [edit/page.tsx (legacy route):831-855](file://src/app/edit/page.tsx#L831-L855)

## Dependency Analysis
- RemoveCrossButton is a leaf component with no internal dependencies beyond React and Tailwind classes.
- Consumers:
  - ImagePreview imports and conditionally renders RemoveCrossButton
  - The new edit page imports RemoveCrossButton directly for two scenarios: clearing the preview image and deleting a card

```mermaid
graph LR
RCB["RemoveCrossButton.tsx"]
IP["ImagePreview.tsx"]
EditNew["app/[lang]/edit/page.tsx"]
IP --> RCB
EditNew --> RCB
```

**Diagram sources**
- [RemoveCrossButton.tsx:1-32](file://src/components/RemoveCrossButton.tsx#L1-L32)
- [ImagePreview.tsx:1-50](file://src/components/ImagePreview.tsx#L1-L50)
- [edit/page.tsx (new i18n route):1585-1588](file://src/app/[lang]/edit/page.tsx#L1585-L1588)
- [edit/page.tsx (new i18n route):1776-1785](file://src/app/[lang]/edit/page.tsx#L1776-L1785)

**Section sources**
- [RemoveCrossButton.tsx:1-32](file://src/components/RemoveCrossButton.tsx#L1-L32)
- [ImagePreview.tsx:1-50](file://src/components/ImagePreview.tsx#L1-L50)
- [edit/page.tsx (new i18n route):1585-1588](file://src/app/[lang]/edit/page.tsx#L1585-L1588)
- [edit/page.tsx (new i18n route):1776-1785](file://src/app/[lang]/edit/page.tsx#L1776-L1785)

## Performance Considerations
- The component is lightweight and re-renders only when props change.
- Styling relies on Tailwind utility classes; no heavy animations or layout thrashing.
- Using group-hover avoids unnecessary JavaScript for visibility toggling.
- Analytics attributes are passed through without additional processing.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Cross not appearing on hover:
  - Ensure the nearest ancestor element has the Tailwind group class so group-hover can take effect.
- Click does nothing:
  - Verify that onClick is provided and wired to a valid handler.
- Drag conflicts:
  - If the remove button interferes with dragging, pass onPointerDown to stop propagation before the drag starts.
- Accessibility:
  - Always provide a meaningful title prop for screen readers.

**Section sources**
- [RemoveCrossButton.tsx:14-31](file://src/components/RemoveCrossButton.tsx#L14-L31)
- [edit/page.tsx (new i18n route):1776-1785](file://src/app/[lang]/edit/page.tsx#L1776-L1785)

## Conclusion
RemoveCrossButton centralizes the remove-control experience across the application, ensuring consistent visual behavior, accessibility, and analytics support. Its integration with ImagePreview and the edit page demonstrates a clean separation of concerns while enabling reuse and maintainability.

[No sources needed since this section summarizes without analyzing specific files]