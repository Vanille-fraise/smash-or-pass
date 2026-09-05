# Utility Components

<cite>
**Referenced Files in This Document**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [Deck.module.css](file://src/components/Deck.module.css)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [TopNav.module.css](file://src/components/TopNav.module.css)
- [EmojiContext.tsx](file://src/components/EmojiContext.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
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
10. [Appendices](#appendices)

## Introduction
This document provides comprehensive documentation for utility components that deliver supporting functionality across the application. It focuses on:
- Tooltip for contextual help and information display
- ModerationStatus for content review indicators and workflow states
- PlayListLink for embedded playlist functionality and external link handling
- CSS Modules for styling patterns, component-specific styles, and responsive design
- Emoji overlay functionality, swipe card animations, deck styling systems, and upload interface styling
- Examples of custom styling, theme integration, and performance optimization techniques for media-heavy components

The goal is to make these utilities approachable for both technical and non-technical readers while providing actionable guidance for customization and optimization.

## Project Structure
Utility components are organized under src/components with associated CSS Modules colocated alongside their implementations. Context providers (e.g., emoji context) live nearby to encapsulate shared state and behavior.

```mermaid
graph TB
subgraph "Components"
T["Tooltip.tsx"]
MS["ModerationStatus.tsx"]
PL["PlayListLink.tsx"]
SC["SwipeCard.tsx"]
D["Deck.tsx"]
IU["ImageUpload.tsx"]
EO["EmojiOverlay.module.css"]
SCM["SwipeCard.module.css"]
DM["Deck.module.css"]
IUM["ImageUpload.module.css"]
TNM["TopNav.module.css"]
EC["EmojiContext.tsx"]
end
T --> |"uses"| EC
SC --> |"styles"| SCM
D --> |"styles"| DM
IU --> |"styles"| IUM
PL --> |"external links"| T
MS --> |"workflow states"| T
```

**Diagram sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [Deck.module.css](file://src/components/Deck.module.css)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [TopNav.module.css](file://src/components/TopNav.module.css)
- [EmojiContext.tsx](file://src/components/EmojiContext.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)

**Section sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [Deck.module.css](file://src/components/Deck.module.css)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [TopNav.module.css](file://src/components/TopNav.module.css)
- [EmojiContext.tsx](file://src/components/EmojiContext.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)

## Core Components
- Tooltip: A lightweight, accessible tooltip for contextual help and information display. It supports positioning, triggers (hover/focus), and customizable content.
- ModerationStatus: Displays content review status and workflow states with clear visual indicators suitable for moderation dashboards and list views.
- PlayListLink: Renders a link or embedded player for playlists, handling external URLs safely and providing fallbacks when embeds are unavailable.

These components are designed to be reusable, composable, and theme-friendly. They integrate with global contexts where appropriate (e.g., emoji overlays).

**Section sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)

## Architecture Overview
The utility components follow a modular architecture:
- UI primitives (Tooltip, ModerationStatus, PlayListLink) encapsulate behavior and presentation
- CSS Modules provide scoped styles per component
- Contexts (e.g., emoji context) supply shared state and actions
- Media-heavy components (SwipeCard, Deck, ImageUpload) leverage optimized rendering and lazy loading strategies

```mermaid
graph TB
App["Application Pages"]
T["Tooltip"]
MS["ModerationStatus"]
PL["PlayListLink"]
SC["SwipeCard"]
D["Deck"]
IU["ImageUpload"]
EC["EmojiContext"]
Styles["CSS Modules"]
App --> T
App --> MS
App --> PL
App --> SC
App --> D
App --> IU
T --> EC
SC --> Styles
D --> Styles
IU --> Styles
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

## Detailed Component Analysis

### Tooltip Component
Purpose: Provide contextual help and information near interactive elements without cluttering the UI.

Key responsibilities:
- Trigger-based visibility (hover, focus, click)
- Positioning relative to the trigger element
- Accessibility attributes (aria-describedby, role, keyboard navigation)
- Customizable content and styling via props and CSS Modules

Usage patterns:
- Wrap any element to reveal helpful hints
- Use within forms, buttons, and data tables
- Combine with icons for compact guidance

Styling:
- Scoped via CSS Modules for isolation
- Responsive positioning adjustments for small screens
- Theme-aware color tokens for consistency

Accessibility:
- Keyboard support for focus management
- Screen reader announcements through aria attributes
- High contrast compatibility

Performance:
- Lightweight DOM updates
- Debounced hover interactions to avoid excessive reflows
- Lazy rendering of tooltip content when possible

Customization examples:
- Override colors using CSS variables
- Adjust animation duration and easing
- Change placement strategy (top, bottom, left, right)

**Section sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)

### ModerationStatus Component
Purpose: Indicate content review status and workflow states for moderation workflows.

Key responsibilities:
- Display status badges with semantic labels
- Support multiple states (e.g., pending, approved, rejected)
- Integrate with moderation actions (approve/reject)
- Provide tooltips for additional context

State model:
- Enumerated statuses mapped to visual indicators
- Transitions between states reflect workflow progression
- Consistent labeling for internationalization

Integration points:
- Used in moderation dashboards and list reviews
- Connects with API routes for status updates
- Works with notification context for user feedback

Styling:
- Color-coded badges for quick recognition
- Accessible contrast ratios
- Responsive sizing for mobile views

Performance:
- Minimal re-renders on state changes
- Memoized status calculations
- Optimized badge rendering for large lists

**Section sources**
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

### PlayListLink Component
Purpose: Handle playlist links with embedded player support and safe external link handling.

Key responsibilities:
- Detect supported playlist services
- Render embedded players when available
- Fallback to external links with security considerations
- Provide consistent UX across different platforms

Embedding logic:
- Service-specific iframe generation
- Parameter sanitization for safety
- Error handling for unsupported formats

External link handling:
- Safe URL validation
- Open-in-new-tab behavior
- Privacy-focused referrer policies

Styling:
- Consistent link appearance
- Embedded player container styling
- Loading states during embed initialization

Performance:
- Lazy loading of embeds
- Resource cleanup on unmount
- Memory leak prevention for iframes

**Section sources**
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)

### Emoji Overlay Functionality
Purpose: Provide animated emoji overlays for user interactions and feedback.

Key responsibilities:
- Manage emoji overlay state globally
- Animate emoji appearances and disappearances
- Coordinate with user gestures and events

Implementation:
- Context provider for centralized state
- CSS animations for smooth transitions
- Performance optimizations for frequent updates

Styling:
- Layered positioning system
- Z-index management to prevent conflicts
- Responsive scaling for different screen sizes

Integration:
- Works with swipe cards and other interactive elements
- Supports custom emoji sets
- Configurable animation durations

**Section sources**
- [EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [EmojiContext.tsx](file://src/components/EmojiContext.tsx)

### Swipe Card Animations
Purpose: Deliver smooth swipe interactions for card-based interfaces.

Key responsibilities:
- Touch and mouse gesture handling
- Animated card transformations
- Boundary detection and snap-back effects

Animation system:
- Hardware-accelerated transforms
- Easing functions for natural motion
- State-driven animation control

Styling:
- Card layout and spacing
- Shadow and elevation effects
- Responsive breakpoints for mobile

Performance:
- RequestAnimationFrame usage
- Debounced event listeners
- Memory-efficient animation cleanup

**Section sources**
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)

### Deck Styling Systems
Purpose: Provide consistent styling for card decks and collection views.

Key responsibilities:
- Grid and flexbox layouts
- Card stacking and overlap effects
- Responsive design patterns

Layout strategies:
- CSS Grid for complex arrangements
- Flexbox for flexible card positioning
- Container queries for component-level responsiveness

Visual design:
- Consistent spacing and typography
- Color schemes and brand alignment
- Dark mode support

Performance:
- Efficient reflow avoidance
- Virtual scrolling for large decks
- Image optimization techniques

**Section sources**
- [Deck.module.css](file://src/components/Deck.module.css)
- [Deck.tsx](file://src/components/Deck.tsx)

### Upload Interface Styling
Purpose: Create intuitive and accessible file upload experiences.

Key responsibilities:
- Drag-and-drop file handling
- Progress indication and error feedback
- Preview generation for supported formats

Interface design:
- Clear visual hierarchy
- Accessible form controls
- Mobile-friendly touch targets

Styling patterns:
- Drop zone highlighting
- File type indicators
- Progress bar animations

Performance:
- Client-side file validation
- Thumbnail generation optimization
- Memory management for large files

**Section sources**
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)

## Dependency Analysis
The utility components have minimal external dependencies but rely on internal contexts and CSS Modules for functionality.

```mermaid
graph TB
T["Tooltip"] --> EC["EmojiContext"]
MS["ModerationStatus"] --> T
PL["PlayListLink"] --> T
SC["SwipeCard"] --> SCM["SwipeCard.module.css"]
D["Deck"] --> DM["Deck.module.css"]
IU["ImageUpload"] --> IUM["ImageUpload.module.css"]
EO["EmojiOverlay.module.css"] --> EC
```

**Diagram sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [Deck.module.css](file://src/components/Deck.module.css)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [EmojiContext.tsx](file://src/components/EmojiContext.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)

**Section sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [Deck.module.css](file://src/components/Deck.module.css)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [EmojiContext.tsx](file://src/components/EmojiContext.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)

## Performance Considerations
For media-heavy components like SwipeCard, Deck, and ImageUpload:
- Use lazy loading for images and embeds
- Implement virtual scrolling for large collections
- Optimize animations with hardware acceleration
- Debounce user interactions to reduce reflows
- Clean up event listeners and timers on component unmount
- Use CSS containment for isolated components
- Leverage browser caching for static assets

## Troubleshooting Guide
Common issues and solutions:
- Tooltip positioning problems: Check container overflow and z-index conflicts
- Embed loading failures: Verify URL format and service availability
- Animation jank: Ensure transforms are used instead of layout properties
- Memory leaks: Confirm proper cleanup of event listeners and intervals
- Style conflicts: Verify CSS Module scoping and class name uniqueness

## Conclusion
The utility components provide essential functionality for contextual help, content moderation, playlist embedding, and media interactions. By following the documented patterns for styling, performance optimization, and accessibility, developers can create consistent, high-quality user experiences across the application.

## Appendices

### Custom Styling Examples
- Override CSS variables for theme integration
- Use CSS modules for component-specific overrides
- Implement dark mode with media queries and CSS variables

### Theme Integration Patterns
- Centralize color tokens in CSS custom properties
- Use semantic class names for maintainability
- Test contrast ratios for accessibility compliance

### Performance Optimization Techniques
- Implement intersection observers for lazy loading
- Use requestAnimationFrame for smooth animations
- Profile component rendering with React DevTools
- Optimize bundle size with code splitting and tree shaking