# Guided List Creation System

<cite>
**Referenced Files in This Document**
- [page.tsx](file://src/app/[lang]/list-creation/page.tsx)
- [CreateListStep.tsx](file://src/components/list-creation/CreateListStep.tsx)
- [ShareStep.tsx](file://src/components/list-creation/ShareStep.tsx)
- [StepsSidebar.tsx](file://src/components/list-creation/StepsSidebar.tsx)
- [ResumeCreationModal.tsx](file://src/components/list-creation/ResumeCreationModal.tsx)
- [useListsApi.ts](file://src/hooks/useListsApi.ts)
- [route.ts](file://src/app/api/smash-lists/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [ListEditorPanel.tsx](file://src/components/editor/ListEditorPanel.tsx)
- [entranceAnimation.ts](file://src/lib/entranceAnimation.ts)
- [en.json](file://src/dictionaries/en.json)
- [fr.json](file://src/dictionaries/fr.json)
- [sp.json](file://src/dictionaries/sp.json)
- [pt.json](file://src/dictionaries/pt.json)
</cite>

## Update Summary
**Changes Made**
- Updated Steps Sidebar section to reflect enhanced localized step labels
- Added detailed information about the four-step flow with improved user guidance
- Enhanced localization support documentation for all supported languages
- Updated component descriptions to reflect the new descriptive step naming
- Enhanced timing behavior documentation with reduced auto-open delay from 1000ms to 800ms
- Added animation consistency improvements using fadeUpStaggerStyle function for form fields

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
The Guided List Creation System is a multi-step, stateful flow that helps authenticated users create and publish Smash Lists. It guides users through creating a list, adding cards, validating content via moderation, and finally sharing or publishing the list. The system persists partial progress using a creation step marker so users can resume later, supports deep links to specific lists, and integrates with the existing editor and moderation pipelines. Recent enhancements include improved timing behavior with reduced auto-open delays and consistent fade-up entrance animations for better user experience.

## Project Structure
The guided creation feature spans a Next.js App Router page, reusable UI components for each step, an API hook layer, server routes for list operations and moderation, and database schema definitions.

```mermaid
graph TB
LC["List Creation Page<br/>src/app/[lang]/list-creation/page.tsx"]
Sidebar["Steps Sidebar<br/>src/components/list-creation/StepsSidebar.tsx"]
CreateStep["Create List Step<br/>src/components/list-creation/CreateListStep.tsx"]
Editor["List Editor Panel<br/>src/components/editor/ListEditorPanel.tsx"]
ShareStep["Share Step<br/>src/components/list-creation/ShareStep.tsx"]
ResumeModal["Resume Creation Modal<br/>src/components/list-creation/ResumeCreationModal.tsx"]
Hook["useListsApi Hook<br/>src/hooks/useListsApi.ts"]
ListsRoute["Smash Lists API Route<br/>src/app/api/smash-lists/route.ts"]
ModerationRoute["Moderation Check-List Route<br/>src/app/api/moderation/check-list/route.ts"]
Schema["Database Schema<br/>src/db/schema.ts"]
Lib["Smash Lists Library<br/>src/lib/smashLists.ts"]
EntranceAnim["Entrance Animation Lib<br/>src/lib/entranceAnimation.ts"]
LC --> Sidebar
LC --> CreateStep
LC --> Editor
LC --> ShareStep
LC --> ResumeModal
LC --> Hook
Hook --> ListsRoute
LC --> ModerationRoute
ListsRoute --> Lib
Lib --> Schema
CreateStep --> EntranceAnim
Editor --> EntranceAnim
```

**Diagram sources**
- [page.tsx:39-507](file://src/app/[lang]/list-creation/page.tsx#L39-L507)
- [StepsSidebar.tsx:51-106](file://src/components/list-creation/StepsSidebar.tsx#L51-L106)
- [CreateListStep.tsx:19-48](file://src/components/list-creation/CreateListStep.tsx#L19-L48)
- [ListEditorPanel.tsx:1-200](file://src/components/editor/ListEditorPanel.tsx#L1-L200)
- [ShareStep.tsx:55-76](file://src/components/list-creation/ShareStep.tsx#L55-L76)
- [ResumeCreationModal.tsx:18-45](file://src/components/list-creation/ResumeCreationModal.tsx#L18-L45)
- [useListsApi.ts:30-96](file://src/hooks/useListsApi.ts#L30-L96)
- [route.ts:18-103](file://src/app/api/smash-lists/route.ts#L18-L103)
- [check-list/route.ts:12-186](file://src/app/api/moderation/check-list/route.ts#L12-L186)
- [schema.ts:24-43](file://src/db/schema.ts#L24-L43)
- [smashLists.ts:15-37](file://src/lib/smashLists.ts#L15-L37)
- [entranceAnimation.ts:1-43](file://src/lib/entranceAnimation.ts#L1-L43)

**Section sources**
- [page.tsx:39-507](file://src/app/[lang]/list-creation/page.tsx#L39-L507)
- [StepsSidebar.tsx:51-106](file://src/components/list-creation/StepsSidebar.tsx#L51-L106)
- [CreateListStep.tsx:19-48](file://src/components/list-creation/CreateListStep.tsx#L19-L48)
- [ListEditorPanel.tsx:1-200](file://src/components/editor/ListEditorPanel.tsx#L1-L200)
- [ShareStep.tsx:55-76](file://src/components/list-creation/ShareStep.tsx#L55-L76)
- [ResumeCreationModal.tsx:18-45](file://src/components/list-creation/ResumeCreationModal.tsx#L18-L45)
- [useListsApi.ts:30-96](file://src/hooks/useListsApi.ts#L30-L96)
- [route.ts:18-103](file://src/app/api/smash-lists/route.ts#L18-L103)
- [check-list/route.ts:12-186](file://src/app/api/moderation/check-list/route.ts#L12-L186)
- [schema.ts:24-43](file://src/db/schema.ts#L24-L43)
- [smashLists.ts:15-37](file://src/lib/smashLists.ts#L15-L37)

## Core Components
- List Creation Page: Orchestrates bootstrapping, guest gating, deep-link adoption, step navigation, validation, moderation, and final sharing/publishing.
- Steps Sidebar: Displays four steps with enhanced localized labels ("Create deck", "Add your cards", "Verification", "Share and play 🎉"), controls selection, completion badges, and clickability based on min/max step indices.
- Create List Step: Collects list name and optional thumbnail image with improved fade-up entrance animations.
- List Editor Panel: Reused from the edit experience; manages card CRUD, reordering, visibility, and moderation status display with enhanced auto-open timing.
- Share Step: Provides copy-playing-link and publish-publicly actions.
- Resume Creation Modal: Offers Continue or New when an in-progress list exists.
- useListsApi Hook: Encapsulates list and item CRUD operations against the API.
- Smash Lists API Route: Handles GET/POST/DELETE for lists, including ownership checks and creation with creationStep.
- Moderation Check-List Route: Validates metadata and cards, updates verification states, logs moderation events, and triggers background image processing.
- Database Schema: Defines lists, cards, and related tables, including creationStep and verified enums.
- Smash Lists Library: Maps DB entities to API shapes, implements business logic for list/card mutations, and enforces creationStep semantics.
- Entrance Animation Library: Provides consistent fade-up stagger animations and timing utilities.

**Section sources**
- [page.tsx:39-507](file://src/app/[lang]/list-creation/page.tsx#L39-L507)
- [StepsSidebar.tsx:51-106](file://src/components/list-creation/StepsSidebar.tsx#L51-L106)
- [CreateListStep.tsx:19-48](file://src/components/list-creation/CreateListStep.tsx#L19-L48)
- [ListEditorPanel.tsx:1-200](file://src/components/editor/ListEditorPanel.tsx#L1-L200)
- [ShareStep.tsx:55-76](file://src/components/list-creation/ShareStep.tsx#L55-L76)
- [ResumeCreationModal.tsx:18-45](file://src/components/list-creation/ResumeCreationModal.tsx#L18-L45)
- [useListsApi.ts:30-96](file://src/hooks/useListsApi.ts#L30-L96)
- [route.ts:18-103](file://src/app/api/smash-lists/route.ts#L18-L103)
- [check-list/route.ts:12-186](file://src/app/api/moderation/check-list/route.ts#L12-L186)
- [schema.ts:24-43](file://src/db/schema.ts#L24-L43)
- [smashLists.ts:15-37](file://src/lib/smashLists.ts#L15-L37)
- [entranceAnimation.ts:1-43](file://src/lib/entranceAnimation.ts#L1-L43)

## Architecture Overview
The guided creation flow is a client-side state machine driven by stepIndex and persisted via creationStep on the list entity. The page bootstraps user context, optionally resumes an in-progress list, and renders step-specific panels. Validation triggers moderation; successful verification flips privacy and advances to share. Sharing clears creationStep and navigates back to the editor.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "List Creation Page"
participant Sidebar as "Steps Sidebar"
participant Editor as "List Editor Panel"
participant Hook as "useListsApi"
participant API as "Smash Lists API"
participant ModAPI as "Moderation API"
User->>Page : Open /list-creation
Page->>Hook : listLists()
Hook->>API : GET /api/smash-lists?ownerId=...
API-->>Hook : ListSummary[]
alt Deep link ?listId=
Page->>Page : adoptList(target)
else In-progress list exists
Page->>Page : show ResumeCreationModal
end
User->>Sidebar : Select step
Sidebar-->>Page : onSelectStep(index)
alt Step 0 -> 1
Page->>Hook : createList(name, "add_cards")
Hook->>API : POST /api/smash-lists
API-->>Hook : ListSummary
Page->>Hook : updateList(id, {thumbnail, colors})
Hook->>API : PUT /api/smash-lists/{id}
Page->>Page : set stepIndex=1
else Step 1 -> 2
Page->>ModAPI : POST /api/moderation/check-list
ModAPI-->>Page : {status, hasErrors, cardsRemoved}
alt Verified
Page->>Hook : updateList(id, {privacy : "unlisted", creationStep : "share"})
Hook->>API : PUT /api/smash-lists/{id}
Page->>Page : set stepIndex=3
else Not verified
Page->>Page : keep stepIndex=2, retry allowed
end
else Step 3
alt Copy playing link
Page->>Hook : updateList(id, {creationStep : null})
Hook->>API : PUT /api/smash-lists/{id}
Page->>Page : navigate to /edit
else Publish publicly
Page->>Hook : updateList(id, {privacy : "public", creationStep : null})
Hook->>API : PUT /api/smash-lists/{id}
Page->>Page : navigate to /edit
end
end
```

**Diagram sources**
- [page.tsx:95-147](file://src/app/[lang]/list-creation/page.tsx#L95-L147)
- [page.tsx:154-206](file://src/app/[lang]/list-creation/page.tsx#L154-L206)
- [page.tsx:208-292](file://src/app/[lang]/list-creation/page.tsx#L208-L292)
- [page.tsx:294-326](file://src/app/[lang]/list-creation/page.tsx#L294-L326)
- [useListsApi.ts:46-85](file://src/hooks/useListsApi.ts#L46-L85)
- [route.ts:68-103](file://src/app/api/smash-lists/route.ts#L68-L103)
- [check-list/route.ts:12-186](file://src/app/api/moderation/check-list/route.ts#L12-L186)

## Detailed Component Analysis

### List Creation Page
Responsibilities:
- Bootstraps authentication and decides whether to gate guests, deep-link into a target list, or offer resuming an in-progress list.
- Manages stepIndex, maxStepIndex, list summary, items, name, image, moderation status, and modal visibility.
- Creates lists, uploads thumbnails, extracts colors, and updates list metadata.
- Triggers moderation pipeline on Validate step; handles success/failure and updates privacy accordingly.
- Finalizes flow on Share step by copying link or publishing publicly, clearing creationStep and navigating to /edit.

Key behaviors:
- Guest gating with prompt and fallback messaging.
- Deep link support via query parameter to adopt a specific list.
- Resume prompt when an in-progress list exists unless forced new.
- Validation pill behavior varies by step: create if needed, validate if cards exist, retry if failed.
- Visibility change modal integration for unlisted transition during validation.

```mermaid
flowchart TD
Start(["Page Mount"]) --> Bootstrap["Bootstrap Auth & Data"]
Bootstrap --> GuestCheck{"Guest?"}
GuestCheck --> |Yes| ShowAuthPrompt["Show Auth Prompt"]
GuestCheck --> |No| LoadLists["Load Owned Lists"]
LoadLists --> DeepLink{"?listId present?"}
DeepLink --> |Yes| AdoptTarget["Adopt Target List"]
DeepLink --> |No| HasInProgress{"In-progress list exists?"}
HasInProgress --> |Yes| ShowResume["Show Resume Modal"]
HasInProgress --> |No| Ready["Ready to Render Step 0"]
AdoptTarget --> Ready
ShowResume --> Choice{"Continue or New?"}
Choice --> |Continue| AdoptTarget
Choice --> |New| Ready
Ready --> RenderStep["Render Current Step"]
RenderStep --> ValidatePill{"Validate Pill Click"}
ValidatePill --> |Step 0| MaybeCreate["Create List if missing"]
ValidatePill --> |Step 1| ValidateCards["Check Items > 0"]
ValidateCards --> |Empty| ErrorEmpty["Notify Empty Must Be Private"]
ValidateCards --> |Has Items| RunModeration["Run Moderation"]
RunModeration --> ModerationResult{"Verified?"}
ModerationResult --> |Yes| FlipPrivacy["Flip private->unlisted"]
FlipPrivacy --> SetShare["Set creationStep='share'"]
SetShare --> Step3["Go to Share Step"]
ModerationResult --> |No| Retry["Allow Retry"]
MaybeCreate --> Step1["Go to Add Cards Step"]
Step1 --> RenderStep
Step3 --> ShareActions{"Copy Link or Publish?"}
ShareActions --> |Copy| ClearStep["Clear creationStep"]
ShareActions --> |Publish| Publicize["Set privacy='public', clear creationStep"]
ClearStep --> Finish["Navigate to /edit"]
Publicize --> Finish
```

**Diagram sources**
- [page.tsx:95-147](file://src/app/[lang]/list-creation/page.tsx#L95-L147)
- [page.tsx:154-206](file://src/app/[lang]/list-creation/page.tsx#L154-L206)
- [page.tsx:208-292](file://src/app/[lang]/list-creation/page.tsx#L208-L292)
- [page.tsx:294-326](file://src/app/[lang]/list-creation/page.tsx#L294-L326)

**Section sources**
- [page.tsx:39-507](file://src/app/[lang]/list-creation/page.tsx#L39-L507)

### Steps Sidebar
Responsibilities:
- Renders four steps with enhanced localized labels from dictionary keys: "Create deck", "Add your cards", "Verification", and "Share and play 🎉".
- Controls interactivity based on minStepIndex and maxStepIndex.
- Shows completed checkmarks and current active styling.

Enhanced Localization Support:
- All step labels are fully localized across English, French, Spanish, and Portuguese.
- Each language provides culturally appropriate and descriptive step names.
- The emoji in the final step ("🎉") adds visual appeal and celebration.

Behavioral rules:
- Completed steps are not clickable once they become non-selectable (e.g., one-time Create step).
- Upcoming steps are disabled until unlocked.
- Current step is highlighted.

**Updated** Enhanced localized step labels now provide better user guidance with descriptive language across all supported languages.

**Section sources**
- [StepsSidebar.tsx:51-106](file://src/components/list-creation/StepsSidebar.tsx#L51-L106)
- [en.json:168-171](file://src/dictionaries/en.json#L168-L171)
- [fr.json:168-171](file://src/dictionaries/fr.json#L168-L171)
- [sp.json:168-171](file://src/dictionaries/sp.json#L168-L171)
- [pt.json:168-171](file://src/dictionaries/pt.json#L168-L171)

### Create List Step
Responsibilities:
- Presents list name input and optional square thumbnail uploader.
- Controlled by parent page state for name and image.
- Implements consistent fade-up entrance animations using the shared animation library.

Integration:
- Parent uses this step's inputs to create the list and upload thumbnail when Validate is pressed.
- Uses fadeUpStaggerStyle function for smooth, staggered entrance animations.

**Updated** Enhanced with fade-up entrance animations for improved visual consistency and user experience.

**Section sources**
- [CreateListStep.tsx:19-48](file://src/components/list-creation/CreateListStep.tsx#L19-L48)
- [entranceAnimation.ts:11-14](file://src/lib/entranceAnimation.ts#L11-L14)

### List Editor Panel
Responsibilities:
- Manages card CRUD, drag-and-drop reordering, visibility changes, and moderation status display.
- Exposes callbacks for list changes and item changes used by the guided flow.
- Provides enhanced auto-open functionality for guided creation flow.

Guided usage:
- Reused inside the Add Cards step to allow editing without duplicating logic.
- Reports items array to the page to gate validation.
- Supports autoOpenAddForm prop for automatic panel opening during guided creation.

Timing Enhancements:
- Reduced auto-open delay from 1000ms to 800ms for better responsiveness.
- Improved timing consistency across different screen sizes and devices.

**Updated** Enhanced timing behavior with reduced auto-open delay from 1000ms to 800ms for better user responsiveness during guided list creation.

**Section sources**
- [ListEditorPanel.tsx:1-200](file://src/components/editor/ListEditorPanel.tsx#L1-L200)
- [ListEditorPanel.tsx:56](file://src/components/editor/ListEditorPanel.tsx#L56)
- [ListEditorPanel.tsx:350-358](file://src/components/editor/ListEditorPanel.tsx#L350-L358)

### Share Step
Responsibilities:
- Provides two actions: copy playing link and publish publicly.
- Uses shared button styling and localized labels.

Flow impact:
- Both actions clear creationStep and navigate back to /edit after a short delay.

**Section sources**
- [ShareStep.tsx:55-76](file://src/components/list-creation/ShareStep.tsx#L55-L76)

### Resume Creation Modal
Responsibilities:
- Offers Continue to adopt the most recently updated in-progress list or New to start fresh.
- Prevents accidental dismissal by being non-closable.

**Section sources**
- [ResumeCreationModal.tsx:18-45](file://src/components/list-creation/ResumeCreationModal.tsx#L18-L45)

### useListsApi Hook
Responsibilities:
- Encapsulates list listing, creation, deletion, item retrieval, batch add, delete, update, and patch operations.
- Ensures safe handling of auth failures and non-array responses.

Types:
- PrivacyLevel and VerifiedStatus define visibility and moderation states.
- ListSummary includes creationStep for guided flow tracking.

**Section sources**
- [useListsApi.ts:7-96](file://src/hooks/useListsApi.ts#L7-L96)

### Smash Lists API Route
Responsibilities:
- GET: Supports owner-scoped listing, public/random scopes, and pagination parameters.
- POST: Creates lists with optional creationStep; enforces authentication and guest restrictions.
- DELETE: Legacy endpoint accepting ID or name; prefers ID-based deletion.

Security:
- Verifies ownership when ownerId is provided.
- Returns unauthorized or forbidden responses appropriately.

**Section sources**
- [route.ts:18-103](file://src/app/api/smash-lists/route.ts#L18-L103)

### Moderation Check-List Route
Responsibilities:
- Validates list metadata (name/thumbnail) and card images.
- Updates verified fields, logs moderation events, increments inappropriate attempts, and deletes violating cards.
- Sets list verification status and triggers background parallax asset generation upon success.

Response:
- Returns status, flags for errors and removed cards, and verification details for name and thumbnail.

**Section sources**
- [check-list/route.ts:12-186](file://src/app/api/moderation/check-list/route.ts#L12-L186)

### Database Schema
Relevant structures:
- lists table includes creationStep text field for guided flow progress and verified enum for moderation state.
- cards table tracks per-card verification and relationships to lists.
- moderation_log records moderation events with reasons and types.

Enums:
- privacy: public, private, unlisted.
- verified: not_checked, under_verification, verified.

**Section sources**
- [schema.ts:24-43](file://src/db/schema.ts#L24-L43)
- [schema.ts:68-80](file://src/db/schema.ts#L68-L80)
- [schema.ts:102-121](file://src/db/schema.ts#L102-L121)

### Smash Lists Library
Responsibilities:
- Defines CreationStep type and maps DB entities to API shapes.
- Implements createList, updateListMetadata, deleteList, and card mutation helpers.
- Ensures creationStep does not reset verification when saved.

Guided flow integration:
- createList accepts creationStep to park lists at add_cards, validate, or share.
- updateListMetadata preserves creationStep while resetting verification only on metadata changes.

**Section sources**
- [smashLists.ts:15-37](file://src/lib/smashLists.ts#L15-L37)
- [smashLists.ts:368-396](file://src/lib/smashLists.ts#L368-L396)
- [smashLists.ts:398-467](file://src/lib/smashLists.ts#L398-L467)

### Entrance Animation Library
Responsibilities:
- Provides shared cascade timing constants for fade-up entrance animations.
- Implements fadeUpStaggerStyle function for consistent staggered animations.
- Manages session-based animation tracking to prevent duplicate animations.
- Offers useEntranceOnce hook for controlling animation playback.

Animation Features:
- Consistent 25ms stagger delay between consecutive elements.
- Maximum cap of 15 items to prevent excessive delays in large grids.
- Client-only animation registry to avoid hydration mismatches.
- Session-based tracking to ensure animations play exactly once per mount.

**Updated** Enhanced animation consistency with fade-up entrance animations for form fields using fadeUpStaggerStyle function throughout the guided creation flow.

**Section sources**
- [entranceAnimation.ts:1-43](file://src/lib/entranceAnimation.ts#L1-L43)

## Dependency Analysis
The guided creation system composes multiple layers:

```mermaid
graph LR
Page["List Creation Page"] --> Sidebar["Steps Sidebar"]
Page --> CreateStep["Create List Step"]
Page --> Editor["List Editor Panel"]
Page --> ShareStep["Share Step"]
Page --> ResumeModal["Resume Creation Modal"]
Page --> Hook["useListsApi"]
Hook --> ListsRoute["Smash Lists API"]
Page --> ModRoute["Moderation API"]
ListsRoute --> Lib["Smash Lists Library"]
Lib --> Schema["DB Schema"]
CreateStep --> EntranceAnim["Entrance Animation Lib"]
Editor --> EntranceAnim
```

Coupling and cohesion:
- Page coordinates high-level flow and state; components remain focused on presentation and small interactions.
- Hook encapsulates data access, reducing duplication between guided flow and editor.
- Server routes enforce security and delegate business logic to library functions.
- Schema defines strict constraints for privacy and verification states.
- Entrance animation library provides consistent visual feedback across components.

Potential circular dependencies:
- None observed; page depends on components and hooks, hooks depend on routes, routes depend on library and schema.

External integrations:
- Image upload and color extraction during list creation.
- Moderation service for content policy checks.
- Background job for parallax asset generation after verification.

**Diagram sources**
- [page.tsx:39-507](file://src/app/[lang]/list-creation/page.tsx#L39-L507)
- [useListsApi.ts:30-96](file://src/hooks/useListsApi.ts#L30-L96)
- [route.ts:18-103](file://src/app/api/smash-lists/route.ts#L18-L103)
- [check-list/route.ts:12-186](file://src/app/api/moderation/check-list/route.ts#L12-L186)
- [smashLists.ts:15-37](file://src/lib/smashLists.ts#L15-L37)
- [schema.ts:24-43](file://src/db/schema.ts#L24-L43)
- [entranceAnimation.ts:1-43](file://src/lib/entranceAnimation.ts#L1-L43)

**Section sources**
- [page.tsx:39-507](file://src/app/[lang]/list-creation/page.tsx#L39-L507)
- [useListsApi.ts:30-96](file://src/hooks/useListsApi.ts#L30-L96)
- [route.ts:18-103](file://src/app/api/smash-lists/route.ts#L18-L103)
- [check-list/route.ts:12-186](file://src/app/api/moderation/check-list/route.ts#L12-L186)
- [smashLists.ts:15-37](file://src/lib/smashLists.ts#L15-L37)
- [schema.ts:24-43](file://src/db/schema.ts#L24-L43)

## Performance Considerations
- Avoid redundant list fetches: The page reloads list summaries only when necessary (after mutations or deletions).
- Batch operations: useListsApi provides batch add for cards to reduce round trips.
- Background processing: Parallax asset generation runs asynchronously after verification to avoid blocking user interactions.
- Client-side state minimization: Only essential state is held in the page; heavy editor logic resides in ListEditorPanel.
- Optimized timing: Reduced auto-open delay from 1000ms to 800ms improves perceived responsiveness.
- Efficient animations: Staggered fade-up animations with capped delays prevent performance issues in large grids.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Guests cannot create lists: The page gates guest users and shows an auth prompt. Ensure the user authenticates before starting creation.
- Empty lists must be private: Validation prevents advancing to unlisted/public without cards. Add at least one card before validating.
- Metadata violations: If list name or thumbnail fails moderation, the page notifies the user and allows retries. Update metadata to comply with policy.
- Verification failures: If moderation returns errors, the page resets verification status and allows retrying validation.
- Publishing failures: If updating privacy to public fails, the page shows an error notification and retains current state.
- Auto-open timing issues: If the add form doesn't open automatically, check that autoOpenAddForm prop is properly passed to ListEditorPanel.

Operational tips:
- Use deep links (?listId=) to resume specific lists directly.
- Use ?new=1 to bypass resume prompt and start fresh.
- Monitor moderation logs for reasons behind rejections and adjust content accordingly.
- Leverage consistent animation patterns for better user experience.

**Section sources**
- [page.tsx:95-147](file://src/app/[lang]/list-creation/page.tsx#L95-L147)
- [page.tsx:208-292](file://src/app/[lang]/list-creation/page.tsx#L208-L292)
- [check-list/route.ts:12-186](file://src/app/api/moderation/check-list/route.ts#L12-L186)

## Conclusion
The Guided List Creation System provides a robust, user-friendly workflow for building and publishing Smash Lists. With enhanced localized step labels that provide clearer guidance across all supported languages, it leverages persistent creation steps, deep linking, and moderation to ensure quality and compliance. Recent enhancements include improved timing behavior with reduced auto-open delays and consistent fade-up entrance animations for better user experience. By reusing the editor panel and centralizing data access through hooks and server routes, the system maintains consistency and scalability across the application.

[No sources needed since this section summarizes without analyzing specific files]