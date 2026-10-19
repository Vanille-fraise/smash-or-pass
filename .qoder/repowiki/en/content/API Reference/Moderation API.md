# Moderation API

<cite>
**Referenced Files in This Document**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [list-status/route.ts](file://src/app/api/moderation/list-status/route.ts)
- [glm.ts](file://src/lib/glm.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [schema.ts](file://src/db/schema.ts)
</cite>

## Update Summary
**Changes Made**
- Added new lightweight list-status endpoint for polling moderation states including being_enhanced status
- Updated architecture diagrams to include the new endpoint
- Enhanced moderation state management documentation with being_enhanced status handling
- Added self-healing mechanism documentation for transient moderation states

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
This document provides comprehensive API documentation for the content moderation endpoints that power automated and manual moderation workflows. The system integrates GLM-5.3-flash AI (via Z.ai) to analyze images and text, compute safety scores, and enforce policy decisions at both card-level and list-level granularity. It also covers status transitions, approval workflows, appeal processes, and audit logging considerations.

The moderation APIs are implemented as Next.js Route Handlers under src/app/api/moderation/. They coordinate with a GLM client utility for AI analysis and interact with the database schema to persist moderation state. The system now includes a lightweight polling endpoint for efficient status checking during background processing operations.

## Project Structure
The moderation feature is organized around:
- API routes for card-level and list-level checks plus lightweight status polling
- A GLM integration module for AI-powered analysis
- Database schema definitions for moderation-related fields
- Utility functions for moderation state management and polling

```mermaid
graph TB
subgraph "API Routes"
CC["/api/moderation/check-card"]
CL["/api/moderation/check-list"]
LS["/api/moderation/list-status"]
end
subgraph "AI Integration"
GLM["GLM Client (glm.ts)"]
end
subgraph "Data Layer"
DB["Database Schema (schema.ts)"]
UTILS["Utilities (smashLists.ts)"]
end
CC --> GLM
CL --> GLM
LS --> UTILS
CC --> DB
CL --> DB
LS --> DB
```

**Diagram sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [list-status/route.ts](file://src/app/api/moderation/list-status/route.ts)
- [glm.ts](file://src/lib/glm.ts)
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

**Section sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [list-status/route.ts](file://src/app/api/moderation/list-status/route.ts)
- [glm.ts](file://src/lib/glm.ts)
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

## Core Components
- Card-level moderation endpoint: Analyzes individual cards (e.g., image or text content) using GLM-5.3-flash AI and returns a safety score and decision flags.
- List-level moderation endpoint: Aggregates moderation results across multiple cards within a list to determine overall list safety and visibility.
- Lightweight list-status endpoint: Provides efficient polling for moderation states including the transient `being_enhanced` status during background processing.
- GLM integration: Encapsulates prompts, model parameters, and response parsing for content safety scoring via Z.ai's GLM-5.3-flash model.
- Moderation utilities: Handle state transitions, polling logic, and self-healing mechanisms for transient moderation states.
- Database schema: Defines moderation-related fields and relationships used by the moderation workflow.

Key responsibilities:
- Validate inputs and enforce rate limits where applicable
- Call GLM AI with appropriate prompts and parameters
- Persist moderation outcomes and audit logs
- Provide consistent response formats for clients
- Support lightweight polling for background processing status
- Enable self-healing mechanisms for edge cases in moderation state transitions

**Section sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [list-status/route.ts](file://src/app/api/moderation/list-status/route.ts)
- [glm.ts](file://src/lib/glm.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [schema.ts](file://src/db/schema.ts)

## Architecture Overview
The moderation architecture follows a clear separation of concerns with enhanced support for background processing:
- API routes handle HTTP requests, validate payloads, and orchestrate moderation logic
- GLM client performs AI-based content analysis and returns structured safety signals
- Database layer persists moderation state and related metadata
- Lightweight polling endpoint enables efficient status checking during background operations
- Self-healing mechanisms ensure consistency between moderation states and actual processing status

```mermaid
sequenceDiagram
participant Client as "Client App"
participant API as "Moderation API"
participant LS as "List Status API"
participant GLM as "GLM Client"
participant DB as "Database"
participant Utils as "Utilities"
Client->>API : POST /api/moderation/check-list
API->>API : Validate request payload
API->>GLM : Send content for analysis
GLM-->>API : Return safety score and flags
API->>DB : Persist moderation result
API-->>Client : Return moderation outcome (may be 'being_enhanced')
Note over API,GLM : AI analysis uses configured prompts and parameters
Note over API,DB : Audit logs and status transitions recorded
Client->>LS : GET /api/moderation/list-status?listId=xxx
LS->>Utils : Check if enhancement is complete
Utils-->>LS : Return pending status check
LS->>DB : Update status if self-healing needed
LS-->>Client : Return current status
```

**Diagram sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [list-status/route.ts](file://src/app/api/moderation/list-status/route.ts)
- [glm.ts](file://src/lib/glm.ts)
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

## Detailed Component Analysis

### Card-Level Moderation Endpoint
The card-level moderation endpoint analyzes single items (images or text) and returns a detailed safety assessment.

Request specification:
- Method: POST
- Path: /api/moderation/check-card
- Headers: Content-Type: application/json
- Body fields:
  - cardId: string identifier for the card to moderate
- Response specification:
  - success: boolean indicating operation status
  - cardId: string identifier of the processed card
  - status: enum value ('verified' or 'deleted')
  - appropriate: boolean indicating if content passed moderation
  - cardsRemoved: boolean indicating if card was deleted due to violations

Processing flow:
1. Validate input payload and required fields
2. Retrieve card data from database
3. Invoke GLM client with configured prompts and parameters
4. Parse AI response into standardized moderation structure
5. If approved: mark card as verified
6. If rejected: log moderation event, delete card, increment inappropriate attempts counter
7. Return response to client

```mermaid
flowchart TD
Start(["Request Received"]) --> Validate["Validate Input"]
Validate --> Valid{"Valid?"}
Valid --> |No| Error["Return Validation Error"]
Valid --> |Yes| GetCard["Get Card Data"]
GetCard --> CallGLM["Call GLM Client"]
CallGLM --> Parse["Parse AI Response"]
Parse --> Decision{"Appropriate?"}
Decision --> |Yes| Verify["Mark Card Verified"]
Decision --> |No| LogDelete["Log & Delete Card"]
Verify --> Respond["Return Verification Success"]
LogDelete --> Respond
Error --> End(["End"])
Respond --> End
```

**Diagram sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [glm.ts](file://src/lib/glm.ts)

**Section sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [glm.ts](file://src/lib/glm.ts)

### List-Level Moderation Endpoint
The list-level moderation endpoint aggregates card-level moderation results to determine overall list safety and visibility.

Request specification:
- Method: POST
- Path: /api/moderation/check-list
- Headers: Content-Type: application/json
- Body fields:
  - listId: string identifier for the list
- Response specification:
  - success: boolean
  - listId: string identifier of the processed list
  - status: enum ('verified', 'not_checked', or 'being_enhanced')
  - cardsRemoved: boolean indicating if any cards were removed
  - hasErrors: boolean indicating if any errors occurred
  - nameVerified: boolean indicating if list name is verified
  - thumbnailVerified: boolean indicating if thumbnail is verified
  - metadataFullyVerified: boolean indicating if all metadata is verified

Processing flow:
1. Validate list_id and retrieve list data
2. Set list to under_verification state at start
3. Check list metadata (name and thumbnail) if changed
4. Process all cards requiring moderation
5. Handle auto-thumbnail verification for lists without custom thumbnails
6. Determine final status based on verification results
7. If list has verified cards with images to process, set status to 'being_enhanced'
8. Trigger background pipeline for card image enhancement
9. Return comprehensive moderation outcome

```mermaid
sequenceDiagram
participant Client as "Client App"
participant API as "List Moderation API"
participant DB as "Database"
participant GLM as "GLM Client"
participant Pipeline as "Image Pipeline"
Client->>API : POST /api/moderation/check-list
API->>DB : Fetch list and set under_verification
API->>GLM : Check metadata (name/thumbnail)
GLM-->>API : Return metadata verification result
API->>GLM : Check all cards for moderation
GLM-->>API : Return card moderation results
API->>DB : Update card statuses and list metadata
API->>Pipeline : Start background enhancement (if needed)
Pipeline-->>API : Background processing initiated
API->>DB : Set final status (verified/being_enhanced/not_checked)
API-->>Client : Return list moderation outcome
```

**Diagram sources**
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [schema.ts](file://src/db/schema.ts)

### Lightweight List Status Endpoint
The lightweight list-status endpoint provides efficient polling for moderation states, specifically designed for monitoring background processing operations like the `being_enhanced` status.

Request specification:
- Method: GET
- Path: /api/moderation/list-status
- Query parameters:
  - listId: string identifier for the list to check
- Response specification:
  - status: enum value representing current moderation state ('verified', 'not_checked', 'under_verification', or 'being_enhanced')

Processing flow:
1. Verify authentication and ownership of the list
2. Retrieve current list status from database
3. Check if list is in 'being_enhanced' state
4. If in 'being_enhanced' state, verify if enhancement is complete using utility function
5. If enhancement is complete but status still shows 'being_enhanced', self-heal by updating to 'verified'
6. Return current status to client

Self-healing mechanism:
- Detects when list status is 'being_enhanced' but no card images are pending
- Automatically updates status to 'verified' to ensure consistency
- Prevents stale status states from blocking user experience

```mermaid
flowchart TD
Start(["GET Request Received"]) --> Auth["Verify Authentication & Ownership"]
Auth --> Valid{"Authorized?"}
Valid --> |No| Error["Return Unauthorized Error"]
Valid --> |Yes| GetStatus["Get Current List Status"]
GetStatus --> CheckEnhanced{"Status == 'being_enhanced'?"}
CheckEnhanced --> |No| ReturnStatus["Return Current Status"]
CheckEnhanced --> |Yes| CheckPending["Check if Enhancement Complete"]
CheckPending --> Complete{"Enhancement Complete?"}
Complete --> |Yes| Heal["Update Status to 'verified'"]
Complete --> |No| ReturnStatus
Heal --> ReturnStatus
Error --> End(["End"])
ReturnStatus --> End
```

**Diagram sources**
- [list-status/route.ts](file://src/app/api/moderation/list-status/route.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

**Section sources**
- [list-status/route.ts](file://src/app/api/moderation/list-status/route.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

### GLM AI Integration
The GLM client encapsulates AI-powered content analysis with configurable prompts and parameters, using Z.ai's GLM-5.3-flash model.

Key features:
- Configurable model parameters (temperature, reasoning_effort, timeout settings)
- Structured prompt templates for different content types
- Response parsing and normalization
- Error handling and retry logic
- Rate limiting and quota management
- Image preprocessing (downscaling, format conversion)

Configuration parameters:
- BASE_URL: Z.ai API endpoint URL
- MODEL_ID: "glm-5.3-flash" model identifier
- REASONING_EFFORT: "low" for cost optimization
- MAX_EDGE: 500px maximum image dimension
- WEBP_QUALITY: 90% WebP compression quality
- TIMEOUT_MS: 30000ms request timeout

Supported content types:
- Card content moderation: Image-only analysis with policy prompt
- List metadata moderation: Text (name) and optional image (thumbnail) analysis

```mermaid
classDiagram
class GLMClient {
+string BASE_URL
+string MODEL_ID
+number REASONING_EFFORT
+number MAX_EDGE
+number WEBP_QUALITY
+number TIMEOUT_MS
+checkCardContent(imageUrl) Promise~ModerationResult~
+checkListMetadata(name, thumbnailUrl?) Promise~ModerationResult~
+toDataUrl(imageUrl) Promise~{url : string}|null~
+moderate(contentParts) Promise~ModerationResult~
}
class ModerationResult {
+boolean appropriate
+string reason
+boolean error
}
GLMClient --> ModerationResult : "returns"
```

**Diagram sources**
- [glm.ts](file://src/lib/glm.ts)

**Section sources**
- [glm.ts](file://src/lib/glm.ts)

### Moderation State Management
The moderation system supports several distinct states that represent different phases of the moderation workflow:

Supported states:
- not_checked: Initial state awaiting moderation
- under_verification: Currently undergoing moderation process
- verified: Content cleared for publication
- being_enhanced: Content verified but background processing still ongoing

State transitions:
- not_checked → under_verification: Moderation initiated
- under_verification → verified: All moderation checks passed
- under_verification → not_checked: Errors occurred during moderation
- under_verification → being_enhanced: Moderation passed but background processing needed
- being_enhanced → verified: Background processing completed successfully

Background processing workflow:
1. When list passes moderation and has cards with images to enhance, status becomes 'being_enhanced'
2. Background pipeline processes card images for parallax effects and optimizations
3. Once processing completes, status automatically transitions to 'verified'
4. Lightweight polling endpoint allows clients to monitor progress efficiently

Self-healing mechanisms:
- Automatic detection of inconsistent states (e.g., 'being_enhanced' with no pending work)
- Automatic correction of stale status values
- Robust error handling for background processing failures

```mermaid
stateDiagram-v2
[*] --> NotChecked
NotChecked --> UnderVerification : "Moderation Started"
UnderVerification --> Verified : "All Checks Passed"
UnderVerification --> NotChecked : "Errors Occurred"
UnderVerification --> BeingEnhanced : "Checks Passed + Processing Needed"
BeingEnhanced --> Verified : "Processing Complete"
Verified --> [*]
NotChecked --> [*]
```

**Diagram sources**
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)

## Dependency Analysis
The moderation system has clear dependency relationships between components with enhanced support for background processing:

```mermaid
graph TB
subgraph "API Layer"
CheckCard["check-card/route.ts"]
CheckList["check-list/route.ts"]
ListStatus["list-status/route.ts"]
end
subgraph "Service Layer"
GLM["glm.ts"]
end
subgraph "Utility Layer"
SmashLists["smashLists.ts"]
end
subgraph "Data Layer"
Schema["schema.ts"]
end
CheckCard --> GLM
CheckList --> GLM
ListStatus --> SmashLists
CheckCard --> Schema
CheckList --> Schema
ListStatus --> Schema
SmashLists --> Schema
```

**Diagram sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [list-status/route.ts](file://src/app/api/moderation/list-status/route.ts)
- [glm.ts](file://src/lib/glm.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [list-status/route.ts](file://src/app/api/moderation/list-status/route.ts)
- [glm.ts](file://src/lib/glm.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [schema.ts](file://src/db/schema.ts)

## Performance Considerations
- Implement caching for repeated content analysis to reduce API costs
- Use batch processing for list-level moderation to minimize network calls
- Configure appropriate timeouts for GLM API calls to prevent blocking
- Implement rate limiting to protect against abuse and manage quotas
- Use async processing for long-running moderation tasks
- Cache moderation results to avoid redundant analysis
- Optimize database queries for moderation status lookups
- **New**: Lightweight polling endpoint reduces overhead for status checking during background processing
- **New**: Self-healing mechanisms prevent performance degradation from stale states
- **New**: Efficient status polling avoids unnecessary database queries for simple status checks

## Troubleshooting Guide
Common issues and resolutions:
- GLM API errors: Check authentication credentials and model availability
- Timeout errors: Increase timeout values or implement retry logic
- Validation failures: Ensure proper content format and required fields
- Database connection issues: Verify database configuration and permissions
- Rate limiting: Monitor usage and implement backoff strategies
- **New**: Stale 'being_enhanced' status: Use list-status endpoint which includes self-healing logic
- **New**: Background processing delays: Check if enhancement completion detection is working properly

Debugging steps:
1. Check API request/response logs
2. Verify GLM API connectivity and quotas
3. Review database transaction logs
4. Inspect frontend error handling
5. Test with sample content payloads
6. **New**: Monitor background processing status using list-status endpoint
7. **New**: Check for self-healing mechanism effectiveness

**Section sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [list-status/route.ts](file://src/app/api/moderation/list-status/route.ts)
- [glm.ts](file://src/lib/glm.ts)

## Conclusion
The moderation API provides a comprehensive solution for automated and manual content moderation using GLM-5.3-flash AI. The system supports both card-level and list-level moderation with clear status transitions, approval workflows, and audit capabilities. The addition of the lightweight list-status endpoint significantly improves the user experience during background processing operations, while maintaining robust error handling and performance optimizations. The modular architecture allows for easy extension and maintenance while providing reliable state management through self-healing mechanisms.

## Appendices

### API Reference Summary

#### Card-Level Moderation
- Endpoint: POST /api/moderation/check-card
- Purpose: Analyze individual content items for safety
- Key fields: cardId
- Response: status, appropriate, cardsRemoved

#### List-Level Moderation
- Endpoint: POST /api/moderation/check-list
- Purpose: Aggregate moderation results for entire lists
- Key fields: listId
- Response: status, cardsRemoved, hasErrors, nameVerified, thumbnailVerified, metadataFullyVerified

#### Lightweight List Status Polling
- Endpoint: GET /api/moderation/list-status
- Purpose: Efficiently poll moderation states including background processing status
- Query parameters: listId
- Response: status (including being_enhanced for background processing)

### Moderation States
- not_checked: Initial state awaiting moderation
- under_verification: Currently undergoing moderation process
- verified: Content cleared for publication
- being_enhanced: Content verified but background processing still ongoing

### Policy Enforcement
- Automated enforcement via AI confidence thresholds
- Manual override capabilities for edge cases
- Appeal process for disputed decisions
- Audit logging for compliance and transparency
- Self-healing mechanisms for state consistency

### Background Processing Workflow
- Lists enter 'being_enhanced' state when they pass moderation but require background image processing
- Lightweight polling endpoint enables efficient status monitoring
- Automatic transition to 'verified' once processing completes
- Self-healing prevents stale status states from blocking user experience