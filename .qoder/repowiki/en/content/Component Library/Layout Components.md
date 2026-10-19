# Layout Components

<cite>
**Referenced Files in This Document**
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [TopNav.module.css](file://src/components/TopNav.module.css)
- [BurgerMenu.tsx](file://src/components/BurgerMenu.tsx)
- [CreateListButton.tsx](file://src/components/CreateListButton.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [BrandLogo.tsx](file://src/components/BrandLogo.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [layout.tsx](file://src/app/[lang]/layout.tsx)
- [globals.css](file://src/app/globals.css)
- [usePublishElementBottomVar.ts](file://src/hooks/usePublishElementBottomVar.ts)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive documentation for the new BurgerMenu component featuring slide-in panel, glass-morphism styling, and accessibility features
- Updated TopNav component documentation to reflect integration with BurgerMenu for mobile navigation
- Enhanced Sidebar component documentation to include mobile responsiveness improvements
- Added detailed coverage of the shared slide-in panel architecture used by both burger menu and user modal
- Updated styling documentation to cover glass-morphism effects and backdrop blur implementations
- Expanded accessibility considerations for the new mobile navigation system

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
This document describes the layout components that form the structural framework of the application. It focuses on how DashboardLayout acts as the main shell, how Sidebar and SidebarItem provide navigation, and how TopNav renders the header with authentication context, flexible branding support, and enhanced list creation capabilities through CreateListButton integration. The system includes sophisticated branding capabilities through the optional logo prop and dedicated BrandLogo component for consistent visual identity across the application. All interactive elements use simplified transition animations with color and opacity changes, providing visual feedback without transform scaling effects. **Updated** The TopNav component now features a comprehensive mobile navigation system powered by the BurgerMenu component, which provides a slide-in panel with glass-morphism styling and full accessibility support. Recent enhancements include precise Sidebar alignment using CSS variables and dynamic navbar height calculations for improved visual consistency.

## Project Structure
The layout system is implemented under src/components/layout and integrates with global contexts for sidebar state and user authentication. The root app layout wraps routes with the dashboard shell to ensure consistent structure across authenticated views. The system supports flexible branding through the TopNav component's optional logo prop and the dedicated BrandLogo component, with simplified transition animations applied across all interactive elements. The TopNav component now includes sophisticated CreateListButton integration and an integrated BurgerMenu system for enhanced mobile navigation. Enhanced alignment mechanisms use CSS custom properties for precise visual coordination between components.

```mermaid
graph TB
subgraph "App Shell"
RootLayout["Root Layout<br/>src/app/[lang]/layout.tsx"]
DashboardLayout["DashboardLayout<br/>src/components/layout/DashboardLayout.tsx"]
end
subgraph "Navigation"
Sidebar["Sidebar<br/>src/components/layout/Sidebar.tsx"]
SidebarItem["SidebarItem<br/>src/components/layout/SidebarItem.tsx"]
BurgerMenu["BurgerMenu<br/>src/components/BurgerMenu.tsx"]
end
subgraph "Header & Branding"
TopNav["TopNav<br/>src/components/TopNav.tsx"]
BrandLogo["BrandLogo<br/>src/components/BrandLogo.tsx"]
CreateListButton["CreateListButton<br/>src/components/CreateListButton.tsx"]
end
subgraph "Shared Styling"
RecapClasses["recapButtonClasses<br/>src/components/recapButtonClasses.ts"]
CSSVars["CSS Variables<br/>--navbar-height, --list-header-height"]
TopNavCSS["TopNav.module.css<br/>Glass-morphism & Animations"]
end
subgraph "Contexts"
SidebarCtx["SidebarContext<br/>src/context/SidebarContext.tsx"]
AuthCtx["AuthContext<br/>src/context/AuthContext.tsx"]
end
RootLayout --> DashboardLayout
DashboardLayout --> Sidebar
DashboardLayout --> TopNav
TopNav --> BrandLogo
TopNav --> CreateListButton
TopNav --> BurgerMenu
CreateListButton --> RecapClasses
Sidebar --> SidebarItem
Sidebar --> SidebarCtx
TopNav --> AuthCtx
Sidebar --> CSSVars
TopNav --> CSSVars
BurgerMenu --> TopNavCSS
```

**Diagram sources**
- [layout.tsx](file://src/app/[lang]/layout.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [BurgerMenu.tsx](file://src/components/BurgerMenu.tsx)
- [CreateListButton.tsx](file://src/components/CreateListButton.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [BrandLogo.tsx](file://src/components/BrandLogo.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [usePublishElementBottomVar.ts](file://src/hooks/usePublishElementBottomVar.ts)

**Section sources**
- [layout.tsx](file://src/app/[lang]/layout.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [BurgerMenu.tsx](file://src/components/BurgerMenu.tsx)
- [CreateListButton.tsx](file://src/components/CreateListButton.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [BrandLogo.tsx](file://src/components/BrandLogo.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [usePublishElementBottomVar.ts](file://src/hooks/usePublishElementBottomVar.ts)

## Core Components
- DashboardLayout: Provides the main application shell, composes TopNav and Sidebar, manages responsive layout behavior, and renders page content.
- Sidebar: Renders navigation menu items, handles open/close state (especially on mobile), and integrates with SidebarContext for shared state. **Updated** Now uses dynamic --list-header-height CSS variable for precise alignment with page headers.
- SidebarItem: Represents a single navigation entry with icon, label, active state, and click handlers; styled via CSS Modules.
- TopNav: Renders the top header bar with flexible branding support, displays user authentication status from AuthContext, provides quick access to key actions, supports custom logo rendering through optional logo prop, **updated** integrates CreateListButton for enhanced list creation workflow, **updated** features comprehensive burger menu navigation system with glass-morphism styling and accessibility features, and implements simplified transition animations without hover scaling effects. **Updated** Now includes dynamic navbar height calculation using ResizeObserver for improved spacing coordination.
- **New** BurgerMenu: Comprehensive mobile navigation component featuring slide-in panel with glass-morphism styling, shared overlay system, and full accessibility support. Provides reusable navigation elements with icons and labels.
- CreateListButton: Reusable component for list creation functionality, used both in navbar and editor sidebar, providing consistent styling and behavior across the application.
- BrandLogo: Dedicated branding component that provides optimized SVG rendering with automatic fallback to image-based logos, supporting dynamic sizing and accessibility features.

Key responsibilities:
- Consistent layout across all dashboard pages
- Responsive behavior between desktop and mobile
- Centralized navigation state via SidebarContext
- Authentication-aware UI via AuthContext
- Flexible branding through optional logo props and dedicated BrandLogo component
- **Updated** Enhanced list creation workflow through CreateListButton integration
- **Updated** Comprehensive mobile navigation experience with BurgerMenu component featuring slide-in panels, glass-morphism styling, and accessibility features
- **Updated** Improved responsive layout handling for profile pills and mobile navigation
- **Updated** Precise visual alignment using CSS custom properties (--navbar-height, --list-header-height)
- Simplified transition animations using color and opacity changes instead of transform scaling effects

**Section sources**
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [BurgerMenu.tsx](file://src/components/BurgerMenu.tsx)
- [CreateListButton.tsx](file://src/components/CreateListButton.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [BrandLogo.tsx](file://src/components/BrandLogo.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [usePublishElementBottomVar.ts](file://src/hooks/usePublishElementBottomVar.ts)

## Architecture Overview
The layout architecture follows a composition pattern where DashboardLayout orchestrates the header and sidebar, while each component consumes relevant contexts for state and data. The system supports flexible branding through the TopNav component's optional logo prop and the dedicated BrandLogo component for consistent visual identity, with simplified transition animations applied throughout. The TopNav component now includes sophisticated CreateListButton integration and a comprehensive BurgerMenu system for enhanced mobile navigation with glass-morphism styling and accessibility features, along with improved responsive layout handling for profile pills. **Updated** Enhanced architectural coordination through CSS custom properties enables precise visual alignment between components, with dynamic height calculations ensuring consistent spacing across different screen sizes and content states.

```mermaid
classDiagram
class DashboardLayout {
+props children, sidebar
+render()
}
class Sidebar {
+state isOpen
+toggleOpen()
+renderMenuItems()
+cssVariableAlignment
}
class SidebarItem {
+props label
+props icon
+props isActive
+onClick()
}
class TopNav {
+props logo?
+user
+renderUserAvatar()
+renderActions()
+renderLogo()
+simpleTransitions
+burgerMenuIntegration
+createListIntegration
+responsiveProfilePills
+dynamicNavbarHeight
}
class BurgerMenu {
+props open, onClose, title, settings, children
+slideInPanel
+glassMorphismStyling
+accessibilityFeatures
+sharedOverlaySystem
}
class BurgerElement {
+props icon, label, href, onClick, danger, analyticsId
+navIconRendering
+linkOrButtonMode
}
class NavIcon {
+props name
+renderSVG()
}
class CreateListButton {
+props href
+props onClick
+props showGuestLabel
+props analyticsId
+props className
+render()
}
class BrandLogo {
+props className?
+renderSVG()
+renderImage()
}
class SidebarContext {
+isOpen
+toggle()
}
class AuthContext {
+user
+login()
+logout()
}
class CSSVariables {
+--navbar-height
+--list-header-height
}
DashboardLayout --> Sidebar : "composes"
DashboardLayout --> TopNav : "composes"
TopNav --> BrandLogo : "optional usage"
TopNav --> CreateListButton : "integration"
TopNav --> BurgerMenu : "mobile navigation"
BurgerMenu --> BurgerElement : "renders"
CreateListButton --> AuthContext : "consumes"
Sidebar --> SidebarItem : "renders"
Sidebar --> SidebarContext : "consumes"
TopNav --> AuthContext : "consumes"
Sidebar --> CSSVariables : "uses"
TopNav --> CSSVariables : "publishes"
```

**Diagram sources**
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [BurgerMenu.tsx](file://src/components/BurgerMenu.tsx)
- [CreateListButton.tsx](file://src/components/CreateListButton.tsx)
- [BrandLogo.tsx](file://src/components/BrandLogo.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [usePublishElementBottomVar.ts](file://src/hooks/usePublishElementBottomVar.ts)

## Detailed Component Analysis

### DashboardLayout
Responsibilities:
- Acts as the main shell for dashboard pages
- Composes TopNav and Sidebar around page content
- Manages responsive layout behavior (e.g., toggling sidebar on mobile)
- Ensures consistent spacing and alignment across pages

Props:
- children: Page content rendered within the shell
- sidebar: Navigation component to be rendered
- notification: Optional notification display
- autoOpenSidebarOnMobile: Optional auto-open behavior for mobile

Behavior:
- Integrates with SidebarContext to control sidebar visibility
- Applies responsive styles based on viewport size
- Wraps content with appropriate layout containers

Usage example:
- Wrap any dashboard page with DashboardLayout to inherit consistent header/sidebar/content structure

Accessibility:
- Ensure semantic HTML structure for nav and main regions
- Provide aria attributes for collapsible sidebar when needed

Styling:
- Uses CSS Modules or global styles for layout grid/flexbox
- Coordinates with globals.css for base layout tokens

**Section sources**
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [globals.css](file://src/app/globals.css)

### Sidebar
Responsibilities:
- Renders navigation menu items using SidebarItem
- Manages open/close state for mobile view
- Highlights active route based on current path

State management:
- Local state for mobile toggle
- Shared state via SidebarContext for cross-component coordination

Mobile responsiveness:
- Collapses off-screen by default on small screens
- Toggle button opens/closes overlay or slide-in panel

Navigation:
- Maps menu items to routes
- Supports icons and labels per item

Accessibility:
- Use proper list semantics for menu
- Keyboard navigation support for focusable items

Styling:
- CSS Modules for scoped styles
- Responsive breakpoints handled via media queries

**Updated** Enhanced alignment mechanism:
- Uses `--list-header-height` CSS variable for precise vertical alignment with page headers
- Implements 7.5rem fallback value for initial paint and no-selection states
- Dynamically adjusts padding-top to match header boundaries across different page types

**Section sources**
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [usePublishElementBottomVar.ts](file://src/hooks/usePublishElementBottomVar.ts)

### SidebarItem
Structure:
- Icon element
- Label text
- Active state indicator

Interaction patterns:
- Click handler navigates to target route
- Hover and focus states for visual feedback
- Active state reflects current route

Styling:
- CSS Modules for hover, active, and focus styles
- Consistent spacing and typography

Accessibility:
- Semantic link/button elements
- ARIA attributes for active state and keyboard interaction

**Section sources**
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)

### TopNav
Responsibilities:
- Renders header bar with flexible branding support and actions
- Displays user authentication status from AuthContext
- Provides quick access to key actions (e.g., profile, logout)
- Supports custom logo rendering through optional logo prop
- **Updated** Integrates CreateListButton for enhanced list creation workflow with deep-linking support
- **Updated** Features comprehensive burger menu navigation system with glass-morphism styling and accessibility features
- **Updated** Implements improved responsive layout handling for profile pills and mobile navigation
- Implements simplified transition animations without hover scaling effects

Interactive Elements with Simplified Transitions:
- Logo: Uses standard Link styling with no special hover effects
- Menu Button: `transition bg-black/30 hover:bg-black/40` (color change only)
- Links: `hover:bg-white/10` (background color change only)
- Signup Button: `transition hover:opacity-90` (opacity change only)
- Profile Container: `transition bg-black/30 hover:bg-black/40` (color change only)
- Setting Buttons: `transition bg-white/10 hover:bg-white/20` (color change only)

CreateListButton Integration:
- Deep-linking support for guided list creation flow from any page
- Consistent styling using shared PILL_BUTTON_CLASS_NAME from recapButtonClasses
- Analytics tracking for list creation actions
- Language-aware labeling for guest and regular users

BurgerMenu Integration:
- **New** Comprehensive mobile navigation system using BurgerMenu component
- **New** Slide-in panel with glass-morphism styling and backdrop blur effects
- **New** Full accessibility support with proper ARIA attributes and keyboard navigation
- **New** Shared overlay system for consistent user experience
- **New** Settings panel integration for sound and motion controls
- **New** User profile panel reusing the same BurgerMenu architecture

Responsive Layout Enhancements:
- Improved profile pill handling with min-w-0 and truncate classes for long usernames
- Dynamic navbar height calculation using ResizeObserver for better layout coordination
- Enhanced mobile format detection with PHONE_SWIPE_MAX_WIDTH_PX constant
- Better flex container handling with authContainer using min-w-0 for proper space distribution

Dynamic Height Management:
- Uses ResizeObserver to calculate exact navbar height dynamically
- Publishes `--navbar-height` CSS variable for child components to reference
- Ensures consistent spacing across different screen sizes and content states

Props:
- logo?: Optional React node for custom logo rendering

Authentication display:
- Shows avatar or placeholder when logged in
- Hides sensitive actions when not authenticated

Navigation elements:
- Links to primary sections with integrated visual icons
- Search or utility buttons if applicable

Branding integration:
- Accepts custom logo component via logo prop
- Falls back to brand name display when no logo provided
- Mobile-responsive logo handling

Styling:
- CSS Modules for header layout and interactions
- Aligns with global design tokens
- Simplified transition animations using color and opacity changes without transform scaling
- Enhanced burger menu styling with backdrop blur and smooth transitions
- Improved responsive layout handling with better mobile support

Accessibility:
- Proper heading hierarchy
- Focus management for interactive elements
- Enhanced accessibility for navigation icons with proper ARIA attributes
- Improved keyboard navigation support with Escape key handling

**Section sources**
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [TopNav.module.css](file://src/components/TopNav.module.css)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

### BurgerMenu Component
**New** Comprehensive mobile navigation component that provides a slide-in panel with glass-morphism styling and full accessibility support.

Responsibilities:
- Provides reusable slide-in panel navigation for mobile devices
- Implements glass-morphism styling with backdrop blur effects
- Manages overlay and panel state for consistent user experience
- Supports both navigation links and action buttons
- Provides accessible navigation with proper ARIA attributes

Features:
- Slide-in panel animation with smooth transitions
- Glass-morphism styling with backdrop-blur-xl and semi-transparent backgrounds
- Shared overlay system for dismissing menus
- Configurable title and settings area
- Support for both Link and button elements
- Built-in accessibility features including ARIA attributes and keyboard navigation

Glass-Morphism Styling:
- Backdrop blur effects using backdrop-blur-xl and backdrop-blur-sm
- Semi-transparent backgrounds with rgba colors
- Subtle borders with white/10 opacity
- Smooth shadow effects with shadow-2xl

Slide-In Panel System:
- Fixed positioning with right-side anchoring
- Smooth translate-y transitions for open/close states
- Overlay dismissal on background clicks
- Z-index layering for proper stacking order

Props:
- open: Boolean controlling panel visibility
- onClose: Function to close the panel
- title: String displayed as panel header
- settings: Optional React node for additional controls
- children: Navigation elements to render

BurgerElement Component:
- Reusable navigation element with icon and label
- Supports both Link and button modes
- Danger variant for destructive actions (e.g., logout)
- Analytics tracking support
- Consistent styling with hover effects

Navigation Icons:
- Built-in icon set for common actions (home, pen, book, user, logout)
- Consistent 20x20px icon sizing
- Stroke-based SVG rendering for optimal scaling
- Accessibility attributes including aria-hidden

Usage Patterns:
- Main navigation menu in TopNav
- User profile panel
- Settings panel integration
- Reusable across different navigation contexts

**Section sources**
- [BurgerMenu.tsx](file://src/components/BurgerMenu.tsx)
- [TopNav.module.css](file://src/components/TopNav.module.css)

### CreateListButton Component
Responsibilities:
- Provides reusable list creation functionality for both navbar and editor sidebar
- Handles deep-linking to guided list creation flow
- Maintains consistent styling across different usage contexts
- Supports language-aware labeling for different user types

Features:
- Dual rendering mode: Link component for navbar, button for sidebar
- Deep-linking support with query parameters for guided flow
- Consistent styling using shared PILL_BUTTON_CLASS_NAME
- Analytics tracking for user interactions
- Guest user handling with appropriate labeling

Props:
- href?: URL for link mode (navbar usage)
- onClick?: Event handler for button mode (sidebar usage)
- showGuestLabel?: Boolean to show guest-specific labeling
- analyticsId: String for analytics tracking
- className?: Additional CSS classes for customization

Usage Patterns:
- Navbar integration: Used in TopNav with href pointing to createListHref function
- Sidebar integration: Used in editor with onClick handler for in-place guided flow
- Consistent visual appearance across all usage contexts

**Section sources**
- [CreateListButton.tsx](file://src/components/CreateListButton.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)

### BrandLogo
Responsibilities:
- Provides optimized SVG rendering with automatic fallback to image-based logos
- Handles dynamic sizing and accessibility features
- Supports build-time optimization for SVG assets

Features:
- Automatic SVG inlining for optimal performance
- Fallback to Next.js Image component for raster formats
- Dynamic sizing support through className prop
- Accessibility attributes including role="img" and aria-label

Usage:
- Can be passed directly to TopNav's logo prop
- Supports custom styling through className prop
- Automatically detects SVG vs image format

Dedicated branding solution for consistent visual identity

**Section sources**
- [BrandLogo.tsx](file://src/components/BrandLogo.tsx)

### Context Integration
SidebarContext:
- Provides shared sidebar open/close state
- Used by Sidebar and DashboardLayout to coordinate mobile behavior

AuthContext:
- Supplies user session information
- Consumed by TopNav to render authentication-aware UI
- Enhanced with guest user handling for CreateListButton integration

**Section sources**
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

## Dependency Analysis
The layout components depend on contexts for state and styling modules for presentation. The root layout ensures the shell is applied consistently across routes with integrated branding support and simplified transition animations. The TopNav component now includes sophisticated dependencies for CreateListButton integration and comprehensive BurgerMenu system for mobile navigation, along with improved responsive layout handling. **Updated** Enhanced dependency relationships now include CSS custom property coordination between components for precise visual alignment.

```mermaid
graph LR
RootLayout["Root Layout<br/>src/app/[lang]/layout.tsx"] --> DashboardLayout["DashboardLayout<br/>src/components/layout/DashboardLayout.tsx"]
RootLayout --> TopNav["TopNav<br/>src/components/TopNav.tsx"]
TopNav --> BrandLogo["BrandLogo<br/>src/components/BrandLogo.tsx"]
TopNav --> CreateListButton["CreateListButton<br/>src/components/CreateListButton.tsx"]
TopNav --> BurgerMenu["BurgerMenu<br/>src/components/BurgerMenu.tsx"]
BurgerMenu --> TopNavCSS["TopNav.module.css<br/>Glass-morphism Styles"]
CreateListButton --> RecapClasses["recapButtonClasses<br/>src/components/recapButtonClasses.ts"]
DashboardLayout --> Sidebar["Sidebar<br/>src/components/layout/Sidebar.tsx"]
Sidebar --> SidebarItem["SidebarItem<br/>src/components/layout/SidebarItem.tsx"]
Sidebar --> SidebarCtx["SidebarContext<br/>src/context/SidebarContext.tsx"]
TopNav --> AuthCtx["AuthContext<br/>src/context/AuthContext.tsx"]
CreateListButton --> AuthCtx
Sidebar --> CSSVars["CSS Variables<br/>--list-header-height"]
TopNav --> CSSVars
CSSVars --> Pages["Edit/Smashed Pages<br/>usePublishElementBottomVar"]
```

**Diagram sources**
- [layout.tsx](file://src/app/[lang]/layout.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [BurgerMenu.tsx](file://src/components/BurgerMenu.tsx)
- [CreateListButton.tsx](file://src/components/CreateListButton.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [BrandLogo.tsx](file://src/components/BrandLogo.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [usePublishElementBottomVar.ts](file://src/hooks/usePublishElementBottomVar.ts)

**Section sources**
- [layout.tsx](file://src/app/[lang]/layout.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [BurgerMenu.tsx](file://src/components/BurgerMenu.tsx)
- [CreateListButton.tsx](file://src/components/CreateListButton.tsx)
- [recapButtonClasses.ts](file://src/components/recapButtonClasses.ts)
- [BrandLogo.tsx](file://src/components/BrandLogo.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [usePublishElementBottomVar.ts](file://src/hooks/usePublishElementBottomVar.ts)

## Performance Considerations
- Keep Sidebar menu items static or memoized to avoid unnecessary re-renders
- Use CSS Modules to scope styles and reduce global style conflicts
- Avoid heavy computations in render paths; lift logic to hooks or utilities
- Lazy-load non-critical assets like icons if necessary
- Debounce resize handlers for responsive adjustments
- BrandLogo component optimizes SVG rendering through inline markup for better performance
- TopNav's optional logo prop allows for flexible branding without impacting performance when not used
- Simplified transition animations eliminate transform scaling overhead for improved performance
- Color and opacity changes are more performant than transform operations, reducing jank and improving perceived performance
- **Updated** BurgerMenu component uses efficient CSS transitions and backdrop blur effects for smooth mobile navigation
- **Updated** Glass-morphism styling leverages hardware-accelerated backdrop-filter for optimal performance
- **Updated** Shared overlay system prevents multiple instances from running simultaneously
- **Updated** Dynamic navbar height calculation using ResizeObserver provides better layout coordination without performance penalties
- **Updated** CSS custom properties enable efficient visual coordination without JavaScript reflows
- **Updated** Sidebar alignment using CSS variables eliminates layout recalculation overhead

## Troubleshooting Guide
Common issues:
- Sidebar not toggling on mobile: Verify SidebarContext state and event handlers
- Active route highlighting incorrect: Ensure route matching logic aligns with current URL
- TopNav not showing user info: Confirm AuthContext provider is mounted and user state is set
- Styles not applying: Check CSS Module imports and class names
- Logo not displaying correctly: Verify BrandLogo component is properly imported and className prop is applied
- Custom logo not rendering: Ensure logo prop is passed correctly to TopNav component
- Transition animations not working: Verify CSS Modules are properly imported and Tailwind classes are applied correctly
- Inconsistent animation timing: Check that all interactive elements use consistent transition properties
- **Updated** BurgerMenu not appearing: Verify BurgerMenu import and proper integration in TopNav component
- **Updated** Glass-morphism effects not working: Check browser compatibility for backdrop-filter and ensure proper CSS module imports
- **Updated** Slide-in panel not animating: Verify panelOpen/panelClosed CSS classes are being applied correctly
- **Updated** Overlay not dismissing: Check onClose handler implementation and z-index layering
- **Updated** Accessibility issues with burger menu: Verify ARIA attributes and keyboard navigation support
- **Updated** List creation deep-link not working: Verify createListHref function and query parameter handling
- **Updated** Sidebar misalignment: Check that --list-header-height CSS variable is properly published by parent pages
- **Updated** Navbar height calculation issues: Verify ResizeObserver is properly initialized and CSS variable is being set

Debugging tips:
- Log SidebarContext state changes during toggle events
- Inspect computed styles in browser dev tools
- Validate that contexts are provided at the correct level in the component tree
- Check BrandLogo component's SVG rendering and fallback mechanisms
- Verify TopNav's logo prop is receiving the expected React node
- Inspect CSS animations using browser developer tools to verify transition properties are applied correctly
- **Updated** Check BurgerMenu component rendering and verify glass-morphism CSS classes are applied
- **Updated** Test mobile navigation across different viewport sizes to ensure slide-in panel works correctly
- **Updated** Verify backdrop-filter support in target browsers and check for fallback styling
- **Updated** Monitor CSS custom properties in browser dev tools to verify --navbar-height and --list-header-height values are being set correctly
- **Updated** Check that usePublishElementBottomVar hook is properly attached to header elements in edit/smashed pages

**Section sources**
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [BurgerMenu.tsx](file://src/components/BurgerMenu.tsx)
- [CreateListButton.tsx](file://src/components/CreateListButton.tsx)
- [BrandLogo.tsx](file://src/components/BrandLogo.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [usePublishElementBottomVar.ts](file://src/hooks/usePublishElementBottomVar.ts)

## Conclusion
The layout system centers around DashboardLayout as the application shell, with Sidebar and SidebarItem providing structured navigation and TopNav delivering header functionality with enhanced branding capabilities, simplified transition animations, and sophisticated CreateListButton integration. The addition of the optional logo prop and dedicated BrandLogo component enables flexible branding scenarios while maintaining consistent visual identity. **Updated** The TopNav component now features a comprehensive mobile navigation system powered by the BurgerMenu component, which provides a slide-in panel with glass-morphism styling, full accessibility support, and shared overlay system for consistent user experience. The BurgerMenu component offers reusable navigation elements with built-in icons, settings panel integration, and smooth animations. Recent enhancements include precise visual alignment through CSS custom properties, with --list-header-height enabling perfect Sidebar synchronization with page headers and --navbar-height providing dynamic navbar height calculations for consistent spacing. Contexts enable shared state and authentication awareness, while CSS Modules ensure maintainable styling with simplified transition patterns. Together, these components create a cohesive, responsive, and accessible layout suitable for dashboard-driven applications with modern branding requirements, enhanced user workflows, improved visual consistency, optimized performance through simplified transition animations that use color and opacity changes instead of transform scaling effects, and comprehensive mobile navigation with glass-morphism styling and accessibility features.