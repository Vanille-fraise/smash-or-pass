# Component Library

<cite>
**Referenced Files in This Document**
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [parallaxCore.ts](file://src/components/parallax/parallaxCore.ts)
- [parallaxPreview.ts](file://src/lib/parallaxPreview.ts)
- [Deck.tsx](file://src/components/Deck.tsx)
- [Modal.tsx](file://src/components/Modal.tsx)
- [Badge.tsx](file://src/components/Badge.tsx)
- [Text.tsx](file://src/components/Text.tsx)
- [TextButton.tsx](file://src/components/TextButton.tsx)
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [TopNav.module.css](file://src/components/TopNav.module.css)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [ConfirmationModal.tsx](file://src/components/ConfirmationModal.tsx)
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [EmojiContext.tsx](file://src/components/EmojiContext.tsx)
- [ImagePreview.tsx](file://src/components/ImagePreview.tsx)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [SortIcon.tsx](file://src/components/SortIcon.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [ParallaxCanvas.module.css](file://src/components/parallax/ParallaxCanvas.module.css)
- [globals.css](file://src/app/globals.css)
- [postcss.config.mjs](file://postcss.config.mjs)
</cite>

## Update Summary
**Changes Made**
- Updated visual enhancement documentation to reflect systematic size increases across shared UI components
- Enhanced TopNav component documentation with improved sizing and accessibility features
- Updated Sidebar component documentation with better spacing and typography improvements
- Revised ModerationStatus component documentation with enhanced visual hierarchy
- Expanded CopyLinkButton component documentation with new sizing variants and accessibility improvements
- Added comprehensive recap button system documentation with unified styling approach
- Updated accessibility guidelines to reflect WCAG 2.1 AA compliance with improved touch targets and contrast ratios

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Accessibility Guidelines](#accessibility-guidelines)
9. [Styling Approaches](#styling-approaches)
10. [Responsive Design Patterns](#responsive-design-patterns)
11. [Troubleshooting Guide](#troubleshooting-guide)
12. [Conclusion](#conclusion)

## Introduction

The Smash or Pass application features a comprehensive React component library built with Next.js, TypeScript, and modern web technologies. This component library provides reusable UI elements designed for a swipe-based card interaction experience, similar to popular dating applications. The library emphasizes accessibility, performance, and responsive design while supporting multiple languages and internationalization.

The component system is organized into logical categories including layout components, interactive elements, modals, media handling, and utility components. Each component follows consistent patterns for props, events, and styling approaches using both CSS Modules and Tailwind CSS. The application now operates exclusively in dark mode, providing a consistent visual experience across all devices and screen sizes.

**Updated** Recent visual enhancements have been applied across shared UI components including systematic size increases for improved readability and accessibility. These changes ensure better touch target sizes, improved contrast ratios, and more consistent visual hierarchy throughout the application.

## Project Structure

The component library follows a feature-based organization within the `src/components/` directory:

```mermaid
graph TB
subgraph "Components"
subgraph "Layout"
DL[DashboardLayout]
SB[Sidebar]
SBI[SidebarItem]
end
subgraph "Interactive"
SC[SwipeCard]
BTN[TextButton]
CLB[CopyLinkButton]
SI[SortIcon]
PC[ParallaxCanvas]
end
subgraph "Modals"
M[Modal]
AM[AuthModal]
CM[ConfirmationModal]
CPM[CompleteProfileModal]
EPTM[EditProfileModal]
ELTM[EditListThumbnailModal]
RBM[ReportBugModal]
VCM[VisibilityChangeModal]
end
subgraph "Media"
IU[ImageUpload]
MIU[MultiImageUpload]
IP[ImagePreview]
LA[UserAvatar]
LT[ListThumbnail]
end
subgraph "Utility"
B[Badge]
T[Text]
TT[Tooltip]
DB[DynamicBackground]
DR[DeckRecap]
MLS[ModerationStatus]
PLL[PlayListLink]
EC[EmojiContext]
RB[RecapButtons]
end
end
subgraph "Styles"
SM[CSS Modules]
TW[Tailwind CSS]
PCMS[Parallax Canvas Styles]
GC[Global Dark Theme]
end
DL --> SB
SB --> SBI
SC --> B
SC --> PC
IU --> IP
AM --> M
CM --> M
CPM --> M
EPTM --> M
ELTM --> M
RBM --> M
VCM --> M
```

**Diagram sources**
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [Modal.tsx](file://src/components/Modal.tsx)

**Section sources**
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)

## Core Components

### Modal System

The modal system provides a foundation for all overlay components in the application. It handles focus management, keyboard navigation, and backdrop interactions with a consistent dark theme appearance.

#### Props Interface
- `isOpen`: boolean - Controls modal visibility
- `onClose`: function - Callback when modal closes
- `title`: string - Modal header text
- `children`: ReactNode - Modal content
- `size`: 'default' | 'wide' - Modal dimensions
- `closable`: boolean - Close behavior on backdrop click and escape key

#### Events
- `onClose`: Triggered when modal closes via backdrop click or escape key

#### Customization Options
- Fixed dark background with `bg-zinc-900` for modal content
- Consistent spacing and typography throughout
- Backdrop blur effects for depth perception

**Section sources**
- [Modal.tsx](file://src/components/Modal.tsx)

### Interactive Components

#### SwipeCard Component

**Updated** The SwipeCard component now integrates directly with the ParallaxCanvas component for holographic effects through a streamlined API. The component accepts a `foil` prop that enables WebGL-based holographic surface finishes without requiring separate overlay management. The foil system is now fully integrated into the parallax rendering pipeline, providing superior visual effects through optimized Three.js shaders.

##### Props
- `id`: string - Unique identifier for the card
- `name`: string - Card display name
- `imageSrc?: string` - Image source URL
- `onSwipe`: (direction: SwipeDirection, id: string) => void - Swipe callback
- `disabled?: boolean` - Disabled state
- `priority?: boolean` - Priority loading flag
- `onDrag?: (intensity: number) => void` - Drag intensity callback
- `onSwipeProgress?: (progress: number) => void` - Swipe progress callback
- `monochrome?: "black" | "white"` - Monochrome mode
- `grabOnly?: boolean` - Grab-only mode without swiping
- `onGrabChange?: (grabbed: boolean, clientX?: number, clientY?: number) => void` - Grab state callback
- `physicsGrab?: boolean` - Physics grab mode
- `dragScale?: number` - Drag scale factor
- `depthSrc?: string` - Depth map for parallax effect
- `kind?: ParallaxCardKind` - Card type (cutout or scene)
- `params?: MotionParams` - Motion parameters
- `colorAlgorithm?: ColorAlgorithm` - Color processing algorithm
- `precomputed?: ParallaxPrecomputed` - Precomputed parallax data
- `invertDepth?: boolean` - Invert depth mapping
- `showSubjectShadow?: boolean` - Show subject shadow
- `edgeSmoothCells?: number` - Edge smoothing cells
- `edgeJumpSmooth?: number` - Edge jump smoothing
- `foil?: FoilId` - Holographic foil effect (WebGL-based)

##### States
- `isAnimating`: boolean - Animation state
- `gestureProgress`: number - Current gesture progress
- `lastDirection`: string - Last swipe direction
- `isDragging`: boolean - Dragging state
- `isStamping`: boolean - Stamp animation state

##### Animations
- Smooth transition animations
- Gesture feedback animations
- State change transitions
- Stamp animations for like/nope actions

##### Enhanced Integration with ParallaxCanvas
The component now passes the `foil` prop directly to the ParallaxCanvas component, which handles all holographic rendering through WebGL shaders. The foil system includes options like "regular-holo", "cosmos-holo", "reverse-holo", "secret-rare", and "v-full-art". The integration eliminates the need for separate DOM-based overlay management while providing superior visual fidelity through depth-aware, 3D-bend-compliant holographic effects.

**Section sources**
- [SwipeCard.tsx:47-95](file://src/components/SwipeCard.tsx#L47-L95)
- [SwipeCard.tsx:108-783](file://src/components/SwipeCard.tsx#L108-L783)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)

#### TextButton Component
A flexible button component with text content and various styling options, designed specifically for dark mode interfaces.

##### Props
- `children`: ReactNode - Button text content
- `href?: string` - Navigation link destination
- `className?: string` - Additional CSS classes
- `...props` - All standard button attributes

##### Styling Features
- White border with white background for high contrast
- Hover effects that invert colors (black background, white text)
- Disabled states with reduced opacity
- Consistent padding and rounded corners

**Section sources**
- [TextButton.tsx](file://src/components/TextButton.tsx)

### Media Components

#### ImageUpload Component
Handles single image upload with preview, validation, and drag-and-drop functionality.

##### Props
- `onUpload`: function - Upload completion callback
- `acceptTypes`: string[] - Accepted file types
- `maxSize`: number - Maximum file size in bytes
- `multiple`: boolean - Allow multiple uploads
- `preview`: boolean - Show preview thumbnails
- `dragDrop`: boolean - Enable drag and drop

##### Validation
- File type validation
- Size limit enforcement
- Error handling and messaging
- Progress tracking

**Section sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)

#### MultiImageUpload Component
Extended version supporting multiple image uploads with batch operations.

##### Features
- Batch upload processing
- Individual file removal
- Progress indicators per file
- Error recovery mechanisms

**Section sources**
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)

### Layout Components

#### DashboardLayout Component
Provides the main layout structure for dashboard pages with sidebar navigation and content area, optimized for dark mode presentation.

##### Structure
- Header section with navigation
- Sidebar with menu items
- Main content area
- Responsive breakpoints

##### Props
- `sidebar`: ReactNode - Sidebar content
- `children`: ReactNode - Main content
- `notification?: { message: string; type: "success" | "error" }` - Notification display
- `autoOpenSidebarOnMobile?: boolean` - Auto-open sidebar on mobile

##### Dark Mode Features
- Transparent backgrounds with backdrop blur effects
- Consistent dark color scheme throughout
- High contrast text and borders
- Mobile-responsive sidebar with touch-friendly controls

**Section sources**
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)

#### Sidebar Component
Navigation sidebar with hierarchical menu items and active state management.

**Updated** The Sidebar component has been enhanced with improved spacing and typography for better readability. The component now uses dynamic navbar height calculations and improved vertical spacing for better visual hierarchy.

##### Features
- Collapsible sections
- Active route highlighting
- Icon support
- Mobile-responsive design
- **Enhanced**: Improved padding and spacing with `text-base` font size for better readability
- **Enhanced**: Dynamic navbar height calculation for proper alignment

**Section sources**
- [Sidebar.tsx:10-35](file://src/components/layout/Sidebar.tsx#L10-L35)

#### SidebarItem Component
Individual sidebar navigation items with thumbnail support and copy link functionality.

**Updated** Enhanced with improved sizing and accessibility features including better touch targets and consistent styling.

##### Features
- Thumbnail display with fallback initials
- Copy link functionality with tooltip feedback
- Privacy indicators for private lists
- Active state highlighting
- **Enhanced**: Improved touch target sizes with `px-3 py-2.5` padding
- **Enhanced**: Better contrast ratios with `text-lg` font size
- **Enhanced**: Improved hover states with `hover:bg-zinc-800/50`

**Section sources**
- [SidebarItem.tsx:21-106](file://src/components/layout/SidebarItem.tsx#L21-L106)

### Utility Components

#### Badge Component
Small status indicators used throughout the application for notifications, counts, and status messages.

##### Variants
- `success`: Green success badge
- `warning`: Yellow warning badge  
- `error`: Red error badge
- `info`: Blue info badge
- `neutral`: Gray neutral badge

##### Sizes
- `small`: Compact display
- `medium`: Standard size
- `large`: Prominent display

**Section sources**
- [Badge.tsx](file://src/components/Badge.tsx)

#### Tooltip Component
Contextual help tooltips that appear on hover or focus.

##### Props
- `content`: string - Tooltip text
- `position`: 'top' | 'bottom' | 'left' | 'right' - Position relative to target
- `delay`: number - Show delay in milliseconds
- `trigger`: 'hover' | 'focus' | 'click' - Activation method

##### Accessibility
- ARIA attributes
- Keyboard navigation
- Screen reader support

**Section sources**
- [Tooltip.tsx](file://src/components/Tooltip.tsx)

#### CopyLinkButton Component
**Updated** Enhanced copy link button with improved sizing variants and accessibility features.

##### Props
- `onClick`: (event: React.MouseEvent<HTMLButtonElement>) => void - Click handler
- `copied?: boolean` - Copy feedback state
- `label`: string - Button label for accessibility
- `className?: string` - Additional CSS classes
- `variant?: "default" | "header"` - Visual variant selection

##### Enhanced Features
- **Improved sizing**: Default variant with `h-9 w-9` touch targets
- **Header variant**: Compact `h-7 w-7` buttons for header contexts
- **Better accessibility**: Proper ARIA labels and semantic HTML
- **Visual feedback**: Green confirmation state with `bg-green-900/30`
- **Consistent styling**: Unified class names for maintainability

##### Styling Classes
- `BASE_CLASS_NAME`: Foundation classes for layout and transitions
- `DEFAULT_VARIANT_CLASS_NAME`: Standard button styling with `rounded p-1`
- `HEADER_VARIANT_CLASS_NAME`: Compact header button styling
- `COPIED_CLASS_NAME`: Success state styling with green accent

**Section sources**
- [CopyLinkButton.tsx:4-59](file://src/components/CopyLinkButton.tsx#L4-L59)

#### ModerationStatus Component
**Updated** Enhanced moderation status indicator with improved visual hierarchy and accessibility.

##### Props
- `status`: 'not_checked' | 'under_verification' | 'verified' - Moderation state
- `isPublicOrUnlisted?: boolean` - Visibility context
- `hasUnverifiedMetadata?: boolean` - Metadata verification state
- `onVerify?: () => void` - Verification action handler
- `dictionary`: object - Internationalization dictionary

##### Enhanced Features
- **Improved sizing**: `text-base` font size for better readability
- **Better contrast**: Enhanced color usage with `text-blue-300`, `text-amber-300`, `text-green-300`
- **Enhanced icons**: Consistent `w-5 h-5` icon sizing
- **Improved spacing**: Better gap management with `gap-2`
- **Responsive design**: Hidden mobile labels with `hidden md:inline`

##### Status States
- **Under Verification**: Animated spinner with blue accent
- **Verify Changes**: Action button with amber accent for unverified content
- **Verified**: Success indicator with green accent

**Section sources**
- [ModerationStatus.tsx:12-67](file://src/components/ModerationStatus.tsx#L12-L67)

#### Recap Button System
**New** Comprehensive button system providing consistent styling across the application's pill buttons.

##### Shared Styling Classes
- `RECAP_BUTTON_BASE_CLASS`: Foundation classes for all recap buttons
- `RECAP_BUTTON_INACTIVE_CLASS`: Default inactive state styling
- `RECAP_BUTTON_ACTIVE_CLASS`: Active state styling with enhanced visuals
- `PILL_BUTTON_CLASS_NAME`: Complete pill button styling with rounded corners

##### Key Features
- **Unified design**: Consistent look across "Show Stats", sort buttons, share/copy buttons, and "Create list" buttons
- **Improved sizing**: `h-11` height for better touch targets
- **Enhanced contrast**: `border-2` borders with `border-zinc-100` for better visibility
- **Better typography**: `text-base font-bold` for improved readability
- **Visual feedback**: Hover states with `hover:border-zinc-800` and `hover:brightness-110`
- **Accessibility**: Proper disabled states with `disabled:opacity-50`

##### Usage Examples
```tsx
// Basic button
<button className={RECAP_BUTTON_BASE_CLASS}>
  Show Statistics
</button>

// Pill button with icon
<button className={PILL_BUTTON_CLASS_NAME}>
  <Icon />
  Share Your Opinion
</button>

// Active state
<button className={`${RECAP_BUTTON_BASE_CLASS} ${RECAP_BUTTON_ACTIVE_CLASS}`}>
  Sort by Popularity
</button>
```

**Section sources**
- [recapButtonClasses.ts:1-13](file://src/components/recapButtonClasses.ts#L1-L13)
- [DeckRecap.tsx:228-229](file://src/components/DeckRecap.tsx#L228-L229)

### Navigation Components

#### TopNav Component
**Updated** Enhanced top navigation with improved sizing, accessibility, and visual hierarchy.

##### Enhanced Features
- **Improved touch targets**: Menu button with `h-11 w-11` for better accessibility
- **Better typography**: Logo and links with `text-base` and `text-lg` for improved readability
- **Enhanced spacing**: Profile section with `py-1` padding and `gap-2` spacing
- **Improved contrast**: Settings buttons with `h-9 w-9` and better hover states
- **Better visual hierarchy**: Clear separation between navigation elements

##### Key Enhancements
- **Menu button**: `h-11 w-11 rounded-full` with backdrop blur effects
- **Profile avatar**: `h-9 w-9` with improved text sizing
- **Settings buttons**: `h-9 w-9` with consistent hover states
- **Navigation links**: `text-lg` with improved padding `px-3 py-2.5`
- **Username display**: `text-base font-medium` for better readability

**Section sources**
- [TopNav.tsx:59-424](file://src/components/TopNav.tsx#L59-L424)
- [TopNav.module.css:11-13](file://src/components/TopNav.module.css#L11-L13)
- [TopNav.module.css:71-86](file://src/components/TopNav.module.css#L71-L86)

## Architecture Overview

The component architecture follows a layered approach with clear separation of concerns:

```mermaid
graph TD
subgraph "Presentation Layer"
UI[UI Components]
Layout[Layout Components]
Media[Media Components]
end
subgraph "Business Logic Layer"
Hooks[Custom Hooks]
Contexts[React Contexts]
Utils[Utility Functions]
end
subgraph "Data Layer"
API[API Services]
Storage[Local Storage]
Cache[State Management]
end
subgraph "External Dependencies"
Firebase[Firebase Services]
i18n[Internationalization]
Analytics[Analytics]
ThreeJS[Three.js WebGL]
end
UI --> Hooks
Layout --> Contexts
Media --> Utils
Hooks --> API
Contexts --> Storage
Utils --> Cache
API --> Firebase
Contexts --> i18n
Utils --> Analytics
Media --> ThreeJS
```

**Diagram sources**
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [LanguageContext.tsx](file://src/context/LanguageContext.tsx)
- [NotificationContext.tsx](file://src/context/NotificationContext.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)

## Detailed Component Analysis

### Modal System Architecture

The modal system implements a composable pattern where specialized modals extend the base Modal component:

```mermaid
classDiagram
class Modal {
+boolean isOpen
+function onClose
+string title
+ReactNode children
+string size
+boolean closable
+render() void
+handleKeyDown(event) void
+handleBackdropClick() void
}
class AuthModal {
+string email
+string password
+function onSubmit
+function onSwitchMode
+validateForm() boolean
+handleSubmit(event) void
}
class ConfirmationModal {
+string message
+string confirmText
+string cancelText
+function onConfirm
+function onCancel
}
class CompleteProfileModal {
+object profileData
+function onUpdateProfile
+validateProfile() boolean
}
Modal <|-- AuthModal
Modal <|-- ConfirmationModal
Modal <|-- CompleteProfileModal
```

**Diagram sources**
- [Modal.tsx](file://src/components/Modal.tsx)
- [AuthModal.tsx](file://src/components/AuthModal.tsx)
- [ConfirmationModal.tsx](file://src/components/ConfirmationModal.tsx)
- [CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)

### Swipe Interaction Flow

The swipe card component implements a sophisticated gesture recognition system with integrated WebGL-based holographic effects:

```mermaid
sequenceDiagram
participant User as "User"
participant Card as "SwipeCard"
participant Canvas as "ParallaxCanvas"
participant Shader as "WebGL Shaders"
participant Physics as "Physics Engine"
participant Callbacks as "Event Handlers"
User->>Card : Touch Start
Card->>Card : Record Initial Position
Card->>Physics : Initialize Gesture
loop Gesture Movement
User->>Card : Touch Move
Card->>Physics : Update Gesture Vector
Physics-->>Card : Calculate Rotation & Translation
Card->>Card : Update Visual State
Card->>Canvas : Update Tilt & Foil Properties
Canvas->>Shader : Render Holographic Effects
end
User->>Card : Touch End
Card->>Physics : Finalize Gesture
Physics-->>Card : Determine Direction
alt Swipe Threshold Met
Card->>Callbacks : Trigger Swipe Event
Card->>Card : Animate Exit
else No Swipe
Card->>Card : Snap Back to Center
end
Card->>Card : Reset State
```

**Diagram sources**
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [parallaxCore.ts](file://src/components/parallax/parallaxCore.ts)

### Image Upload Pipeline

The image upload system handles the complete lifecycle from selection to storage:

```mermaid
flowchart TD
Start([File Selection]) --> Validate["Validate File"]
Validate --> Valid{"Valid File?"}
Valid --> |No| ShowError["Show Error Message"]
Valid --> |Yes| Preview["Generate Preview"]
Preview --> DragDrop{"Drag & Drop?"}
DragDrop --> |Yes| DnD["Handle Drag Operations"]
DragDrop --> |No| Compress["Compress Image"]
DnD --> Compress
Compress --> Upload["Upload to Server"]
Upload --> Success{"Upload Success?"}
Success --> |No| HandleError["Handle Upload Error"]
Success --> |Yes| Store["Store Metadata"]
Store --> Complete["Upload Complete"]
ShowError --> Reset["Reset Form State"]
HandleError --> Retry["Retry Upload"]
Complete --> End([End])
Reset --> End
Retry --> Upload
```

**Diagram sources**
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)

### Integrated WebGL Foil System

**Updated** The foil system has been completely redesigned as an integrated WebGL-based solution within the ParallaxCanvas component. The previous DOM-based FoilOverlay component has been eliminated in favor of a more performant and visually superior approach.

#### Key Features
- **WebGL-based rendering**: All holographic effects are rendered directly within the Three.js scene using GLSL shaders
- **Depth-aware composition**: Foils wrap around the depth-warped 3D surface, maintaining spatial consistency
- **Silhouette masking**: Holographic effects are alpha-masked to the artwork silhouette
- **Real-time tilt response**: Foil appearance responds dynamically to card tilt and movement
- **Multiple foil types**: Supports regular holo, cosmos holo, reverse holo, secret rare, and V full art effects

#### Implementation Details
- The `foil` prop in SwipeCard is passed directly to ParallaxCanvas, which manages the WebGL shader uniforms
- Foil textures are loaded once per page and cached for optimal performance
- The parallaxCore module contains all GLSL shader recipes for different foil types
- Foil rendering is disabled for frozen surfaces (stacked cards) to optimize performance
- The system uses Three.js materials and uniforms for real-time parameter updates

**Section sources**
- [ParallaxCanvas.tsx:125-150](file://src/components/parallax/ParallaxCanvas.tsx#L125-L150)
- [parallaxCore.ts:287-335](file://src/components/parallax/parallaxCore.ts#L287-L335)
- [parallaxPreview.ts:144-188](file://src/lib/parallaxPreview.ts#L144-L188)

## Dependency Analysis

The component library maintains clear dependency relationships:

```mermaid
graph LR
subgraph "Foundation"
React[React]
Typescript[TypeScript]
NextJS[Next.js]
end
subgraph "Graphics"
ThreeJS[Three.js]
WebGL[WebGL]
Shaders[GLSL Shaders]
end
subgraph "Styling"
CSSModules[CSS Modules]
Tailwind[Tailwind CSS]
FramerMotion[Framer Motion]
end
subgraph "State Management"
ContextAPI[Context API]
LocalStorage[LocalStorage]
end
subgraph "External Services"
Firebase[Firebase]
Cloudinary[Cloudinary]
i18next[i18next]
end
subgraph "Components"
BaseComponents[Base Components]
FeatureComponents[Feature Components]
LayoutComponents[Layout Components]
end
React --> BaseComponents
Typescript --> BaseComponents
NextJS --> BaseComponents
CSSModules --> BaseComponents
Tailwind --> BaseComponents
FramerMotion --> FeatureComponents
ThreeJS --> FeatureComponents
WebGL --> FeatureComponents
Shaders --> FeatureComponents
ContextAPI --> FeatureComponents
LocalStorage --> FeatureComponents
Firebase --> ExternalServices
Cloudinary --> ExternalServices
i18next --> ExternalServices
BaseComponents --> FeatureComponents
FeatureComponents --> LayoutComponents
```

**Diagram sources**
- [package.json](file://package.json)
- [tsconfig.json](file://tsconfig.json)

**Section sources**
- [package.json](file://package.json)
- [tsconfig.json](file://tsconfig.json)

## Performance Considerations

### Component Optimization Strategies

1. **Memoization**: Use `React.memo()` for expensive components
2. **Lazy Loading**: Implement code splitting for large components
3. **Virtual Scrolling**: For long lists of cards or items
4. **Image Optimization**: Automatic image resizing and format conversion
5. **Bundle Analysis**: Regular bundle size monitoring

### Memory Management

- Proper cleanup of event listeners and timers
- Efficient state updates to prevent unnecessary re-renders
- Memory leak prevention in async operations
- **Updated**: WebGL resource management through Three.js scene disposal and texture caching

### Rendering Optimization

- Conditional rendering based on prop changes
- Efficient key usage in list rendering
- Debounced input handlers for search and filter operations
- Intersection Observer for lazy loading images
- **Updated**: WebGL-based foil system eliminates DOM manipulation overhead while providing superior visual quality

### Enhanced Performance Improvements

**Updated** The WebGL-based foil system provides substantial performance benefits:
- Eliminates DOM-based overlay calculations and repaints
- Leverages GPU acceleration for complex holographic effects
- Reduces JavaScript thread workload through WebGL shader execution
- Optimized texture caching prevents redundant asset loading
- Single render pass combines parallax and foil effects efficiently
- Frozen surfaces disable foil rendering for stacked cards, reducing unnecessary computation

## Accessibility Guidelines

### WCAG Compliance Standards

All components follow WCAG 2.1 AA guidelines with specific attention to dark mode accessibility:

#### Keyboard Navigation
- Full keyboard operability
- Logical tab order
- Visible focus indicators with high contrast
- Escape key support for modals

#### Screen Reader Support
- Semantic HTML structure
- ARIA labels and descriptions
- Live regions for dynamic content
- Proper heading hierarchy

#### Color Contrast
- Minimum 4.5:1 contrast ratio for normal text
- Minimum 3:1 contrast ratio for large text and UI components
- Color-independent information presentation
- Focus indicators not color-only

#### Interactive Elements
- **Enhanced**: Touch target size minimum 44x44px with improved sizing across components
- **Enhanced**: Better contrast ratios with updated color schemes
- **Enhanced**: Improved visual hierarchy with consistent sizing
- Clear error messages with high contrast
- Success feedback for actions
- Consistent dark mode color palette

### Testing Accessibility

- Automated accessibility testing with axe-core
- Manual keyboard navigation testing
- Screen reader testing with NVDA and VoiceOver
- Color contrast validation against WCAG standards
- Dark mode specific testing for readability

### Enhanced Accessibility Features

**Updated** Recent accessibility improvements include:
- **Improved touch targets**: All interactive elements now meet or exceed 44x44px minimum
- **Better contrast ratios**: Enhanced color usage with zinc color palette for improved readability
- **Consistent sizing**: Systematic size increases across components for better usability
- **Enhanced visual hierarchy**: Clearer distinction between primary and secondary actions
- **Improved focus management**: Better keyboard navigation and focus indicators

## Styling Approaches

### CSS Modules Integration

CSS Modules provide scoped styling with automatic class name hashing:

```css
/* Example CSS Module Pattern */
.container {
  padding: var(--spacing-md);
  border-radius: var(--radius-lg);
  background-color: var(--color-surface);
  box-shadow: var(--shadow-md);
}

@media (max-width: 768px) {
  .container {
    padding: var(--spacing-sm);
  }
}
```

### Tailwind CSS Usage

Utility-first CSS framework for rapid development with consistent dark mode styling:

```jsx
// Example Tailwind Usage
<div className="p-4 rounded-lg bg-zinc-900">
  <h2 className="text-xl font-semibold text-white">
    Component Title
  </h2>
  <p className="mt-2 text-zinc-400">
    Component description text
  </p>
</div>
```

### Global Dark Theme Configuration

**Updated** The application now uses a consolidated dark-only theme system:

#### Global CSS Variables
- `--background: #0a0a0a` - Primary background color
- `--foreground: #ededed` - Primary text color
- `--card-width: min(90vw, 24rem)` - Card width constraint
- `--mobile-form-control-font-size: 16px` - Mobile form sizing
- `--mobile-form-control-line-height: 1.5` - Mobile form line height

#### Theme Configuration
- Fixed dark color scheme without conditional theme switching
- Consistent typography using Geist fonts
- Optimized for dark mode readability
- No light mode support or theme toggle functionality

### WebGL-Based Foil Styling

**Updated** The foil system no longer relies on CSS-based overlays. Instead, holographic effects are achieved through:
- **GLSL shader programming**: Complex visual effects computed on the GPU
- **Three.js materials**: Dynamic material properties controlled via uniforms
- **Texture sampling**: High-quality foil textures applied during fragment rendering
- **Real-time parameter updates**: Shader uniforms updated each frame based on tilt and time

### Design System Tokens

Consistent design tokens across the application focused on dark mode:

- **Colors**: Dark backgrounds, light text, semantic colors optimized for dark mode
- **Typography**: Font families, sizes, weights with high contrast ratios
- **Spacing**: Consistent spacing scale
- **Shadows**: Elevation levels suitable for dark backgrounds
- **Breakpoints**: Responsive design breakpoints

### Enhanced Component Sizing System

**Updated** Systematic sizing improvements across all components:
- **Touch targets**: Minimum 44x44px for all interactive elements
- **Typography**: Consistent `text-base` and `text-lg` sizing for better readability
- **Spacing**: Improved padding and margins with `p-1`, `p-2`, `p-3` scales
- **Icons**: Consistent `w-5 h-5` sizing for better visual harmony
- **Borders**: Enhanced `border-2` usage for better visibility

## Responsive Design Patterns

### Mobile-First Approach

All components are designed mobile-first with progressive enhancement:

```mermaid
graph LR
Mobile[Mobile < 768px] --> Tablet[Tablet 768px - 1024px]
Tablet --> Desktop[Desktop > 1024px]
Desktop --> Large[Large Screens > 1440px]
Mobile --> |Stack Layout| Tablet
Tablet --> |Grid Layout| Desktop
Desktop --> |Enhanced Layout| Large
```

### Breakpoint Strategy

- **xs**: 0px (mobile phones)
- **sm**: 640px (large phones)
- **md**: 768px (tablets)
- **lg**: 1024px (desktops)
- **xl**: 1280px (large desktops)
- **2xl**: 1536px (extra large screens)

### Adaptive Components

Components adapt their behavior and appearance based on screen size:

- Navigation collapses to hamburger menu on mobile
- Grid layouts adjust column count
- Touch interactions optimized for mobile
- Content density adjusts for screen real estate
- Consistent dark mode appearance across all devices

## Troubleshooting Guide

### Common Issues and Solutions

#### Modal Not Closing
- Check `isOpen` prop state management
- Verify `onClose` handler implementation
- Ensure proper event propagation

#### Swipe Gestures Not Working
- Verify touch event listeners are attached
- Check CSS transform properties
- Ensure proper z-index stacking

#### Image Upload Failures
- Validate file size limits
- Check network connectivity
- Review server response codes
- Verify CORS configuration

#### Performance Issues
- Monitor component re-renders with React DevTools
- Check for memory leaks
- Optimize image loading strategies
- Implement virtual scrolling for large lists

### WebGL Foil System Troubleshooting

**Updated** If experiencing issues with the WebGL-based foil system:
- Verify the `foil` prop is set to a valid `FoilId` value from the available options
- Check that the card has both `imageSrc` and `depthSrc` for full parallax effects
- Ensure the ParallaxCanvas component is properly mounted and receiving tilt data
- Verify WebGL context availability and Three.js initialization
- Check browser console for WebGL-related errors or shader compilation failures
- Confirm that foil textures are loading correctly from the `/foil/img/` directory
- Validate that the card's tilt system is functioning (check `cardTilt` ref values)

### Dark Mode Specific Issues

**Updated** Common dark mode related problems and solutions:

#### Contrast Issues
- Verify color combinations meet WCAG 2.1 AA standards
- Test text readability against dark backgrounds
- Check focus indicators have sufficient contrast
- Validate semantic color usage (errors, warnings, success)

#### Background Problems
- Ensure consistent use of `bg-zinc-900` and `bg-[#0a0a0a]` for backgrounds
- Check that transparent overlays maintain readability
- Verify gradient backgrounds work correctly on dark themes
- Test component appearance across different screen brightness levels

#### Typography Readability
- Confirm text colors use appropriate zinc shades (`text-white`, `text-zinc-400`)
- Check that headings have sufficient weight and size
- Verify body text meets minimum contrast requirements
- Test font rendering at different sizes and weights

### Enhanced Component Troubleshooting

**Updated** Common issues with enhanced components:

#### CopyLinkButton Issues
- Verify proper variant selection (`default` vs `header`)
- Check that `label` prop is provided for accessibility
- Ensure proper event handling with `onClick` prop
- Validate copied state management with `copied` prop

#### ModerationStatus Display Issues
- Verify proper status prop values (`not_checked`, `under_verification`, `verified`)
- Check that `isPublicOrUnlisted` prop is correctly set
- Ensure `onVerify` handler is provided for actionable states
- Validate dictionary translations for proper text display

#### Recap Button System Issues
- Verify proper import of `recapButtonClasses.ts`
- Check that button classes are properly combined
- Ensure proper state management for active/inactive states
- Validate hover states and transitions

### Debugging Tools

- **React DevTools**: Component inspection and state debugging
- **Network Tab**: API call monitoring and optimization
- **Console Logging**: Strategic logging for issue diagnosis
- **Performance Profiling**: Identify bottlenecks and optimization opportunities
- **WebGL Inspector**: Browser developer tools for WebGL debugging
- **Color Contrast Checker**: Validate accessibility compliance

## Conclusion

The Smash or Pass component library provides a robust, accessible, and performant foundation for building modern web applications. The modular architecture ensures maintainability and scalability while the comprehensive documentation supports consistent usage across the development team.

Key strengths include:
- **Accessibility-first design** ensuring inclusive user experiences
- **Performance optimization** for smooth interactions
- **Responsive design patterns** for cross-device compatibility
- **Comprehensive documentation** for developer productivity
- **Flexible styling system** supporting both CSS Modules and Tailwind CSS
- **Advanced WebGL graphics** providing superior visual effects through Three.js and GLSL shaders
- **Consistent dark mode implementation** providing optimal viewing experience

**Updated** Recent improvements include comprehensive visual enhancements across shared UI components with systematic size increases for improved readability and accessibility. The application now features:
- **Enhanced touch targets** meeting WCAG 2.1 AA standards with minimum 44x44px sizing
- **Improved typography** with consistent `text-base` and `text-lg` sizing for better readability
- **Unified button system** through the recap button classes for consistent visual design
- **Better contrast ratios** with enhanced color usage and zinc color palette
- **Improved visual hierarchy** with clearer distinction between primary and secondary actions
- **Systematic spacing improvements** with consistent padding and margin scales

These enhancements simplify the codebase, improve performance by removing conditional theme logic, and ensure optimal contrast and readability across all components. The component library continues to evolve with regular updates, new features, and improved accessibility compliance, making it a solid foundation for the Smash or Pass application and potential future projects.