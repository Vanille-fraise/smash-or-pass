# Recap Button Styling System

<cite>
**Referenced Files in This Document**
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [RecapShare.tsx](file://src/components/RecapShare.tsx)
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
This document explains the recap button styling system used across the recap-related UI components. The system centralizes shared Tailwind class strings for pill-shaped buttons, ensuring consistent appearance and behavior for:
- The “Show Stats” / “Unpopular Opinions” toggle
- The popularity sort control
- The floating “Share your opinion” export button
- The copy image action inside the recap export modal

The design goal is to avoid duplicated class strings and provide a single source of truth for recap button visuals.

## Project Structure
The styling system lives in a small dedicated module and is consumed by two React components that render recap UI:
- A centralized style constants file exports base, inactive, and active button classes.
- `DeckRecap` uses these classes for its stats controls.
- `RecapShare` uses them for its floating share button and modal copy action.

```mermaid
graph TB
subgraph "Styling"
RBC["recapButtonClasses.ts"]
end
subgraph "Components"
DR["DeckRecap.tsx"]
RS["RecapShare.tsx"]
end
RBC --> DR
RBC --> RS
```

**Diagram sources**
- [recapButtonClasses.ts:1-10](file://src/components/recapButtonClasses.ts#L1-L10)
- [DeckRecap.tsx:1-20](file://src/components/DeckRecap.tsx#L1-L20)
- [RecapShare.tsx:1-15](file://src/components/RecapShare.tsx#L1-L15)

**Section sources**
- [recapButtonClasses.ts:1-10](file://src/components/recapButtonClasses.ts#L1-L10)
- [DeckRecap.tsx:1-20](file://src/components/DeckRecap.tsx#L1-L20)
- [RecapShare.tsx:1-15](file://src/components/RecapShare.tsx#L1-L15)

## Core Components
- Style constants module:
  - Base class: shared layout, sizing, border, typography, transitions, disabled state, and subtle shadow.
  - Inactive class: default light background with hover emphasis.
  - Active class: dark background with brightened hover effect.
- Consumers:
  - DeckRecap: builds composite className strings combining base + variant classes for its controls.
  - RecapShare: builds a pill button class using base + inactive for its floating share button and modal copy action.

Key responsibilities:
- Centralize visual tokens (colors, borders, spacing, shadows).
- Provide clear inactive vs active states.
- Allow consumers to extend with component-specific modifiers (e.g., width, padding, icons).

**Section sources**
- [recapButtonClasses.ts:1-10](file://src/components/recapButtonClasses.ts#L1-L10)
- [DeckRecap.tsx:227-228](file://src/components/DeckRecap.tsx#L227-L228)
- [RecapShare.tsx:36](file://src/components/RecapShare.tsx#L36)

## Architecture Overview
The styling architecture is intentionally minimal:
- One module defines reusable class strings.
- Components import and compose those strings into final className values.
- No runtime CSS-in-JS or theme object; pure Tailwind composition.

```mermaid
classDiagram
class RecapButtonStyles {
+RECAP_BUTTON_BASE_CLASS : string
+RECAP_BUTTON_INACTIVE_CLASS : string
+RECAP_BUTTON_ACTIVE_CLASS : string
}
class DeckRecap {
+unpopularOpinionsButtonClassName : string
+sortButtonClassName : string
}
class RecapShare {
+PILL_BUTTON_CLASS_NAME : string
}
RecapButtonStyles <.. DeckRecap : "imports"
RecapButtonStyles <.. RecapShare : "imports"
```

**Diagram sources**
- [recapButtonClasses.ts:4-9](file://src/components/recapButtonClasses.ts#L4-L9)
- [DeckRecap.tsx:227-228](file://src/components/DeckRecap.tsx#L227-L228)
- [RecapShare.tsx:36](file://src/components/RecapShare.tsx#L36)

## Detailed Component Analysis

### Style Constants Module
Exports three Tailwind class strings:
- Base class provides:
  - Flexbox centering, fixed height, text size, bold weight
  - Border and drop-shadow for depth
  - Transition effects and disabled opacity
- Inactive class provides:
  - Light background and text color
  - Hover border and background changes
- Active class provides:
  - Dark background and text color
  - Brightness increase on hover

Usage pattern:
- Combine base with either inactive or active depending on state.
- Add component-specific modifiers like rounded-full, width, padding, or icon gaps.

**Section sources**
- [recapButtonClasses.ts:1-10](file://src/components/recapButtonClasses.ts#L1-L10)

### DeckRecap Integration
DeckRecap composes button classes for:
- Unpopular opinions toggle: base + rounded-full + padding + conditional active/inactive based on whether unpopular opinions are shown.
- Sort control: base + fixed width + rounded-full + active when not in default sort mode.

Behavioral notes:
- The “Show Stats” button toggles between loading, initial load, and already-loaded states.
- The sort button cycles through default, ascending, and descending modes.
- Both buttons reuse the same visual language via the shared classes.

```mermaid
flowchart TD
Start(["Render DeckRecap"]) --> BuildClasses["Build className strings<br/>using RECAP_BUTTON_*_CLASS"]
BuildClasses --> UnpopularBtn["Unpopular Opinions Button"]
BuildClasses --> SortBtn["Sort Button"]
UnpopularBtn --> ToggleState{"Stats loaded and showing unpopular?"}
ToggleState --> |Yes| ActiveClass["Apply ACTIVE class"]
ToggleState --> |No| InactiveClass["Apply INACTIVE class"]
SortBtn --> SortMode{"Sort mode == DEFAULT?"}
SortMode --> |Yes| InactiveClass
SortMode --> |No| ActiveClass
ActiveClass --> RenderUI["Render buttons"]
InactiveClass --> RenderUI
```

**Diagram sources**
- [DeckRecap.tsx:227-228](file://src/components/DeckRecap.tsx#L227-L228)

**Section sources**
- [DeckRecap.tsx:227-228](file://src/components/DeckRecap.tsx#L227-L228)

### RecapShare Integration
RecapShare uses the shared classes for:
- Floating “Share your opinion” button: base + inactive + rounded-full + gap + padding.
- Modal copy image button: same pill class as above.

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
- [RecapShare.tsx:352-385](file://src/components/RecapShare.tsx#L352-L385)
- [RecapShare.tsx:260-290](file://src/components/RecapShare.tsx#L260-L290)

**Section sources**
- [RecapShare.tsx:36](file://src/components/RecapShare.tsx#L36)
- [RecapShare.tsx:352-385](file://src/components/RecapShare.tsx#L352-L385)
- [RecapShare.tsx:260-290](file://src/components/RecapShare.tsx#L260-L290)

## Dependency Analysis
- Single source of truth: recapButtonClasses.ts.
- Consumers:
  - DeckRecap imports all three constants and composes them conditionally.
  - RecapShare imports base and inactive constants and composes a pill button class.
- Coupling:
  - Low coupling: components depend only on exported strings.
  - High cohesion: styling logic is isolated from business logic.

```mermaid
graph LR
RBC["recapButtonClasses.ts"] --> DR["DeckRecap.tsx"]
RBC --> RS["RecapShare.tsx"]
```

**Diagram sources**
- [recapButtonClasses.ts:4-9](file://src/components/recapButtonClasses.ts#L4-L9)
- [DeckRecap.tsx:10-13](file://src/components/DeckRecap.tsx#L10-L13)
- [RecapShare.tsx:8-11](file://src/components/RecapShare.tsx#L8-L11)

**Section sources**
- [DeckRecap.tsx:10-13](file://src/components/DeckRecap.tsx#L10-L13)
- [RecapShare.tsx:8-11](file://src/components/RecapShare.tsx#L8-L11)

## Performance Considerations
- Class composition is lightweight and computed during render; no heavy computations.
- Using Tailwind utility classes avoids custom CSS overhead.
- Disabled state uses opacity rather than complex transforms, keeping interactions smooth.
- Avoid excessive re-renders by memoizing derived values where appropriate (already present in DeckRecap for other logic).

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Buttons look inconsistent:
  - Ensure consumers import from recapButtonClasses.ts instead of duplicating class strings.
  - Verify that inactive vs active classes are applied according to intended state.
- Hover effects not visible:
  - Confirm Tailwind is configured and the hover variants are included.
  - Check that parent elements do not disable pointer events or overflow clipping.
- Disabled state not dimming:
  - Ensure the disabled attribute is set on the button element so the built-in disabled opacity applies.
- Export modal actions misaligned:
  - RecapShare’s pill button class is reused; verify it is combined with correct container classes.

**Section sources**
- [recapButtonClasses.ts:1-10](file://src/components/recapButtonClasses.ts#L1-L10)
- [DeckRecap.tsx:227-228](file://src/components/DeckRecap.tsx#L227-L228)
- [RecapShare.tsx:36](file://src/components/RecapShare.tsx#L36)

## Conclusion
The recap button styling system provides a simple, maintainable way to keep all recap-related buttons visually consistent. By centralizing shared Tailwind class strings and composing them conditionally in consuming components, the codebase avoids duplication while remaining flexible for component-specific adjustments.

[No sources needed since this section summarizes without analyzing specific files]