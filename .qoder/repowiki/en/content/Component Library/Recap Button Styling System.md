# Recap Button Styling System

<cite>
**Referenced Files in This Document**
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [RecapShare.tsx](file://src/components/RecapShare.tsx)
- [CreateListButton.tsx](file://src/components/CreateListButton.tsx)
</cite>

## Update Summary
**Changes Made**
- Updated to reflect the extraction of shared pill button classes into `recapButtonClasses.ts` for consistent styling across application components
- Added documentation for the new centralized styling system with base, inactive, active, and pill variant constants
- Enhanced architecture overview to show the modular structure with dedicated style constants module
- Updated usage patterns to demonstrate how components import and compose the shared classes
- Added CreateListButton component as a consumer of the pill styling system
- **Updated** Base recap button class sizing from h-10 text-sm to h-11 text-base for consistent sizing across pill-style buttons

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
This document explains the recap button styling system used across the application's UI components. The system centralizes shared Tailwind class strings for pill-shaped buttons in a dedicated module, ensuring consistent appearance and behavior for:
- The "Show Stats" / "Unpopular Opinions" toggle in DeckRecap
- The popularity sort control in DeckRecap
- The floating "Share your opinion" export button in RecapShare
- The copy image action inside the recap export modal
- The "Create list" buttons (editor sidebar + navbar) in CreateListButton

The design goal is to avoid duplicated class strings and provide a single source of truth for recap button visuals through both base classes and a dedicated pill variant constant.

## Project Structure
The styling system lives in a small dedicated module and is consumed by multiple React components throughout the application:
- A centralized style constants file exports base, inactive, active, and pill variant classes.
- `DeckRecap` uses these classes for its stats controls.
- `RecapShare` uses them for its floating share button and modal copy action.
- `CreateListButton` uses the pill variant for consistent "Create list" buttons across the app.

```mermaid
graph TB
subgraph "Styling Module"
RBC["recapButtonClasses.ts<br/>Exports: RECAP_BUTTON_BASE_CLASS,<br/>RECAP_BUTTON_INACTIVE_CLASS,<br/>RECAP_BUTTON_ACTIVE_CLASS,<br/>PILL_BUTTON_CLASS_NAME"]
end
subgraph "Components"
DR["DeckRecap.tsx<br/>Uses base + inactive/active classes"]
RS["RecapShare.tsx<br/>Uses PILL_BUTTON_CLASS_NAME"]
CLB["CreateListButton.tsx<br/>Uses PILL_BUTTON_CLASS_NAME"]
end
RBC --> DR
RBC --> RS
RBC --> CLB
```

**Diagram sources**
- [recapButtonClasses.ts:5-12](file://src/components/recapButtonClasses.ts#L5-L12)
- [DeckRecap.tsx:10-13](file://src/components/DeckRecap.tsx#L10-L13)
- [RecapShare.tsx:8](file://src/components/RecapShare.tsx#L8)
- [CreateListButton.tsx:5](file://src/components/CreateListButton.tsx#L5)

**Section sources**
- [recapButtonClasses.ts:1-13](file://src/components/recapButtonClasses.ts#L1-L13)
- [DeckRecap.tsx:10-13](file://src/components/DeckRecap.tsx#L10-L13)
- [RecapShare.tsx:8](file://src/components/RecapShare.tsx#L8)
- [CreateListButton.tsx:5](file://src/components/CreateListButton.tsx#L5)

## Core Components
- **Style Constants Module** (`recapButtonClasses.ts`):
  - Base class (`RECAP_BUTTON_BASE_CLASS`): shared layout, sizing, border, typography, transitions, disabled state, and subtle shadow. **Updated** to use h-11 height and text-base font size for consistent sizing across all pill-style buttons.
  - Inactive class (`RECAP_BUTTON_INACTIVE_CLASS`): default light background with hover emphasis.
  - Active class (`RECAP_BUTTON_ACTIVE_CLASS`): dark background with brightened hover effect.
  - Pill variant class (`PILL_BUTTON_CLASS_NAME`): combines base + inactive styles with rounded-full shape, icon gap spacing, and padding for consistent pill-shaped buttons.
- **Consumers**:
  - DeckRecap: builds composite className strings combining base + variant classes for its controls.
  - RecapShare: uses the pill variant for its floating share button and modal copy action.
  - CreateListButton: uses the pill variant for consistent "Create list" buttons across editor sidebar and navbar.

Key responsibilities:
- Centralize visual tokens (colors, borders, spacing, shadows).
- Provide clear inactive vs active states.
- Offer a ready-to-use pill variant for common use cases.
- Allow consumers to extend with component-specific modifiers (e.g., width, padding, icons).

**Section sources**
- [recapButtonClasses.ts:5-12](file://src/components/recapButtonClasses.ts#L5-L12)
- [DeckRecap.tsx:228-229](file://src/components/DeckRecap.tsx#L228-L229)
- [RecapShare.tsx:270,391:270-270](file://src/components/RecapShare.tsx#L270-L270)
- [CreateListButton.tsx:44](file://src/components/CreateListButton.tsx#L44)

## Architecture Overview
The styling architecture is intentionally minimal and scalable:
- One dedicated module defines reusable class strings including a dedicated pill variant.
- Components import and compose those strings into final className values.
- No runtime CSS-in-JS or theme object; pure Tailwind composition.
- The pill variant provides a standardized look for common button patterns.

```mermaid
classDiagram
class RecapButtonStyles {
+RECAP_BUTTON_BASE_CLASS : string
+RECAP_BUTTON_INACTIVE_CLASS : string
+RECAP_BUTTON_ACTIVE_CLASS : string
+PILL_BUTTON_CLASS_NAME : string
}
class DeckRecap {
+unpopularOpinionsButtonClassName : string
+sortButtonClassName : string
}
class RecapShare {
+PILL_BUTTON_CLASS_NAME : string
}
class CreateListButton {
+pillClassName : string
}
RecapButtonStyles <.. DeckRecap : "imports"
RecapButtonStyles <.. RecapShare : "imports"
RecapButtonStyles <.. CreateListButton : "imports"
```

**Diagram sources**
- [recapButtonClasses.ts:5-12](file://src/components/recapButtonClasses.ts#L5-L12)
- [DeckRecap.tsx:228-229](file://src/components/DeckRecap.tsx#L228-L229)
- [RecapShare.tsx:270,391:270-270](file://src/components/RecapShare.tsx#L270-L270)
- [CreateListButton.tsx:44](file://src/components/CreateListButton.tsx#L44)

## Detailed Component Analysis

### Style Constants Module
The centralized `recapButtonClasses.ts` module exports four Tailwind class strings:
- **Base class** (`RECAP_BUTTON_BASE_CLASS`) provides:
  - Flexbox centering, fixed height (**h-11**), text size (**text-base**), bold weight
  - Border and drop-shadow for depth
  - Transition effects and disabled opacity
- **Inactive class** (`RECAP_BUTTON_INACTIVE_CLASS`) provides:
  - Light background and text color
  - Hover border and background changes
- **Active class** (`RECAP_BUTTON_ACTIVE_CLASS`) provides:
  - Dark background and text color
  - Brightness increase on hover
- **Pill variant class** (`PILL_BUTTON_CLASS_NAME`) provides:
  - Complete pill-shaped button styling combining base + inactive
  - Rounded-full shape for pill appearance
  - Icon gap spacing (`gap-2`) for leading icons
  - Standardized padding (`px-6`) for consistent sizing

Usage pattern:
- Combine base with either inactive or active depending on state.
- Use `PILL_BUTTON_CLASS_NAME` directly for standard pill-shaped buttons.
- Add component-specific modifiers like width, additional padding, or custom icons.

**Section sources**
- [recapButtonClasses.ts:5-12](file://src/components/recapButtonClasses.ts#L5-L12)

### DeckRecap Integration
DeckRecap composes button classes for:
- Unpopular opinions toggle: base + rounded-full + padding + conditional active/inactive based on whether unpopular opinions are shown.
- Sort control: base + fixed width + rounded-full + active when not in default sort mode.

Behavioral notes:
- The "Show Stats" button toggles between loading, initial load, and already-loaded states.
- The sort button cycles through default, ascending, and descending modes.
- Both buttons reuse the same visual language via the shared classes from `recapButtonClasses.ts`.

```mermaid
flowchart TD
Start(["Render DeckRecap"]) --> ImportClasses["Import RECAP_BUTTON_*_CLASS from recapButtonClasses.ts"]
ImportClasses --> BuildClasses["Build className strings<br/>using RECAP_BUTTON_*_CLASS"]
BuildClasses --> UnpopularBtn["Unpopular Opinions Button"]
BuildClasses --> SortBtn["Sort Button"]
UnpopularBtn --> ToggleState{"Stats loaded and showing unpopular?"}
ToggleState --> |Yes| ActiveClass["Apply RECAP_BUTTON_ACTIVE_CLASS"]
ToggleState --> |No| InactiveClass["Apply RECAP_BUTTON_INACTIVE_CLASS"]
SortBtn --> SortMode{"Sort mode == DEFAULT?"}
SortMode --> |Yes| InactiveClass
SortMode --> |No| ActiveClass
ActiveClass --> RenderUI["Render buttons"]
InactiveClass --> RenderUI
```

**Diagram sources**
- [DeckRecap.tsx:10-13](file://src/components/DeckRecap.tsx#L10-L13)
- [DeckRecap.tsx:228-229](file://src/components/DeckRecap.tsx#L228-L229)

**Section sources**
- [DeckRecap.tsx:10-13](file://src/components/DeckRecap.tsx#L10-L13)
- [DeckRecap.tsx:228-229](file://src/components/DeckRecap.tsx#L228-L229)

### RecapShare Integration
RecapShare uses the shared classes from `recapButtonClasses.ts` for:
- Floating "Share your opinion" button: uses `PILL_BUTTON_CLASS_NAME` directly for consistent pill styling.
- Modal copy image button: uses `PILL_BUTTON_CLASS_NAME` for the same pill appearance.

Additional styling:
- Glass panel and backdrop styles are defined locally for the modal UI.
- Action links flanking the copy button use a separate underline-based link style.

```mermaid
sequenceDiagram
participant User as "User"
participant ShareBtn as "RecapShare Button"
participant API as "Server"
participant Modal as "Export Modal"
User->>ShareBtn : Click "Share your opinion"
ShareBtn->>API : GET /api/reviews/{reviewId}/recap
API-->>ShareBtn : PNG blob + filename
ShareBtn->>Modal : Open with PNG preview
User->>Modal : Click "Copy image"
Modal-->>User : Clipboard write or fallback download
```

**Diagram sources**
- [RecapShare.tsx:8](file://src/components/RecapShare.tsx#L8)
- [RecapShare.tsx:270](file://src/components/RecapShare.tsx#L270)
- [RecapShare.tsx:391](file://src/components/RecapShare.tsx#L391)

**Section sources**
- [RecapShare.tsx:8](file://src/components/RecapShare.tsx#L8)
- [RecapShare.tsx:270](file://src/components/RecapShare.tsx#L270)
- [RecapShare.tsx:391](file://src/components/RecapShare.tsx#L391)

### CreateListButton Integration
CreateListButton uses the `PILL_BUTTON_CLASS_NAME` from `recapButtonClasses.ts` for consistent "Create list" buttons:
- Renders as a Link when given an href (navbar usage)
- Renders as a button when used in editor sidebar
- Combines the pill class with optional custom className prop
- Includes a cards icon with proper spacing using the built-in gap-2

Key features:
- Supports both guest and authenticated user labels
- Provides deep linking functionality for guided list creation flow
- Maintains consistent visual appearance across different contexts

```mermaid
flowchart TD
Start(["CreateListButton renders"]) --> ImportPill["Import PILL_BUTTON_CLASS_NAME from recapButtonClasses.ts"]
ImportPill --> CheckProps{"Has href prop?"}
CheckProps --> |Yes| LinkRender["Render as Link with PILL_BUTTON_CLASS_NAME"]
CheckProps --> |No| ButtonRender["Render as button with PILL_BUTTON_CLASS_NAME"]
LinkRender --> AddIcon["Add cards icon with gap-2 spacing"]
ButtonRender --> AddIcon
AddIcon --> ShowLabel["Display localized label"]
```

**Diagram sources**
- [CreateListButton.tsx:5](file://src/components/CreateListButton.tsx#L5)
- [CreateListButton.tsx:44](file://src/components/CreateListButton.tsx#L44)
- [CreateListButton.tsx:62,72:62-72](file://src/components/CreateListButton.tsx#L62-L72)

**Section sources**
- [CreateListButton.tsx:5](file://src/components/CreateListButton.tsx#L5)
- [CreateListButton.tsx:44](file://src/components/CreateListButton.tsx#L44)
- [CreateListButton.tsx:62,72:62-72](file://src/components/CreateListButton.tsx#L62-L72)

## Dependency Analysis
- Single source of truth: `recapButtonClasses.ts`.
- Consumers:
  - DeckRecap imports all three base constants and composes them conditionally.
  - RecapShare imports and uses the `PILL_BUTTON_CLASS_NAME` constant directly.
  - CreateListButton imports and uses the `PILL_BUTTON_CLASS_NAME` constant directly.
- Coupling:
  - Low coupling: components depend only on exported strings.
  - High cohesion: styling logic is isolated from business logic.
  - Modular architecture: dedicated module for styling concerns.

```mermaid
graph LR
RBC["recapButtonClasses.ts<br/>Centralized Style Constants"] --> DR["DeckRecap.tsx<br/>Imports base + inactive/active"]
RBC --> RS["RecapShare.tsx<br/>Imports PILL_BUTTON_CLASS_NAME"]
RBC --> CLB["CreateListButton.tsx<br/>Imports PILL_BUTTON_CLASS_NAME"]
```

**Diagram sources**
- [recapButtonClasses.ts:5-12](file://src/components/recapButtonClasses.ts#L5-L12)
- [DeckRecap.tsx:10-13](file://src/components/DeckRecap.tsx#L10-L13)
- [RecapShare.tsx:8](file://src/components/RecapShare.tsx#L8)
- [CreateListButton.tsx:5](file://src/components/CreateListButton.tsx#L5)

**Section sources**
- [DeckRecap.tsx:10-13](file://src/components/DeckRecap.tsx#L10-L13)
- [RecapShare.tsx:8](file://src/components/RecapShare.tsx#L8)
- [CreateListButton.tsx:5](file://src/components/CreateListButton.tsx#L5)

## Performance Considerations
- Class composition is lightweight and computed during render; no heavy computations.
- Using Tailwind utility classes avoids custom CSS overhead.
- Disabled state uses opacity rather than complex transforms, keeping interactions smooth.
- Avoid excessive re-renders by memoizing derived values where appropriate (already present in DeckRecap for other logic).
- Centralized styling reduces repeated class concatenation across components.

## Troubleshooting Guide
Common issues and resolutions:
- Buttons look inconsistent:
  - Ensure consumers import from `recapButtonClasses.ts` instead of duplicating class strings.
  - Verify that inactive vs active classes are applied according to intended state.
  - For pill-shaped buttons, use `PILL_BUTTON_CLASS_NAME` directly instead of manually composing base + inactive classes.
- Hover effects not visible:
  - Confirm Tailwind is configured and the hover variants are included.
  - Check that parent elements do not disable pointer events or overflow clipping.
- Disabled state not dimming:
  - Ensure the disabled attribute is set on the button element so the built-in disabled opacity applies.
- Export modal actions misaligned:
  - RecapShare's pill button class is reused; verify it is combined with correct container classes.
- CreateListButton styling issues:
  - Ensure the pill class is properly combined with any custom className prop.
  - Verify that icon spacing works correctly with the built-in gap-2.
- **Sizing inconsistencies**:
  - All recap buttons now use consistent h-11 height and text-base font size for uniform appearance.
  - If custom sizing is needed, override the base class dimensions while maintaining the visual consistency.

**Section sources**
- [recapButtonClasses.ts:5-12](file://src/components/recapButtonClasses.ts#L5-L12)
- [DeckRecap.tsx:228-229](file://src/components/DeckRecap.tsx#L228-L229)
- [RecapShare.tsx:270,391:270-270](file://src/components/RecapShare.tsx#L270-L270)
- [CreateListButton.tsx:44](file://src/components/CreateListButton.tsx#L44)

## Conclusion
The recap button styling system provides a simple, maintainable way to keep all recap-related buttons visually consistent across the application. By extracting shared Tailwind class strings into a dedicated `recapButtonClasses.ts` module and introducing a dedicated pill variant constant, the codebase avoids duplication while remaining flexible for component-specific adjustments. The system now supports both granular control over individual styling aspects and convenient pre-composed pill buttons for common use cases, making it easier to maintain visual consistency throughout the application. The recent update to use h-11 height and text-base font size ensures consistent sizing across all pill-style buttons, improving visual harmony and accessibility. The modular architecture ensures that styling concerns are isolated and reusable across multiple components including DeckRecap, RecapShare, and CreateListButton.