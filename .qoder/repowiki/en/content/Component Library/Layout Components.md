# Layout Components

<cite>
**Referenced Files in This Document**
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [TopNav.module.css](file://src/components/TopNav.module.css)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [layout.tsx](file://src/app/[lang]/layout.tsx)
- [globals.css](file://src/app/globals.css)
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
This document describes the layout components that form the structural framework of the application. It focuses on how DashboardLayout acts as the main shell, how Sidebar and SidebarItem provide navigation, and how TopNav renders the header with authentication context. It also covers responsive behavior, styling with CSS Modules, accessibility considerations, and usage patterns for integrating these components into pages.

## Project Structure
The layout system is implemented under src/components/layout and integrates with global contexts for sidebar state and user authentication. The root app layout wraps routes with the dashboard shell to ensure consistent structure across authenticated views.

```mermaid
graph TB
subgraph "App Shell"
RootLayout["Root Layout<br/>src/app/[lang]/layout.tsx"]
DashboardLayout["DashboardLayout<br/>src/components/layout/DashboardLayout.tsx"]
end
subgraph "Navigation"
Sidebar["Sidebar<br/>src/components/layout/Sidebar.tsx"]
SidebarItem["SidebarItem<br/>src/components/layout/SiderbarItem.tsx"]
end
subgraph "Header"
TopNav["TopNav<br/>src/components/TopNav.tsx"]
end
subgraph "Contexts"
SidebarCtx["SidebarContext<br/>src/context/SidebarContext.tsx"]
AuthCtx["AuthContext<br/>src/context/AuthContext.tsx"]
end
RootLayout --> DashboardLayout
DashboardLayout --> Sidebar
DashboardLayout --> TopNav
Sidebar --> SidebarItem
Sidebar --> SidebarCtx
TopNav --> AuthCtx
```

**Diagram sources**
- [layout.tsx](file://src/app/[lang]/layout.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

**Section sources**
- [layout.tsx](file://src/app/[lang]/layout.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

## Core Components
- DashboardLayout: Provides the main application shell, composes TopNav and Sidebar, manages responsive layout behavior, and renders page content.
- Sidebar: Renders navigation menu items, handles open/close state (especially on mobile), and integrates with SidebarContext for shared state.
- SidebarItem: Represents a single navigation entry with icon, label, active state, and click handlers; styled via CSS Modules.
- TopNav: Renders the top header bar, displays user authentication status from AuthContext, and exposes primary navigation actions.

Key responsibilities:
- Consistent layout across all dashboard pages
- Responsive behavior between desktop and mobile
- Centralized navigation state via SidebarContext
- Authentication-aware UI via AuthContext

**Section sources**
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

## Architecture Overview
The layout architecture follows a composition pattern where DashboardLayout orchestrates the header and sidebar, while each component consumes relevant contexts for state and data.

```mermaid
classDiagram
class DashboardLayout {
+props children
+render()
}
class Sidebar {
+state isOpen
+toggleOpen()
+renderMenuItems()
}
class SidebarItem {
+props label
+props icon
+props isActive
+onClick()
}
class TopNav {
+user
+renderUserAvatar()
+renderActions()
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
DashboardLayout --> Sidebar : "composes"
DashboardLayout --> TopNav : "composes"
Sidebar --> SidebarItem : "renders"
Sidebar --> SidebarContext : "consumes"
TopNav --> AuthContext : "consumes"
```

**Diagram sources**
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

## Detailed Component Analysis

### DashboardLayout
Responsibilities:
- Acts as the main shell for dashboard pages
- Composes TopNav and Sidebar around page content
- Manages responsive layout behavior (e.g., toggling sidebar on mobile)
- Ensures consistent spacing and alignment across pages

Props:
- children: Page content rendered within the shell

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

**Section sources**
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)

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
- Renders header bar with branding and actions
- Displays user authentication status from AuthContext
- Provides quick access to key actions (e.g., profile, logout)

Authentication display:
- Shows avatar or placeholder when logged in
- Hides sensitive actions when not authenticated

Navigation elements:
- Links to primary sections
- Search or utility buttons if applicable

Styling:
- CSS Modules for header layout and interactions
- Aligns with global design tokens

Accessibility:
- Proper heading hierarchy
- Focus management for interactive elements

**Section sources**
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [TopNav.module.css](file://src/components/TopNav.module.css)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

### Context Integration
SidebarContext:
- Provides shared sidebar open/close state
- Used by Sidebar and DashboardLayout to coordinate mobile behavior

AuthContext:
- Supplies user session information
- Consumed by TopNav to render authentication-aware UI

**Section sources**
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

## Dependency Analysis
The layout components depend on contexts for state and styling modules for presentation. The root layout ensures the shell is applied consistently across routes.

```mermaid
graph LR
RootLayout["Root Layout<br/>src/app/[lang]/layout.tsx"] --> DashboardLayout["DashboardLayout<br/>src/components/layout/DashboardLayout.tsx"]
DashboardLayout --> Sidebar["Sidebar<br/>src/components/layout/Sidebar.tsx"]
DashboardLayout --> TopNav["TopNav<br/>src/components/TopNav.tsx"]
Sidebar --> SidebarItem["SidebarItem<br/>src/components/layout/SidebarItem.tsx"]
Sidebar --> SidebarCtx["SidebarContext<br/>src/context/SidebarContext.tsx"]
TopNav --> AuthCtx["AuthContext<br/>src/context/AuthContext.tsx"]
```

**Diagram sources**
- [layout.tsx](file://src/app/[lang]/layout.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

**Section sources**
- [layout.tsx](file://src/app/[lang]/layout.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

## Performance Considerations
- Keep Sidebar menu items static or memoized to avoid unnecessary re-renders
- Use CSS Modules to scope styles and reduce global style conflicts
- Avoid heavy computations in render paths; lift logic to hooks or utilities
- Lazy-load non-critical assets like icons if necessary
- Debounce resize handlers for responsive adjustments

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues:
- Sidebar not toggling on mobile: Verify SidebarContext state and event handlers
- Active route highlighting incorrect: Ensure route matching logic aligns with current URL
- TopNav not showing user info: Confirm AuthContext provider is mounted and user state is set
- Styles not applying: Check CSS Module imports and class names

Debugging tips:
- Log SidebarContext state changes during toggle events
- Inspect computed styles in browser dev tools
- Validate that contexts are provided at the correct level in the component tree

**Section sources**
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

## Conclusion
The layout system centers around DashboardLayout as the application shell, with Sidebar and SidebarItem providing structured navigation and TopNav delivering header functionality. Contexts enable shared state and authentication awareness, while CSS Modules ensure maintainable styling. Together, these components create a cohesive, responsive, and accessible layout suitable for dashboard-driven applications.

[No sources needed since this section summarizes without analyzing specific files]