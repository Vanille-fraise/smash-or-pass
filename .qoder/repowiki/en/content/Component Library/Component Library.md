# Component Library

<cite>
**Referenced Files in This Document**
- [Modal.tsx](file://src/components/Modal.tsx)
- [Badge.tsx](file://src/components/Badge.tsx)
- [Text.tsx](file://src/components/Text.tsx)
- [TextButton.tsx](file://src/components/TextButton.tsx)
- [Tooltip.tsx](file://src/components/Tooltip.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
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
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [Deck.module.css](file://src/components/Deck.module.css)
- [EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [TopNav.module.css](file://src/components/TopNav.module.css)
</cite>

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

The component system is organized into logical categories including layout components, interactive elements, modals, media handling, and utility components. Each component follows consistent patterns for props, events, and styling approaches using both CSS Modules and Tailwind CSS.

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
end
end
subgraph "Styles"
SM[CSS Modules]
TW[Tailwind CSS]
end
DL --> SB
SB --> SBI
SC --> B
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
- [Modal.tsx](file://src/components/Modal.tsx)

**Section sources**
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)

## Core Components

### Modal System

The modal system provides a foundation for all overlay components in the application. It handles focus management, keyboard navigation, and backdrop interactions.

#### Props Interface
- `isOpen`: boolean - Controls modal visibility
- `onClose`: function - Callback when modal closes
- `title`: string - Modal header text
- `children`: ReactNode - Modal content
- `size`: 'small' | 'medium' | 'large' - Modal dimensions
- `closeOnBackdropClick`: boolean - Close behavior on backdrop click
- `closeOnEscape`: boolean - Close behavior on escape key

#### Events
- `onOpen`: Triggered when modal opens
- `onClose`: Triggered when modal closes
- `onBackdropClick`: Triggered when backdrop is clicked

#### Customization Options
- CSS custom properties for theming
- Animation duration configuration
- Focus trap customization
- Backdrop opacity settings

**Section sources**
- [Modal.tsx](file://src/components/Modal.tsx)

### Interactive Components

#### SwipeCard Component
The core interactive component that handles swipe gestures, animations, and user interactions for the card-based interface.

##### Props
- `cardData`: object - Card information and metadata
- `onSwipeLeft`: function - Left swipe callback
- `onSwipeRight`: function - Right swipe callback
- `onSwipeUp`: function - Up swipe callback
- `onReset`: function - Reset gesture callback
- `animationDuration`: number - Animation timing
- `swipeThreshold`: number - Gesture sensitivity

##### States
- `isAnimating`: boolean - Animation state
- `gestureProgress`: number - Current gesture progress
- `lastDirection`: string - Last swipe direction

##### Animations
- Smooth transition animations
- Gesture feedback animations
- State change transitions

**Section sources**
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)

#### TextButton Component
A flexible button component with text content and various styling options.

##### Props
- `children`: ReactNode - Button text content
- `variant`: 'primary' | 'secondary' | 'ghost' - Visual style variant
- `size`: 'small' | 'medium' | 'large' - Button size
- `disabled`: boolean - Disabled state
- `loading`: boolean - Loading indicator
- `onClick`: function - Click handler
- `className`: string - Additional CSS classes

##### Accessibility Features
- ARIA labels support
- Keyboard navigation
- Screen reader compatibility
- Focus management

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
Provides the main layout structure for dashboard pages with sidebar navigation and content area.

##### Structure
- Header section with navigation
- Sidebar with menu items
- Main content area
- Responsive breakpoints

##### Props
- `sidebarOpen`: boolean - Sidebar visibility
- `onToggleSidebar`: function - Toggle handler
- `headerContent`: ReactNode - Custom header content

**Section sources**
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)

#### Sidebar Component
Navigation sidebar with hierarchical menu items and active state management.

##### Features
- Collapsible sections
- Active route highlighting
- Icon support
- Mobile-responsive design

**Section sources**
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)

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
+boolean closeOnBackdropClick
+boolean closeOnEscape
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

The swipe card component implements a sophisticated gesture recognition system:

```mermaid
sequenceDiagram
participant User as "User"
participant Card as "SwipeCard"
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
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)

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

## Dependency Analysis

The component library maintains clear dependency relationships:

```mermaid
graph LR
subgraph "Foundation"
React[React]
Typescript[TypeScript]
NextJS[Next.js]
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
- Proper disposal of canvas and WebGL resources

### Rendering Optimization

- Conditional rendering based on prop changes
- Efficient key usage in list rendering
- Debounced input handlers for search and filter operations
- Intersection Observer for lazy loading images

## Accessibility Guidelines

### WCAG Compliance Standards

All components follow WCAG 2.1 AA guidelines:

#### Keyboard Navigation
- Full keyboard operability
- Logical tab order
- Visible focus indicators
- Escape key support for modals

#### Screen Reader Support
- Semantic HTML structure
- ARIA labels and descriptions
- Live regions for dynamic content
- Proper heading hierarchy

#### Color Contrast
- Minimum 4.5:1 contrast ratio
- Color-independent information
- Focus indicators not color-only

#### Interactive Elements
- Touch target size minimum 44x44px
- Clear error messages
- Success feedback for actions

### Testing Accessibility

- Automated accessibility testing with axe-core
- Manual keyboard navigation testing
- Screen reader testing with NVDA and VoiceOver
- Color contrast validation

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

Utility-first CSS framework for rapid development:

```jsx
// Example Tailwind Usage
<div className="p-4 rounded-lg bg-white shadow-md dark:bg-gray-800">
  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
    Component Title
  </h2>
  <p className="mt-2 text-gray-600 dark:text-gray-300">
    Component description text
  </p>
</div>
```

### Design System Tokens

Consistent design tokens across the application:

- **Colors**: Primary, secondary, semantic colors
- **Typography**: Font families, sizes, weights
- **Spacing**: Consistent spacing scale
- **Shadows**: Elevation levels
- **Breakpoints**: Responsive design breakpoints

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

### Debugging Tools

- **React DevTools**: Component inspection and state debugging
- **Network Tab**: API call monitoring and optimization
- **Console Logging**: Strategic logging for issue diagnosis
- **Performance Profiling**: Identify bottlenecks and optimization opportunities

## Conclusion

The Smash or Pass component library provides a robust, accessible, and performant foundation for building modern web applications. The modular architecture ensures maintainability and scalability while the comprehensive documentation supports consistent usage across the development team.

Key strengths include:
- **Accessibility-first design** ensuring inclusive user experiences
- **Performance optimization** for smooth interactions
- **Responsive design patterns** for cross-device compatibility
- **Comprehensive documentation** for developer productivity
- **Flexible styling system** supporting both CSS Modules and Tailwind CSS

The component library continues to evolve with regular updates, new features, and improved accessibility compliance, making it a solid foundation for the Smash or Pass application and potential future projects.