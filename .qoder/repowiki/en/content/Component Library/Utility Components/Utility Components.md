# Utility Components

<cite>
**Referenced Files in This Document**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [useClipboardImage.ts](file://src/hooks/useClipboardImage.ts)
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

## Update Summary
**Changes Made**
- Added comprehensive documentation for the new ImageDropPreview component (187 lines)
- Updated project structure to include ImageDropPreview as a core utility component
- Enhanced upload interface section with shared drag-and-drop functionality
- Added clipboard paste integration and file picker capabilities
- Updated dependency analysis to reflect new component relationships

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
- **ImageDropPreview for consistent drag-and-drop, file picker, and clipboard paste functionality**
- CSS Modules for styling patterns, component-specific styles, and responsive design
- Emoji overlay functionality, swipe card animations, deck styling systems, and upload interface styling
- Examples of custom styling, theme integration, and performance optimization techniques for media-heavy components

The goal is to make these utilities approachable for both technical and non-technical readers while providing actionable guidance for customization and optimization.

## Project Structure
Utility components are organized under src/components with associated CSS Modules colocated alongside their implementations. Context providers (e.g., emoji context) live nearby to encapsulate shared state and behavior. The new ImageDropPreview component serves as a shared utility for image upload interactions across the application.

```mermaid
graph TB
subgraph "Components"
T["Tooltip.tsx"]
MS["ModerationStatus.tsx"]
PL["PlayListLink.tsx"]
IDP["ImageDropPreview.tsx"]
ELM["EditListThumbnailModal.tsx"]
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
IDP --> |"uses"| ELM
IDP --> |"provides"| SC
IDP --> |"provides"| D
PL --> |"external links"| T
MS --> |"workflow states"| T
```

**Diagram sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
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
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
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
- **ImageDropPreview**: Provides consistent drag-and-drop, file picker, and clipboard paste functionality for both card visuals and list thumbnails with portrait and square variants.

These components are designed to be reusable, composable, and theme-friendly. They integrate with global contexts where appropriate (e.g., emoji overlays).

**Section sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)

## Architecture Overview
The utility components follow a modular architecture:
- UI primitives (Tooltip, ModerationStatus, PlayListLink, ImageDropPreview) encapsulate behavior and presentation
- CSS Modules provide scoped styles per component
- Contexts (e.g., emoji context) supply shared state and actions
- Media-heavy components (SwipeCard, Deck, ImageUpload) leverage optimized rendering and lazy loading strategies
- Shared upload utilities (ImageDropPreview) provide consistent user experience across different interfaces

```mermaid
graph TB
App["Application Pages"]
T["Tooltip"]
MS["ModerationStatus"]
PL["PlayListLink"]
IDP["ImageDropPreview"]
SC["SwipeCard"]
D["Deck"]
IU["ImageUpload"]
EC["EmojiContext"]
Styles["CSS Modules"]
App --> T
App --> MS
App --> PL
App --> IDP
App --> SC
App --> D
App --> IU
T --> EC
IDP --> Styles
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

### ImageDropPreview Component
**Updated** - New shared component providing consistent image upload functionality

Purpose: Provide a unified interface for image uploads with drag-and-drop, file picker, and clipboard paste capabilities. Supports both portrait (3:4) and square (1:1) aspect ratios for different use cases.

Key responsibilities:
- Drag-and-drop file handling with visual feedback
- File picker integration with accessibility support
- Clipboard paste functionality for images
- Upload progress indication and error handling
- Preview rendering with customizable display options
- Aspect ratio variants (portrait for cards, square for thumbnails)

Props interface:
- `value`: Current image URL or undefined for empty state
- `onChange`: Callback for value changes
- `variant`: "portrait" (3:4) or "square" (1:1) aspect ratio
- `disabled`: Controls interaction state
- `uploadFilename`: Optional filename base for processing
- `renderPreview`: Custom preview renderer function
- `className`: Additional CSS classes

Features:
- **Drag-and-drop zone** with visual highlighting
- **File picker** with accessibility features (keyboard navigation, screen reader support)
- **Clipboard paste** button for pasting images from clipboard
- **Upload progress** indicator during file processing
- **Remove functionality** with cross button overlay
- **Responsive design** adapting to different screen sizes
- **Theme integration** using Tailwind CSS classes

Implementation details:
- Uses `useClipboardImage` hook for clipboard functionality
- Integrates with `processAndUploadImage` for server-side processing
- Leverages React hooks for state management and side effects
- Provides consistent UX across card creation and list thumbnail editing

Usage patterns:
- Card visual editor (portrait variant with custom preview)
- List thumbnail editor (square variant with default preview)
- Any interface requiring image upload with consistent UX

Accessibility:
- Keyboard navigation support (Tab, Enter, Space)
- Screen reader announcements
- Focus management
- ARIA attributes for better assistive technology support

Performance:
- Efficient file type validation
- Optimized upload processing
- Memory management for large files
- Debounced event handlers

**Section sources**
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)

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
**Updated** - Enhanced with shared ImageDropPreview functionality

Purpose: Create intuitive and accessible file upload experiences with consistent drag-and-drop, file picker, and clipboard paste capabilities.

Key responsibilities:
- **Shared drag-and-drop functionality** via ImageDropPreview component
- **Consistent file picker integration** across different interfaces
- **Clipboard paste support** for enhanced user experience
- Progress indication and error feedback
- Preview generation for supported formats

Interface design:
- **Unified upload interface** through ImageDropPreview
- Clear visual hierarchy with drop zone highlighting
- Accessible form controls with keyboard navigation
- Mobile-friendly touch targets

Styling patterns:
- **Aspect ratio variants** (portrait 3:4, square 1:1)
- Drop zone highlighting with visual feedback
- File type indicators and progress bars
- Responsive design for different screen sizes

Integration points:
- **Card visual editor** uses portrait variant with custom preview
- **List thumbnail editor** uses square variant with standard preview
- **Custom render functions** allow for specialized preview displays

Performance:
- Client-side file validation
- Thumbnail generation optimization
- Memory management for large files
- Efficient upload processing pipeline

**Section sources**
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)

## Dependency Analysis
The utility components have minimal external dependencies but rely on internal contexts and CSS Modules for functionality. The new ImageDropPreview component integrates with existing upload infrastructure and clipboard functionality.

```mermaid
graph TB
T["Tooltip"] --> EC["EmojiContext"]
MS["ModerationStatus"] --> T
PL["PlayListLink"] --> T
IDP["ImageDropPreview"] --> UCI["useClipboardImage"]
IDP --> IU["ImageUpload"]
ELM["EditListThumbnailModal"] --> IDP
SC["SwipeCard"] --> SCM["SwipeCard.module.css"]
D["Deck"] --> DM["Deck.module.css"]
IU["ImageUpload"] --> IUM["ImageUpload.module.css"]
EO["EmojiOverlay.module.css"] --> EC
```

**Diagram sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [useClipboardImage.ts](file://src/hooks/useClipboardImage.ts)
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
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [useClipboardImage.ts](file://src/hooks/useClipboardImage.ts)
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

**New considerations for ImageDropPreview:**
- Efficient file type validation before processing
- Optimized upload pipeline integration
- Memory management for large image files
- Debounced drag-and-drop event handlers
- Efficient clipboard image processing

## Troubleshooting Guide
Common issues and solutions:
- Tooltip positioning problems: Check container overflow and z-index conflicts
- Embed loading failures: Verify URL format and service availability
- Animation jank: Ensure transforms are used instead of layout properties
- Memory leaks: Confirm proper cleanup of event listeners and intervals
- Style conflicts: Verify CSS Module scoping and class name uniqueness
- **ImageDropPreview issues**: 
  - Drag-and-drop not working: Check file type validation and browser permissions
  - Clipboard paste failing: Verify browser support for clipboard API
  - Upload failures: Check network connectivity and server response
  - Preview not displaying: Verify image URL validity and CORS settings

## Conclusion
The utility components provide essential functionality for contextual help, content moderation, playlist embedding, and media interactions. The new ImageDropPreview component significantly enhances the upload experience by providing a consistent, accessible interface for image uploads across the application. By following the documented patterns for styling, performance optimization, and accessibility, developers can create consistent, high-quality user experiences across the application.

## Appendices

### Custom Styling Examples
- Override CSS variables for theme integration
- Use CSS modules for component-specific overrides
- Implement dark mode with media queries and CSS variables
- **Customize ImageDropPreview**: Use className prop for additional styling, implement custom renderPreview for specialized displays

### Theme Integration Patterns
- Centralize color tokens in CSS custom properties
- Use semantic class names for maintainability
- Test contrast ratios for accessibility compliance
- **ImageDropPreview theme support**: Leverages Tailwind CSS classes for consistent theming

### Performance Optimization Techniques
- Implement intersection observers for lazy loading
- Use requestAnimationFrame for smooth animations
- Profile component rendering with React DevTools
- Optimize bundle size with code splitting and tree shaking
- **ImageDropPreview optimizations**: Efficient file processing, memory management, and debounced event handling

### ImageDropPreview Usage Examples
- Basic implementation with default preview
- Custom preview rendering for card interfaces
- Square variant for list thumbnails
- Integration with form submission workflows
- Handling upload errors and loading states