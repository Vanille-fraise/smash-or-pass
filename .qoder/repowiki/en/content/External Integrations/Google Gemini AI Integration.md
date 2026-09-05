# Google Gemini AI Integration

<cite>
**Referenced Files in This Document**
- [gemini.ts](file://src/lib/gemini.ts)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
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
This document explains the Google Gemini AI integration used for content moderation and analysis within the application. It covers API key setup, model configuration, prompt engineering best practices, end-to-end moderation workflows (image analysis, text evaluation, automated decisions), moderation status handling, manual review triggers, appeal mechanisms, response parsing, error handling, rate limiting, cost optimization, fallback strategies, and dashboard reporting.

## Project Structure
The Gemini integration is implemented primarily through a dedicated library module and server-side API routes that orchestrate moderation tasks. The frontend displays moderation statuses and integrates with dashboard endpoints to visualize moderation outcomes.

```mermaid
graph TB
subgraph "Frontend"
UI["UI Components"]
Dash["Dashboard Pages"]
end
subgraph "API Routes"
CheckCard["/api/moderation/check-card"]
CheckList["/api/moderation/check-list"]
Dashboard["/api/dashboard"]
Drilldown["/api/dashboard/drilldown"]
end
subgraph "Libraries"
Gemini["Gemini Client (gemini.ts)"]
ImageProc["Image Processing (imageProcessing.ts)"]
AuthPrompts["Auth Prompts (authPrompts.ts)"]
end
subgraph "Database"
Schema["DB Schema (schema.ts)"]
end
UI --> CheckCard
UI --> CheckList
Dash --> Dashboard
Dash --> Drilldown
CheckCard --> Gemini
CheckList --> Gemini
CheckCard --> ImageProc
CheckList --> ImageProc
CheckCard --> AuthPrompts
CheckList --> AuthPrompts
Dashboard --> Schema
Drilldown --> Schema
```

**Diagram sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [gemini.ts](file://src/lib/gemini.ts)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [schema.ts](file://src/db/schema.ts)

## Core Components
- Gemini client: Centralized configuration and invocation of Google Gemini models for multimodal moderation tasks.
- Moderation API routes: Endpoints that accept user content (images/text), prepare prompts, call Gemini, parse responses, and persist moderation results.
- Image processing utilities: Preprocessing steps for images before sending to Gemini.
- Prompt templates: Reusable prompt structures tailored for different content types and moderation policies.
- Moderation status component: UI element that reflects moderation state and actions (e.g., approve, reject, flag for review).
- Dashboard endpoints: Aggregation and drill-down queries for moderation metrics and reports.

**Section sources**
- [gemini.ts](file://src/lib/gemini.ts)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)

## Architecture Overview
The moderation pipeline follows a clear sequence: incoming requests are validated, media is preprocessed, prompts are constructed, Gemini is invoked, responses are parsed into structured moderation decisions, and results are stored and surfaced via dashboards.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Moderation API"
participant Img as "Image Processor"
participant Gen as "Gemini Client"
participant DB as "Database"
Client->>API : Submit content (image/text)
API->>Img : Preprocess image (resize/format)
Img-->>API : Processed assets
API->>Gen : Build prompt + send request
Gen-->>API : Structured moderation result
API->>DB : Persist moderation record
API-->>Client : Decision + metadata
```

**Diagram sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [schema.ts](file://src/db/schema.ts)

## Detailed Component Analysis

### Gemini Client Configuration and Usage
- Purpose: Encapsulates API key management, model selection, and request/response handling for Gemini.
- Key responsibilities:
  - Initialize client with environment-based API keys.
  - Configure model parameters (e.g., safety settings, temperature, max tokens).
  - Provide helper functions for text-only and multimodal prompts.
  - Normalize responses into consistent moderation schemas.
- Best practices:
  - Use environment variables for API keys; never hardcode secrets.
  - Set appropriate safety thresholds per content type.
  - Cache model configurations to avoid repeated initialization overhead.
  - Implement retry logic with exponential backoff for transient errors.

**Section sources**
- [gemini.ts](file://src/lib/gemini.ts)

### Moderation API: Card Check Endpoint
- Purpose: Evaluate a single card’s content (image and/or text) for policy compliance.
- Workflow:
  - Validate input payload.
  - Preprocess images if present.
  - Construct a targeted prompt using templates.
  - Call Gemini and parse structured output.
  - Determine decision (approve/reject/flag) based on thresholds.
  - Persist moderation outcome and update related entities.
- Error handling:
  - Graceful fallback when Gemini is unavailable (queue or default action).
  - Rate limit detection and backoff.
  - Input validation errors returned early.

```mermaid
flowchart TD
Start(["Request Received"]) --> Validate["Validate Payload"]
Validate --> HasImage{"Has Image?"}
HasImage --> |Yes| Preprocess["Preprocess Image"]
HasImage --> |No| SkipPrep["Skip Image Processing"]
Preprocess --> BuildPrompt["Build Prompt from Templates"]
SkipPrep --> BuildPrompt
BuildPrompt --> CallGemini["Call Gemini"]
CallGemini --> ParseResp["Parse Response"]
ParseResp --> Decide{"Decision Threshold Met?"}
Decide --> |Approve| Approve["Mark Approved"]
Decide --> |Reject| Reject["Mark Rejected"]
Decide --> |Flag| Flag["Flag for Manual Review"]
Approve --> Save["Persist Outcome"]
Reject --> Save
Flag --> Save
Save --> Return(["Return Result"])
```

**Diagram sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [schema.ts](file://src/db/schema.ts)

### Moderation API: List Check Endpoint
- Purpose: Batch evaluate multiple items (cards) within a list for moderation.
- Workflow:
  - Accept list identifiers and optional filters.
  - Fetch items and associated media.
  - Parallelize preprocessing and Gemini calls where safe.
  - Aggregate results and apply list-level policies.
  - Persist batch outcomes and generate summary metrics.
- Performance considerations:
  - Concurrency limits to respect API quotas.
  - Circuit breaker pattern to prevent cascading failures.
  - Partial success handling with detailed per-item status.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Check-List API"
participant DB as "Database"
participant Gen as "Gemini Client"
Client->>API : Submit list ID + options
API->>DB : Fetch list items
DB-->>API : Items + metadata
loop For each item
API->>API : Preprocess media
API->>Gen : Send moderated prompt
Gen-->>API : Item decision
end
API->>API : Aggregate results
API->>DB : Persist batch outcomes
API-->>Client : Summary report
```

**Diagram sources**
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [schema.ts](file://src/db/schema.ts)

### Moderation Status Component
- Purpose: Display current moderation state and enable actions such as approve, reject, or escalate to manual review.
- Behavior:
  - Reads moderation status from data layer.
  - Renders actionable buttons based on policy rules.
  - Emits events to trigger backend updates.
- Accessibility:
  - Clear labels and tooltips explaining status meanings.
  - Keyboard navigation support.

**Section sources**
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

### Dashboard and Reporting
- Purpose: Provide moderation analytics and drill-down capabilities for administrators.
- Features:
  - Aggregated counts by status (approved, rejected, flagged).
  - Time-series trends and category breakdowns.
  - Drill-down queries for specific lists or users.
- Data flow:
  - Dashboard endpoints query aggregated moderation records.
  - Drilldown endpoint supports filtering and pagination.

```mermaid
graph LR
DashUI["Dashboard UI"] --> DashAPI["/api/dashboard"]
DashAPI --> DB["Moderation Records"]
DashAPI --> Metrics["Aggregations"]
DashUI --> DrillAPI["/api/dashboard/drilldown"]
DrillAPI --> DB
```

**Diagram sources**
- [dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [schema.ts](file://src/db/schema.ts)

## Dependency Analysis
The moderation system depends on well-defined modules with clear boundaries:
- API routes depend on the Gemini client and image processing utilities.
- Prompt templates are reused across endpoints to ensure consistency.
- Database schema defines moderation entities and relationships.
- Frontend components consume moderation status and dashboard APIs.

```mermaid
graph TB
CheckCard["check-card route"] --> Gemini["gemini client"]
CheckCard --> ImageProc["image processing"]
CheckCard --> Prompts["auth prompts"]
CheckList["check-list route"] --> Gemini
CheckList --> ImageProc
CheckList --> Prompts
Dashboard["dashboard route"] --> Schema["db schema"]
Drilldown["drilldown route"] --> Schema
ModerationStatus["ModerationStatus component"] --> CheckCard
ModerationStatus --> CheckList
```

**Diagram sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [schema.ts](file://src/db/schema.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

**Section sources**
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [gemini.ts](file://src/lib/gemini.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [authPrompts.ts](file://src/lib/authPrompts.ts)
- [dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [schema.ts](file://src/db/schema.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

## Performance Considerations
- Concurrency control: Limit parallel Gemini calls to stay within rate limits and reduce latency spikes.
- Caching: Cache common prompt templates and model configurations.
- Image optimization: Resize and compress images before sending to Gemini to reduce bandwidth and cost.
- Batch processing: Prefer list-level checks over individual calls when possible.
- Circuit breakers: Fail fast when downstream services are unhealthy to preserve system stability.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- API key misconfiguration: Ensure environment variables are set and accessible at runtime.
- Model quota exceeded: Implement retries with backoff and queueing for deferred processing.
- Invalid prompts: Validate prompt structure and required fields before invoking Gemini.
- Parsing failures: Add robust JSON parsing with fallback defaults and logging.
- Dashboard discrepancies: Verify database migrations and aggregation queries.

Recommended debugging steps:
- Log full request payloads and responses (sanitized).
- Inspect moderation status transitions and audit trails.
- Use drilldown endpoints to isolate problematic items.

**Section sources**
- [gemini.ts](file://src/lib/gemini.ts)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)

## Conclusion
The Google Gemini AI integration provides a robust foundation for content moderation and analysis. By centralizing configuration, standardizing prompts, and implementing resilient workflows, the system ensures consistent decisions, scalable performance, and actionable insights through dashboards. Adhering to best practices around security, rate limiting, and error handling will maintain reliability and cost efficiency.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Key Setup and Model Configuration
- Store API keys securely in environment variables.
- Select appropriate models for text vs. multimodal tasks.
- Configure safety thresholds aligned with content policies.
- Version model configurations to support rollbacks.

**Section sources**
- [gemini.ts](file://src/lib/gemini.ts)

### Prompt Engineering Best Practices
- Use explicit instructions and examples in prompts.
- Separate concerns: content type, policy rules, and output format.
- Keep prompts concise to reduce token usage and cost.
- Test prompts iteratively with edge cases.

**Section sources**
- [authPrompts.ts](file://src/lib/authPrompts.ts)

### Moderation Status System and Appeals
- Statuses include approved, rejected, and flagged for manual review.
- Manual review triggers when confidence is low or policy violations are ambiguous.
- Appeal mechanism allows users to contest decisions and re-evaluate content.

**Section sources**
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [schema.ts](file://src/db/schema.ts)

### Response Parsing and Error Handling
- Enforce strict schema validation for Gemini outputs.
- Provide default values for missing fields.
- Log errors with context and propagate meaningful messages.

**Section sources**
- [gemini.ts](file://src/lib/gemini.ts)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)

### Rate Limiting, Cost Optimization, and Fallback Strategies
- Implement client-side rate limiting and retry policies.
- Optimize image sizes and use efficient formats.
- Queue failed requests and process during off-peak hours.
- Provide graceful degradation when AI services are unavailable.

**Section sources**
- [gemini.ts](file://src/lib/gemini.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)

### Moderation Dashboard Integration and Reporting
- Aggregate moderation outcomes by time, category, and user.
- Support drill-down for detailed inspection.
- Export reports for auditing and compliance.

**Section sources**
- [dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [drilldown/route.ts](file://src/app/api/dashboard/drilldown/route.ts)
- [schema.ts](file://src/db/schema.ts)