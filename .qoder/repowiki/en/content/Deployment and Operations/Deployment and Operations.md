# Deployment and Operations

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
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
This document provides comprehensive deployment and operations guidance for the Smash or Pass application. It covers build configuration, environment setup, production deployment strategies, monitoring and logging, maintenance procedures, backup and disaster recovery, scaling considerations, performance monitoring, error tracking, alerting, security hardening, secrets management, rollback procedures, health checks, and operational runbooks. The content is derived from the repository’s configuration files, database schema, and API routes to ensure accuracy and practical applicability.

## Project Structure
The project is a Next.js application with server-side API routes, Drizzle ORM for database migrations, Firebase Admin integration, and Cloudflare R2 for object storage. Key directories include:
- src/app: Next.js app router pages and API routes
- src/lib: Shared libraries for authentication, storage, and utilities
- drizzle: Database migration scripts and metadata
- public: Static assets such as sounds

```mermaid
graph TB
subgraph "Next.js App"
A["src/app (Pages & API Routes)"]
end
subgraph "Database"
B["Drizzle Schema & Migrations"]
C["PostgreSQL (External)"]
end
subgraph "Storage"
D["Cloudflare R2"]
end
subgraph "Auth"
E["Firebase Admin SDK"]
end
A --> B
B --> C
A --> D
A --> E
```

**Diagram sources**
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Core Components
- Build and runtime: Next.js application configured via next.config.ts and package.json scripts.
- Database layer: Drizzle ORM with SQL migrations under drizzle/, managed by drizzle.config.ts.
- Authentication: Firebase Admin integration for server-side auth operations.
- Storage: Cloudflare R2 client for image and asset uploads.
- API routes: REST endpoints under src/app/api handling reviews, smash lists, users, uploads, moderation, and static assets.

Key responsibilities:
- API routes orchestrate business logic, validate inputs, interact with DB and storage, and return responses.
- Drizzle migrations ensure schema consistency across environments.
- Firebase Admin validates tokens and manages user sessions on the server.
- R2 handles large file uploads and serves static images efficiently.

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)

## Architecture Overview
The application follows a modern serverless-friendly architecture using Next.js API routes. Data flows between the frontend, API routes, PostgreSQL via Drizzle, and Cloudflare R2 for storage. Firebase Admin secures requests and manages user identity.

```mermaid
sequenceDiagram
participant Client as "Client"
participant NextJS as "Next.js API Route"
participant DB as "PostgreSQL (Drizzle)"
participant R2 as "Cloudflare R2"
participant FBA as "Firebase Admin"
Client->>NextJS : "POST /api/reviews/vote"
NextJS->>FBA : "Validate token / verify user"
FBA-->>NextJS : "User context"
NextJS->>DB : "Upsert vote record"
DB-->>NextJS : "Result"
NextJS-->>Client : "Vote success response"
Client->>NextJS : "POST /api/upload"
NextJS->>R2 : "Upload image"
R2-->>NextJS : "Object URL"
NextJS->>DB : "Persist metadata"
DB-->>NextJS : "Metadata saved"
NextJS-->>Client : "Upload result"
```

**Diagram sources**
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

## Detailed Component Analysis

### Build and Runtime Configuration
- Next.js configuration controls build behavior, rewrites, redirects, and environment variables exposure.
- Package scripts define development, build, and deployment commands.

Operational notes:
- Ensure NODE_ENV=production during builds.
- Pin dependency versions for reproducible builds.
- Use caching layers for node_modules and build artifacts.

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)

### Database Layer and Migrations
- Drizzle config defines connection settings and migration paths.
- Migration SQL files are versioned under drizzle/.
- Journal metadata tracks migration state.

Operational notes:
- Run migrations before deploying new code.
- Back up the database prior to migrations.
- Validate schema changes in staging first.

```mermaid
flowchart TD
Start(["Deploy Start"]) --> CheckMigrations["Check pending migrations"]
CheckMigrations --> HasPending{"Pending migrations?"}
HasPending --> |Yes| ApplyMigrations["Apply Drizzle migrations"]
HasPending --> |No| ProceedBuild["Proceed with build"]
ApplyMigrations --> VerifySchema["Verify schema integrity"]
VerifySchema --> ProceedBuild
ProceedBuild --> End(["Deployment Complete"])
```

**Diagram sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)

**Section sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)

### Authentication Integration
- Firebase Admin SDK is used for server-side token verification and user management.
- API routes should validate incoming tokens and enforce authorization.

Operational notes:
- Store Firebase service account credentials securely.
- Rotate keys periodically.
- Implement least-privilege access for service accounts.

**Section sources**
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)

### Object Storage Integration
- Cloudflare R2 client handles uploads and retrieval of images and assets.
- API routes manage upload workflows and metadata persistence.

Operational notes:
- Configure CORS and bucket policies appropriately.
- Use signed URLs for secure downloads.
- Monitor storage usage and set lifecycle rules.

**Section sources**
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)

### API Endpoints Overview
- Reviews voting endpoint processes votes and updates database records.
- Smash lists endpoints manage list creation and operations.
- Upload endpoint handles image uploads to R2 and persists metadata.
- Users endpoints manage profile data and user-specific actions.

Operational notes:
- Enforce input validation and rate limiting.
- Log request IDs for tracing.
- Return consistent error formats.

**Section sources**
- [src/app/api/reviews/vote/route.ts](file://src/app/api/reviews/vote/route.ts)
- [src/app/api/smash-lists/route.ts](file://src/app/api/smash-lists/route.ts)
- [src/app/api/upload/route.ts](file://src/app/api/upload/route.ts)
- [src/app/api/users/[uid]/route.ts](file://src/app/api/users/[uid]/route.ts)

## Dependency Analysis
The application depends on:
- Next.js runtime and framework features
- Drizzle ORM for database interactions
- Firebase Admin SDK for authentication
- Cloudflare R2 for object storage
- External services: PostgreSQL, Firebase Auth, Cloudflare R2

```mermaid
graph LR
App["Next.js App"] --> DB["PostgreSQL"]
App --> R2["Cloudflare R2"]
App --> FBA["Firebase Admin"]
DB --> Drizzle["Drizzle ORM"]
App --> NextConfig["next.config.ts"]
App --> Pkg["package.json"]
```

**Diagram sources**
- [next.config.ts](file://next.config.ts)
- [package.json](file://package.json)
- [src/db/index.ts](file://src/db/index.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

## Performance Considerations
- Enable compression and caching headers in Next.js configuration.
- Use CDN for static assets and consider edge caching for API responses where appropriate.
- Optimize database queries and indexes based on usage patterns.
- Monitor R2 bandwidth and implement lazy loading for images.
- Profile API endpoints for latency hotspots and add pagination where needed.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Database connection failures: Verify connection strings, network ACLs, and firewall rules.
- R2 upload errors: Check bucket permissions, CORS settings, and payload sizes.
- Firebase token validation failures: Ensure correct service account and token format.
- Migration conflicts: Roll back to previous migration state and inspect schema diffs.

Operational steps:
- Inspect logs for error traces and correlation IDs.
- Use health check endpoints to verify service status.
- Perform canary deployments to detect issues early.

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

## Conclusion
This guide outlines the essential deployment and operations practices for the Smash or Pass application. By following the outlined procedures for building, configuring, deploying, monitoring, and maintaining the system, teams can ensure reliable operation, scalability, and security in production environments.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Environment Variables and Secrets Management
- Required variables include database connection strings, Firebase service account credentials, and R2 access keys.
- Store secrets in a secure vault or platform-managed secret store.
- Avoid committing secrets to version control; use .env files locally only.

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

### Health Checks and Monitoring
- Implement health check endpoints that verify database connectivity, R2 availability, and Firebase token validation.
- Integrate with external monitoring systems for metrics collection and alerting.
- Set up dashboards for key KPIs: request latency, error rates, and resource utilization.

**Section sources**
- [src/db/index.ts](file://src/db/index.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

### Backup and Disaster Recovery
- Schedule regular backups of the PostgreSQL database.
- Version and store R2 snapshots for critical assets.
- Define recovery time objectives (RTO) and recovery point objectives (RPO).
- Test disaster recovery procedures periodically.

**Section sources**
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
- [src/lib/r2.ts](file://src/lib/r2.ts)

### Scaling Considerations
- Scale horizontally by running multiple instances behind a load balancer.
- Use connection pooling for database connections.
- Cache frequently accessed data at the edge or application level.
- Monitor autoscaling triggers and adjust thresholds based on traffic patterns.

[No sources needed since this section provides general guidance]

### Security Hardening
- Enforce HTTPS and HSTS.
- Implement strict CORS policies.
- Validate and sanitize all inputs.
- Rotate secrets regularly and audit access logs.

[No sources needed since this section provides general guidance]

### Rollback Procedures
- Maintain immutable artifacts and tag releases.
- Revert database migrations if necessary using Drizzle rollback commands.
- Switch traffic to previous stable version using blue-green or canary deployments.

**Section sources**
- [drizzle/config.ts](file://drizzle.config.ts)
- [package.json](file://package.json)