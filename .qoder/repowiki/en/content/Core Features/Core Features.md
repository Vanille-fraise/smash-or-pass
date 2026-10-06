# Core Features

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/app/[lang]/page.tsx](file://src/app/[lang]/page.tsx)
- [src/app/[lang]/home/page.tsx](file://src/app/[lang]/home/page.tsx)
- [src/app/[lang]/home/HomeHero.module.css](file://src/app/[lang]/home/HomeHero.module.css)
- [src/app/[lang]/dashboard/page.tsx](file://src/app/[lang]/dashboard/page.tsx)
- [src/app/[lang]/edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/app/[lang]/smashed/page.tsx](file://src/app/[lang]/smashed/page.tsx)
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)
- [src/components/EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [src/components/CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/Deck.tsx](file://src/components/Deck.tsx)
- [src/components/ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [src/components/ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [src/components/MultiImageUpload.tsx](file://src/components/MultiImageUpload.tsx)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/hooks/useMotionPermission.ts](file://src/hooks/useMotionPermission.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/lib/smashLists.ts](file://src/lib/smashLists.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/easing.ts](file://src/lib/easing.ts)
- [src/lib/deviceMotion.ts](file://src/lib/deviceMotion.ts)
- [src/lib/tuning/groups.ts](file://src/lib/tuning/groups.ts)
- [src/lib/tuning/types.ts](file://src/lib/tuning/types.ts)
- [src/lib/tuning/writeDefaults.ts](file://src/lib/tuning/writeDefaults.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/smash-lists/[list]/stats/route.ts](file://src/app/api/smash-lists/[list]/stats/route.ts)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [src/app/api/preview/tuning/persist/route.ts](file://src/app/api/preview/tuning/persist/route.ts)
</cite>

## Update Summary
**Changes Made**
- Enhanced Home Page Hero Animations section with detailed documentation of additive-only animation approach
- Updated accessibility support documentation with proper reduced-motion handling
- Added comprehensive coverage of dual-layer gradient system and overlay-based search input animations
- Expanded performance considerations to include advanced CSS animation techniques

## Table of Contents
1. Introduction
2. Project Structure
3. Core Components
4. Architecture Overview
5. Detailed Component Analysis
6. Dependency Analysis
7. Performance Considerations
8. Troubleshooting Guide
9. Conclusion

## Introduction
This document explains the core features of the Smash or Pass application, focusing on user management with Firebase authentication, list creation and editing, review and voting systems, content moderation with AI integration, and profile management. It describes how these features interact across the app ecosystem, outlines data models, and provides usage patterns, configuration options, error handling strategies, and performance considerations. Practical examples demonstrate feature integration and extension points for future enhancements.

## Project Structure
The project is a Next.js application using App Router, Drizzle ORM for database access, Firebase for authentication, and Cloudflare R2 for object storage. The codebase is organized by feature areas:
- Pages under src/app/[lang] define internationalized routes for home, dashboard, edit, list viewing, reviews, and more.
- API routes under src/app/api handle server-side logic for users, lists, reviews, moderation, uploads, and static assets.
- Shared components live under src/components for UI elements like auth modals, swipe cards, and upload flows.
- Context and hooks manage global state such as authentication and notifications.
- Data layer uses Drizzle schema and repositories to abstract database operations.
- Utilities and libraries encapsulate integrations (Firebase, Gemini AI, image processing, R2).
- Development tools include a sophisticated tuning system for preview parameters with persistent file writing capabilities.

```mermaid
graph TB
subgraph "Next.js App"
A["App Layout"] --> B["Pages ([lang])"]
B --> C["Home"]
B --> D["Dashboard"]
B --> E["Edit List"]
B --> F["Smash List View"]
B --> G["List Reviews"]
B --> H["Smashed"]
end
subgraph "API Routes"
I["Users API"]
J["Smash Lists API"]
K["Reviews API"]
L["Moderation API"]
M["Upload API"]
N["Static Assets API"]
O["Tuning Persistence API"]
end
subgraph "Data Layer"
P["Drizzle Schema"]
Q["Repositories"]
R["Database"]
end
subgraph "Integrations"
S["Firebase Auth"]
T["Gemini AI"]
U["Cloudflare R2"]
V["Development Tuning System"]
W["Device Motion System"]
end
B --> I
B --> J
B --> K
B --> L
B --> M
B --> N
B --> O
I --> Q
J --> Q
K --> Q
Q --> P
P --> R
I --> S
J --> S
K --> S
L --> T
M --> U
N --> U
O --> V
B --> W
```

**Diagram sources**
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/app/[lang]/home/page.tsx](file://src/app/[lang]/home/page.tsx)
- [src/app/[lang]/dashboard/page.tsx](file://src/app/[lang]/dashboard/page.tsx)
- [src/app/[lang]/edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
- [src/app/[lang]/smash-list/[uuid]/page.tsx](file://src/app/[lang]/smash-list/[uuid]/page.tsx)
- [src/app/[lang]/list-reviews/[id]/page.tsx](file://src/app/[lang]/list-reviews/[id]/page.tsx)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/preview/tuning/persist/route.ts](file://src/app/api/preview/tuning/persist/route.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/deviceMotion.ts](file://src/lib/deviceMotion.ts)

**Section sources**
- [README.md](file://README.md)
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)

## Core Components
This section summarizes the main functional areas and their responsibilities:
- User Management: Authentication via Firebase, session handling, user profile CRUD, avatar upload, guest-to-user merge.
- List Creation and Editing: Create, update, and manage smash lists; thumbnail and media upload; visibility controls.
- Review and Voting System: Submit reviews per list, vote on cards within reviews, aggregate stats.
- Content Moderation: AI-assisted checks for cards and entire lists using Gemini; status tracking and enforcement.
- Profile Management: Editable profile fields, completion prompts, avatar updates.
- Enhanced Home Page Hero Animations: Sophisticated CSS animations with additive-only approach ensuring pixel-identical rest states, improved accessibility with proper reduced-motion support, and refined animation implementation using dual-layer gradient system and overlay-based search input animations.
- Device Motion Integration: Comprehensive motion permission handling for device tilt interactions.
- Development Build Optimization: Advanced tuning system with persistent file writing capabilities for preview parameters.

Key implementation highlights:
- Authentication context and hooks centralize login state and prompts.
- API routes enforce authorization, validate inputs, and orchestrate business logic.
- Repositories abstract database queries and transactions.
- Image processing pipeline ensures safe uploads and optimized delivery.
- Advanced CSS animations provide engaging user interactions with full accessibility support.
- Device motion system handles cross-platform motion permissions seamlessly.
- Development tools enable parameter tuning with automatic source code persistence.

**Section sources**
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/hooks/useMotionPermission.ts](file://src/hooks/useMotionPermission.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/lib/users.ts](file://src/lib/users.ts)
- [src/lib/smashLists.ts](file://src/lib/smashLists.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/deviceMotion.ts](file://src/lib/deviceMotion.ts)
- [src/lib/tuning/groups.ts](file://src/lib/tuning/groups.ts)
- [src/lib/tuning/writeDefaults.ts](file://src/lib/tuning/writeDefaults.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

## Architecture Overview
The application follows a layered architecture:
- Presentation Layer: Next.js pages and React components render UI and collect user input.
- API Layer: Route handlers process requests, enforce permissions, and coordinate services.
- Data Layer: Drizzle schema and repositories provide typed access to the database.
- Integrations: Firebase for auth, Gemini for AI moderation, R2 for storage.
- Development Tools: Tuning system for preview parameter optimization with persistent file writing.
- Motion System: Cross-platform device orientation permission handling.

```mermaid
sequenceDiagram
participant U as "User"
participant P as "Page Component"
participant A as "API Route"
participant DB as "Repository/DB"
participant F as "Firebase Auth"
participant G as "Gemini AI"
participant R as "R2 Storage"
participant DT as "Dev Tuning System"
participant DM as "Device Motion"
U->>P : "Create List / Upload Images"
P->>A : "POST /api/smash-lists"
A->>F : "Verify Session"
F-->>A : "User ID"
A->>R : "Store Media"
R-->>A : "URLs"
A->>G : "Moderate Content"
G-->>A : "Moderation Result"
A->>DB : "Persist List + Cards"
DB-->>A : "Created IDs"
A-->>P : "Success Response"
P-->>U : "Redirect to List View"
Note over DM : Motion permission handling
DM->>P : "Check motion availability"
P-->>DM : "Permission state"
Note over DT : Development-only parameter tuning
DT->>A : "POST /api/preview/tuning/persist"
A->>DB : "Update Source Files"
DB-->>A : "File Changes"
A-->>DT : "Persistence Results"
```

**Diagram sources**
- [src/app/[lang]/edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/preview/tuning/persist/route.ts](file://src/app/api/preview/tuning/persist/route.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/deviceMotion.ts](file://src/lib/deviceMotion.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)

## Detailed Component Analysis

### User Management with Firebase Authentication
- Purpose: Authenticate users, manage sessions, and persist profile data.
- Key files:
  - Auth context and hooks for state and prompts.
  - API routes for user CRUD and avatar upload.
  - Libraries for Firebase client/admin and auth fetch utilities.
- Workflow:
  - Client calls Firebase sign-in methods.
  - Server verifies token and returns user info.
  - Profile updates are persisted via repositories.
- Error handling:
  - Centralized error messages from Firebase.
  - Graceful fallbacks for network failures.
- Performance:
  - Token caching and minimal re-authentication.
  - Avatar upload optimization and compression.

```mermaid
flowchart TD
Start(["User Login"]) --> Prompt["Show Auth Modal"]
Prompt --> ChooseMethod{"Choose Method"}
ChooseMethod --> |Email/Password| EmailFlow["Enter Credentials"]
ChooseMethod --> |Google| GoogleFlow["OAuth Flow"]
EmailFlow --> Verify["Verify Credentials"]
GoogleFlow --> Verify
Verify --> Success{"Auth Success?"}
Success --> |Yes| Persist["Create/Update User Profile"]
Success --> |No| HandleError["Handle Error Message"]
Persist --> Redirect["Redirect to Dashboard"]
HandleError --> Prompt
```

**Diagram sources**
- [src/components/AuthModal.tsx](file://src/components/AuthModal.tsx)
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)

**Section sources**
- [src/context/AuthContext.tsx](file://src/context/AuthContext.tsx)
- [src/hooks/useAuthPrompt.ts](file://src/hooks/useAuthPrompt.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/authFetch.ts](file://src/lib/authFetch.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/app/api/users/merge-guest/route.ts](file://src/app/api/users/merge-guest/route.ts)

### Enhanced Home Page Hero Animations with Additive-Only Approach
**Updated** Implemented sophisticated CSS animations using an additive-only approach that ensures pixel-identical rest states while providing engaging visual feedback.

- Purpose: Provide engaging visual feedback through smooth animations while maintaining perfect accessibility and performance.
- Key files:
  - Home page component with animation state management.
  - CSS module with advanced additive animation definitions.
  - Comprehensive accessibility support for reduced motion preferences.
- Animation Architecture:
  - **Additive-Only Design**: Both title gradient sweep and search border ring animations use purely additive approaches where rest states render exactly as static UI without any JavaScript intervention.
  - **Dual-Layer Gradient System**: Title text uses a two-layer background system - top layer for glint effect parked off-text at rest, bottom layer maintains exact original gradient colors using computed lab() forms of Tailwind v4 palette tokens.
  - **Overlay-Based Search Input**: Search input animations use CSS pseudo-elements with mask-composite exclude to paint animated borders exactly on top of existing input borders without modifying original styling.
- Technical Implementation:
  - CSS custom properties (`@property --ring-sweep`) for smooth angle interpolation.
  - Conic gradients for circular border animations with precise control.
  - Hardware-accelerated CSS transforms and opacity for optimal performance.
  - `prefers-reduced-motion` media query support for complete accessibility compliance.
  - Shared 6-second animation period with cubic-bezier easing curves for natural motion feel.
- Accessibility Features:
  - Complete respect for user's motion preferences through `prefers-reduced-motion: reduce`.
  - When reduced motion is preferred, all animations are completely disabled while maintaining full functionality.
  - No JavaScript dependency for animation behavior - pure CSS solution.
- Performance Optimizations:
  - Zero JavaScript overhead for animation state management.
  - Efficient use of CSS transforms, opacity, and background-position properties.
  - Minimal repaint/reflow through strategic use of will-change and transform properties.
  - Computed color values ensure consistent rendering across browsers.

```mermaid
flowchart TD
TitleGradient["Title Gradient Sweep"] --> DualLayer["Dual-Layer Background System"]
DualLayer --> TopLayer["Top Layer: Glint Band<br/>Parked Off-Text at Rest"]
DualLayer --> BottomLayer["Bottom Layer: Original Gradient<br/>Never Modified"]
TopLayer --> Animation["Background Position Animation<br/>0% → 100% → 0%"]
BottomLayer --> Static["Static Purple-Pink Gradient"]
Animation --> RestState["Rest State: 130% position<br/>Glint off-left"]
Animation --> TravelState["Travel State: -30% position<br/>Glint exits right"]
SearchRing["Search Border Ring"] --> OverlaySystem["Overlay-Based Animation"]
OverlaySystem --> PseudoElement["::after Pseudo-Element"]
PseudoElement --> MaskComposite["Mask Composite Exclude<br/>Keeps Only 1px Border"]
PseudoElement --> ConicGradient["Conic Gradient Border<br/>Purple Arc Animation"]
ConicGradient --> AngleSweep["Angle Sweep Animation<br/>0deg → 360deg → 0deg"]
Accessibility["Reduced Motion Support"] --> MediaQuery["@media prefers-reduced-motion"]
MediaQuery --> DisableAll["animation: none<br/>Complete Animation Disable"]
```

**Diagram sources**
- [src/app/[lang]/home/HomeHero.module.css:15-38](file://src/app/[lang]/home/HomeHero.module.css#L15-L38)
- [src/app/[lang]/home/HomeHero.module.css:40-68](file://src/app/[lang]/home/HomeHero.module.css#L40-L68)
- [src/app/[lang]/home/HomeHero.module.css:70-75](file://src/app/[lang]/home/HomeHero.module.css#L70-L75)
- [src/app/[lang]/home/page.tsx:137-161](file://src/app/[lang]/home/page.tsx#L137-L161)

**Section sources**
- [src/app/[lang]/home/HomeHero.module.css:1-76](file://src/app/[lang]/home/HomeHero.module.css#L1-L76)
- [src/app/[lang]/home/page.tsx:132-166](file://src/app/[lang]/home/page.tsx#L132-L166)

### List Creation and Editing
- Purpose: Allow users to create and edit smash lists with images and metadata.
- Key files:
  - Edit page component for form handling.
  - Smash lists API routes for CRUD operations.
  - Upload API for media handling.
  - Moderation check for list-level content.
- Workflow:
  - User fills list details and selects images.
  - Images uploaded to R2; URLs stored with list.
  - Moderation runs before persistence.
  - List saved and accessible via UUID.
- Error handling:
  - Validation errors returned early.
  - Upload failures retry or rollback.
  - Moderation flags handled with status updates.
- Performance:
  - Batch uploads and parallel processing.
  - Thumbnail generation and caching.

```mermaid
sequenceDiagram
participant U as "User"
participant E as "Edit Page"
participant UL as "Upload API"
participant ML as "Moderation Check List"
participant SL as "Smash Lists API"
participant DB as "Repository"
U->>E : "Submit List Form"
E->>UL : "POST Images"
UL-->>E : "Image URLs"
E->>ML : "Check List Content"
ML-->>E : "Moderation Status"
E->>SL : "POST Create List"
SL->>DB : "Insert List + Cards"
DB-->>SL : "List ID"
SL-->>E : "Success"
E-->>U : "Redirect to List View"
```

**Diagram sources**
- [src/app/[lang]/edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)

**Section sources**
- [src/app/[lang]/edit/page.tsx](file://src/app/[lang]/edit/page.tsx)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/smash-lists/[list]/route.ts](file://src/app/api/smash-lists/[list]/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)

### Review and Voting Systems
- Purpose: Enable users to submit reviews per list and vote on individual cards.
- Key files:
  - Reviews API routes for CRUD and voting.
  - Deck and SwipeCard components for interaction.
  - Repository for review and card data.
- Workflow:
  - User opens list reviews page.
  - Swipes through cards and submits votes.
  - Stats updated and displayed.
- Error handling:
  - Duplicate vote prevention.
  - Input validation for vote values.
  - Transactional updates for consistency.
- Performance:
  - Optimistic UI updates with background sync.
  - Pagination for large review sets.

```mermaid
classDiagram
class Review {
+string id
+string listId
+string userId
+timestamp createdAt
+updateVotes()
}
class CardVote {
+string id
+string reviewId
+string cardId
+number score
+validateScore()
}
class ReviewsAPI {
+createReview(data)
+getReview(id)
+submitVote(reviewId, vote)
+getStats(listId)
}
Review <.. ReviewsAPI : "managed by"
CardVote <.. ReviewsAPI : "managed by"
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/components/Deck.tsx](file://src/components/Deck.tsx)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/[id]/route.ts](file://src/app/api/reviews/[id]/route.ts)
- [src/app/api/reviews/[id]/cards/route.ts](file://src/app/api/reviews/[id]/cards/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/components/Deck.tsx](file://src/components/Deck.tsx)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)

### Content Moderation with AI Integration
- Purpose: Use Gemini AI to moderate card and list content automatically.
- Key files:
  - Moderation API routes for checks.
  - Gemini library for AI calls.
  - ModerationStatus component for UI feedback.
- Workflow:
  - Before saving content, send payload to moderation endpoint.
  - AI returns classification and confidence scores.
  - Content flagged or approved based on thresholds.
- Error handling:
  - Retry logic for AI service failures.
  - Fallback to manual review when needed.
  - Clear status indicators for users.
- Performance:
  - Async moderation queue for high throughput.
  - Caching results for repeated checks.

```mermaid
flowchart TD
Start(["Content Submitted"]) --> CheckType{"Check Type"}
CheckType --> |Card| CardCheck["Moderation Check Card"]
CheckType --> |List| ListCheck["Moderation Check List"]
CardCheck --> AI["Call Gemini AI"]
ListCheck --> AI
AI --> Result{"Result OK?"}
Result --> |Yes| Approve["Approve Content"]
Result --> |No| Flag["Flag for Review"]
Approve --> Save["Save to Database"]
Flag --> Notify["Notify Admin/User"]
Save --> End(["Done"])
Notify --> End
```

**Diagram sources**
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/components/ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

**Section sources**
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/components/ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

### Profile Management
- Purpose: Allow users to edit profile information and upload avatars.
- Key files:
  - EditProfileModal and CompleteProfileModal components.
  - Users API routes for profile updates.
  - Avatar upload route integrated with R2.
- Workflow:
  - User opens profile modal.
  - Edits fields and submits changes.
  - Avatar uploaded and URL updated.
- Error handling:
  - Field validation with inline feedback.
  - Upload failure retries with progress indication.
- Performance:
  - Lazy loading of profile data.
  - Image resizing and compression before upload.

```mermaid
sequenceDiagram
participant U as "User"
participant PM as "Profile Modal"
participant UA as "Users API"
participant AU as "Avatar Upload"
participant DB as "Repository"
U->>PM : "Open Edit Profile"
PM->>UA : "PUT Update Profile"
UA->>DB : "Update Fields"
DB-->>UA : "Success"
U->>AU : "Upload Avatar"
AU-->>U : "Avatar URL"
UA->>DB : "Set Avatar URL"
DB-->>UA : "Success"
UA-->>PM : "Profile Updated"
PM-->>U : "Show Confirmation"
```

**Diagram sources**
- [src/components/EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [src/components/CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)

**Section sources**
- [src/components/EditProfileModal.tsx](file://src/components/EditProfileModal.tsx)
- [src/components/CompleteProfileModal.tsx](file://src/components/CompleteProfileModal.tsx)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/users/[uid]/avatar/route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)

### Device Motion Permission System
**New Section** Added comprehensive device motion permission handling for cross-platform device tilt interactions.

- Purpose: Manage device orientation permissions across different platforms (iOS, Android, desktop) with seamless user experience.
- Key files:
  - Device motion library for permission state management.
  - Motion permission hook for React component integration.
  - TopNav component for motion toggle UI.
- Platform-Specific Behavior:
  - **iOS 13+**: Requires explicit permission prompt via `DeviceOrientationEvent.requestPermission()` called from user gestures.
  - **Android/Desktop**: No permission required, events fire immediately.
  - **iOS ≤ 12**: Legacy behavior without permission requirements.
- Permission States:
  - `unknown`: Initial state before resolution.
  - `granted`: Permission granted or not needed.
  - `denied`: Permission explicitly denied.
  - `not-needed`: Platform doesn't require permission.
  - `unsupported`: Device doesn't support device orientation API.
- User Experience Features:
  - Passive motion probe detects if motion is already active this session.
  - Toggle button shows current permission state visually.
  - Graceful degradation when motion is unavailable.
  - Session-scoped permissions that reset on page reload.

```mermaid
flowchart TD
Init["App Initialization"] --> Resolve["Resolve Initial State"]
Resolve --> CheckPlatform{"Platform Check"}
CheckPlatform --> |iOS 13+| NeedsPrompt["Needs Permission Prompt"]
CheckPlatform --> |Android/Desktop| NotNeeded["Not Needed"]
CheckPlatform --> |iOS ≤ 12| NotNeeded
NeedsPrompt --> Probe["Start Passive Motion Probe"]
Probe --> DetectActive{"Motion Already Active?"}
DetectActive --> |Yes| Granted["Set 'granted'"]
DetectActive --> |No| Unknown["Stay 'unknown'"]
NotNeeded --> SetState["Set 'not-needed'"]
Unknown --> Wait["Wait for User Gesture"]
Granted --> Active["Motion Active"]
SetState --> Active
Wait --> UserGesture["User Tries Motion Feature"]
UserGesture --> RequestPerm["Request Permission"]
RequestPerm --> PermResult{"Permission Result"}
PermResult --> |Granted| Granted
PermResult --> |Denied| Denied["Set 'denied'"]
```

**Diagram sources**
- [src/lib/deviceMotion.ts:53-60](file://src/lib/deviceMotion.ts#L53-L60)
- [src/lib/deviceMotion.ts:68-77](file://src/lib/deviceMotion.ts#L68-L77)
- [src/lib/deviceMotion.ts:99-133](file://src/lib/deviceMotion.ts#L99-L133)
- [src/hooks/useMotionPermission.ts:14-30](file://src/hooks/useMotionPermission.ts#L14-L30)

**Section sources**
- [src/lib/deviceMotion.ts:1-134](file://src/lib/deviceMotion.ts#L1-L134)
- [src/hooks/useMotionPermission.ts:1-31](file://src/hooks/useMotionPermission.ts#L1-L31)

### Development Build Optimization with Tuning Persistence API
**New Section** Added sophisticated development build optimization system for tuning persistence API.

- Purpose: Enable developers to tune preview parameters with automatic source code persistence.
- Key files:
  - Tuning persistence API route for file writing operations.
  - Write defaults utility for TypeScript compiler API integration.
  - Tuning groups registry for parameter definitions.
  - Type definitions for tunable field specifications.
- Features:
  - Safe file writing with allowlisted target files only.
  - TypeScript compiler API for precise source code manipulation.
  - Preserves formatting, comments, and type annotations.
  - Dead-code elimination for production builds.
  - Lazy imports to avoid Turbopack tracing issues.
- Security Measures:
  - Environment-based activation (development only).
  - Strict file allowlisting prevents arbitrary writes.
  - Input validation for all tuning parameters.
  - Error handling for file system operations.
- Performance Optimizations:
  - Lazy imports eliminate unused code in production.
  - Grouped file operations reduce disk I/O.
  - TypeScript AST manipulation preserves byte-for-byte formatting.

```mermaid
flowchart TD
DevRequest["Development Request"] --> Validate["Validate Environment"]
Validate --> CheckAllowed{"NODE_ENV === development?"}
CheckAllowed --> |No| NotFound["Return 404 Not Found"]
CheckAllowed --> |Yes| ParseBody["Parse Request Body"]
ParseBody --> ValidateInput["Validate Input Types"]
ValidateInput --> FindGroup["Find Tuning Group"]
FindGroup --> GenerateChanges["Generate File Changes"]
GenerateChanges --> LazyImport["Lazy Import Writer"]
LazyImport --> WriteFiles["Write to Source Files"]
WriteFiles --> ReturnResults["Return Change Results"]
NotFound --> End(["End"])
ReturnResults --> End
```

**Diagram sources**
- [src/app/api/preview/tuning/persist/route.ts](file://src/app/api/preview/tuning/persist/route.ts)
- [src/lib/tuning/writeDefaults.ts](file://src/lib/tuning/writeDefaults.ts)
- [src/lib/tuning/groups.ts](file://src/lib/tuning/groups.ts)
- [src/lib/tuning/types.ts](file://src/lib/tuning/types.ts)

**Section sources**
- [src/app/api/preview/tuning/persist/route.ts](file://src/app/api/preview/tuning/persist/route.ts)
- [src/lib/tuning/writeDefaults.ts](file://src/lib/tuning/writeDefaults.ts)
- [src/lib/tuning/groups.ts](file://src/lib/tuning/groups.ts)
- [src/lib/tuning/types.ts](file://src/lib/tuning/types.ts)

## Dependency Analysis
The system exhibits clear separation between presentation, API, data, and integrations. Dependencies are primarily unidirectional:
- Pages depend on API routes for data operations.
- API routes depend on repositories and external services.
- Repositories depend on Drizzle schema and database.
- External services include Firebase, Gemini, and R2.
- Development tools operate independently with strict environment isolation.
- Device motion system provides cross-platform motion permission management.

```mermaid
graph LR
Pages["Pages"] --> APIs["API Routes"]
APIs --> Repos["Repositories"]
Repos --> Schema["Drizzle Schema"]
Schema --> DB["Database"]
APIs --> Firebase["Firebase"]
APIs --> Gemini["Gemini AI"]
APIs --> R2["R2 Storage"]
APIs --> DevTools["Dev Tuning Tools"]
Pages --> Motion["Device Motion System"]
Motion --> BrowserAPI["Browser Motion APIs"]
DevTools --> TSCompiler["TypeScript Compiler"]
DevTools --> FileSystem["File System"]
```

**Diagram sources**
- [src/app/[lang]/home/page.tsx](file://src/app/[lang]/home/page.tsx)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/lib/firebase.ts](file://src/lib/firebase.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/app/api/preview/tuning/persist/route.ts](file://src/app/api/preview/tuning/persist/route.ts)
- [src/lib/deviceMotion.ts](file://src/lib/deviceMotion.ts)

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)

## Performance Considerations
- Authentication: Cache tokens and minimize re-authentication cycles.
- Image Uploads: Implement chunked uploads, compression, and CDN caching.
- Moderation: Queue AI checks asynchronously and cache results.
- Database Queries: Use indexed columns and pagination for large datasets.
- UI Updates: Apply optimistic updates with rollback on failure.
- **CSS Animations**: Leverage hardware acceleration, additive-only animation approach, and efficient CSS properties for optimal performance.
- **Device Motion**: Implement passive motion probes and platform-specific permission handling to minimize overhead.
- Development Builds: Use lazy imports and dead-code elimination for optimal bundle sizes.
- File Operations: Group file writes and use TypeScript AST for precise modifications.
- **Accessibility**: Ensure all animations respect user motion preferences and provide graceful degradation.

## Troubleshooting Guide
Common issues and resolutions:
- Authentication Failures:
  - Check Firebase configuration and network connectivity.
  - Validate credentials and account status.
- Upload Errors:
  - Verify file size limits and MIME types.
  - Retry failed uploads with exponential backoff.
- Moderation Delays:
  - Monitor AI service health and adjust timeouts.
  - Provide user feedback during long-running checks.
- Database Errors:
  - Inspect transaction logs and constraint violations.
  - Rollback partial writes and notify users.
- **Animation Issues**:
  - Check browser compatibility for CSS custom properties and mask-composite.
  - Verify reduced motion preferences are respected.
  - Ensure additive-only animations maintain pixel-identical rest states.
- **Device Motion Problems**:
  - Verify platform-specific permission handling works correctly.
  - Check for iOS 13+ permission prompt requirements.
  - Ensure passive motion probing doesn't interfere with user gestures.
- Development Build Problems:
  - Ensure NODE_ENV is set correctly for development features.
  - Verify file permissions for source code writing operations.

**Section sources**
- [src/lib/firebaseAuthErrorMessage.ts](file://src/lib/firebaseAuthErrorMessage.ts)
- [src/lib/imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/app/api/preview/tuning/persist/route.ts](file://src/app/api/preview/tuning/persist/route.ts)
- [src/lib/deviceMotion.ts](file://src/lib/deviceMotion.ts)

## Conclusion
The Smash or Pass application integrates user authentication, list management, review and voting, AI moderation, and profile management into a cohesive system. By leveraging Next.js, Firebase, Drizzle, Gemini, and R2, it delivers a scalable and maintainable architecture. Recent enhancements include sophisticated CSS animations with additive-only approach ensuring pixel-identical rest states, comprehensive device motion permission handling for cross-platform compatibility, and advanced development build optimization tools for parameter tuning. The enhanced home page hero animations provide engaging visual feedback while maintaining full accessibility compliance and optimal performance. Future enhancements can extend moderation capabilities, add advanced analytics, and improve user experience through richer interactions and personalization while maintaining the established architectural patterns and performance standards.