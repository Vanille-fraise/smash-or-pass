# Edit Screen Interactions

<cite>
**Referenced Files in This Document**
- [edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
- [ImageDropPreview.tsx](file://src/components/ImageDropPreview.tsx)
- [Card.tsx](file://src/components/Card.tsx)
- [en.json](file://src/dictionaries/en.json)
- [ListThumbnail.tsx](file://src/components/ListThumbnail.tsx)
- [listUtils.ts](file://src/utils/listUtils.ts)
- [SidebarItem.tsx](file://src/components/layout/SidebarItem.tsx)
- [Deck.tsx](file://src/components/Deck.tsx)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [useDeck.ts](file://src/hooks/useDeck.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [EditListThumbnailModal.tsx](file://src/components/EditListThumbnailModal.tsx)
- [constants.ts](file://src/lib/constants.ts)
- [Deck.module.css](file://src/components/Deck.module.css)
- [useClipboardImage.ts](file://src/hooks/useClipboardImage.ts)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [Sidebar.tsx](file://src/components/layout/Sidebar.tsx)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [ImageUpload.module.css](file://src/components/ImageUpload.module.css)
- [globals.css](file://src/app/globals.css)
- [CreateListButton.tsx](file://src/components/CreateListButton.tsx)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
</cite>

## Update Summary
**Changes Made**
- Enhanced editor interface with dedicated sections for 'Card visual', 'Card name', and 'Card description' with improved subtitles
- Implemented consistent 240px preview width for card editing panels
- Established unified design language across card and list editing panels
- Improved visual hierarchy with proper labeling and spacing
- Enhanced responsive behavior for different screen sizes
- Standardized form controls and input fields across editing interfaces
- **Updated**: Added comprehensive guided list creation flow with proper state management and authentication checks for guest users
- **Updated**: Implemented improved error handling throughout the list creation process
- **Updated**: Enhanced column alignment by changing Tailwind CSS class from md:items-start to md:items-stretch for better vertical alignment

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
This document explains the edit screen interactions for managing card lists and swiping through cards. It covers how users add, edit, reorder, and delete items; how drag-and-drop works on both desktop and touch; how images are uploaded and optimized; and how swipe gestures integrate with list data and persistence. The goal is to make the interaction model clear for both developers and non-technical readers.

The edit interface has been completely redesigned with a modern split-panel layout that provides a live 3:4 card preview alongside the editing controls, offering an enhanced user experience while maintaining full backward compatibility. Recent enhancements include improved CSS layout handling for better aspect ratio management, defensive API validation, stabilized preview column sizing, refined visual aesthetics with a new divider-based design approach, integration of the unified thumbnail system for consistent behavior across different views, a critical reactivity fix ensuring immediate visual feedback when cards are modified, standardized 24px vertical spacing with improved grid gap management for better visual consistency, and refined Add card tile alignment with consistent sizing for improved visual harmony.

**Updated** The latest improvements focus on enhanced UI stability with explicit 240x320 pixel preview column dimensions and centered 880px maximum width layout, along with defensive API payload validation that handles non-array responses gracefully. Additionally, the refined visual design replaces the add-card panel box with a full-width zinc-800 divider line for improved visual aesthetics while maintaining the same functional behavior. These changes prevent application crashes during authentication failures, ensure stable operation under various API conditions, and deliver a more polished visual experience.

**New** A comprehensive guided list creation flow has been implemented with proper state management, authentication checks for guest users, and improved error handling. The flow includes intelligent prompt management using localStorage cooldowns, seamless deep linking support, and robust error recovery mechanisms.

## Project Structure
The edit experience spans several key areas:
- Edit page: list management, item editing, drag-and-drop reordering, batch uploads, conflict resolution, and modal flows with the new split-panel layout.
- Swipe deck: interactive card swiping with physics, animations, and parallax visuals.
- Image pipeline: upload, optimization, and storage integration with clipboard support.
- Unified thumbnail system: centralized thumbnail resolution with appropriate parameters for different display contexts.
- Guided list creation flow: authentication-aware list creation with proper state management and error handling.
- Layout components: DashboardLayout and Sidebar for consistent navigation structure.
- Constants: shared thresholds and animation timings that tune feel across components.

```mermaid
graph TB
subgraph "Edit Page (Redesigned)"
EP["edit/page.tsx"]
SplitPanel["Split Panel Layout"]
Preview["Live 3:4 Card Preview"]
DnD["@dnd-kit/core + sortable"]
Modal["EditListThumbnailModal.tsx"]
CSSLayout["Enhanced CSS Layout"]
APIValidation["Defensive API Validation"]
DividerUI["Zinc-800 Divider Line"]
ReactiveFix["Computed displayLists with useMemo"]
Spacing["Standardized 24px Spacing"]
GridGap["Improved Grid Gap Management"]
TileAlignment["Refined Add Card Tile Alignment"]
CardSizing["Consistent Card Sizing"]
ColumnAlignment["Improved Column Alignment"]
end
subgraph "Guided List Creation Flow"
CLF["Guided List Creation"]
AuthCheck["Authentication Checks"]
StateMgmt["State Management"]
ErrorHandling["Error Handling"]
DeepLink["Deep Link Support"]
PromptMgr["Prompt Management"]
end
subgraph "Unified Thumbnail System"
LT["ListThumbnail.tsx"]
LU["listUtils.ts"]
SI["SidebarItem.tsx"]
Resolution["Thumbnail Resolution Parameters"]
end
subgraph "Swipe Deck"
Deck["Deck.tsx"]
Card["SwipeCard.tsx"]
Hook["useDeck.ts"]
Styles["Deck.module.css"]
end
subgraph "Media & Utilities"
ImgLib["imageUpload.ts"]
Clipboard["useClipboardImage.ts"]
C["constants.ts"]
Layout["DashboardLayout.tsx"]
end
EP --> SplitPanel
SplitPanel --> Preview
SplitPanel --> CSSLayout
SplitPanel --> APIValidation
SplitPanel --> DividerUI
SplitPanel --> ReactiveFix
SplitPanel --> Spacing
SplitPanel --> GridGap
SplitPanel --> TileAlignment
SplitPanel --> CardSizing
SplitPanel --> ColumnAlignment
EP --> CLF
CLF --> AuthCheck
CLF --> StateMgmt
CLF --> ErrorHandling
CLF --> DeepLink
CLF --> PromptMgr
EP --> LT
LT --> LU
LU --> SI
EP --> DnD
EP --> Modal
Deck --> Card
Deck --> Hook
Deck --> Styles
Card --> C
Preview --> ImgLib
Preview --> Clipboard
EP --> Layout
```

**Diagram sources**
- [edit/page.tsx:1517-1679](file://src/app/[lang]/edit/page.tsx#L1517-L1679)
- [ListThumbnail.tsx:1-69](file://src/components/ListThumbnail.tsx#L1-L69)
- [listUtils.ts:1-21](file://src/utils/listUtils.ts#L1-L21)
- [SidebarItem.tsx:1-107](file://src/components/layout/SidebarItem.tsx#L1-L107)
- [Deck.tsx:34-117](file://src/components/Deck.tsx#L34-L117)
- [SwipeCard.tsx:113-199](file://src/components/SwipeCard.tsx#L113-L199)
- [useDeck.ts:19-197](file://src/hooks/useDeck.ts#L19-L197)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)
- [useClipboardImage.ts:34-58](file://src/hooks/useClipboardImage.ts#L34-L58)
- [Deck.module.css:24-37](file://src/components/Deck.module.css#L24-L37)
- [DashboardLayout.tsx:15-42](file://src/components/layout/DashboardLayout.tsx#L15-L42)
- [CreateListButton.tsx:1-79](file://src/components/CreateListButton.tsx#L1-L79)
- [authPrompts.ts:1-49](file://src/lib/authPrompts.ts#L1-L49)
- [useAuthPrompt.ts:1-16](file://src/hooks/useAuthPrompt.ts#L1-L16)

**Section sources**
- [edit/page.tsx:314-800](file://src/app/[lang]/edit/page.tsx#L314-L800)
- [Deck.tsx:34-384](file://src/components/Deck.tsx#L34-L384)
- [SwipeCard.tsx:1-795](file://src/components/SwipeCard.tsx#L1-L795)
- [useDeck.ts:1-201](file://src/hooks/useDeck.ts#L1-L201)
- [ImageUpload.tsx:1-149](file://src/components/ImageUpload.tsx#L1-L149)
- [imageUpload.ts:1-108](file://src/lib/imageUpload.ts#L1-L108)
- [EditListThumbnailModal.tsx:1-99](file://src/components/EditListThumbnailModal.tsx#L1-L99)
- [ListThumbnail.tsx:1-69](file://src/components/ListThumbnail.tsx#L1-L69)
- [listUtils.ts:1-21](file://src/utils/listUtils.ts#L1-L21)
- [Deck.module.css:1-102](file://src/components/Deck.module.css#L1-L102)
- [useClipboardImage.ts:1-59](file://src/hooks/useClipboardImage.ts#L1-L59)
- [DashboardLayout.tsx:1-42](file://src/components/layout/DashboardLayout.tsx#L1-L42)
- [Sidebar.tsx:1-26](file://src/components/layout/Sidebar.tsx#L1-L26)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)
- [CreateListButton.tsx:1-79](file://src/components/CreateListButton.tsx#L1-L79)
- [authPrompts.ts:1-49](file://src/lib/authPrompts.ts#L1-L49)
- [useAuthPrompt.ts:1-16](file://src/hooks/useAuthPrompt.ts#L1-L16)

## Core Components
- Edit page orchestrates list CRUD, item editing, drag-and-drop reordering, batch image processing, and conflict handling with the new split-panel layout.
- Live 3:4 card preview provides real-time visual feedback during card creation and editing with enhanced CSS layout handling.
- SwipeCard implements pointer-based dragging, velocity-based swipe decisions, stamping feedback, and parallax tilt.
- Deck coordinates the active card stack, preloading, keyboard shortcuts, and completion flow with enhanced performance optimizations.
- useDeck manages local state for liked/disliked sets, loading from lists, and persisting votes.
- ImageUpload and imageUpload.ts provide a unified path for file selection, drag-and-drop, paste, optimization, and upload.
- useClipboardImage enables clipboard paste functionality for seamless image import.
- EditListThumbnailModal allows updating list name and thumbnail via the same image pipeline.
- ListThumbnail component provides unified thumbnail resolution with appropriate parameters for different display contexts.
- CreateListButton provides guided list creation entry points with authentication-aware labels and deep link support.
- Auth prompt management system with localStorage-based cooldowns for guest user authentication prompts.
- DashboardLayout and Sidebar provide consistent navigation structure across the application.

**Section sources**
- [edit/page.tsx:314-800](file://src/app/[lang]/edit/page.tsx#L314-L800)
- [edit/page.tsx:1517-1679](file://src/app/[lang]/edit/page.tsx#L1517-L1679)
- [SwipeCard.tsx:113-199](file://src/components/SwipeCard.tsx#L113-L199)
- [Deck.tsx:34-117](file://src/components/Deck.tsx#L34-L117)
- [useDeck.ts:19-197](file://src/hooks/useDeck.ts#L19-L197)
- [ImageUpload.tsx:20-149](file://src/components/ImageUpload.tsx#L20-L149)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)
- [useClipboardImage.ts:34-58](file://src/hooks/useClipboardImage.ts#L34-L58)
- [EditListThumbnailModal.tsx:18-99](file://src/components/EditListThumbnailModal.tsx#L18-L99)
- [ListThumbnail.tsx:21-69](file://src/components/ListThumbnail.tsx#L21-L69)
- [listUtils.ts:10-16](file://src/utils/listUtils.ts#L10-L16)
- [DashboardLayout.tsx:15-42](file://src/components/layout/DashboardLayout.tsx#L15-L42)
- [Sidebar.tsx:10-26](file://src/components/layout/Sidebar.tsx#L10-L26)
- [CreateListButton.tsx:1-79](file://src/components/CreateListButton.tsx#L1-L79)
- [authPrompts.ts:1-49](file://src/lib/authPrompts.ts#L1-L49)
- [useAuthPrompt.ts:1-16](file://src/hooks/useAuthPrompt.ts#L1-L16)

## Architecture Overview
The edit screen has two primary interaction modes:
- List editor mode: manage items (add/edit/delete/reorder), upload images, handle conflicts, and update list metadata with the new split-panel interface.
- Swipe mode: interactively like/pass cards with rich motion and feedback.

**Updated** The architecture now includes a comprehensive guided list creation flow with authentication-aware state management, intelligent prompt handling, and robust error recovery mechanisms.

```mermaid
sequenceDiagram
participant U as "User"
participant E as "Edit Page"
participant P as "Card Preview"
participant S as "SortableItem (dnd-kit)"
participant I as "ImageUpload"
participant C as "useClipboardImage"
participant L as "imageUpload.ts"
participant T as "ListThumbnail"
participant UTL as "listUtils.getThumbnail"
participant API as "API Routes"
participant CL as "CreateListButton"
participant AP as "Auth Prompts"
U->>E : Open list
E->>API : GET /api/smash-lists?ownerId={uid}
API-->>E : {error} or ListSummary[]
E->>E : Defensive validation (Array.isArray)
E-->>E : Safe fallback to []
U->>CL : Click "Create List"
CL->>AP : Check auth prompt cooldown
AP-->>CL : Allow show if cooldown expired
CL->>E : Trigger guided creation flow
E->>E : Check user authentication
alt Guest user
E->>E : Show auth modal with prompt
else Registered user
E->>E : Open list creation modal
end
U->>P : Drag & drop or paste image
P->>C : handlePaste()
C-->>P : dataUrl from clipboard
P->>I : processAndUploadImage(file)
I->>L : processAndUploadImage(file)
L->>API : POST /api/upload (presigned URL)
API-->>L : uploadUrl, publicUrl
L-->>I : {url, filename}
I-->>P : {url, filename}
P-->>E : Live preview update
U->>S : Drag & drop reorder
S-->>E : onDragEnd(newOrder)
E->>T : Render list thumbnails
T->>UTL : getThumbnail(list, useVerified=false)
UTL-->>T : Appropriate thumbnail URL
T-->>E : Display thumbnail with correct resolution
Note over E : Computed displayLists ensures immediate visual feedback
```

**Diagram sources**
- [edit/page.tsx:450-508](file://src/app/[lang]/edit/page.tsx#L450-L508)
- [edit/page.tsx:1517-1679](file://src/app/[lang]/edit/page.tsx#L1517-L1679)
- [useClipboardImage.ts:34-58](file://src/hooks/useClipboardImage.ts#L34-L58)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)
- [ListThumbnail.tsx:33-33](file://src/components/ListThumbnail.tsx#L33-L33)
- [listUtils.ts:10-16](file://src/utils/listUtils.ts#L10-L16)
- [CreateListButton.tsx:1-79](file://src/components/CreateListButton.tsx#L1-L79)
- [authPrompts.ts:1-49](file://src/lib/authPrompts.ts#L1-L49)

## Detailed Component Analysis

### Edit Page: Split-Panel Layout and Enhanced User Experience
Responsibilities:
- Load lists and items, create/delete lists, and update list metadata (name, thumbnail, privacy).
- Implement the new split-panel layout with live 3:4 card preview and enhanced editing controls.
- Add single items or batch-add multiple images with parallel uploads.
- Handle duplicate names during batch import with keep/replace/ignore strategies.
- Provide press-and-hold drag on touch to reorder items without interfering with scrolling.
- Open an edit panel when clicking a card; track changes and save only when modified.

**Updated** Complete redesign with split-panel layout featuring live 3:4 card preview, drag-and-drop image upload, clipboard paste support, enhanced CSS layout handling, defensive API validation for improved stability, refined visual aesthetics with a zinc-800 divider line replacing the former panel box, integration of the unified thumbnail system for consistent behavior across different views, a critical reactivity fix ensuring immediate visual feedback when cards are modified, standardized 24px vertical spacing with improved grid gap management for better visual consistency, refined Add card tile alignment with consistent sizing for improved visual harmony, and improved card-panel column alignment using md:items-stretch for proper vertical alignment between fields column and preview panel.

Key interactions:
- **Split-Panel Layout**: Responsive design that shows the card preview on the left and editing controls on the right, adapting to different screen sizes with improved CSS Grid and Flexbox integration.
- **Enhanced CSS Layout System**: Sophisticated aspect ratio management using `md:h-full` combined with `aspect-[3/4]` to ensure proper card proportions across all screen sizes.
- **Stabilized Preview Column Sizing**: Explicit 240x320 pixel dimensions with centered 880px maximum width layout for consistent preview presentation.
- **Fixed Wrapper Issues**: Resolved stretched wrapper problems by implementing proper CSS containment and overflow handling.
- **Improved Markdown Row Height**: Enhanced row height calculations for better visual consistency in the edit interface.
- **Defensive API Payload Validation**: Enhanced listLists function with Array.isArray checks to handle non-array API responses gracefully, preventing crashes when authentication fails.
- **Refined Visual Design**: Replaced the add-card panel box with a full-width zinc-800 divider line for improved visual aesthetics while maintaining the same functional behavior.
- **Unified Thumbnail Integration**: Uses ListThumbnail component with appropriate `useVerified={false}` parameter for edit context, ensuring consistent thumbnail resolution across different views.
- **Critical Reactivity Fix**: Implemented computed `displayLists` value using `useMemo` that automatically updates when items are added, deleted, or reordered, ensuring immediate visual feedback without waiting for server refresh.
- **Standardized Vertical Spacing**: Applied consistent 24px padding (`p-6`) throughout the edit panel for uniform vertical spacing and improved visual hierarchy.
- **Improved Grid Gap Management**: Utilized `gap-6` (24px gaps) consistently across the card grid for better visual spacing and alignment.
- **Refined Add Card Tile Alignment**: Enhanced the Add card tile with consistent `max-w-[180px]` sizing and proper centering using `items-center justify-center` for improved visual harmony and consistent positioning.
- **Consistent Card Sizing**: Ensured all cards in the deck grid maintain uniform `max-w-[180px]` dimensions with `aspect-[3/4]` proportions for consistent visual presentation across all card states.
- **Improved Column Alignment**: Changed Tailwind CSS class from `md:items-start` to `md:items-stretch` to ensure proper vertical alignment between the fields column and preview panel, making both columns share the row height set by the taller preview column.
- **Live 3:4 Card Preview**: Real-time preview of the card using the actual SwipeCard component, providing immediate visual feedback.
- **Drag-and-Drop Upload**: Direct image upload into the preview area with visual feedback and progress indicators.
- **Clipboard Paste Support**: Seamless integration with system clipboard for quick image import.
- Press-and-hold drag: A custom rAF loop scales the card body while held, adds a small bump and vibration, then eases back on release. Movement beyond tolerance cancels the hold.
- Reordering: dnd-kit provides sensors and sorting strategy; trailing clicks after drag are suppressed to avoid opening the edit panel unintentionally.
- Batch uploads: Parallel processing with progress notifications; conflict detection prompts user choice before proceeding.

```mermaid
flowchart TD
Start(["Open Edit Page"]) --> LoadLists["Load Lists with Defensive Validation"]
LoadLists --> ValidateData{"Array.isArray(data)?"}
ValidateData --> |Yes| ProcessLists["Process Valid Lists"]
ValidateData --> |No| FallbackEmpty["Fallback to Empty Array"]
ProcessLists --> ComputeDisplayLists["Compute displayLists with useMemo"]
FallbackEmpty --> ComputeDisplayLists
ComputeDisplayLists --> UserAction{"User Action?"}
UserAction --> |Add Item| OpenForm["Open Split-Panel Form"]
UserAction --> |Reorder| HoldDrag["Press-and-Hold Drag"]
UserAction --> |Batch Upload| SelectFiles["Select Files/Folder"]
UserAction --> |Create List| GuidedFlow["Guided List Creation Flow"]
HoldDrag --> Reorder["Update Order via dnd-kit"]
Reorder --> UpdateItems["Update items state"]
UpdateItems --> RecomputeDisplayLists["Recompute displayLists"]
OpenForm --> Preview["Live 3:4 Card Preview"]
Preview --> CSSLayout["Enhanced CSS Layout"]
CSSLayout --> AspectRatio["3:4 Aspect Ratio Management"]
AspectRatio --> InputMethods{"Input Method?"}
InputMethods --> |Drag & Drop| DragDrop["Process Dragged File"]
InputMethods --> |Paste| Clipboard["Read Clipboard Image"]
InputMethods --> |File Picker| FilePicker["Select File"]
DragDrop --> Process["Process & Upload Image"]
Clipboard --> Process
FilePicker --> Process
Process --> Validate["Validate Name/Image"]
Validate --> |Valid| Persist["Persist Changes"]
SelectFiles --> Process["Parallel Process Images"]
Process --> Conflicts{"Name Conflicts?"}
Conflicts --> |Yes| Resolve["Resolve: Keep/Replace/Ignore"]
Conflicts --> |No| Persist
Resolve --> Persist
Persist --> Divider["Display Zinc-800 Divider"]
Divider --> Spacing["Apply Standardized 24px Padding"]
Spacing --> GridGap["Implement Consistent Grid Gaps"]
GridGap --> TileAlignment["Refine Add Card Tile Alignment"]
TileAlignment --> CardSizing["Ensure Consistent Card Sizing"]
CardSizing --> ColumnAlign["Improve Column Alignment"]
ColumnAlign --> Thumbnails["Render Unified Thumbnails"]
Thumbnails --> Refresh["Refresh UI and Lists"]
Refresh --> End(["Done"])
GuidedFlow --> AuthCheck["Check Authentication"]
AuthCheck --> |Guest| ShowAuthModal["Show Auth Modal"]
AuthCheck --> |Registered| OpenCreationModal["Open Creation Modal"]
ShowAuthModal --> PromptMgr["Manage Auth Prompt Cooldown"]
PromptMgr --> OpenCreationModal
OpenCreationModal --> CreateList["Create New List"]
CreateList --> OpenForm
```

**Diagram sources**
- [edit/page.tsx:1517-1679](file://src/app/[lang]/edit/page.tsx#L1517-L1679)
- [edit/page.tsx:450-508](file://src/app/[lang]/edit/page.tsx#L450-L508)
- [useClipboardImage.ts:34-58](file://src/hooks/useClipboardImage.ts#L34-L58)
- [CreateListButton.tsx:1-79](file://src/components/CreateListButton.tsx#L1-L79)
- [authPrompts.ts:1-49](file://src/lib/authPrompts.ts#L1-L49)

**Section sources**
- [edit/page.tsx:314-800](file://src/app/[lang]/edit/page.tsx#L314-L800)
- [edit/page.tsx:1517-1679](file://src/app/[lang]/edit/page.tsx#L1517-L1679)
- [edit/page.tsx:450-508](file://src/app/[lang]/edit/page.tsx#L450-L508)

### Guided List Creation Flow: Authentication-Aware State Management
Responsibilities:
- Provide a comprehensive guided flow for creating new lists with proper authentication checks.
- Manage state transitions between authentication prompts, list creation modals, and card editing forms.
- Handle deep linking support for initiating the creation flow from external links.
- Implement intelligent prompt management with localStorage-based cooldowns.
- Provide robust error handling and user feedback throughout the creation process.

Key behaviors:
- **Authentication Checks**: Validates user status and displays appropriate authentication prompts for guest users.
- **State Management**: Maintains clean state transitions between different phases of the creation flow.
- **Deep Link Support**: Handles URL parameters to initiate the guided creation flow from external sources.
- **Prompt Cooldown**: Uses localStorage to prevent excessive authentication prompts with configurable cooldown periods.
- **Error Recovery**: Provides graceful error handling with user-friendly feedback messages.
- **Integration**: Seamlessly integrates with existing list creation and card editing workflows.

```mermaid
sequenceDiagram
participant U as "User"
participant CLB as "CreateListButton"
participant EP as "Edit Page"
participant AP as "Auth Prompts"
participant AM as "Auth Modal"
participant LM as "List Modal"
participant CM as "Card Manager"
U->>CLB : Click "Create List"
CLB->>AP : Check shouldShowAuthPrompt()
AP-->>CLB : Return allow/deny based on cooldown
CLB->>EP : Trigger handleOpenCreateList()
EP->>EP : Check user.isGuest
alt Guest User
EP->>AM : Show authentication modal
AM->>U : Present login options
U->>AM : Complete authentication
AM->>EP : Close modal on success
EP->>LM : Open list creation modal
else Registered User
EP->>LM : Open list creation modal directly
end
LM->>CM : Create new list with metadata
CM->>CM : Initialize card editing state
CM->>U : Open card creation form
```

**Diagram sources**
- [edit/page.tsx:436-460](file://src/app/[lang]/edit/page.tsx#L436-L460)
- [CreateListButton.tsx:1-79](file://src/components/CreateListButton.tsx#L1-L79)
- [authPrompts.ts:1-49](file://src/lib/authPrompts.ts#L1-L49)

**Section sources**
- [edit/page.tsx:436-460](file://src/app/[lang]/edit/page.tsx#L436-L460)
- [edit/page.tsx:468-477](file://src/app/[lang]/edit/page.tsx#L468-L477)
- [CreateListButton.tsx:1-79](file://src/components/CreateListButton.tsx#L1-L79)
- [authPrompts.ts:1-49](file://src/lib/authPrompts.ts#L1-L49)
- [useAuthPrompt.ts:1-16](file://src/hooks/useAuthPrompt.ts#L1-L16)

### Critical Reactivity Fix: Computed displayLists with useMemo
Responsibilities:
- Ensure immediate visual feedback when cards are added, deleted, or reordered without waiting for server refresh.
- Compute effective auto-thumbnail from current items to update list thumbnails reactively.
- Maintain synchronization between local items state and displayed list thumbnails.
- Optimize rendering performance by memoizing the computed displayLists value.

Key behaviors:
- Uses `useMemo` to compute `displayLists` based on `lists`, `selectedId`, and `items` dependencies.
- Automatically updates when first item's `imageURL` changes, reflecting immediate thumbnail updates.
- Prioritizes current item thumbnail over server-provided `autoThumbnail` when available.
- Ensures sidebar thumbnails and selected list thumbnails update instantly when items change.
- Prevents unnecessary re-renders by memoizing the computed value.

```mermaid
sequenceDiagram
participant State as "Component State"
participant Memo as "useMemo"
participant Items as "items array"
participant Display as "displayLists"
participant UI as "UI Rendering"
State->>Items : Update items (add/delete/reorder)
Items->>Memo : Trigger recomputation
Memo->>Memo : Compute displayLists
Memo->>Display : Return updated displayLists
Display->>UI : Trigger re-render
UI->>UI : Update thumbnails immediately
```

**Diagram sources**
- [edit/page.tsx:331-339](file://src/app/[lang]/edit/page.tsx#L331-L339)

**Section sources**
- [edit/page.tsx:331-339](file://src/app/[lang]/edit/page.tsx#L331-L339)

### Unified Thumbnail System: Consistent Resolution Across Views
Responsibilities:
- Provide centralized thumbnail resolution logic for consistent behavior across different display contexts.
- Support both verified thumbnails (for public display) and current thumbnails (for edit context).
- Handle fallback scenarios with appropriate placeholder content.
- Ensure proper image sizing and aspect ratio maintenance.

Key behaviors:
- Uses `getThumbnail()` utility function with `useVerified` parameter to determine which thumbnail source to prioritize.
- For edit context (`useVerified=false`): prioritizes current thumbnail over auto-generated thumbnails.
- For public display (`useVerified=true`): prioritizes moderation-approved verified thumbnails.
- Provides fallback initials display when no thumbnail is available.
- Supports both fixed dimensions and responsive sizing modes.

```mermaid
sequenceDiagram
participant EP as "Edit Page"
participant LT as "ListThumbnail"
participant LU as "listUtils.getThumbnail"
participant API as "List Data"
EP->>API : Fetch list with thumbnails
API-->>EP : {thumbnail, verifiedThumbnail, autoThumbnail}
EP->>LT : <ListThumbnail useVerified={false}/>
LT->>LU : getThumbnail(list, false)
LU->>LU : Prioritize thumbnail over autoThumbnail
LU-->>LT : Current effective thumbnail URL
LT-->>EP : Render thumbnail with appropriate sizing
```

**Diagram sources**
- [edit/page.tsx:1391-1396](file://src/app/[lang]/edit/page.tsx#L1391-L1396)
- [ListThumbnail.tsx:33-33](file://src/components/ListThumbnail.tsx#L33-L33)
- [listUtils.ts:10-16](file://src/utils/listUtils.ts#L10-L16)

**Section sources**
- [ListThumbnail.tsx:21-69](file://src/components/ListThumbnail.tsx#L21-L69)
- [listUtils.ts:1-21](file://src/utils/listUtils.ts#L1-L21)
- [edit/page.tsx:1391-1396](file://src/app/[lang]/edit/page.tsx#L1391-L1396)

### Enhanced CSS Layout System: 3:4 Aspect Ratio Management
Responsibilities:
- Manage responsive aspect ratios for card previews across different screen sizes.
- Fix stretched wrapper issues by implementing proper CSS containment.
- Optimize markdown row height calculations for consistent visual presentation.
- Ensure proper integration between CSS Grid and Flexbox layouts.
- Provide explicit dimension control for preview columns.

Key behaviors:
- Uses `md:h-full` combined with `aspect-[3/4]` to maintain proper card proportions on medium screens and above.
- Implements responsive breakpoints with Tailwind CSS classes for optimal display across devices.
- Provides proper CSS containment to prevent layout stretching and maintain aspect ratios.
- Integrates seamlessly with the parent form for consistent visual presentation.
- **New**: Explicit 240x320 pixel dimensions for preview columns with centered 880px maximum width layout.

```mermaid
sequenceDiagram
participant U as "User"
participant CL as "CSS Layout"
participant AR as "Aspect Ratio"
participant V as "Visual State"
U->>CL : Resize viewport
CL->>AR : Calculate 3 : 4 ratio
AR->>V : Apply proper dimensions
V->>U : Display correctly proportioned card
Note over CL : md : w-[240px] md : h-[320px] md : max-w-[880px]
```

**Diagram sources**
- [edit/page.tsx:1540-1550](file://src/app/[lang]/edit/page.tsx#L1540-L1550)

**Section sources**
- [edit/page.tsx:1540-1550](file://src/app/[lang]/edit/page.tsx#L1540-L1550)

### Refined Visual Design: Zinc-800 Divider Line
Responsibilities:
- Replace the former add-card panel box with a clean, full-width divider line.
- Maintain visual separation between the editing controls and the card grid.
- Ensure the divider integrates seamlessly with the animated panel collapse/expand behavior.
- Provide consistent visual styling that matches the overall dark theme aesthetic.

Key behaviors:
- Uses Tailwind CSS classes `border-t border-zinc-800` to create a subtle horizontal divider.
- Positioned as a child of the animated container so it disappears when the panel collapses.
- Maintains the same functional behavior as the previous panel box while improving visual aesthetics.
- Provides clean visual separation without adding unnecessary visual weight to the interface.

```mermaid
sequenceDiagram
participant EP as "Edit Page"
participant Panel as "Add Item Panel"
participant Divider as "Zinc-800 Divider"
participant Grid as "Card Grid"
EP->>Panel : Show panel
Panel->>Divider : Render divider
Divider->>Grid : Separate from grid
Note over Panel : Animated panel with divider
```

**Diagram sources**
- [edit/page.tsx:1695-1699](file://src/app/[lang]/edit/page.tsx#L1695-L1699)

**Section sources**
- [edit/page.tsx:1695-1699](file://src/app/[lang]/edit/page.tsx#L1695-L1699)

### Standardized Vertical Spacing: Consistent 24px Padding
Responsibilities:
- Apply consistent 24px padding throughout the edit panel for uniform vertical spacing.
- Improve visual hierarchy and readability with standardized spacing values.
- Ensure consistent spacing across different screen sizes and device types.
- Enhance the overall visual consistency of the edit interface.

Key behaviors:
- Uses Tailwind CSS class `p-6` (24px padding) consistently across edit panel containers.
- Provides uniform spacing around form elements, buttons, and content areas.
- Improves visual rhythm and reduces cognitive load for users.
- Maintains accessibility standards with adequate spacing for touch targets.

```mermaid
sequenceDiagram
participant EP as "Edit Page"
participant Panel as "Panel Container"
participant Content as "Panel Content"
EP->>Panel : Apply p-6 padding
Panel->>Content : Standardized 24px spacing
Content->>Content : Consistent vertical rhythm
Note over Panel : Uniform spacing improves readability
```

**Diagram sources**
- [edit/page.tsx:1546](file://src/app/[lang]/edit/page.tsx#L1546)

**Section sources**
- [edit/page.tsx:1546](file://src/app/[lang]/edit/page.tsx#L1546)

### Improved Grid Gap Management: Consistent 24px Gaps
Responsibilities:
- Implement consistent 24px gaps throughout the card grid for better visual spacing.
- Ensure proper alignment and spacing between cards in the grid layout.
- Maintain consistent spacing across different grid configurations and screen sizes.
- Enhance the overall visual harmony of the card grid.

Key behaviors:
- Uses Tailwind CSS class `gap-6` (24px gaps) consistently across grid layouts.
- Provides uniform spacing between cards regardless of grid column count.
- Improves visual scanning and reduces visual clutter.
- Ensures consistent spacing across responsive breakpoints.

```mermaid
sequenceDiagram
participant EP as "Edit Page"
participant Grid as "Card Grid"
participant Cards as "Individual Cards"
EP->>Grid : Apply gap-6 spacing
Grid->>Cards : Consistent 24px gaps
Cards->>Cards : Uniform spacing maintained
Note over Grid : Consistent gaps improve visual hierarchy
```

**Diagram sources**
- [edit/page.tsx:1722](file://src/app/[lang]/edit/page.tsx#L1722)

**Section sources**
- [edit/page.tsx:1722](file://src/app/[lang]/edit/page.tsx#L1722)

### Refined Add Card Tile Alignment: Consistent Sizing and Positioning
Responsibilities:
- Ensure the Add card tile maintains consistent alignment and sizing across different screen sizes.
- Provide proper centering and positioning for the Add card button within the grid layout.
- Maintain visual consistency with other cards in the deck grid.
- Ensure proper hover effects and interactive states for the Add card tile.

Key behaviors:
- Uses consistent `max-w-[180px]` sizing to match other cards in the grid for visual harmony.
- Applies `flex items-center justify-center` for proper centering of the Add card content.
- Maintains `aspect-[3/4]` proportions to match the card grid layout.
- Provides consistent hover effects with `hover:border-zinc-600 hover:bg-zinc-800/50 hover:text-zinc-300`.
- Ensures the Add card tile integrates seamlessly with the dnd-kit sortable grid system.

```mermaid
sequenceDiagram
participant EP as "Edit Page"
participant Tile as "Add Card Tile"
participant Grid as "Card Grid"
EP->>Tile : Apply consistent sizing (max-w-[180px])
Tile->>Tile : Center content (items-center justify-center)
Tile->>Grid : Maintain aspect-[3/4] proportions
Grid->>Tile : Apply hover effects
Note over Tile : Consistent alignment improves visual harmony
```

**Diagram sources**
- [edit/page.tsx:1739-1752](file://src/app/[lang]/edit/page.tsx#L1739-L1752)

**Section sources**
- [edit/page.tsx:1739-1752](file://src/app/[lang]/edit/page.tsx#L1739-L1752)

### Consistent Card Sizing: Uniform Dimensions Across All Cards
Responsibilities:
- Ensure all cards in the deck grid maintain uniform sizing for consistent visual presentation.
- Apply consistent `max-w-[180px]` dimensions to all cards including regular cards and the Add card tile.
- Maintain proper aspect ratios with `aspect-[3/4]` for all card elements.
- Ensure consistent hover effects and transform animations across all card states.

Key behaviors:
- Uses `max-w-[180px]` consistently across all card elements for uniform sizing.
- Applies `aspect-[3/4]` to maintain consistent card proportions.
- Implements `transition-transform duration-200 hover:scale-105` for smooth hover effects.
- Ensures cards maintain their sizing consistency across different grid configurations and screen sizes.
- Provides consistent cursor behavior with `cursor-pointer` for interactive cards.

```mermaid
sequenceDiagram
participant EP as "Edit Page"
participant Card as "Regular Card"
participant AddTile as "Add Card Tile"
participant Grid as "Card Grid"
EP->>Card : Apply max-w-[180px] sizing
EP->>AddTile : Apply max-w-[180px] sizing
Card->>Card : Apply aspect-[3/4] proportions
AddTile->>AddTile : Apply aspect-[3/4] proportions
Card->>Card : Apply hover : scale-105 effect
AddTile->>AddTile : Apply hover effects
Note over Card : Consistent sizing improves visual harmony
```

**Diagram sources**
- [edit/page.tsx:1763-1763](file://src/app/[lang]/edit/page.tsx#L1763-L1763)
- [edit/page.tsx:1739-1739](file://src/app/[lang]/edit/page.tsx#L1739-L1739)

**Section sources**
- [edit/page.tsx:1763-1763](file://src/app/[lang]/edit/page.tsx#L1763-L1763)
- [edit/page.tsx:1739-1739](file://src/app/[lang]/edit/page.tsx#L1739-L1739)

### Improved Card-Panel Column Alignment: Proper Vertical Alignment
Responsibilities:
- Ensure proper vertical alignment between the fields column and preview panel in the guided list creation interface.
- Make both columns share the row height set by the taller preview column.
- Allow the description textarea to absorb the slack and align the fields column bottom with the preview.
- Improve visual consistency and usability of the card creation form.

Key behaviors:
- Changed Tailwind CSS class from `md:items-start` to `md:items-stretch` on the flex container.
- Enables both columns to stretch to match the height of the tallest element (preview panel).
- Provides better visual balance and alignment between the image preview and form fields.
- Improves the overall user experience by creating a more cohesive and professional-looking interface.

```mermaid
sequenceDiagram
participant EP as "Edit Page"
participant Container as "Flex Container"
participant FieldsCol as "Fields Column"
participant PreviewCol as "Preview Column"
EP->>Container : Apply md : items-stretch
Container->>FieldsCol : Stretch to match preview height
Container->>PreviewCol : Maintain natural height
FieldsCol->>FieldsCol : Align bottom with preview
Note over Container : Both columns share row height
```

**Diagram sources**
- [edit/page.tsx:1517](file://src/app/[lang]/edit/page.tsx#L1517)

**Section sources**
- [edit/page.tsx:1517](file://src/app/[lang]/edit/page.tsx#L1517)

### Defensive API Payload Validation
Responsibilities:
- Validate API responses to handle authentication failures gracefully.
- Prevent application crashes when API returns error objects instead of expected arrays.
- Provide safe fallback behavior for malformed or unexpected API responses.

Key behaviors:
- Uses Array.isArray() to check if API response is an array before processing.
- Returns empty array [] when API returns error objects or non-array responses.
- Prevents crashes in list.find() operations when data is not an array.
- Maintains application stability during authentication failures or API errors.

```mermaid
sequenceDiagram
participant API as "API Server"
participant EP as "Edit Page"
participant State as "Component State"
API-->>EP : {error : "guest_cannot_create_list"}
EP->>EP : Array.isArray(data) ? data : []
EP-->>State : [] (safe fallback)
Note over EP : Prevents crash in list.find()
```

**Diagram sources**
- [edit/page.tsx:87-98](file://src/app/[lang]/edit/page.tsx#L87-L98)

**Section sources**
- [edit/page.tsx:87-98](file://src/app/[lang]/edit/page.tsx#L87-L98)

### Enhanced Editor Interface: Dedicated Sections with Improved Subtitles
Responsibilities:
- Provide clearly separated sections for card editing with dedicated labels and improved subtitles.
- Implement consistent 240px preview width for card editing panels.
- Establish unified design language across card and list editing interfaces.
- Ensure proper visual hierarchy with descriptive labels and intuitive layout.

Key behaviors:
- Uses dedicated sections for "Card visual", "Card name", and "Card description" with proper labeling.
- Implements consistent 240px width for preview columns at medium screens and above.
- Provides responsive behavior with mobile-first approach and adaptive layouts.
- Ensures consistent styling across all editing interfaces with standardized spacing and typography.
- Integrates with ImageDropPreview component for unified image handling.

```mermaid
sequenceDiagram
participant EP as "Edit Page"
participant Section as "Editor Sections"
participant Label as "Labels/Subtitles"
participant Preview as "Card Preview"
participant Form as "Form Controls"
EP->>Section : Create dedicated sections
Section->>Label : Apply descriptive labels
Label->>Preview : Card visual section
Label->>Form : Card name & description sections
Section->>Preview : Apply 240px width
Section->>Form : Apply consistent styling
Preview->>Preview : Render with ImageDropPreview
Form->>Form : Apply standardized inputs
```

**Diagram sources**
- [edit/page.tsx:1514-1582](file://src/app/[lang]/edit/page.tsx#L1514-L1582)
- [ImageDropPreview.tsx:30-38](file://src/components/ImageDropPreview.tsx#L30-L38)

**Section sources**
- [edit/page.tsx:1514-1582](file://src/app/[lang]/edit/page.tsx#L1514-L1582)
- [ImageDropPreview.tsx:30-38](file://src/components/ImageDropPreview.tsx#L30-L38)
- [en.json:131-134](file://src/dictionaries/en.json#L131-L134)

### Live 3:4 Card Preview: Real-Time Visual Feedback
Responsibilities:
- Provide real-time visual representation of the card being created or edited.
- Support multiple input methods: drag-and-drop, file picker, and clipboard paste.
- Display upload progress and error states within the preview area.
- Integrate with the actual SwipeCard component for consistent visual appearance.
- Maintain proper aspect ratios and responsive behavior.

Key behaviors:
- Uses the same SwipeCard component as the main interface for visual consistency.
- Supports all image input methods with appropriate visual feedback.
- Provides remove button for clearing selected images.
- Integrates with the parent form for seamless data flow.
- Maintains proper CSS containment and aspect ratio handling.

```mermaid
sequenceDiagram
participant U as "User"
participant P as "Card Preview"
participant C as "useClipboardImage"
participant I as "processAndUploadImage"
participant V as "Visual State"
U->>P : Drag & drop image
P->>I : processAndUploadImage(file)
I-->>P : {url, filename}
P->>V : Update preview with URL
U->>P : Click paste button
P->>C : handlePaste()
C-->>P : dataUrl from clipboard
P->>V : Update preview with dataUrl
U->>P : Remove image
P->>V : Clear preview state
```

**Diagram sources**
- [edit/page.tsx:1544-1629](file://src/app/[lang]/edit/page.tsx#L1544-L1629)
- [useClipboardImage.ts:34-58](file://src/hooks/useClipboardImage.ts#L34-L58)

**Section sources**
- [edit/page.tsx:1544-1629](file://src/app/[lang]/edit/page.tsx#L1544-L1629)
- [useClipboardImage.ts:34-58](file://src/hooks/useClipboardImage.ts#L34-L58)

### useClipboardImage: Clipboard Integration
Responsibilities:
- Read images from the system clipboard using the Clipboard API.
- Convert clipboard images to File objects for consistent processing.
- Provide data URLs for immediate preview display.
- Handle browser compatibility and permission requirements.

Key behaviors:
- Uses the modern Clipboard API with fallback handling for unsupported browsers.
- Converts clipboard images to proper File objects with appropriate MIME types.
- Generates unique filenames to prevent collisions.
- Returns data URLs for immediate display without additional processing.

**Section sources**
- [useClipboardImage.ts:11-32](file://src/hooks/useClipboardImage.ts#L11-L32)
- [useClipboardImage.ts:34-58](file://src/hooks/useClipboardImage.ts#L34-L58)

### SwipeCard: Gesture Physics and Visual Feedback
Responsibilities:
- Track pointer events to compute drag distance, velocity, and rotation.
- Decide swipe direction based on threshold and momentum.
- Animate swipe-out with duration tuned by velocity and viewport width.
- Provide visual labels (LIKE/NOPE) and stamping effect for likes.
- Drive parallax tilt via a frame loop that reads hover/orbit inputs and publishes normalized tilt to ParallaxCanvas.

Key behaviors:
- Thresholds and speeds are derived from constants to ensure consistent feel across devices.
- On phone viewports, swipe distance and speed scale relative to screen size.
- Grab bubble pop scales the card body while held; this is also exposed to the preview panel for tuning.

```mermaid
sequenceDiagram
participant U as "User"
participant C as "SwipeCard"
participant P as "ParallaxCanvas"
participant D as "Deck"
U->>C : Pointer down
C->>C : Track dx/dy, velocity
C->>P : Publish tilt (normalized)
U->>C : Pointer move
C->>C : Update transform and progress
U->>C : Pointer up
alt Over threshold
C->>C : Animate swipe out
C->>D : onSwipe(direction)
else Not over threshold
C->>C : Reset drag
end
```

**Diagram sources**
- [SwipeCard.tsx:498-599](file://src/components/SwipeCard.tsx#L498-L599)
- [SwipeCard.tsx:601-664](file://src/components/SwipeCard.tsx#L601-L664)
- [Deck.tsx:119-182](file://src/components/Deck.tsx#L119-L182)

**Section sources**
- [SwipeCard.tsx:113-199](file://src/components/SwipeCard.tsx#L113-L199)
- [SwipeCard.tsx:498-599](file://src/components/SwipeCard.tsx#L498-L599)
- [SwipeCard.tsx:601-664](file://src/components/SwipeCard.tsx#L601-L664)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)

### Deck: Stack Management and Completion Flow
Responsibilities:
- Manage top/next cards, preload upcoming cards, and expose swipe actions.
- Handle keyboard shortcuts (arrow keys, P/S) to trigger swipes.
- On completion, wait for pending votes, fetch review ID, and navigate to the review page.

**Updated** Enhanced with sophisticated stacked card scaling using CSS custom properties for smooth animations and improved performance during main-thread stalls.

Key behaviors:
- Uses loader gates to coordinate overlay transitions during load and finish states.
- Computes stacked card scale based on swipe progress for smooth visual transitions.
- Implements CSS custom property `--stacked-card-scale` for compositor-level animations.
- Optimizes animation performance with `will-change: transform` and 90ms ease-out transitions.

**Section sources**
- [Deck.tsx:34-117](file://src/components/Deck.tsx#L34-L117)
- [Deck.tsx:119-182](file://src/components/Deck.tsx#L119-L182)
- [Deck.tsx:184-256](file://src/components/Deck.tsx#L184-L256)
- [Deck.tsx:272-275](file://src/components/Deck.tsx#L272-L275)
- [Deck.tsx:357-380](file://src/components/Deck.tsx#L357-L380)
- [Deck.module.css:24-37](file://src/components/Deck.module.css#L24-L37)

### useDeck: State, Voting, and Loading
Responsibilities:
- Maintain deck, liked/disliked arrays, and stats.
- Load list data from API, map fields for parallax, and track totals/seen counts.
- Persist votes asynchronously and allow waiting for all pending votes.

Key behaviors:
- Maps backend card kinds to parallax types for correct rendering.
- Supports replay mode by resetting seen counters when appropriate.

**Section sources**
- [useDeck.ts:19-197](file://src/hooks/useDeck.ts#L19-L197)

### Image Upload Pipeline
Responsibilities:
- Accept files via drag-and-drop, file input, or clipboard paste.
- Analyze images for animation/transparency and choose optimal format and size limits.
- Optimize and upload via presigned URLs, returning public URLs for storage.

Key behaviors:
- Progress callbacks inform users of analysis, optimization, and upload stages.
- Unique filenames prevent collisions; formats adapt to preserve transparency or animation.

**Section sources**
- [ImageUpload.tsx:20-149](file://src/components/ImageUpload.tsx#L20-L149)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)

### Edit List Thumbnail Modal
Responsibilities:
- Allow editing list name and thumbnail using the same image upload flow.
- Provide paste support and preview removal.

**Section sources**
- [EditListThumbnailModal.tsx:18-99](file://src/components/EditListThumbnailModal.tsx#L18-L99)

### Layout Components: DashboardLayout and Sidebar
Responsibilities:
- Provide consistent navigation structure across the application.
- Handle mobile-responsive sidebar behavior with auto-open/close functionality.
- Manage sidebar state and context for child components.

Key behaviors:
- Responsive design that adapts to different screen sizes.
- Mobile-first approach with touch-friendly interactions.
- Context-based state management for sidebar visibility.

**Section sources**
- [DashboardLayout.tsx:15-42](file://src/components/layout/DashboardLayout.tsx#L15-L42)
- [Sidebar.tsx:10-26](file://src/components/layout/Sidebar.tsx#L10-L26)

## Dependency Analysis
- Edit page depends on dnd-kit for drag-and-drop, framer-motion for animations, and various UI components for modals and forms.
- Live card preview integrates with useClipboardImage for clipboard support and processAndUploadImage for file processing.
- SwipeCard depends on constants for thresholds and integrates with ParallaxCanvas for depth effects.
- Deck composes SwipeCard instances and uses useDeck for state and navigation with enhanced CSS optimizations.
- ImageUpload delegates to imageUpload.ts for processing and uploading.
- ListThumbnail integrates with listUtils.getThumbnail for unified thumbnail resolution with appropriate parameters.
- Layout components provide consistent navigation structure and responsive behavior.
- **New**: CreateListButton provides guided list creation entry points with authentication-aware labels and deep link support.
- **New**: Auth prompt management system with localStorage-based cooldowns for guest user authentication prompts.

```mermaid
graph LR
EP["edit/page.tsx"] --> DK["@dnd-kit/*"]
EP --> IMG["ImageUpload.tsx"]
EP --> CLIP["useClipboardImage.ts"]
IMG --> IL["imageUpload.ts"]
Deck["Deck.tsx"] --> SC["SwipeCard.tsx"]
Deck --> UD["useDeck.ts"]
Deck --> CSS["Deck.module.css"]
SC --> CT["constants.ts"]
CSS --> OPT["CSS Custom Properties"]
EP --> LAYOUT["DashboardLayout.tsx"]
LAYOUT --> SIDEBAR["Sidebar.tsx"]
EP --> CSSL["Enhanced CSS Layout"]
EP --> VALIDATION["Defensive API Validation"]
EP --> DIVIDER["Zinc-800 Divider"]
EP --> THUMBNAIL["ListThumbnail.tsx"]
THUMBNAIL --> UTILS["listUtils.ts"]
EP --> REACTIVE["Computed displayLists"]
EP --> SPACING["Standardized 24px Spacing"]
EP --> GRIDGAP["Improved Grid Gap Management"]
EP --> TILEALIGN["Refined Add Card Tile Alignment"]
EP --> CARDSIZING["Consistent Card Sizing"]
EP --> COLALIGN["Improved Column Alignment"]
EP --> CLF["Guided List Creation Flow"]
CLF --> CLB["CreateListButton.tsx"]
CLF --> AP["authPrompts.ts"]
CLF --> UAP["useAuthPrompt.ts"]
CSSL --> AR["Aspect Ratio Management"]
VALIDATION --> SAFE["Safe Fallback Behavior"]
DIVIDER --> VISUAL["Improved Visual Aesthetics"]
THUMBNAIL --> RESOLUTION["Unified Thumbnail Resolution"]
REACTIVE --> IMMEDIATE["Immediate Visual Feedback"]
SPACING --> CONSISTENCY["Consistent Vertical Spacing"]
GRIDGAP --> ALIGNMENT["Consistent Grid Alignment"]
TILEALIGN --> HARMONY["Visual Harmony"]
CARDSIZING --> UNIFORMITY["Uniform Presentation"]
COLALIGN --> PROPERALIGN["Proper Vertical Alignment"]
CLF --> AUTHCHECK["Authentication Checks"]
CLF --> STATEMGMT["State Management"]
CLF --> ERRORHANDLING["Error Handling"]
```

**Diagram sources**
- [edit/page.tsx:24-42](file://src/app/[lang]/edit/page.tsx#L24-L42)
- [edit/page.tsx:450-508](file://src/app/[lang]/edit/page.tsx#L450-L508)
- [ImageUpload.tsx:20-149](file://src/components/ImageUpload.tsx#L20-L149)
- [useClipboardImage.ts:34-58](file://src/hooks/useClipboardImage.ts#L34-L58)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)
- [Deck.tsx:34-117](file://src/components/Deck.tsx#L34-L117)
- [SwipeCard.tsx:113-199](file://src/components/SwipeCard.tsx#L113-L199)
- [Deck.module.css:24-37](file://src/components/Deck.module.css#L24-L37)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)
- [DashboardLayout.tsx:15-42](file://src/components/layout/DashboardLayout.tsx#L15-L42)
- [Sidebar.tsx:10-26](file://src/components/layout/Sidebar.tsx#L10-L26)
- [ListThumbnail.tsx:1-69](file://src/components/ListThumbnail.tsx#L1-L69)
- [listUtils.ts:1-21](file://src/utils/listUtils.ts#L1-L21)
- [CreateListButton.tsx:1-79](file://src/components/CreateListButton.tsx#L1-L79)
- [authPrompts.ts:1-49](file://src/lib/authPrompts.ts#L1-L49)
- [useAuthPrompt.ts:1-16](file://src/hooks/useAuthPrompt.ts#L1-L16)

**Section sources**
- [edit/page.tsx:24-42](file://src/app/[lang]/edit/page.tsx#L24-L42)
- [edit/page.tsx:450-508](file://src/app/[lang]/edit/page.tsx#L450-L508)
- [Deck.tsx:34-117](file://src/components/Deck.tsx#L34-L117)
- [SwipeCard.tsx:113-199](file://src/components/SwipeCard.tsx#L113-L199)
- [ImageUpload.tsx:20-149](file://src/components/ImageUpload.tsx#L20-L149)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)
- [useClipboardImage.ts:34-58](file://src/hooks/useClipboardImage.ts#L34-L58)
- [Deck.module.css:24-37](file://src/components/Deck.module.css#L24-L37)
- [constants.ts:1-40](file://src/lib/constants.ts#L1-L40)
- [DashboardLayout.tsx:15-42](file://src/components/layout/DashboardLayout.tsx#L15-L42)
- [Sidebar.tsx:10-26](file://src/components/layout/Sidebar.tsx#L10-L26)
- [ListThumbnail.tsx:1-69](file://src/components/ListThumbnail.tsx#L1-L69)
- [listUtils.ts:1-21](file://src/utils/listUtils.ts#L1-L21)
- [CreateListButton.tsx:1-79](file://src/components/CreateListButton.tsx#L1-L79)
- [authPrompts.ts:1-49](file://src/lib/authPrompts.ts#L1-L49)
- [useAuthPrompt.ts:1-16](file://src/hooks/useAuthPrompt.ts#L1-L16)

## Performance Considerations
- Parallel image uploads reduce total time for batch imports; progress updates keep users informed.
- Swipe animations are velocity-aware and viewport-adaptive to maintain responsiveness on smaller screens.
- Parallax surfaces are precomputed where possible to avoid heavy per-frame computations on the GPU.
- Press-and-hold drag uses requestAnimationFrame for smooth scaling and haptic feedback without blocking main thread.
- Live card preview uses the actual SwipeCard component for consistent rendering without additional processing overhead.
- Clipboard image processing converts to File objects efficiently for consistent handling across different input methods.
- Split-panel layout uses responsive CSS Grid and Flexbox for optimal performance across device sizes.
- Enhanced CSS layout system with proper aspect ratio management reduces layout recalculations and improves rendering performance.
- Defensive API validation prevents expensive error handling and maintains application stability.
- Refined visual design with zinc-800 divider line provides cleaner visual separation without performance impact.
- Unified thumbnail system centralizes thumbnail resolution logic, reducing redundant processing and ensuring consistent behavior across different views.
- Standardized 24px spacing eliminates inconsistent padding calculations and improves rendering performance.
- Consistent grid gap management reduces layout recalculations and improves rendering performance.
- **New**: Refined Add card tile alignment with consistent sizing reduces layout recalculations and improves rendering performance.
- **New**: Consistent card sizing across all cards eliminates layout inconsistencies and improves rendering performance.
- **New**: Improved column alignment with md:items-stretch reduces layout recalculations and improves rendering performance.
- **New**: Guided list creation flow with localStorage-based prompt cooldowns reduces unnecessary API calls and improves user experience.
- **Critical**: Computed displayLists with useMemo eliminates unnecessary re-renders and ensures immediate visual feedback without server round-trips.

**Updated** Enhanced Deck component performance with sophisticated stacked card scaling using CSS custom properties (`--stacked-card-scale`) for compositor-level animations. The implementation includes:

- **CSS Custom Properties**: Dynamic scaling values passed via inline styles enable smooth transitions without JavaScript intervention
- **Optimized Transition Timing**: 90ms ease-out transitions provide responsive feedback while maintaining smoothness
- **Will-Change Optimization**: `will-change: transform` promotes the stacked card to its own compositor layer, preventing main-thread stalls from affecting animation performance
- **Compositor-Level Animations**: Transform operations run on the GPU, ensuring consistent 60fps even during heavy main-thread workloads

These optimizations ensure that brief main-thread stalls (such as promoted card scene builds) cannot starve the requestAnimationFrame loop that sets the scale, preventing skipped frames and janky animations.

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate names during batch import: Use the conflict resolver to rename, replace, or ignore duplicates before adding.
- Images not uploading: Ensure file type is valid and network requests succeed; check progress messages for analysis/upload errors.
- Swipe feels inconsistent: Adjust thresholds and speeds via constants if needed; verify viewport detection for phone vs desktop behavior.
- Reorder click opens edit panel: Ensure drag activation guard prevents trailing clicks from triggering edit mode.
- Stacked card scaling appears choppy: Verify CSS custom properties are properly set and will-change optimization is active.
- Clipboard paste not working: Check browser permissions and ensure Clipboard API is supported; verify the paste button is enabled.
- Live preview not updating: Ensure the image upload completes successfully and the preview state is properly managed.
- Split-panel layout issues: Verify responsive breakpoints and ensure proper CSS classes are applied for different screen sizes.
- Card preview appears stretched: Check that `md:h-full` and `aspect-[3/4]` classes are properly applied to maintain correct aspect ratios.
- Markdown row height inconsistencies: Ensure proper CSS containment is applied to prevent layout stretching.
- API errors causing crashes: Verify defensive validation is working correctly; check that Array.isArray() checks are in place for API responses.
- Lists not loading: Ensure API authentication is working; check that error responses are handled gracefully with fallback to empty arrays.
- Divider line not visible: Verify that the zinc-800 border classes are properly applied and the panel is not collapsed.
- Thumbnail resolution issues: Ensure `useVerified` parameter is correctly set for the display context; verify that listUtils.getThumbnail is receiving proper list data.
- Inconsistent thumbnail behavior: Check that ListThumbnail component is being used consistently across different views with appropriate `useVerified` parameters.
- Spacing inconsistencies: Verify that `p-6` classes are properly applied for consistent 24px padding throughout the interface.
- Grid alignment issues: Ensure `gap-6` classes are properly applied for consistent 24px gaps between grid items.
- **New**: Add card tile misalignment: Verify that `max-w-[180px]` and `items-center justify-center` classes are properly applied to the Add card tile.
- **New**: Inconsistent card sizing: Ensure all cards use consistent `max-w-[180px]` sizing and `aspect-[3/4]` proportions for uniform presentation.
- **New**: Hover effects not working: Check that `hover:scale-105` and transition classes are properly applied to card elements.
- **New**: Column alignment issues: Verify that `md:items-stretch` class is properly applied to the flex container for proper vertical alignment.
- **New**: Guided list creation flow not starting: Check that CreateListButton onClick handler is properly connected and deep link parameters are correctly parsed.
- **New**: Authentication prompts appearing too frequently: Verify localStorage cooldown mechanism is working correctly; check that prompt cooldown timestamps are properly stored.
- **New**: Guest users unable to create lists: Ensure authentication checks are properly detecting guest users and showing appropriate prompts.
- **New**: Deep link creation flow not working: Verify URL parameter parsing and router navigation logic for guided list creation.
- **Critical**: Thumbnails not updating immediately: Verify that the computed displayLists useMemo is properly configured and dependencies are correctly specified.
- **Critical**: Sidebar thumbnails not reflecting changes: Ensure items state updates trigger displayLists recomputation and that getThumbnail is called with useVerified=false for edit context.
- **New**: Editor section labels not displaying: Verify that dictionary keys for `card_visual`, `card_name`, and `card_description` are properly defined in the language files.
- **New**: Preview width inconsistencies: Check that the 240px width classes are properly applied and responsive breakpoints are working correctly.
- **New**: Form controls not aligned: Ensure consistent styling classes are applied to all form elements and proper spacing is maintained.

**Section sources**
- [edit/page.tsx:615-696](file://src/app/[lang]/edit/page.tsx#L615-L696)
- [imageUpload.ts:18-107](file://src/lib/imageUpload.ts#L18-L107)
- [SwipeCard.tsx:244-265](file://src/components/SwipeCard.tsx#L244-L265)
- [edit/page.tsx:465-489](file://src/app/[lang]/edit/page.tsx#L465-L489)
- [Deck.module.css:24-37](file://src/components/Deck.module.css#L24-L37)
- [useClipboardImage.ts:11-32](file://src/hooks/useClipboardImage.ts#L11-L32)
- [edit/page.tsx:1540-1550](file://src/app/[lang]/edit/page.tsx#L1540-L1550)
- [edit/page.tsx:87-98](file://src/app/[lang]/edit/page.tsx#L87-L98)
- [edit/page.tsx:1695-1699](file://src/app/[lang]/edit/page.tsx#L1695-L1699)
- [ListThumbnail.tsx:33-33](file://src/components/ListThumbnail.tsx#L33-L33)
- [listUtils.ts:10-16](file://src/utils/listUtils.ts#L10-L16)
- [edit/page.tsx:331-339](file://src/app/[lang]/edit/page.tsx#L331-L339)
- [edit/page.tsx:1546](file://src/app/[lang]/edit/page.tsx#L1546)
- [edit/page.tsx:1722](file://src/app/[lang]/edit/page.tsx#L1722)
- [edit/page.tsx:1739-1752](file://src/app/[lang]/edit/page.tsx#L1739-L1752)
- [edit/page.tsx:1763-1763](file://src/app/[lang]/edit/page.tsx#L1763-L1763)
- [edit/page.tsx:1517](file://src/app/[lang]/edit/page.tsx#L1517)
- [edit/page.tsx:1514-1582](file://src/app/[lang]/edit/page.tsx#L1514-L1582)
- [en.json:131-134](file://src/dictionaries/en.json#L131-L134)
- [CreateListButton.tsx:1-79](file://src/components/CreateListButton.tsx#L1-L79)
- [authPrompts.ts:1-49](file://src/lib/authPrompts.ts#L1-L49)
- [useAuthPrompt.ts:1-16](file://src/hooks/useAuthPrompt.ts#L1-L16)

## Conclusion
The edit screen combines robust list management, intuitive drag-and-drop reordering, and a polished swipe experience with enhanced performance optimizations. The complete redesign introduces a modern split-panel layout with live 3:4 card preview, drag-and-drop image upload, and clipboard paste support, providing an significantly improved user experience while maintaining full backward compatibility.

Recent enhancements include improved CSS layout handling for better aspect ratio management, fixing stretched wrapper issues and optimizing markdown row heights for consistent visual presentation. The enhanced CSS layout system ensures proper 3:4 aspect ratio maintenance across all screen sizes while providing optimal performance through efficient CSS Grid and Flexbox integration.

**Updated** The latest improvements focus on enhanced UI stability with explicit 240x320 pixel preview column dimensions and centered 880px maximum width layout, along with defensive API payload validation that handles non-array responses gracefully. Additionally, the refined visual design replaces the add-card panel box with a full-width zinc-800 divider line for improved visual aesthetics while maintaining the same functional behavior. These changes prevent application crashes during authentication failures, ensure stable operation under various API conditions, and deliver a more polished visual experience.

**Critical Enhancement** The implementation of computed displayLists using useMemo represents a significant architectural improvement that ensures immediate visual feedback when cards are added, deleted, or reordered. This reactive fix eliminates the need for manual server refreshes and provides instant thumbnail updates throughout the interface, dramatically improving the user experience by making the application feel more responsive and intuitive.

**New** The guided list creation flow provides a comprehensive, authentication-aware workflow for creating new lists with proper state management, intelligent prompt handling, and robust error recovery mechanisms. The flow includes deep link support, localStorage-based prompt cooldowns, and seamless integration with existing list creation and card editing workflows.

**New** The integration of the unified thumbnail system provides consistent thumbnail resolution across different display contexts, ensuring that edit views show current thumbnails while public displays prioritize moderation-approved versions. This centralized approach eliminates inconsistencies and provides a reliable foundation for thumbnail management throughout the application.

**Enhanced** The standardization of 24px vertical spacing and improved grid gap management brings consistent visual rhythm and improved readability throughout the interface. The consistent use of `p-6` padding and `gap-6` spacing creates a cohesive visual language that enhances the overall user experience and makes the interface more predictable and easier to navigate.

**Latest Refinements** The recent UI refinements include improved Add card tile alignment with consistent `max-w-[180px]` sizing and proper centering, along with consistent sizing for all cards in the deck grid layout. These enhancements ensure visual harmony and consistent presentation across all card states, from the Add card tile to individual cards in the grid. The refined alignment and sizing contribute to a more polished and professional user interface while maintaining optimal performance and responsiveness.

**Enhanced Editor Interface** The latest improvements introduce a completely redesigned editor interface with dedicated sections for "Card visual", "Card name", and "Card description". Each section features proper labeling with improved subtitles, consistent 240px preview width, and unified design language across all editing panels. This enhancement provides clearer visual hierarchy, better user guidance, and more intuitive card editing workflow while maintaining full compatibility with existing functionality.

**Improved Column Alignment** The most recent enhancement focuses on improving the card-panel column alignment by changing the Tailwind CSS class from `md:items-start` to `md:items-stretch`. This change ensures that both the fields column and preview panel share the same row height, allowing the description textarea to properly absorb the slack and align the fields column bottom with the preview panel. This improvement creates a more visually balanced and professional-looking interface that enhances the overall user experience.

By centralizing image processing, leveraging responsive gesture logic, implementing sophisticated CSS-based animations, introducing the new split-panel interface with enhanced layout handling, defensive validation, refined visual design, unified thumbnail resolution, critical reactivity improvements, standardized spacing systems, refined Add card tile alignment, consistent card sizing, improved column alignment, the enhanced editor interface with dedicated sections, and the comprehensive guided list creation flow with authentication-aware state management, it delivers a consistent and efficient workflow for curating and reviewing card collections. The recent enhancements ensure smooth animations even under heavy main-thread loads, provide stable operation under API errors, deliver a premium user experience across all devices and scenarios, offer improved visual aesthetics through the new divider-based design approach, ensure consistent thumbnail behavior across different views, guarantee immediate visual feedback through reactive computed values, establish consistent spacing patterns for improved visual harmony, provide refined visual alignment and consistent sizing for enhanced visual appeal, ensure proper column alignment for better visual balance, deliver a more intuitive editing experience through the enhanced editor interface with dedicated sections, and implement a robust guided list creation flow with proper authentication checks and error handling. Developers can extend or tune behavior through constants and modular components while maintaining clear separation between editing and swiping concerns.

The new architecture supports multiple input methods (drag-and-drop, file picker, clipboard paste) and provides real-time visual feedback through the integrated card preview with enhanced CSS layout management, defensive API validation, refined visual design, unified thumbnail resolution, critical reactivity fixes, standardized spacing systems, refined Add card tile alignment, consistent card sizing, improved column alignment, the enhanced editor interface with dedicated sections, and the comprehensive guided list creation flow with authentication-aware state management, making the editing process more intuitive, stable, efficient, visually appealing, consistent, harmonious, professionally polished, and user-friendly than ever before.