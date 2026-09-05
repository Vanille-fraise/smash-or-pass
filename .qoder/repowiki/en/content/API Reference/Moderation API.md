# Moderation API

<cite>
**Referenced Files in This Document**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [schema.ts](file://src/db/schema.ts)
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
10. [Appendices](#appendices)

## Introduction
This document provides comprehensive API documentation for the content moderation endpoints that power automated and manual moderation workflows. The system integrates Google Gemini AI to analyze images and text, compute safety scores, and enforce policy decisions at both card-level and list-level granularity. It also covers status transitions, approval workflows, appeal processes, and audit logging considerations.

The moderation APIs are implemented as Next.js Route Handlers under src/app/api/moderation/. They coordinate with a Gemini client utility for AI analysis and interact with the database schema to persist moderation state. Frontend components visualize moderation status and support manual review flows.

## Project Structure
The moderation feature is organized around:
- API routes for card-level and list-level checks
- A Gemini integration module for AI-powered analysis
- Database schema definitions for moderation-related fields
- UI components for displaying and managing moderation states

```mermaid
graph TB
subgraph "API Routes"
CC["/api/moderation/check-card"]
CL["/api/moderation/check-list"]
end
subgraph "AI Integration"
GEM["Gemini Client (gemini.ts)"]
end
subgraph "Data Layer"
DB["Database Schema (schema.ts)"]
end
subgraph "Frontend"
MS["ModerationStatus.tsx"]
end
CC --> GEM
CL --> GEM
CC --> DB
CL --> DB
MS --> CC
MS --> CL
```

**Diagram sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [schema.ts](file://src/db/schema.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

**Section sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [schema.ts](file://src/db/schema.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

## Core Components
- Card-level moderation endpoint: Analyzes individual cards (e.g., image or text content) using Gemini AI and returns a safety score and decision flags.
- List-level moderation endpoint: Aggregates moderation results across multiple cards within a list to determine overall list safety and visibility.
- Gemini integration: Encapsulates prompts, model parameters, and response parsing for content safety scoring.
- Moderation status component: Renders current moderation state and supports manual actions such as approve/reject and appeal initiation.
- Database schema: Defines moderation-related fields and relationships used by the moderation workflow.

Key responsibilities:
- Validate inputs and enforce rate limits where applicable
- Call Gemini AI with appropriate prompts and parameters
- Persist moderation outcomes and audit logs
- Provide consistent response formats for clients
- Support manual review and appeals through status transitions

**Section sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [schema.ts](file://src/db/schema.ts)

## Architecture Overview
The moderation architecture follows a clear separation of concerns:
- API routes handle HTTP requests, validate payloads, and orchestrate moderation logic
- Gemini client performs AI-based content analysis and returns structured safety signals
- Database layer persists moderation state and related metadata
- Frontend components display moderation status and enable manual interventions

```mermaid
sequenceDiagram
participant Client as "Client App"
participant API as "Moderation API"
participant Gemini as "Gemini Client"
participant DB as "Database"
Client->>API : POST /api/moderation/check-card
API->>API : Validate request payload
API->>Gemini : Send content for analysis
Gemini-->>API : Return safety score and flags
API->>DB : Persist moderation result
API-->>Client : Return moderation outcome
Note over API,Gemini : AI analysis uses configured prompts and parameters
Note over API,DB : Audit logs and status transitions recorded
```

**Diagram sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [schema.ts](file://src/db/schema.ts)

## Detailed Component Analysis

### Card-Level Moderation Endpoint
The card-level moderation endpoint analyzes single items (images or text) and returns a detailed safety assessment.

Request specification:
- Method: POST
- Path: /api/moderation/check-card
- Headers: Content-Type: application/json
- Body fields:
  - content_type: string indicating type (e.g., "image", "text")
  - data: object containing the content payload
  - context: optional metadata (e.g., user_id, list_id)
  - options: optional moderation settings (e.g., strictness level)

Response specification:
- success: boolean indicating operation status
- moderation: object with:
  - score: number representing safety score
  - flags: array of detected issues
  - decision: enum value (e.g., "approved", "rejected", "needs_review")
  - details: additional information from AI analysis
- audit: object with timestamps and actor info

Processing flow:
1. Validate input payload and required fields
2. Prepare content for Gemini analysis based on content_type
3. Invoke Gemini client with configured prompts and parameters
4. Parse AI response into standardized moderation structure
5. Persist moderation result and update entity status
6. Return response to client

```mermaid
flowchart TD
Start(["Request Received"]) --> Validate["Validate Input"]
Validate --> Valid{"Valid?"}
Valid --> |No| Error["Return Validation Error"]
Valid --> |Yes| Prepare["Prepare Content for AI"]
Prepare --> CallGemini["Call Gemini Client"]
CallGemini --> Parse["Parse AI Response"]
Parse --> Persist["Persist Moderation Result"]
Persist --> Respond["Return Moderation Outcome"]
Error --> End(["End"])
Respond --> End
```

**Diagram sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)

**Section sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)

### List-Level Moderation Endpoint
The list-level moderation endpoint aggregates card-level moderation results to determine overall list safety and visibility.

Request specification:
- Method: POST
- Path: /api/moderation/check-list
- Headers: Content-Type: application/json
- Body fields:
  - list_id: string identifier for the list
  - card_ids: array of card identifiers to moderate
  - options: optional moderation settings

Response specification:
- success: boolean
- moderation: object with:
  - overall_score: aggregated safety score
  - risk_level: enum (e.g., "low", "medium", "high")
  - action_required: boolean indicating if manual review needed
  - summary: human-readable explanation
  - card_results: array of individual card moderation results

Processing flow:
1. Validate list_id and card_ids
2. Retrieve existing moderation results for specified cards
3. Aggregate scores and flags across all cards
4. Apply list-level policy rules
5. Determine overall risk level and required actions
6. Persist aggregated moderation state
7. Return comprehensive moderation outcome

```mermaid
sequenceDiagram
participant Client as "Client App"
participant API as "List Moderation API"
participant DB as "Database"
participant Policy as "Policy Engine"
Client->>API : POST /api/moderation/check-list
API->>DB : Fetch card moderation results
DB-->>API : Return card results
API->>Policy : Apply aggregation rules
Policy-->>API : Return overall assessment
API->>DB : Persist list moderation state
API-->>Client : Return list moderation outcome
```

**Diagram sources**
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [schema.ts](file://src/db/schema.ts)

### Gemini AI Integration
The Gemini client encapsulates AI-powered content analysis with configurable prompts and parameters.

Key features:
- Configurable model parameters (temperature, max_tokens, safety thresholds)
- Structured prompt templates for different content types
- Response parsing and normalization
- Error handling and retry logic
- Rate limiting and quota management

Configuration parameters:
- model_name: string specifying the Gemini model variant
- temperature: number controlling creativity vs determinism
- max_tokens: integer limiting response length
- safety_settings: object defining content filters
- timeout: number for request timeouts

```mermaid
classDiagram
class GeminiClient {
+string model_name
+number temperature
+number max_tokens
+SafetySettings safety_settings
+analyzeContent(content, type) Promise~AnalysisResult~
+parseResponse(response) AnalysisResult
+validateInput(input) boolean
+handleError(error) ModerationError
}
class SafetySettings {
+boolean block_high_risk
+boolean block_medium_risk
+boolean allow_few_shot_examples
}
class AnalysisResult {
+number score
+string[] flags
+string decision
+object details
}
GeminiClient --> SafetySettings : "uses"
GeminiClient --> AnalysisResult : "returns"
```

**Diagram sources**
- [gemini.ts](file://src/lib/gemini.ts)

**Section sources**
- [gemini.ts](file://src/lib/gemini.ts)

### Moderation Status Management
The moderation status component provides a visual interface for displaying and managing moderation states.

Supported states:
- pending: awaiting initial analysis
- approved: content cleared for publication
- rejected: content blocked due to policy violations
- needs_review: requires manual intervention
- appealed: subject to appeal process

State transitions:
- pending → approved: automatic approval via AI confidence threshold
- pending → rejected: automatic rejection via policy violation detection
- pending → needs_review: ambiguous results requiring human judgment
- approved → appealed: user initiates appeal process
- rejected → needs_review: manual override for further investigation

Manual review actions:
- Approve: mark content as safe for publication
- Reject: confirm content violates policies
- Escalate: forward to senior moderator
- Appeal: initiate formal appeal process

```mermaid
stateDiagram-v2
[*] --> Pending
Pending --> Approved : "AI Confidence High"
Pending --> Rejected : "Policy Violation"
Pending --> NeedsReview : "Ambiguous Results"
Approved --> Appealed : "User Appeal"
Rejected --> NeedsReview : "Manual Override"
NeedsReview --> Approved : "Human Approval"
NeedsReview --> Rejected : "Human Rejection"
Appealed --> Approved : "Appeal Granted"
Appealed --> Rejected : "Appeal Denied"
Approved --> [*]
Rejected --> [*]
```

**Diagram sources**
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

**Section sources**
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

## Dependency Analysis
The moderation system has clear dependency relationships between components:

```mermaid
graph TB
subgraph "API Layer"
CheckCard["check-card/route.ts"]
CheckList["check-list/route.ts"]
end
subgraph "Service Layer"
Gemini["gemini.ts"]
end
subgraph "Data Layer"
Schema["schema.ts"]
end
subgraph "UI Layer"
ModerationStatus["ModerationStatus.tsx"]
end
CheckCard --> Gemini
CheckList --> Gemini
CheckCard --> Schema
CheckList --> Schema
ModerationStatus --> CheckCard
ModerationStatus --> CheckList
```

**Diagram sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [schema.ts](file://src/db/schema.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

**Section sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [schema.ts](file://src/db/schema.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

## Performance Considerations
- Implement caching for repeated content analysis to reduce API costs
- Use batch processing for list-level moderation to minimize network calls
- Configure appropriate timeouts for Gemini API calls to prevent blocking
- Implement rate limiting to protect against abuse and manage quotas
- Use async processing for long-running moderation tasks
- Cache moderation results to avoid redundant analysis
- Optimize database queries for moderation status lookups

## Troubleshooting Guide
Common issues and resolutions:
- Gemini API errors: Check authentication credentials and model availability
- Timeout errors: Increase timeout values or implement retry logic
- Validation failures: Ensure proper content format and required fields
- Database connection issues: Verify database configuration and permissions
- Rate limiting: Monitor usage and implement backoff strategies

Debugging steps:
1. Check API request/response logs
2. Verify Gemini API connectivity and quotas
3. Review database transaction logs
4. Inspect frontend error handling
5. Test with sample content payloads

**Section sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)

## Conclusion
The moderation API provides a comprehensive solution for automated and manual content moderation using Google Gemini AI. The system supports both card-level and list-level moderation with clear status transitions, approval workflows, and audit capabilities. The modular architecture allows for easy extension and maintenance while providing robust error handling and performance optimizations.

## Appendices

### API Reference Summary

#### Card-Level Moderation
- Endpoint: POST /api/moderation/check-card
- Purpose: Analyze individual content items for safety
- Key fields: content_type, data, context, options
- Response: moderation score, flags, decision, details

#### List-Level Moderation
- Endpoint: POST /api/moderation/check-list
- Purpose: Aggregate moderation results for entire lists
- Key fields: list_id, card_ids, options
- Response: overall_score, risk_level, action_required, summary

### Moderation States
- pending: Initial state awaiting analysis
- approved: Content cleared for publication
- rejected: Content blocked due to violations
- needs_review: Requires manual intervention
- appealed: Subject to appeal process

### Policy Enforcement
- Automated enforcement via AI confidence thresholds
- Manual override capabilities for edge cases
- Appeal process for disputed decisions
- Audit logging for compliance and transparency