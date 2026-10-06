# Monitoring and Logging

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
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
This document provides comprehensive monitoring and logging guidance for the Smash or Pass application. It covers error tracking setup, performance monitoring, user activity logging, structured logging for API routes, database queries, and external service calls. It also details health check endpoints, metrics collection, alerting configuration, tooling recommendations (Sentry, Prometheus, custom solutions), log aggregation and retention policies, debugging procedures, and security considerations for sensitive data and compliance.

## Project Structure
The application is a Next.js app with:
- API routes under src/app/api
- Database access via Drizzle ORM under src/db
- External integrations (Firebase Admin, Gemini, R2 storage) under src/lib
- Shared utilities and configuration files at the project root

```mermaid
graph TB
A["Next.js App<br/>src/app"] --> B["API Routes<br/>src/app/api/*"]
B --> C["Database Layer<br/>src/db/*"]
B --> D["External Services<br/>src/lib/*"]
C --> E["Drizzle Schema<br/>src/db/schema.ts"]
D --> F["Firebase Admin<br/>src/lib/firebaseAdmin.ts"]
D --> G["Gemini AI<br/>src/lib/gemini.ts"]
D --> H["R2 Storage<br/>src/lib/r2.ts"]
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)

## Core Components
- API routes: Central entry points for requests; ideal places to add request/response logging, timing, and error tracking.
- Database layer: Repository functions encapsulate queries; instrument these for slow query detection and error context.
- External services: Firebase Admin, Gemini, and R2 calls should be wrapped with structured logs and error boundaries.
- Application layout: Global error handling and analytics initialization can be centralized here.

Key responsibilities:
- Structured logging: JSON lines with consistent fields (timestamp, level, message, traceId, userId, endpoint, durationMs).
- Error tracking: Capture stack traces, context, and severity; forward to Sentry or equivalent.
- Metrics: Expose counters, histograms, and gauges for request rate, latency, errors, and resource usage.
- Health checks: Provide /health and /ready endpoints for liveness and readiness probes.

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

## Architecture Overview
The monitoring and logging architecture integrates into existing layers without disrupting functionality:
- Request lifecycle instrumentation at API routes
- Database instrumentation around repository calls
- External service wrappers for telemetry and error reporting
- Centralized metrics export and health endpoints
- Optional integration with Sentry for error tracking and distributed tracing

```mermaid
graph TB
Client["Client"] --> Router["Next.js Router"]
Router --> API["API Routes"]
API --> DB["Database Repositories"]
API --> Ext["External Services"]
API --> Metrics["Metrics Collector"]
API --> Errors["Error Tracker"]
Metrics --> Exporter["Prometheus/Exporter"]
Errors --> Sentry["Sentry"]
subgraph "Observability"
Exporter
Sentry
end
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

## Detailed Component Analysis

### API Route Instrumentation
Implement structured logging and error tracking across all API routes:
- Log request metadata: method, path, query params (sanitized), headers (sanitized), userId if available.
- Measure duration and status code; emit metrics per route.
- Wrap business logic in try/catch; capture exceptions with context and severity.
- Add correlation IDs (traceId) propagated through async calls.

Recommended fields:
- timestamp, level, msg, traceId, userId, endpoint, method, statusCode, durationMs, error.message, error.stack (only on error), sampling flags.

Example flow:
```mermaid
sequenceDiagram
participant C as "Client"
participant R as "Router"
participant A as "API Route"
participant D as "DB Repo"
participant E as "External Service"
participant M as "Metrics"
participant S as "Sentry"
C->>R : HTTP Request
R->>A : Invoke handler
A->>A : Start timer, assign traceId
A->>D : Query repositories
D-->>A : Result or error
A->>E : Call external service
E-->>A : Response or error
A->>M : Increment counters/histograms
A-->>R : Response
alt Error occurred
A->>S : Report error with context
end
A->>A : Stop timer, log structured event
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)
- [src/app/api/dashboard/route.ts](file://src/app/api/dashboard/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/moderation/check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)

### Database Query Instrumentation
Wrap repository functions to capture:
- SQL statement text (sanitized), parameters (redacted), execution time, rows affected, and errors.
- Slow query thresholds and alerts.
- Connection pool metrics (active/idle connections).

Implementation pattern:
- Create a logging wrapper around Drizzle queries.
- Emit metrics per operation type (SELECT, INSERT, UPDATE, DELETE).
- Attach traceId to each query context for correlation.

```mermaid
flowchart TD
Start(["Repository Call"]) --> Sanitize["Sanitize inputs"]
Sanitize --> Execute["Execute Query"]
Execute --> Success{"Success?"}
Success --> |Yes| Record["Record duration and rows"]
Success --> |No| HandleErr["Capture error and stack"]
Record --> Emit["Emit metrics"]
HandleErr --> Emit
Emit --> End(["Return result/error"])
```

**Diagram sources**
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/db/index.ts](file://src/db/index.ts)

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/app/api/reviews/route.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)

### External Service Calls
For Firebase Admin, Gemini, and R2:
- Wrap calls with structured logs including operation name, input summary (no secrets), duration, and status.
- Implement retries with exponential backoff where appropriate.
- Track failure rates and latencies; surface errors to Sentry with contextual tags.

```mermaid
sequenceDiagram
participant A as "API Route"
participant F as "Firebase Admin"
participant G as "Gemini"
participant R as "R2 Storage"
participant M as "Metrics"
participant S as "Sentry"
A->>F : Auth/Token operations
F-->>A : Token or error
A->>G : Moderation/AI call
G-->>A : Result or error
A->>R : Upload/Download media
R-->>A : URL or error
A->>M : Emit counters/histograms
alt Failure
A->>S : Report error with context
end
```

**Diagram sources**
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

**Section sources**
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

### Health Check Endpoints
Expose two endpoints:
- /health: Liveness probe indicating process is alive.
- /ready: Readiness probe verifying dependencies (database connectivity, external services).

Behavior:
- /health returns 200 with minimal payload.
- /ready performs dependency checks; returns 200 when healthy, 503 otherwise with diagnostic info.
- Avoid heavy computations; keep responses fast.

```mermaid
flowchart TD
Req["Incoming /health or /ready"] --> Type{"Endpoint?"}
Type --> |/health| Alive["Check process state"]
Type --> |/ready| Deps["Check DB and external services"]
Alive --> Ok{"Alive?"}
Ok --> |Yes| H200["Return 200"]
Ok --> |No| H503["Return 503"]
Deps --> AllOk{"All OK?"}
AllOk --> |Yes| R200["Return 200"]
AllOk --> |No| R503["Return 503"]
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

### Application Metrics Collection
Define core metrics:
- Request rate per route (counter)
- Latency histogram per route (histogram)
- Error rate per route (counter)
- Database query duration (histogram)
- External service call duration and failure rate (histogram/counter)
- Resource usage (CPU, memory, GC pauses)

Export options:
- Prometheus-compatible endpoint (/metrics)
- OpenTelemetry spans for distributed tracing
- Custom exporter to logging backend

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)

### Alerting Configuration
Alert rules based on metrics:
- High error rate (> threshold over window)
- Elevated p95/p99 latency
- Dependency failures (DB, external APIs)
- Disk/memory pressure
- Queue/backlog growth (if applicable)

Channels:
- Slack/PagerDuty/email notifications
- Escalation policies and runbooks

[No sources needed since this section provides general guidance]

### User Activity Logging
Track meaningful events:
- Authentication events (login/logout/failure)
- CRUD actions on reviews and lists
- Vote actions and moderation outcomes
- Upload operations and file sizes

Guidelines:
- Include userId, sessionId, action, entity, outcome, durationMs, traceId.
- Redact PII and secrets; use hashed identifiers where necessary.
- Separate audit logs from operational logs.

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/users/route.ts](file://src/app/api/users/route.ts)

### Security Considerations for Logs
- Never log secrets, tokens, passwords, or full credit card numbers.
- Redact or hash sensitive fields (emails, names) unless explicitly required by compliance.
- Use allowlists for logged headers and query parameters.
- Apply sampling for high-volume logs to reduce cost and noise.
- Ensure logs are transmitted securely (TLS) and stored encrypted.

[No sources needed since this section provides general guidance]

### Compliance Requirements
- Data minimization: collect only necessary information.
- Retention policies: define and enforce retention periods per data category.
- Access controls: restrict log access to authorized personnel.
- Audit trails: maintain immutable logs for critical actions.
- Cross-border data transfer: ensure compliance with regional regulations.

[No sources needed since this section provides general guidance]

## Dependency Analysis
Monitoring and logging components integrate with existing modules:
- API routes depend on database repositories and external services.
- Metrics and error tracking are cross-cutting concerns applied uniformly.
- Health checks depend on dependency availability.

```mermaid
graph LR
API["API Routes"] --> DBRepo["DB Repositories"]
API --> ExtSvc["External Services"]
API --> Metrics["Metrics"]
API --> Errors["Error Tracking"]
DBRepo --> DBConn["Database"]
ExtSvc --> Firebase["Firebase Admin"]
ExtSvc --> Gemini["Gemini"]
ExtSvc --> R2["R2 Storage"]
```

**Diagram sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/db/repositories/lists.ts](file://src/db/repositories/lists.ts)
- [src/db/repositories/reviews.ts](file://src/db/repositories/reviews.ts)
- [src/db/repositories/users.ts](file://src/db/repositories/users.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/gemini.ts](file://src/lib/gemini.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)

## Performance Considerations
- Use asynchronous logging with batching to avoid blocking request paths.
- Sample high-frequency logs; prioritize errors and slow requests.
- Keep log payloads small; avoid large objects or base64 images.
- Monitor overhead of instrumentation; tune sampling and flush intervals.
- Cache frequently accessed data to reduce DB load and latency.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing logs: verify logger initialization and environment variables.
- High error rates: inspect Sentry events and correlate with traceId.
- Slow queries: analyze DB logs and optimize indexes or queries.
- External service failures: check timeouts, retries, and credentials.
- Health check failures: validate dependency connectivity and credentials.

Debugging steps:
- Enable verbose logging temporarily for problematic endpoints.
- Use traceId to follow request flows across services.
- Inspect metrics dashboards for anomalies.
- Reproduce issues locally with sanitized inputs.

**Section sources**
- [src/app/api/reviews/route.ts](file://src/app/api/reviews/route.ts)
- [src/app/api/moderation/check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)

## Conclusion
Implementing robust monitoring and logging enhances reliability, observability, and compliance for the Smash or Pass application. By standardizing structured logs, capturing key metrics, integrating error tracking, and exposing health checks, teams can quickly detect and resolve issues while maintaining security and privacy standards.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Recommended Tooling Setup
- Sentry: Initialize client with environment-specific DSN; configure release version and environment tags.
- Prometheus: Export metrics via a compatible endpoint; scrape with Prometheus server.
- Log Aggregation: Ship logs to centralized system (e.g., Elasticsearch, CloudWatch); apply retention policies.
- Alerting: Define rules in Prometheus/Grafana or cloud-native alerting systems.

[No sources needed since this section provides general guidance]