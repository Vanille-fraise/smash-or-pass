# Content Moderation System

<cite>
**Referenced Files in This Document**
- [route.ts](file://src/app/api/moderation/check-card/route.ts)
- [route.ts](file://src/app/api/moderation/check-list/route.ts)
- [route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [schema.ts](file://src/db/schema.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [page.tsx](file://src/app/[lang]/dashboard/page.tsx)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive manual verification system for censored cards through new `/api/dashboard/moderation-verify` endpoint
- Enhanced moderation log interface with expandable details and action buttons in dashboard
- Updated database schema with `manually_verified` boolean column in moderation_log table
- Improved user management with inappropriate attempts counter decrement functionality
- Added admin-only verification workflow with proper authentication checks

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Manual Verification System](#manual-verification-system)
7. [Dashboard Integration](#dashboard-integration)
8. [Dependency Analysis](#dependency-analysis)
9. [Performance Considerations](#performance-considerations)
10. [Troubleshooting Guide](#troubleshooting-guide)
11. [Conclusion](#conclusion)

## Introduction
This document describes the Content Moderation System that uses Google Gemini for AI-powered content analysis, automated moderation workflows, manual review processes, and safety measures. It explains image processing pipelines, content classification algorithms, moderation status tracking, and integration with external AI services. The system now includes a comprehensive manual verification workflow for censored cards, enhanced dashboard interface with expandable moderation logs, and improved user management features.

## Project Structure
The moderation system is implemented as a set of Next.js API routes under src/app/api/moderation and src/app/api/dashboard, backed by libraries for AI integration (Gemini), image processing, and database repositories. The frontend includes components to display moderation status and an enhanced dashboard interface for manual verification.

```mermaid
graph TB
subgraph "API Routes"
A["/api/moderation/check-card"]
B["/api/moderation/check-list"]
C["/api/dashboard/moderation-verify"]
D["/api/dashboard/drilldown"]
end
subgraph "Libraries"
E["gemini.ts"]
F["imageProcessing.ts"]
end
subgraph "Database"
G["schema.ts"]
H["reviews.ts"]
I["lists.ts"]
J["users.ts"]
end
subgraph "Frontend"
K["ModerationStatus.tsx"]
L["Dashboard Page"]
end
A --> E
A --> F
A --> H
B --> E
B --> F
B --> I
C --> J
C --> I
D --> G
L --> C
L --> D
K --> H
K --> I
```

**Diagram sources**
- [route.ts](file://src/app/api/moderation/check-card/route.ts)
- [route.ts](file://src/app/api/moderation/check-list/route.ts)
- [route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [schema.ts](file://src/db/schema.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [page.tsx](file://src/app/[lang]/dashboard/page.tsx)

**Section sources**
- [route.ts](file://src/app/api/moderation/check-card/route.ts)
- [route.ts](file://src/app/api/moderation/check-list/route.ts)
- [route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [schema.ts](file://src/db/schema.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [page.tsx](file://src/app/[lang]/dashboard/page.tsx)

## Core Components
- **Moderation API endpoints**:
  - /api/moderation/check-card: Analyzes a single card's content using AI and updates moderation state.
  - /api/moderation/check-list: Analyzes all items in a list using AI and updates moderation state.
- **Manual Verification System**:
  - /api/dashboard/moderation-verify: Admin-only endpoint for verifying censored cards and managing user attempts.
  - /api/dashboard/drilldown: Provides detailed moderation log data for dashboard display.
- **AI integration**:
  - gemini.ts: Encapsulates calls to Google Gemini for text and image analysis.
- **Image processing**:
  - imageProcessing.ts: Handles resizing, format conversion, and safe encoding before sending to AI.
- **Database schema and repositories**:
  - schema.ts: Defines moderation-related fields including manually_verified status.
  - reviews.ts and lists.ts: Persist moderation decisions and fetch content for analysis.
  - users.ts: Manages user inappropriate attempts counter with increment/decrement functionality.
- **Frontend components**:
  - ModerationStatus.tsx: Shows current moderation status and actions for manual review.
  - Dashboard page: Enhanced interface with expandable moderation logs and verification actions.

**Section sources**
- [route.ts](file://src/app/api/moderation/check-card/route.ts)
- [route.ts](file://src/app/api/moderation/check-list/route.ts)
- [route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [schema.ts](file://src/db/schema.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [page.tsx](file://src/app/[lang]/dashboard/page.tsx)

## Architecture Overview
The moderation workflow integrates API routes, AI services, image processing, persistent storage, and a comprehensive manual verification system.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "check-card route"
participant ImgProc as "imageProcessing.ts"
participant AI as "gemini.ts"
participant DB as "reviews.ts"
participant VerifyAPI as "moderation-verify route"
participant UserRepo as "users.ts"
Client->>API : POST {cardId, imageData}
API->>ImgProc : preprocess(imageData)
ImgProc-->>API : processedImage
API->>AI : analyze(image, policyRules)
AI-->>API : moderationResult
API->>DB : updateModeration(cardId, result)
API-->>Client : {status, details}
Note over Client,UserRepo : Manual Verification Flow
Admin->>VerifyAPI : POST {entryId}
VerifyAPI->>DB : verify entry exists & not verified
VerifyAPI->>DB : create verified card
VerifyAPI->>UserRepo : decrementInappropriateAttempts()
VerifyAPI-->>Admin : {ok : true}
```

**Diagram sources**
- [route.ts](file://src/app/api/moderation/check-card/route.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [users.ts](file://src/db/repositories/users.ts)

## Detailed Component Analysis

### Moderation API: check-card
- Purpose: Accepts a card identifier and its media payload, runs preprocessing, invokes Gemini for classification, and persists moderation outcomes.
- Key responsibilities:
  - Input validation and sanitization.
  - Image preprocessing (resize, normalize).
  - AI call with policy prompts.
  - Update moderation status in the database.
  - Return structured response including decision and confidence.

```mermaid
flowchart TD
Start(["Request Received"]) --> Validate["Validate input and permissions"]
Validate --> Preprocess["Preprocess image"]
Preprocess --> CallAI["Call Gemini for analysis"]
CallAI --> Decision{"Decision"}
Decision --> |Safe| MarkSafe["Mark as Safe"]
Decision --> |Unsafe| MarkUnsafe["Mark as Unsafe"]
Decision --> |Ambiguous| FlagReview["Flag for Manual Review"]
MarkSafe --> Persist["Persist moderation result"]
MarkUnsafe --> Persist
FlagReview --> Persist
Persist --> Respond["Return moderation status"]
```

**Diagram sources**
- [route.ts](file://src/app/api/moderation/check-card/route.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

**Section sources**
- [route.ts](file://src/app/api/moderation/check-card/route.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)

### Moderation API: check-list
- Purpose: Batch-analyze all items in a list, applying consistent policy rules and updating moderation states per item.
- Key responsibilities:
  - Fetch list contents from repository.
  - Iterate over items with concurrency control.
  - Reuse preprocessing and AI logic.
  - Aggregate results and persist per-item moderation states.
  - Provide summary statistics and error reporting.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "check-list route"
participant Repo as "lists.ts"
participant AI as "gemini.ts"
participant DB as "lists.ts"
Client->>API : POST {listId}
API->>Repo : fetchListItems(listId)
Repo-->>API : [items]
loop For each item
API->>AI : analyze(item.media, policyRules)
AI-->>API : moderationResult
API->>DB : updateItemModeration(itemId, result)
end
API-->>Client : {summary, errors}
```

**Diagram sources**
- [route.ts](file://src/app/api/moderation/check-list/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [gemini.ts](file://src/lib/gemini.ts)

**Section sources**
- [route.ts](file://src/app/api/moderation/check-list/route.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [gemini.ts](file://src/lib/gemini.ts)

### AI Integration: gemini.ts
- Responsibilities:
  - Construct prompts aligned with content policy rules.
  - Send images/text to Google Gemini.
  - Parse responses into standardized moderation decisions.
  - Handle rate limits and retries.
  - Log anonymized metrics for monitoring.

```mermaid
classDiagram
class GeminiService {
+analyze(image, policyRules) ModerationResult
+parseResponse(raw) ModerationResult
+retryWithBackoff(fn, attempts) any
+logMetrics(event) void
}
```

**Diagram sources**
- [gemini.ts](file://src/lib/gemini.ts)

**Section sources**
- [gemini.ts](file://src/lib/gemini.ts)

### Image Processing: imageProcessing.ts
- Responsibilities:
  - Resize and normalize images to reduce bandwidth and improve AI accuracy.
  - Convert formats to supported types for Gemini.
  - Sanitize inputs to prevent malicious payloads.
  - Cache processed images when appropriate.

```mermaid
flowchart TD
In["Raw Image"] --> Validate["Validate type and size"]
Validate --> Resize["Resize to target dimensions"]
Resize --> Normalize["Normalize colorspace and quality"]
Normalize --> Encode["Encode to supported format"]
Encode --> Out["Processed Image"]
```

**Diagram sources**
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)

**Section sources**
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)

### Moderation Status Tracking: ModerationStatus.tsx
- Responsibilities:
  - Display current moderation status for cards or lists.
  - Provide UI actions for manual review and appeals.
  - Reflect real-time updates from backend moderation results.

```mermaid
classDiagram
class ModerationStatus {
+render() JSX
+handleManualReview() void
+handleAppeal() void
}
```

**Diagram sources**
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

**Section sources**
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

### Data Model: schema.ts
- Responsibilities:
  - Define moderation fields such as status, reason codes, confidence scores, timestamps, and manuallyVerified flag.
  - Enforce constraints and indexes for efficient queries.

```mermaid
erDiagram
REVIEW {
uuid id PK
enum moderation_status
string moderation_reason
float moderation_confidence
timestamp moderated_at
}
LIST_ITEM {
uuid id PK
enum moderation_status
string moderation_reason
float moderation_confidence
timestamp moderated_at
}
MODERATION_LOG {
uuid id PK
text card_id
text card_name
text card_description
text image_url
text list_id
text list_name
text creator_id
text creator_username
text reason
text moderation_type
boolean manually_verified
timestamp created_at
}
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)

## Manual Verification System

**Updated** Added comprehensive manual verification system for censored cards with admin-only access controls and user management features.

The manual verification system provides administrators with the ability to review and approve censored cards through a dedicated endpoint. This system includes:

### Moderation Verify Endpoint (`/api/dashboard/moderation-verify`)
- **Authentication**: Requires admin email verification via environment variable
- **Validation**: Ensures entries are for card content moderation and haven't been previously verified
- **Card Creation**: Creates verified cards with proper positioning and metadata
- **User Management**: Decrements inappropriate attempt counters for verified cards
- **Audit Trail**: Updates moderation log entries with manuallyVerified flag

```mermaid
sequenceDiagram
participant Admin as "Admin User"
participant Auth as "verifyAuth"
participant VerifyAPI as "moderation-verify route"
participant DB as "Database"
participant UserRepo as "users.ts"
Admin->>Auth : Authentication check
Auth-->>Admin : Admin verification
Admin->>VerifyAPI : POST {entryId}
VerifyAPI->>DB : Query moderation log entry
DB-->>VerifyAPI : Entry data
VerifyAPI->>DB : Check entry validity
VerifyAPI->>DB : Create verified card
VerifyAPI->>DB : Update manuallyVerified = true
VerifyAPI->>UserRepo : decrementInappropriateAttempts()
UserRepo-->>VerifyAPI : Success
VerifyAPI-->>Admin : {ok : true}
```

**Diagram sources**
- [route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [users.ts](file://src/db/repositories/users.ts)

### Database Schema Updates
- Added `manually_verified` boolean column to `moderation_log` table
- Default value set to `false` with NOT NULL constraint
- Migration applied via Drizzle ORM

### User Management Improvements
- Implemented `decrementInappropriateAttempts()` function in users repository
- Automatically reduces inappropriate attempt counter when cards are verified
- Uses SQL `greatest()` function to prevent negative values

**Section sources**
- [route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)

## Dashboard Integration

**Updated** Enhanced dashboard interface with expandable moderation logs and interactive verification actions.

The dashboard now provides a comprehensive view of moderation activities with the following enhancements:

### Moderation Log Interface
- **Expandable Entries**: Clickable moderation log entries reveal detailed information and action buttons
- **Visual Indicators**: Shows manually verified status with distinct badges
- **Real-time Updates**: Immediate feedback when verification actions are performed
- **Admin Controls**: Verify buttons only available for unverified card content entries

### Drilldown Modal Features
- **Moderation Log View**: Dedicated section showing recent moderation events
- **Interactive Actions**: Cancel and Verify buttons for each expandable entry
- **Loading States**: Visual feedback during verification process
- **Error Handling**: Graceful handling of verification failures

```mermaid
flowchart TD
Entry["Moderation Log Entry"] --> Click{"Click Entry?"}
Click --> |Yes| Expand["Expand Details"]
Click --> |No| Hover["Hover Effects"]
Expand --> ShowDetails["Show Card Info & Reason"]
ShowDetails --> Actions{"Card Type?"}
Actions --> |Card Content| ShowButtons["Show Verify Button"]
Actions --> |Other Type| NoActions["No Actions Available"]
ShowButtons --> Verify{"Click Verify?"}
Verify --> |Yes| Process["Process Verification"]
Verify --> |No| Close["Close Details"]
Process --> Update["Update UI State"]
Update --> Success{"Success?"}
Success --> |Yes| Refresh["Refresh Entry List"]
Success --> |No| Retry["Keep Entry Expandable"]
```

**Diagram sources**
- [page.tsx](file://src/app/[lang]/dashboard/page.tsx)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)

### Dashboard Drilldown API
- **Moderation Log Query**: Retrieves recent moderation entries with full details
- **Pagination**: Limited to 50 most recent entries for performance
- **Field Mapping**: Properly maps database fields to frontend expectations
- **Admin Access**: Requires admin authentication for all drilldown operations

**Section sources**
- [page.tsx](file://src/app/[lang]/dashboard/page.tsx)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)

## Dependency Analysis
The moderation system has clear layering: API routes depend on libraries for AI and image processing, which in turn interact with database repositories. The new manual verification system adds additional dependencies between dashboard APIs and user management functions.

```mermaid
graph LR
CheckCard["check-card route"] --> Gemini["gemini.ts"]
CheckCard --> ImgProc["imageProcessing.ts"]
CheckCard --> ReviewsRepo["reviews.ts"]
CheckList["check-list route"] --> Gemini
CheckList --> ImgProc
CheckList --> ListsRepo["lists.ts"]
VerifyAPI["moderation-verify route"] --> UsersRepo["users.ts"]
VerifyAPI --> ListsRepo
DrilldownAPI["drilldown route"] --> Schema["schema.ts"]
ReviewsRepo --> Schema
ListsRepo --> Schema
UsersRepo --> Schema
```

**Diagram sources**
- [route.ts](file://src/app/api/moderation/check-card/route.ts)
- [route.ts](file://src/app/api/moderation/check-list/route.ts)
- [route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [route.ts](file://src/app/api/moderation/check-card/route.ts)
- [route.ts](file://src/app/api/moderation/check-list/route.ts)
- [route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)
- [route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [reviews.ts](file://src/db/repositories/reviews.ts)
- [lists.ts](file://src/db/repositories/lists.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)

## Performance Considerations
- **Concurrency**: Use controlled parallelism when analyzing multiple items in a list to avoid overwhelming AI service quotas.
- **Caching**: Cache processed images and moderation results keyed by content hash to reduce redundant AI calls.
- **Rate limiting**: Implement backoff and retry strategies in AI calls to handle transient failures and quota limits.
- **Payload optimization**: Resize and compress images before sending to Gemini to minimize latency and cost.
- **Indexing**: Ensure moderation status and timestamps are indexed for fast dashboard queries and manual review queues.
- **Verification Efficiency**: The manual verification system minimizes database operations by combining card creation and status updates in single transactions.
- **Dashboard Performance**: Limited moderation log retrieval (50 entries) prevents excessive data transfer and rendering overhead.

## Troubleshooting Guide
- **Common issues**:
  - AI service timeouts or quota exceeded: Inspect retry logs and adjust concurrency/backoff parameters.
  - Invalid image formats: Verify preprocessing pipeline supports the uploaded types.
  - Stale moderation status: Refresh data and re-run moderation if content changed.
  - Verification failures: Check admin authentication and entry validity before attempting verification.
- **Debugging steps**:
  - Enable detailed logging for AI requests/responses (sanitized).
  - Validate input schemas and constraints.
  - Check database constraints and indexes for moderation fields.
  - Verify admin email configuration for manual verification endpoints.
- **False positives**:
  - Adjust policy prompts and thresholds in AI configuration.
  - Allow manual override and track appeal outcomes to refine rules.
  - Use the new manual verification system to correct AI misclassifications.
- **Manual verification issues**:
  - Ensure admin authentication is properly configured
  - Verify moderation log entries exist and are for card content
  - Check that entries haven't been previously verified
  - Monitor inappropriate attempts counter decrements

**Section sources**
- [gemini.ts](file://src/lib/gemini.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [schema.ts](file://src/db/schema.ts)
- [route.ts](file://src/app/api/dashboard/moderation-verify/route.ts)

## Conclusion
The Content Moderation System combines robust API endpoints, AI-driven analysis via Google Gemini, efficient image processing, and persistent moderation tracking. The system now includes a comprehensive manual verification workflow for censored cards, enhanced dashboard interface with expandable moderation logs, and improved user management features. It supports automated workflows, manual review, and appeal processes while emphasizing performance, scalability, and compliance with content policies. The addition of admin-only verification capabilities and inappropriate attempts counter management provides better control over content moderation outcomes and user behavior tracking. Continuous refinement of prompts, thresholds, caching strategies, and manual verification workflows will improve accuracy and efficiency over time.