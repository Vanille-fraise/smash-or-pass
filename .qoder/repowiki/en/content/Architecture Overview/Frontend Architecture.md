# Frontend Architecture

<cite>
**Referenced Files in This Document**
- [next.config.ts](file://next.config.ts)
- [package.json](file://package.json)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/app/[lang]/page.tsx](file://src/app/[lang]/page.tsx)
- [src/app/[lang]/home/page.tsx](file://src/app/[lang]/home/page.tsx)
- [src/app/[lang]/home/HomeHero.module.css](file://src/app/[lang]/home/HomeHero.module.css)
- [src/app/[lang]/dashboard/page.tsx](file://src/app/[lang]/dashboard/page.tsx)
- [src/app/[lang]/edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
- [src/app/[lang]/smashed/page.tsx](file://src/app/[lang]/smashed/page.tsx)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [src/app/[lang]/not-found.tsx](file://src/app/[lang]/not-found.tsx)
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/dictionaries/en.json](file://src/dictionaries/en.json)
- [src/dictionaries/fr.json](file://src/dictionaries/fr.json)
- [src/dictionaries/pt.json](file://src/dictionaries/pt.json)
- [src/dictionaries/sp.json](file://src/dictionaries/sp.json)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)
- [src/context/NotificationContext.tsx](file://src/context/NotificationContext.tsx)
- [src/context/SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/hooks/useDeck.ts](file://src/hooks/useDeck.ts)
- [src/hooks/useSoundEffects.ts](file://src/hooks/useSoundEffects.ts)
- [src/components/DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [src/components/TopNav.tsx](file://src/components/TopNav.tsx)
- [src/components/layout/DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [src/components/layout/Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [src/components/layout/SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [src/components/Modal.tsx](file://src/components/Modal.tsx)
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)
- [src/components/CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [src/components/ConfirmationModal.tsx](file://src/components/ConfirmationModal.tsx)
- [src/components/EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [src/components/ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [src/components/VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [src/components/Deck.tsx](file://src/components/Deck.tsx)
- [src/components/Deck.module.css](file://src/components/Deck.module.css)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [src/components/EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [src/components/TopNav.module.css](file://src/components/TopNav.module.css)
- [src/components/LanguageRedirectGuard.tsx](file://src/components/LanguageRedirectGuard.tsx)
- [src/components/Text.tsx](file://src/components/Text.tsx)
- [src/components/TextButton.tsx](file://src/components/TextButton.tsx)
- [src/components/Badge.tsx](file://src/components/Badge.tsx)
- [src/components/CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [src/components/ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [src/components/ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [src/components/PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [src/components/UserAvatar.tsx](file://src/components/UserAvatar.tsx)
- [src/components/SortIcon.tsx](file://src/components/SortIcon.tsx)
- [src/components/DeckRecap.tsx](file://src/components/DeckRecap.tsx)
- [src/components/EmojiContext.tsx](file://src/components/EmojiContext.tsx)
- [src/components/VisibilityUtils.tsx](file://src/components/VisibilityUtils.tsx)
- [src/lib/easing.ts](file://src/lib/easing.ts)
</cite>

## Update Summary
**Changes Made**
- Updated Home Hero Section Animation Implementation to reflect SVG-based border sweep animation improvements
- Enhanced styling approach documentation with new SVG animation techniques
- Added detailed explanation of the improved visual feedback system for search input interactions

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
This document provides a comprehensive overview of the Smash or Pass frontend architecture built with Next.js App Router, server-side rendering (SSR), and internationalization (i18n). It explains the component-based architecture using React components organized by functionality, the context-based state management for authentication, language, notifications, and sidebar state, and the custom hooks for reusable logic such as authentication prompts, deck management, and sound effects. It also covers routing strategy with dynamic routes for languages and content IDs, component composition patterns, styling approach using CSS Modules and Tailwind CSS, performance optimization techniques, accessibility considerations, and responsive design patterns.

## Project Structure
The application follows the Next.js App Router conventions:
- Top-level layout and global styles are defined at src/app/layout.tsx and src/app/globals.css.
- Internationalized routes are under src/app/[lang]/... enabling locale-aware pages and layouts.
- API routes live under src/app/api/... for server endpoints.
- Shared UI components are organized under src/components/, grouped by feature and layout concerns.
- Global state is managed via React Context in src/context/.
- Reusable logic is encapsulated in src/hooks/.
- i18n configuration and dictionaries are located in src/i18n-config.ts and src/dictionaries/*.json.

```mermaid
graph TB
A["Next.js App Root<br/>src/app/layout.tsx"] --> B["Locale Layout<br/>src/app/[lang]/layout.tsx"]
B --> C["Pages<br/>src/app/[lang]/*"]
C --> D["Components<br/>src/components/*"]
C --> E["Contexts<br/>src/context/*"]
C --> F["Hooks<br/>src/hooks/*"]
C --> G["API Routes<br/>src/app/api/*"]
B --> H["i18n Config<br/>src/i18n-config.ts"]
B --> I["Dictionaries<br/>src/dictionaries/*.json"]
```

**Diagram sources**
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/app/[lang]/page.tsx](file://src/app/[lang]/page.tsx)
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/dictionaries/en.json](file://src/dictionaries/en.json)

**Section sources**
- [next.config.ts](file://next.config.ts)
- [package.json](file://package.json)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/app/[lang]/page.tsx](file://src/app/[lang]/page.tsx)

## Core Components
The UI is composed from small, focused React components:
- Layout components provide consistent page structure and navigation chrome.
- Feature components implement specific interactions like decks, swipe cards, and image uploads.
- Modal components encapsulate user flows that require confirmation or input.
- Utility components handle common UI elements like text, badges, avatars, and icons.

Key responsibilities:
- Layout components orchestrate global UI regions (top nav, sidebar, main content).
- Feature components manage local state and integrate with contexts and hooks.
- Modal components standardize overlay behavior and focus management.
- Utility components ensure consistent visual language and accessibility attributes.

**Section sources**
- [src/components/layout/DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [src/components/layout/Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [src/components/layout/SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [src/components/Deck.tsx](file://src/components/Deck.tsx)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/Modal.tsx](file://src/components/Modal.tsx)
- [src/components/Text.tsx](file://src/components/Text.tsx)
- [src/components/Badge.tsx](file://src/components/Badge.tsx)
- [src/components/UserAvatar.tsx](file://src/components/UserAvatar.tsx)

## Architecture Overview
The application uses Next.js App Router to render pages on the server and hydrate them on the client. Internationalization is implemented through dynamic route segments and dictionary loading. State is centralized via React Context for cross-cutting concerns, while custom hooks encapsulate reusable logic. Styling combines CSS Modules for scoped styles with Tailwind CSS utilities for rapid UI development.

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant Next as "Next.js Server"
participant Locale as "Locale Resolver"
participant Page as "Page Component"
participant Context as "React Context Providers"
participant Hooks as "Custom Hooks"
participant UI as "UI Components"
Browser->>Next : Request /[lang]/...
Next->>Locale : Resolve language segment
Locale-->>Next : Language code
Next->>Page : Render page (SSR)
Page->>Context : Consume Auth/Language/Notification/Sidebar
Page->>Hooks : Use useAuthPrompt/useDeck/useSoundEffects
Hooks-->>Page : Data and behaviors
Page-->>Browser : HTML + hydration payload
Browser->>Context : Hydrate providers
Context-->>UI : Provide state and actions
UI-->>Browser : Interactive interface
```

**Diagram sources**
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/app/[lang]/page.tsx](file://src/app/[lang]/page.tsx)
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)
- [src/context/NotificationContext.tsx](file://src/context/NotificationContext.tsx)
- [src/context/SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/hooks/useDeck.ts](file://src/hooks/useDeck.ts)
- [src/hooks/useSoundEffects.ts](file://src/hooks/useSoundEffects.ts)

## Detailed Component Analysis

### Routing Strategy and Dynamic Routes
- The app uses Next.js App Router with a dynamic [lang] segment to support multiple locales.
- Pages under src/app/[lang]/... are rendered per language, enabling localized content and navigation.
- Additional dynamic segments include list-reviews/[id] and smash-list/[uuid] for content-specific routes.
- A not-found handler ensures graceful fallback when routes are missing.

```mermaid
flowchart TD
Start(["Incoming URL"]) --> CheckLang{"Has [lang]?"}
CheckLang --> |Yes| LoadLang["Load locale config and dictionary"]
CheckLang --> |No| Redirect["Redirect to default language"]
LoadLang --> RouteMatch{"Route matches /[lang]/...?"}
RouteMatch --> |Yes| RenderPage["Render page with SSR"]
RouteMatch --> |No| NotFound["Render not-found"]
Redirect --> End(["Done"])
RenderPage --> End
NotFound --> End
```

**Diagram sources**
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/app/[lang]/page.tsx](file://src/app/[lang]/page.tsx)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [src/app/[lang]/not-found.tsx](file://src/app/[lang]/not-found.tsx)
- [src/i18n-config.ts](file://src/i18n-config.ts)

**Section sources**
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/app/[lang]/page.tsx](file://src/app/[lang]/page.tsx)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [src/app/[lang]/not-found.tsx](file://src/app/[lang]/not-found.tsx)
- [src/i18n-config.ts](file://src/i18n-config.ts)

### Internationalization (i18n)
- Locale configuration is centralized in src/i18n-config.ts.
- Dictionaries for supported languages reside in src/dictionaries/*.json.
- Dictionary loading is handled via src/get-dictionary.ts to fetch translations based on the active language.
- Language selection can be enforced or guided through a redirect guard component.

```mermaid
classDiagram
class I18nConfig {
+supportedLocales
+defaultLocale
}
class DictionaryLoader {
+getDictionary(locale)
}
class LanguageContext {
+locale
+setLocale(locale)
}
class LanguageRedirectGuard {
+guard()
}
I18nConfig <.. DictionaryLoader : "uses"
LanguageContext --> I18nConfig : "reads"
LanguageRedirectGuard --> LanguageContext : "enforces"
```

**Diagram sources**
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)
- [src/components/LanguageRedirectGuard.tsx](file://src/components/LanguageRedirectGuard.tsx)
- [src/dictionaries/en.json](file://src/dictionaries/en.json)
- [src/dictionaries/fr.json](file://src/dictionaries/fr.json)
- [src/dictionaries/pt.json](file://src/dictionaries/pt.json)
- [src/dictionaries/sp.json](file://src/dictionaries/sp.json)

**Section sources**
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)
- [src/components/LanguageRedirectGuard.tsx](file://src/components/LanguageRedirectGuard.tsx)
- [src/dictionaries/en.json](file://src/dictionaries/en.json)
- [src/dictionaries/fr.json](file://src/dictionaries/fr.json)
- [src/dictionaries/pt.json](file://src/dictionaries/pt.json)
- [src/dictionaries/sp.json](file://src/dictionaries/sp.json)

### Context-Based State Management
Global state is managed via React Context:
- Authentication state and actions are provided by AuthContext.
- Language preferences and switching are handled by LanguageContext.
- Notifications are surfaced through NotificationContext.
- Sidebar visibility and toggles are controlled by SidebarContext.

```mermaid
classDiagram
class AuthContext {
+user
+login()
+logout()
+isAuthenticated
}
class LanguageContext {
+locale
+setLocale()
}
class NotificationContext {
+notifications
+showNotification()
+dismissNotification()
}
class SidebarContext {
+isOpen
+toggleSidebar()
}
AuthContext <.. LanguageContext : "coexists"
AuthContext <.. NotificationContext : "coexists"
AuthContext <.. SidebarContext : "coexists"
```

**Diagram sources**
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)
- [src/context/NotificationContext.tsx](file://src/context/NotificationContext.tsx)
- [src/context/SidebarContext.tsx](file://src/context/SidebarContext.tsx)

**Section sources**
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/context/LanguageContext.tsx](file://src/context/LanguageContext.tsx)
- [src/context/NotificationContext.tsx](file://src/context/NotificationContext.tsx)
- [src/context/SidebarContext.tsx](file://src/context/SidebarContext.tsx)

### Custom Hooks Architecture
Reusable logic is encapsulated in hooks:
- useAuthPrompt orchestrates authentication prompts and guards.
- useDeck manages deck-related data and interactions.
- useSoundEffects handles audio playback and lifecycle.

```mermaid
flowchart TD
Entry(["Component calls hook"]) --> HookLogic["Hook initializes state/effects"]
HookLogic --> SideEffects["Subscribe to events/APIs"]
SideEffects --> UpdateState["Update derived state"]
UpdateState --> ReturnValues["Expose methods and values"]
ReturnValues --> Exit(["Component consumes hook"])
```

**Diagram sources**
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/hooks/useDeck.ts](file://src/hooks/useDeck.ts)
- [src/hooks/useSoundEffects.ts](file://src/hooks/useSoundEffects.ts)

**Section sources**
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/hooks/useDeck.ts](file://src/hooks/useDeck.ts)
- [src/hooks/useSoundEffects.ts](file://src/hooks/useSoundEffects.ts)

### Component Composition Patterns
- Layout composition: DashboardLayout wraps Sidebar and TopNav to create a consistent shell.
- Feature composition: Deck and SwipeCard compose smaller UI pieces and integrate with contexts and hooks.
- Modal composition: Modal serves as a base for specialized modals like AuthModal, CompleteProfileModal, ConfirmationModal, EditProfileModal, ReportBugModal, and VisibilityChangeModal.

```mermaid
graph TB
DashboardLayout["DashboardLayout"] --> Sidebar["Sidebar"]
DashboardLayout --> TopNav["TopNav"]
Deck["Deck"] --> SwipeCard["SwipeCard"]
Modal["Modal"] --> AuthModal["AuthModal"]
Modal --> CompleteProfileModal["CompleteProfileModal"]
Modal --> ConfirmationModal["ConfirmationModal"]
Modal --> EditProfileModal["EditProfileModal"]
Modal --> ReportBugModal["ReportBugModal"]
Modal --> VisibilityChangeModal["VisibilityChangeModal"]
```

**Diagram sources**
- [src/components/layout/DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [src/components/layout/Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [src/components/TopNav.tsx](file://src/components/TopNav.tsx)
- [src/components/Deck.tsx](file://src/components/Deck.tsx)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/Modal.tsx](file://src/components/Modal.tsx)
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)
- [src/components/CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [src/components/ConfirmationModal.tsx](file://src/components/ConfirmationModal.tsx)
- [src/components/EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [src/components/ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [src/components/VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)

**Section sources**
- [src/components/layout/DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [src/components/layout/Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [src/components/TopNav.tsx](file://src/components/TopNav.tsx)
- [src/components/Deck.tsx](file://src/components/Deck.tsx)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/Modal.tsx](file://src/components/Modal.tsx)
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)
- [src/components/CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [src/components/ConfirmationModal.tsx](file://src/components/ConfirmationModal.tsx)
- [src/components/EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [src/components/ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [src/components/VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)

### Enhanced Home Hero Section with SVG Border Sweep Animation

**Updated** The home page hero section now features an enhanced SVG-based border sweep animation for the search input, replacing the previous conic-gradient approach with more uniform visual feedback.

The implementation uses advanced SVG techniques to create a seamless border animation effect:

#### SVG-Based Animation Architecture
- **Path Length Animation**: Uses SVG `<rect>` with `pathLength=1` to measure stroke along the actual perimeter rather than geometric angles
- **Uniform Speed Control**: Ensures consistent animation speed around the entire pill-shaped input, avoiding the uneven pacing of conic gradients
- **Dynamic Radius Synchronization**: JavaScript observers automatically sync SVG rectangle radius with the input's measured height for perfect alignment

#### Technical Implementation Details
- **CSS Custom Properties**: Uses `@property --ring-u` for smooth interpolation of animation values
- **Stroke-Dasharray Mathematics**: Calculates visible dash length and offset to create growing and draining arc effects
- **Responsive Design**: Automatically adapts to different screen sizes and input dimensions through ResizeObserver API
- **Accessibility Support**: Includes `prefers-reduced-motion` media query to respect user preferences

#### Performance Optimizations
- **Additive Rendering**: Animations are purely additive, maintaining original UI appearance at rest
- **Efficient DOM Updates**: Minimal reflows through CSS animations and transforms
- **Memory Management**: Proper cleanup of event listeners and observers in component unmount

```mermaid
flowchart TD
Input["Search Input"] --> SVGOverlay["SVG Overlay Layer"]
SVGOverlay --> RectElement["SVG Rect Element"]
RectElement --> PathLength["Path Length Measurement"]
PathLength --> StrokeAnimation["Stroke-Dasharray Animation"]
StrokeAnimation --> VisualFeedback["Uniform Border Sweep Effect"]
VisualFeedback --> UserExperience["Enhanced User Interaction"]
```

**Diagram sources**
- [src/app/[lang]/home/page.tsx:167-188](file://src/app/[lang]/home/page.tsx#L167-L188)
- [src/app/[lang]/home/HomeHero.module.css:49-90](file://src/app/[lang]/home/HomeHero.module.css#L49-L90)

#### Integration with Existing Architecture
- **Component Composition**: Seamlessly integrates with existing Hero section layout and styling
- **Theme Consistency**: Uses application-wide color tokens and easing functions
- **Responsive Behavior**: Maintains compatibility with mobile and desktop viewports
- **Animation Timing**: Shares 6-second animation cycle with title gradient effects for cohesive visual experience

**Section sources**
- [src/app/[lang]/home/page.tsx:42-62](file://src/app/[lang]/home/page.tsx#L42-L62)
- [src/app/[lang]/home/page.tsx:167-188](file://src/app/[lang]/home/page.tsx#L167-L188)
- [src/app/[lang]/home/HomeHero.module.css:1-98](file://src/app/[lang]/home/HomeHero.module.css#L1-L98)
- [src/lib/easing.ts:1-14](file://src/lib/easing.ts#L1-L14)

### Styling Approach
- CSS Modules are used for component-scoped styles (e.g., Deck.module.css, SwipeCard.module.css, ImageUpload.module.css, EmojiOverlay.module.css, TopNav.module.css, HomeHero.module.css).
- Tailwind CSS is leveraged for utility-first styling across components.
- Global styles and resets are defined in src/app/globals.css.
- Advanced animation techniques including SVG-based effects and CSS custom properties enhance user interaction feedback.

Best practices:
- Prefer CSS Modules for complex component-specific styles to avoid leakage.
- Use Tailwind for layout, spacing, typography, and responsive utilities.
- Maintain consistent design tokens via shared classes and modules.
- Implement performant animations using SVG path measurements and CSS custom properties for optimal visual feedback.

**Section sources**
- [src/components/Deck.module.css](file://src/components/Deck.module.css)
- [src/components/SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [src/components/ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [src/components/EmojiOverlay.module.css](file://src/components/EmojiOverlay.module.css)
- [src/components/TopNav.module.css](file://src/components/TopNav.module.css)
- [src/app/[lang]/home/HomeHero.module.css](file://src/app/[lang]/home/HomeHero.module.css)
- [src/app/globals.css](file://src/app/globals.css)

### Accessibility Considerations
- Ensure all interactive elements have appropriate ARIA attributes and keyboard support.
- Modals should trap focus and announce changes to screen readers.
- Color contrast and scalable text should adhere to WCAG guidelines.
- Use semantic HTML where possible and provide meaningful labels.
- Respect user motion preferences through `prefers-reduced-motion` media queries.

**Section sources**
- [src/components/Modal.tsx](file://src/components/Modal.tsx)
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)
- [src/components/CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [src/components/ConfirmationModal.tsx](file://src/components/ConfirmationModal.tsx)
- [src/components/EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [src/components/ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [src/components/VisibilityChangeModal.tsx](file://src/components/VisibilityChangeModal.tsx)
- [src/app/[lang]/home/HomeHero.module.css:92-97](file://src/app/[lang]/home/HomeHero.module.css#L92-L97)

### Responsive Design Patterns
- Use Tailwind breakpoints to adapt layouts for mobile, tablet, and desktop.
- Sidebar should collapse into an overlay on smaller screens.
- Decks and swipe cards should scale gracefully and maintain touch targets.
- Images and media should be responsive and lazy-loaded where appropriate.
- SVG animations automatically adapt to different input dimensions and screen sizes.

**Section sources**
- [src/components/layout/Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [src/components/Deck.tsx](file://src/components/Deck.tsx)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/app/[lang]/home/HomeHero.module.css:53-63](file://src/app/[lang]/home/HomeHero.module.css#L53-L63)

## Dependency Analysis
The frontend dependencies include Next.js, React, and supporting libraries for i18n, styling, and runtime utilities. Configuration is centralized in next.config.ts and package.json.

```mermaid
graph TB
Pkg["package.json"] --> Next["Next.js Runtime"]
Pkg --> React["React"]
Next --> AppRouter["App Router"]
Next --> SSR["Server-Side Rendering"]
Next --> Middleware["Middleware (if any)"]
AppRouter --> LangRoutes["Dynamic [lang] Routes"]
SSR --> Hydration["Client Hydration"]
```

**Diagram sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)

## Performance Considerations
- Leverage Next.js SSR to deliver fast initial loads and SEO-friendly content.
- Use code splitting and dynamic imports for heavy components.
- Optimize images and assets; consider lazy-loading non-critical resources.
- Minimize re-renders by memoizing expensive computations and stabilizing context values.
- Debounce or throttle frequent updates (e.g., scroll, resize, input).
- Utilize browser caching and CDN for static assets.
- **Enhanced Animation Performance**: SVG-based animations provide better performance than CSS-only approaches for complex border effects, with efficient DOM manipulation and GPU acceleration.
- **Memory Efficiency**: Proper cleanup of ResizeObserver instances and event listeners prevents memory leaks in long-running applications.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Locale resolution failures: Verify i18n configuration and dictionary availability; ensure language redirects are correctly configured.
- Authentication state inconsistencies: Check AuthContext initialization and persistence; validate login/logout flows.
- Notification spam: Ensure notifications are properly dismissed and deduplicated.
- Sidebar state mismatches: Confirm SidebarContext toggles are bound to correct events.
- Modal focus traps: Validate focus management and escape key handling.
- **Animation Issues**: If SVG border animations appear misaligned, verify that the ResizeObserver is properly syncing the SVG rect radius with the input dimensions.
- **Performance Problems**: Monitor browser DevTools for excessive reflows during animation; ensure CSS animations are hardware-accelerated.

**Section sources**
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/components/LanguageRedirectGuard.tsx](file://src/components/LanguageRedirectGuard.tsx)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/context/NotificationContext.tsx](file://src/context/NotificationContext.tsx)
- [src/context/SidebarContext.tsx](file://src/context/SidebarContext.tsx)
- [src/components/Modal.tsx](file://src/components/Modal.tsx)
- [src/app/[lang]/home/page.tsx:47-62](file://src/app/[lang]/home/page.tsx#L47-L62)

## Conclusion
The Smash or Pass frontend employs a robust Next.js App Router architecture with SSR and i18n support. Component-based organization, context-driven state management, and custom hooks promote maintainability and reusability. The enhanced home page hero section demonstrates advanced animation techniques using SVG-based border sweep effects, providing superior visual feedback compared to traditional conic-gradient approaches. Styling with CSS Modules and Tailwind ensures consistency and responsiveness. Adhering to performance best practices and accessibility guidelines enhances user experience across devices and locales.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices
- API routes are available under src/app/api/... for backend integration.
- Database schema and repositories are located in src/db/ for server-side data access.
- Utilities and helpers are organized under src/lib/ and src/utils/ for shared logic.
- **Animation Library**: The easing functions in src/lib/easing.ts provide consistent motion curves across the application for unified user experience.

[No sources needed since this section provides general guidance]