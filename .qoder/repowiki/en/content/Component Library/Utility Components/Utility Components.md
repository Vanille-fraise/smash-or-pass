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
- [entranceAnimation.ts](file://src/lib/entranceAnimation.ts)
- [globals.css](file://src/app/globals.css)
- [ImageRepositionOverlay.tsx](file://src/components/ImageRepositionOverlay.tsx)
- [RepositionButton.tsx](file://src/components/RepositionButton.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)
- [GoatMedal.tsx](file://src/components/GoatMedal.tsx)
- [YouVsEveryoneOverlay.tsx](file://src/components/preview/YouVsEveryoneOverlay.tsx)
- [Modal.tsx](file://src/components/Modal.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
</cite>

## Update Summary
**Changes Made**
- Replaced modal-based ImageRepositionEditor with new overlay-based ImageRepositionOverlay component featuring gesture controls, zoom functionality, and improved UX
- Updated documentation to reflect the unified modal button typography system using recapButtonClasses
- Enhanced image repositioning system documentation with new overlay architecture
- Added comprehensive coverage of gesture-based interactions and portal rendering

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
- ImageDropPreview for comprehensive image upload and editing capabilities
- **New ImageRepositionOverlay component providing gesture-based image repositioning with zoom controls and improved UX**
- GoatMedal component for unpopular opinions display
- YouVsEveryoneOverlay component for crowd consensus statistics visualization
- CSS Modules for styling patterns, component-specific styles, and responsive design
- Emoji overlay functionality, swipe card animations, deck styling systems, and upload interface styling
- Unified modal button typography system for consistent UI elements
- Examples of custom styling, theme integration, and performance optimization techniques for media-heavy components

The goal is to make these utilities approachable for both technical and non-technical readers while providing actionable guidance for customization and optimization.

## Project Structure
Utility components are organized under src/components with associated CSS Modules colocated alongside their implementations. Context providers (e.g., emoji context) live nearby to encapsulate shared state and behavior. The enhanced ImageDropPreview component now serves as a comprehensive image upload interface with integrated overlay-based repositioning editor functionality. New components like GoatMedal and YouVsEveryoneOverlay provide specialized functionality for opinion display and crowd statistics visualization.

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
EA["entranceAnimation.ts"]
GC["globals.css"]
IRO["ImageRepositionOverlay.tsx"]
RB["RepositionButton.tsx"]
RCB["RemoveCrossButton.tsx"]
GM["GoatMedal.tsx"]
YVEO["YouVsEveryoneOverlay.tsx"]
MOD["Modal.tsx"]
RBC["recapButtonClasses.ts"]
end
T --> |"uses"| EC
IDP --> |"uses"| IRO
IDP --> |"provides"| SC
IDP --> |"provides"| D
IDP --> |"integrates"| RB
IDP --> |"uses"| RCB
PL --> |"external links"| T
PL --> |"animation system"| EA
MS --> |"workflow states"| T
EA --> GC
IRO --> |"gesture controls"| IDP
IRO --> |"portal rendering"| MOD
RB --> |"UI interaction"| IDP
RCB --> |"alwaysVisible prop"| IDP
GM --> |"unpopular opinions"| YVEO
YVEO --> |"crowd stats"| GM
MOD --> |"modal system"| RBC
```

**Diagram sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImageRepositionOverlay.tsx](file://src/components/ImageRepositionOverlay.tsx)
- [RepositionButton.tsx](file://src/components/RepositionButton.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)
- [GoatMedal.tsx](file://src/components/GoatMedal.tsx)
- [YouVsEveryoneOverlay.tsx](file://src/components/preview/YouVsEveryoneOverlay.tsx)
- [Modal.tsx](file://src/components/Modal.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [Deck.module.css](file://src/components/Deck.module.css)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [TopNav.module.css](file://src/components/TopNav.module.css)
- [EmojiContext.tsx](file://src/components/EmojiContext.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [entranceAnimation.ts](file://src/lib/entranceAnimation.ts)
- [globals.css](file://src/app/globals.css)

**Section sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImageRepositionOverlay.tsx](file://src/components/ImageRepositionOverlay.tsx)
- [RepositionButton.tsx](file://src/components/RepositionButton.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)
- [GoatMedal.tsx](file://src/components/GoatMedal.tsx)
- [YouVsEveryoneOverlay.tsx](file://src/components/preview/YouVsEveryoneOverlay.tsx)
- [Modal.tsx](file://src/components/Modal.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [Deck.module.css](file://src/components/Deck.module.css)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [TopNav.module.css](file://src/components/TopNav.module.css)
- [EmojiContext.tsx](file://src/components/EmojiContext.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [entranceAnimation.ts](file://src/lib/entranceAnimation.ts)
- [globals.css](file://src/app/globals.css)

## Core Components
- Tooltip: A lightweight, accessible tooltip for contextual help and information display. It supports positioning, triggers (hover/focus), and customizable content.
- ModerationStatus: Displays content review status and workflow states with clear visual indicators suitable for moderation dashboards and list views.
- PlayListLink: Renders a link or embedded player for playlists, handling external URLs safely and providing fallbacks when embeds are unavailable. Supports the shared entrance animation system through style prop forwarding for smooth, cascading list item animations.
- ImageDropPreview: Provides consistent drag-and-drop, file picker, and clipboard paste functionality with integrated overlay-based image repositioning editor, crop functionality, and advanced editing capabilities. Supports both portrait (3:4) and square (1:1) aspect ratios with professional-grade cropping tools.
- **ImageRepositionOverlay**: New overlay-based image repositioning system featuring gesture controls, pinch-to-zoom, wheel zoom, keyboard navigation, and portal rendering for seamless user experience.
- GoatMedal: Displays an animated medal marker for unpopular opinions, providing visual feedback when user opinions differ from crowd consensus. Features interactive spin animation and accessibility support.
- YouVsEveryoneOverlay: Shows crowd consensus statistics with a clean panel design, displaying vote percentages, counts, and minority opinion indicators. Integrates seamlessly with recap interfaces.

These components are designed to be reusable, composable, and theme-friendly. They integrate with global contexts where appropriate (e.g., emoji overlays) and leverage the shared animation system for consistent user experience.

**Section sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [ImageRepositionOverlay.tsx](file://src/components/ImageRepositionOverlay.tsx)
- [GoatMedal.tsx](file://src/components/GoatMedal.tsx)
- [YouVsEveryoneOverlay.tsx](file://src/components/preview/YouVsEveryoneOverlay.tsx)

## Architecture Overview
The utility components follow a modular architecture:
- UI primitives (Tooltip, ModerationStatus, PlayListLink, ImageDropPreview, ImageRepositionOverlay, GoatMedal, YouVsEveryoneOverlay) encapsulate behavior and presentation
- CSS Modules provide scoped styles per component
- Contexts (e.g., emoji context) supply shared state and actions
- Media-heavy components (SwipeCard, Deck, ImageUpload) leverage optimized rendering and lazy loading strategies
- Shared upload utilities (ImageDropPreview) provide consistent user experience with integrated overlay-based repositioning system
- **New overlay-based image repositioning system (ImageRepositionOverlay) built on gesture controls and portal rendering**
- Opinion display system (GoatMedal + YouVsEveryoneOverlay) for crowd consensus visualization
- Shared animation system (entranceAnimation.ts) provides consistent staggered animations for lists and grids
- **Unified modal button typography system (recapButtonClasses.ts) for consistent UI elements**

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
EA["entranceAnimation.ts"]
GC["globals.css"]
IRO["ImageRepositionOverlay"]
RB["RepositionButton"]
RCB["RemoveCrossButton"]
GM["GoatMedal"]
YVEO["YouVsEveryoneOverlay"]
MOD["Modal"]
RBC["recapButtonClasses.ts"]
App --> T
App --> MS
App --> PL
App --> IDP
App --> SC
App --> D
App --> IU
App --> GM
App --> YVEO
T --> EC
PL --> EA
EA --> GC
IDP --> Styles
IDP --> IRO
IDP --> RB
IDP --> RCB
SC --> Styles
D --> Styles
IU --> Styles
GM --> |"unpopular opinions"| YVEO
YVEO --> |"crowd stats"| GM
MOD --> |"modal system"| RBC
IRO --> |"gesture controls"| IDP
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

### Enhanced PlayListLink Component
Purpose: Handle playlist links with embedded player support, safe external link handling, and smooth entrance animations for consistent user experience.

Key responsibilities:
- Detect supported playlist services
- Render embedded players when available
- Fallback to external links with security considerations
- Provide consistent UX across different platforms
- Support entrance animation system through style prop forwarding for cascading list animations

Animation system integration:
- Style prop forwarding allows hosts to apply staggered entrance animations
- Compatible with fadeUpStaggerStyle utility for consistent cascade timing
- Smooth transitions that work seamlessly with the shared animation system
- Performance optimized to avoid layout thrashing during animations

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
- Animation-ready structure that works with entrance animations

Performance:
- Lazy loading of embeds
- Resource cleanup on unmount
- Memory leak prevention for iframes
- Optimized animation performance through CSS transforms and opacity

Usage patterns:
- List grid items with staggered entrance animations
- Dashboard cards with smooth fade-up effects
- Any interface requiring consistent entry animations

**Section sources**
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [entranceAnimation.ts](file://src/lib/entranceAnimation.ts)
- [globals.css](file://src/app/globals.css)

### Enhanced ImageDropPreview Component
Purpose: Provide a unified interface for image uploads with drag-and-drop, file picker, clipboard paste capabilities, and overlay-based image repositioning editor. Supports both portrait (3:4) and square (1:1) aspect ratios for different use cases.

Key responsibilities:
- Drag-and-drop file handling with visual feedback
- File picker integration with accessibility support
- Clipboard paste functionality for images
- Upload progress indication and error handling
- Preview rendering with customizable display options
- Aspect ratio variants (portrait for cards, square for thumbnails)
- Integrated overlay-based image repositioning editor with gesture controls
- Professional cropping tools with zoom and precision controls

Props interface:
- `value`: Current image URL or undefined for empty state
- `onChange`: Callback for value changes
- `variant`: "portrait" (3:4), "square" (1:1), or "circle" aspect ratio
- `disabled`: Controls interaction state
- `uploadFilename`: Optional filename base for processing
- `renderPreview`: Custom preview renderer function
- `className`: Additional CSS classes

Features:
- Drag-and-drop zone with visual highlighting
- File picker with accessibility features (keyboard navigation, screen reader support)
- Clipboard paste button for pasting images from clipboard
- Upload progress indicator during file processing
- Remove functionality with cross button overlay
- Responsive design adapting to different screen sizes
- Theme integration using Tailwind CSS classes
- Overlay-based image repositioning editor with gesture controls
- Crop functionality with aspect ratio preservation
- Pinch-to-zoom and wheel zoom controls
- Keyboard navigation support (arrow keys, Enter, Escape)

Implementation details:
- Uses `useClipboardImage` hook for clipboard functionality
- Integrates with `processAndUploadImage` for server-side processing
- Leverages React hooks for state management and side effects
- Integrates ImageRepositionOverlay for advanced cropping capabilities
- Uses RepositionButton for consistent UI interactions
- Leverages RemoveCrossButton with alwaysVisible prop support
- Provides consistent UX across card creation and list thumbnail editing

Usage patterns:
- Card visual editor (portrait variant with custom preview)
- List thumbnail editor (square variant with default preview)
- Any interface requiring image upload with consistent UX and editing capabilities

Accessibility:
- Keyboard navigation support (Tab, Enter, Space)
- Screen reader announcements
- Focus management
- ARIA attributes for better assistive technology support
- Focus management for repositioning editor
- Keyboard shortcuts for cropping operations

Performance:
- Efficient file type validation
- Optimized upload processing
- Memory management for large files
- Debounced event handlers
- Optimized overlay rendering with react-dom portals
- Efficient state management for editor sessions

**Section sources**
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)

### ImageRepositionOverlay Component
**Updated** - New overlay-based image repositioning system replacing the previous modal-based approach

Purpose: Provide an immersive, gesture-driven image repositioning experience rendered as a portal overlay. Features include pinch-to-zoom, wheel zoom, arrow key panning, rule-of-thirds grid, and shape-aware cropping for both circular and rounded rectangle frames.

Key responsibilities:
- **Gesture-based image manipulation** with pointer events, touch gestures, and mouse interactions
- **Portal rendering** to ensure proper z-index layering over parent modals and panels
- **Shape-aware cropping** supporting both circular (profile avatars) and rounded rectangle (cards/thumbnails) frames
- **Rule-of-thirds composition grid** for professional image positioning
- **Keyboard accessibility** with arrow key panning, Enter confirmation, and Escape cancellation
- **Zoom controls** with wheel zoom, pinch-to-zoom, and range constraints (1x to 4x)

Props interface:
- `src`: Full uncropped source image (object URL or data URL)
- `frameRect`: On-screen viewport rectangle for the crop window
- `shape`: "circle" for profile avatars or "rounded" for cards/thumbnails
- `initialRect`: Previously confirmed crop area to resume from
- `onConfirm`: Callback reporting current crop area in natural-source pixels
- `onCancel`: Handler for canceling the repositioning operation
- `confirmTitle`: Button label for confirmation action
- `cancelTitle`: Button label for cancel action
- `busy`: Loading state to disable confirm button

Features:
- **Pinch-to-zoom** with multi-touch gesture support
- **Wheel zoom** centered on cursor position
- **Arrow key panning** for precise positioning
- **Touch and mouse drag** for image panning
- **Shape-aware dimming** with box-shadow hole effect outside the frame
- **Rule-of-thirds grid overlay** for composition guidance
- **Portal rendering** using react-dom createPortal for proper stacking context
- **Responsive frame tracking** that follows the preview container during resize/scroll
- **Professional cropping pipeline** returning accurate CropRect coordinates

Implementation details:
- Built on native pointer events for consistent cross-device interaction
- Uses requestAnimationFrame-compatible rendering with tick-based state updates
- Implements geometric calculations for cover scaling and offset clamping
- Maintains view state (zoom, offsetX, offsetY) for smooth interactions
- Handles complex multi-pointer scenarios for pinch gestures
- Integrates with parent components for crop validation and upload processing

Styling:
- **Fixed positioning** with high z-index for overlay behavior
- **Shape-aware dimming** using box-shadow technique for perfect frame masking
- **Grid overlay** with subtle white lines for composition guidance
- **Button positioning** pinned to frame corners with proper pointer event handling
- **Smooth transformations** using CSS transforms for optimal performance

Integration patterns:
- **Inline overlay mode** within ImageDropPreview for seamless editing experience
- **Full-screen modal mode** within ImageUpload for dedicated editing sessions
- **State synchronization** with parent components for crop validation
- **Initial rect restoration** for editing previously cropped images
- **Busy state handling** for upload progress indication

Performance considerations:
- **Efficient canvas rendering** for smooth zoom and pan operations
- **Memory management** for large image handling
- **Debounced state updates** for optimal performance
- **Optimized touch events** for mobile devices
- **Portal rendering** avoids DOM reflow issues with parent containers

**Section sources**
- [ImageRepositionOverlay.tsx](file://src/components/ImageRepositionOverlay.tsx)

### RepositionButton Component
Purpose: Provide a consistent UI button that serves dual purpose - opening the repositioning editor (pen icon) and confirming crop changes (check icon).

Key responsibilities:
- Dual-state button with pen/check icons
- Hover-revealed behavior when idle
- Always visible behavior when editing
- Consistent positioning within image containers
- Accessibility support with proper ARIA attributes

Props interface:
- `editing`: false = pen (open editor), true = check (confirm crop)
- `title`: Button title for accessibility and tooltips
- `onClick`: Click handler for button interactions
- `disabled`: Controls button interaction state
- `positionClass`: Custom positioning class for flexible layout

Features:
- Pen icon for opening repositioning editor
- Check icon for confirming crop changes
- Hover-revealed behavior when not in editing mode
- Always visible behavior when in editing mode
- Flexible positioning with customizable CSS classes
- Disabled state support with visual feedback

Styling:
- Consistent pill-shaped design matching RemoveCrossButton
- Background transparency with hover effects
- Smooth transitions between states
- Responsive sizing for different screen sizes
- Z-index management for proper layering

Integration patterns:
- Companion to RemoveCrossButton for consistent UI
- Positioned within image containers using absolute positioning
- State-driven icon switching based on editing mode
- Accessible button semantics with proper roles and labels

**Section sources**
- [RepositionButton.tsx](file://src/components/RepositionButton.tsx)

### Enhanced RemoveCrossButton Component
Purpose: Provide a grey-transparent, hover-revealed cross button for removing images, now with enhanced visibility control for editor modes.

Key responsibilities:
- Hover-revealed removal button for clean UI
- Always visible mode for editor contexts
- Analytics tracking support
- Pointer event handling for touch devices
- Consistent styling across application

Props interface:
- `title`: Button title for accessibility and tooltips
- `onClick`: Click handler for removal actions
- `onPointerDown`: Pointer event handler for touch devices
- `analyticsId`: Analytics tracking identifier
- `analyticsRef`: Analytics reference string
- `alwaysVisible`: Force button visibility (for editor modes)

Features:
- Hover-revealed behavior by default
- Always visible mode when alwaysVisible prop is true
- Analytics integration for usage tracking
- Touch device support with pointer events
- Consistent styling with other UI elements

Implementation details:
- Conditional opacity based on alwaysVisible prop
- Group-hover integration for hover-revealed behavior
- Z-index management for proper layering
- Accessibility compliance with proper ARIA attributes

Use cases:
- Standard image removal with hover-revealed behavior
- Editor cancellation with always visible cross button
- Consistent UI across different image interfaces

**Section sources**
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)

### GoatMedal Component
**New** - Animated medal marker for unpopular opinions display

Purpose: Display an interactive medal marker that indicates when a user's opinion differs from the crowd consensus. Provides engaging visual feedback with a jump-and-spin animation when clicked.

Key responsibilities:
- **Unpopular opinion indicator** with animated medal display
- **Interactive feedback** through click-triggered animations
- **Accessibility compliance** with proper ARIA attributes and keyboard support
- **Event propagation control** to prevent interference with parent card interactions
- **Animation restart mechanism** for repeated engagement

Props interface:
- `label`: String label for accessibility and tooltip display

Features:
- **Animated medal display** with drop-shadow effects
- **Jump-and-spin animation** triggered by user clicks
- **Event propagation prevention** to avoid interfering with card pin functionality
- **Remount-based animation restart** for consistent animation playback
- **Responsive positioning** at top-right corner of parent containers
- **Accessibility support** with proper ARIA labels and keyboard navigation

Implementation details:
- Built with React state management for animation key tracking
- Uses CSS Modules for scoped styling and animations
- Implements event.stopPropagation() to prevent click events from reaching parent elements
- Leverages CSS keyframe animations for smooth 3D rotation effects
- Includes reduced motion support for accessibility compliance

Styling:
- **Professional medal appearance** with drop-shadow effects
- **Smooth 3D rotation animation** with cubic-bezier easing
- **Responsive sizing** with fixed height and auto width
- **Z-index management** for proper layering over parent elements
- **Reduced motion support** for accessibility compliance

Integration patterns:
- **Recap card integration** for displaying unpopular opinions
- **Overlay positioning** within card containers
- **Animation coordination** with other card interactions
- **Theme compatibility** with existing design system

**Section sources**
- [GoatMedal.tsx](file://src/components/GoatMedal.tsx)
- [GoatMedal.module.css](file://src/components/GoatMedal.module.css)

### YouVsEveryoneOverlay Component
**New** - Crowd consensus statistics visualization overlay

Purpose: Display crowd consensus statistics in a clean, informative panel that shows how the majority voted compared to individual user opinions. Provides visual indicators for minority opinions and vote distribution.

Key responsibilities:
- **Crowd statistics display** with percentage breakdowns
- **Minority opinion detection** and visual indicators
- **Vote count visualization** with progress bars
- **Accessible design** with proper semantic markup
- **Responsive layout** adapting to different screen sizes

Props interface:
- `verdict`: User's verdict ("smash" or "pass")
- `smashes`: Number of smash votes from crowd
- `passes`: Number of pass votes from crowd
- `total`: Total number of votes

Features:
- **Percentage calculation** for crowd voting distribution
- **Minority opinion flagging** with amber alien indicator
- **Progress bar visualization** showing vote split
- **Vote count display** with heart and X symbols
- **Empty state handling** for no-vote scenarios
- **Consistent styling** with app design tokens

Implementation details:
- Calculates crowd percentages based on total votes
- Determines minority status by comparing user verdict with crowd majority
- Uses neutral threshold (50%) for popularity determination
- Implements flat color scheme following design guidelines
- Provides semantic HTML structure for accessibility

Styling:
- **Dark-themed panel** with semi-transparent background
- **Progress bar visualization** with green (smash) and red (pass) colors
- **Typography hierarchy** with size and weight variations
- **Spacing and alignment** for optimal readability
- **Ring borders** for visual separation from background

Integration patterns:
- **Recap interface integration** as overlay component
- **Stat computation sharing** with other recap components
- **Design system compliance** with established color tokens
- **Responsive behavior** for various container sizes

**Section sources**
- [YouVsEveryoneOverlay.tsx](file://src/components/preview/YouVsEveryoneOverlay.tsx)

### Unified Modal Button Typography System
**New** - Centralized button styling system for consistent UI elements across modals and applications

Purpose: Provide a single source of truth for button typography and styling used throughout the application's modal system and other UI components. Ensures visual consistency and maintainability.

Key responsibilities:
- **Centralized typography definitions** for all button text elements
- **Consistent styling patterns** across modals, pills, and action buttons
- **Theme compatibility** with existing design system
- **Maintainable styling architecture** reducing code duplication

Core constants:
- `BUTTON_TEXT_CLASS`: Base typography class (text-base font-bold)
- `RECAP_BUTTON_BASE_CLASS`: Foundation for all recap-style buttons
- `RECAP_BUTTON_INACTIVE_CLASS`: Default button state styling
- `RECAP_BUTTON_ACTIVE_CLASS`: Active/selected button state styling
- `PILL_BUTTON_CLASS_NAME`: Rounded pill button variant with icon support

Implementation details:
- Single source of truth for button typography (line 8)
- Comprehensive styling constants for different button variants
- Integration with Tailwind CSS utility classes
- Support for disabled states and hover effects
- Consistent spacing and sizing across all button types

Usage patterns:
- Modal action buttons (ConfirmationModal, AuthModal, etc.)
- Recap page buttons and pills
- TextButton component styling
- Share/export buttons throughout the application
- Create list buttons in editor sidebar and navbar

Styling characteristics:
- **Bold typography** for clear readability
- **Consistent sizing** with h-11 height for standard buttons
- **Border styling** with zinc color palette
- **Hover effects** with brightness and color transitions
- **Disabled states** with opacity reduction
- **Drop shadow effects** for depth and emphasis

Integration points:
- All modal components import and use BUTTON_TEXT_CLASS
- TextButton component uses unified styling
- ConfirmationModal, AuthModal, EditProfileModal, and other modals
- Recap page buttons and interactive elements
- Share/export functionality buttons

**Section sources**
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [Modal.tsx](file://src/components/Modal.tsx)
- [TextButton.tsx](file://src/components/TextButton.tsx)
- [ConfirmationModal.tsx](file://src/components/ConfirmationModal.tsx)

### Entrance Animation System
Purpose: Provide a centralized animation system for creating smooth, cascading entrance effects across lists and grids throughout the application.

Key responsibilities:
- Consistent timing for all entrance animations
- Staggered delays for sequential item appearances
- Performance optimization for large lists and grids
- Accessibility support with reduced motion preferences

Animation configuration:
- FADE_UP_STAGGER_STEP_MS: 25ms delay between consecutive items
- FADE_UP_MAX_STAGGER_ITEMS: 15 items maximum for optimal performance
- fadeUpStaggerStyle(): Utility function for calculating animation delays
- CSS keyframes: Smooth fade-up effect with translateY and opacity transitions

Implementation details:
- Mathematical delay calculation based on item index
- Delay saturation to prevent excessive waiting for large lists
- CSS containment for improved rendering performance
- Reduced motion support for accessibility compliance

Integration patterns:
- PlayListLink integration through style prop forwarding
- Grid and list applications for consistent user experience
- Component composition with existing animation classes
- Theme compatibility with existing design system

Performance considerations:
- Hardware acceleration through CSS transforms
- Memory efficient delay calculations
- Batched updates for smooth animations
- Optimized for large datasets with delay capping

**Section sources**
- [entranceAnimation.ts](file://src/lib/entranceAnimation.ts)
- [globals.css](file://src/app/globals.css)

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

### Enhanced Upload Interface Styling
Purpose: Create intuitive and accessible file upload experiences with consistent drag-and-drop, file picker, clipboard paste capabilities, and overlay-based image repositioning tools.

Key responsibilities:
- Shared drag-and-drop functionality via ImageDropPreview component
- Consistent file picker integration across different interfaces
- Clipboard paste support for enhanced user experience
- Progress indication and error feedback
- Preview generation for supported formats
- Integrated overlay-based image repositioning editor with gesture controls
- Professional cropping tools with zoom and precision controls

Interface design:
- Unified upload interface through ImageDropPreview
- Clear visual hierarchy with drop zone highlighting
- Accessible form controls with keyboard navigation
- Mobile-friendly touch targets
- Overlay-based repositioning editor for immersive editing
- Consistent button styling with RepositionButton and RemoveCrossButton

Styling patterns:
- Aspect ratio variants (portrait 3:4, square 1:1, circle for avatars)
- Drop zone highlighting with visual feedback
- File type indicators and progress bars
- Responsive design for different screen sizes
- Overlay editor styling with dark theme
- Consistent button positioning and hover effects

Integration points:
- Card visual editor uses portrait variant with custom preview
- List thumbnail editor uses square variant with standard preview
- Custom render functions allow for specialized preview displays
- ImageRepositionOverlay integration for advanced cropping
- RepositionButton for consistent UI interactions
- RemoveCrossButton with alwaysVisible prop support

Performance:
- Client-side file validation
- Thumbnail generation optimization
- Memory management for large files
- Efficient upload processing pipeline
- Optimized overlay rendering with react-dom portals
- Efficient state management for editor sessions

**Section sources**
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [ImageRepositionOverlay.tsx](file://src/components/ImageRepositionOverlay.tsx)
- [RepositionButton.tsx](file://src/components/RepositionButton.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)

## Dependency Analysis
The utility components have minimal external dependencies but rely on internal contexts and CSS Modules for functionality. The enhanced PlayListLink component integrates with the entrance animation system, and the ImageDropPreview component includes comprehensive integration with the overlay-based repositioning system, clipboard functionality, and enhanced upload infrastructure. New components like GoatMedal and YouVsEveryoneOverlay provide specialized functionality for opinion display and crowd statistics visualization. The unified modal button typography system provides consistent styling across all modal components.

```mermaid
graph TB
T["Tooltip"] --> EC["EmojiContext"]
MS["ModerationStatus"] --> T
PL["PlayListLink"] --> T
PL --> EA["entranceAnimation.ts"]
EA --> GC["globals.css"]
IDP["ImageDropPreview"] --> UCI["useClipboardImage"]
IDP --> IU["ImageUpload"]
IDP --> IRO["ImageRepositionOverlay"]
IDP --> RB["RepositionButton"]
IDP --> RCB["RemoveCrossButton"]
ELM["EditListThumbnailModal"] --> IDP
SC["SwipeCard"] --> SCM["SwipeCard.module.css"]
D["Deck"] --> DM["Deck.module.css"]
IU["ImageUpload"] --> IUM["ImageUpload.module.css"]
EO["EmojiOverlay.module.css"] --> EC
GM["GoatMedal"] --> GMC["GoatMedal.module.css"]
YVEO["YouVsEveryoneOverlay"] --> GM
MOD["Modal"] --> RBC["recapButtonClasses.ts"]
RBC --> |"button typography"| MOD
IRO --> |"portal rendering"| MOD
```

**Diagram sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImageRepositionOverlay.tsx](file://src/components/ImageRepositionOverlay.tsx)
- [RepositionButton.tsx](file://src/components/RepositionButton.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)
- [GoatMedal.tsx](file://src/components/GoatMedal.tsx)
- [YouVsEveryoneOverlay.tsx](file://src/components/preview/YouVsEveryoneOverlay.tsx)
- [Modal.tsx](file://src/components/Modal.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [useClipboardImage.ts](file://src/hooks/useClipboardImage.ts)
- [EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [Deck.module.css](file://src/components/Deck.module.css)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [EmojiContext.tsx](file://src/components/EmojiContext.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [entranceAnimation.ts](file://src/lib/entranceAnimation.ts)
- [globals.css](file://src/app/globals.css)

**Section sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [ImageRepositionOverlay.tsx](file://src/components/ImageRepositionOverlay.tsx)
- [RepositionButton.tsx](file://src/components/RepositionButton.tsx)
- [RemoveCrossButton.tsx](file://src/components/RemoveCrossButton.tsx)
- [GoatMedal.tsx](file://src/components/GoatMedal.tsx)
- [YouVsEveryoneOverlay.tsx](file://src/components/preview/YouVsEveryoneOverlay.tsx)
- [Modal.tsx](file://src/components/Modal.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [useClipboardImage.ts](file://src/hooks/useClipboardImage.ts)
- [EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [Deck.module.css](file://src/components/Deck.module.css)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [EmojiContext.tsx](file://src/components/EmojiContext.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [entranceAnimation.ts](file://src/lib/entranceAnimation.ts)
- [globals.css](file://src/app/globals.css)

## Performance Considerations
For media-heavy components like SwipeCard, Deck, and ImageUpload:
- Use lazy loading for images and embeds
- Implement virtual scrolling for large collections
- Optimize animations with hardware acceleration
- Debounce user interactions to reduce reflows
- Clean up event listeners and timers on component unmount
- Use CSS containment for isolated components
- Leverage browser caching for static assets

Enhanced considerations for animated components:
- Entrance animation system optimization: Utilizes CSS transforms and opacity for GPU acceleration
- Staggered animation performance: Delay capping prevents excessive waiting for large lists
- PlayListLink animation integration: Style prop forwarding avoids unnecessary re-renders
- Reduced motion support: Respects user preferences for accessibility
- Memory efficient: Mathematical delay calculations minimize memory overhead

New considerations for ImageDropPreview and overlay-based repositioning system:
- Efficient file type validation before processing
- Optimized upload pipeline integration
- Memory management for large image files
- Debounced drag-and-drop event handlers
- Efficient clipboard image processing
- **Optimized overlay rendering with react-dom portals**
- **Efficient gesture event handling for pinch-to-zoom and wheel zoom**
- **Portal rendering performance optimization**
- **Efficient state management for editor sessions**

New considerations for GoatMedal and YouVsEveryoneOverlay:
- **Minimal DOM manipulation** for smooth animations
- **Efficient state updates** for animation triggers
- **CSS-only animations** for better performance
- **Memory-efficient event handling** for click interactions
- **Optimized rendering** for overlay components
- **Reduced motion support** for accessibility compliance

## Troubleshooting Guide
Common issues and solutions:
- Tooltip positioning problems: Check container overflow and z-index conflicts
- Embed loading failures: Verify URL format and service availability
- Animation jank: Ensure transforms are used instead of layout properties
- Memory leaks: Confirm proper cleanup of event listeners and intervals
- Style conflicts: Verify CSS Module scoping and class name uniqueness
- Entrance animation issues: 
  - Staggered animations not working: Verify fadeUpStaggerStyle is applied correctly
  - Animation delays too long: Check index values and delay calculations
  - Reduced motion not respected: Verify prefers-reduced-motion media query
- PlayListLink animation integration: 
  - Style prop not applying: Ensure host component passes style prop correctly
  - Animation conflicts: Check for conflicting CSS rules or transform properties
- ImageDropPreview issues: 
  - Drag-and-drop not working: Check file type validation and browser permissions
  - Clipboard paste failing: Verify browser support for clipboard API
  - Upload failures: Check network connectivity and server response
  - Preview not displaying: Verify image URL validity and CORS settings
- **ImageRepositionOverlay issues**:
  - Overlay not appearing: Verify portal rendering and z-index conflicts
  - Gesture controls not working: Check pointer event listeners and touch support
  - Zoom not functioning: Verify wheel event handling and pinch gesture detection
  - Frame tracking issues: Ensure frameRect is properly calculated and updated
  - Shape-aware dimming not working: Check box-shadow technique and border-radius
  - Keyboard navigation issues: Verify event listener registration and key handling
  - Portal rendering conflicts: Check parent container overflow and stacking context
- **Unified modal button typography issues**:
  - Inconsistent button styling: Verify BUTTON_TEXT_CLASS import and usage
  - Missing button styles: Check recapButtonClasses.ts imports in modal components
  - Theme conflicts: Ensure consistent Tailwind CSS configuration
- **GoatMedal issues**:
  - Animation not triggering: Verify click event propagation is stopped
  - Medal not visible: Check z-index and positioning within parent container
  - Animation not restarting: Verify key state management for remounting
  - Accessibility issues: Ensure proper ARIA labels are provided
- **YouVsEveryoneOverlay issues**:
  - Statistics not calculating: Verify vote data is properly passed
  - Minority indicator not showing: Check verdict comparison logic
  - Layout issues: Verify container positioning and z-index
  - Empty state handling: Ensure proper no-votes scenario display

## Conclusion
The utility components provide essential functionality for contextual help, content moderation, playlist embedding, and media interactions. The enhanced ImageDropPreview component now includes a comprehensive overlay-based image repositioning system built on gesture controls and portal rendering, providing professional-grade cropping and positioning tools with improved user experience. The new ImageRepositionOverlay component replaces the previous modal-based approach with a more immersive, gesture-driven editing experience. The unified modal button typography system ensures consistent styling across all modal components. The new GoatMedal component offers animated feedback for unpopular opinions, while YouVsEveryoneOverlay provides clear visualization of crowd consensus statistics. By following the documented patterns for styling, performance optimization, and accessibility, developers can create consistent, high-quality user experiences with advanced image editing capabilities and opinion display features across the application.

## Appendices

### Custom Styling Examples
- Override CSS variables for theme integration
- Use CSS modules for component-specific overrides
- Implement dark mode with media queries and CSS variables
- Customize ImageDropPreview: Use className prop for additional styling, implement custom renderPreview for specialized displays
- **Customize ImageRepositionOverlay**: Modify gesture sensitivity, adjust zoom ranges, customize grid overlay appearance
- Customize RepositionButton: Override button styling, customize icon colors
- Customize RemoveCrossButton: Modify alwaysVisible behavior, adjust hover effects
- **Customize unified modal button typography**: Modify BUTTON_TEXT_CLASS, adjust button variants, customize color schemes
- **Customize GoatMedal**: Modify animation timing, adjust medal sizing, change animation effects
- **Customize YouVsEveryoneOverlay**: Adjust panel styling, modify progress bar appearance, customize minority indicator

### Theme Integration Patterns
- Centralize color tokens in CSS custom properties
- Use semantic class names for maintainability
- Test contrast ratios for accessibility compliance
- ImageDropPreview theme support: Leverages Tailwind CSS classes for consistent theming
- **Overlay-based repositioning editor theme support**: Dark theme with zinc color palette
- **Unified modal button typography theme support**: Consistent styling across all modal components
- Consistent button styling across all editing interfaces
- **GoatMedal theme support**: Uses existing design tokens for consistent appearance
- **YouVsEveryoneOverlay theme support**: Follows app color scheme with green/red verdict tokens

### Performance Optimization Techniques
- Implement intersection observers for lazy loading
- Use requestAnimationFrame for smooth animations
- Profile component rendering with React DevTools
- Optimize bundle size with code splitting and tree shaking
- ImageDropPreview optimizations: Efficient file processing, memory management, and debounced event handling
- **Overlay-based repositioning optimizations**: Efficient portal rendering, optimized gesture event handling, and memory management
- **Unified button typography optimizations**: Reduced CSS duplication and improved maintainability
- Editor session optimizations: Debounced state updates, efficient focus management
- **GoatMedal optimizations**: CSS-only animations, minimal DOM manipulation, efficient event handling
- **YouVsEveryoneOverlay optimizations**: Efficient calculations, minimal re-renders, optimized rendering

### Enhanced ImageDropPreview Usage Examples
- Basic implementation with default preview
- Custom preview rendering for card interfaces
- Square variant for list thumbnails
- Circle variant for profile avatars
- Integration with form submission workflows
- Handling upload errors and loading states
- **Overlay-based repositioning editor integration**: Opening overlay, handling gesture interactions, managing crop validation
- Advanced cropping workflows: Pinch-to-zoom, wheel zoom, keyboard navigation, touch gestures

### ImageRepositionOverlay Implementation Examples
- Basic overlay integration within ImageDropPreview
- Custom shape configurations (circle vs rounded)
- Initial crop restoration for editing existing images
- Gesture customization and sensitivity adjustment
- State synchronization with parent components
- Portal rendering optimization

### Unified Modal Button Typography Usage
- Import BUTTON_TEXT_CLASS from recapButtonClasses
- Apply consistent styling across modal components
- Customize button variants and colors
- Maintain theme consistency across application

### RepositionButton and RemoveCrossButton Usage
- Consistent button styling across interfaces
- Hover-revealed vs always-visible behaviors
- Positioning within image containers
- Accessibility considerations

### GoatMedal Implementation Examples
- Basic usage with label prop
- Integration with recap cards
- Custom styling overrides
- Animation customization
- Accessibility implementation

### YouVsEveryoneOverlay Implementation Examples
- Basic usage with vote data
- Integration with recap interfaces
- Custom styling modifications
- Statistical calculation understanding
- Minority opinion handling

### Advanced Gesture-Based Cropping Workflows
- Professional-grade image editing with gesture controls
- Rule-of-thirds grid for composition guidance
- Touch gesture support for mobile devices
- Keyboard navigation for accessibility
- Pinch-to-zoom and wheel zoom controls
- Precision positioning with arrow key panning
- Crop validation and server-side processing

### Opinion Display Integration Examples
- Combining GoatMedal with YouVsEveryoneOverlay
- Creating comprehensive opinion feedback interfaces
- Implementing crowd consensus visualization
- Building interactive opinion indicators
- Designing accessible opinion display systems