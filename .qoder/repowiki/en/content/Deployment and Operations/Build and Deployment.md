# Build and Deployment

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [tsconfig.json](file://tsconfig.json)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [public/sounds/placeholder.txt](file://public/sounds/placeholder.txt)
</cite>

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
10. Appendices

## Introduction
This document provides comprehensive build and deployment guidance for the Smash or Pass application, a Next.js-based web app. It covers the build process, environment configuration, production optimizations, asset handling, static generation, Docker containerization, CI/CD setup, and step-by-step deployment instructions for Vercel, AWS, and self-hosted environments. It also details environment variable management, secrets handling, and security considerations during deployment.

## Project Structure
The project follows a standard Next.js App Router structure with server routes under src/app/api, UI pages under src/app, shared components under src/components, and libraries under src/lib. Configuration files include package.json (scripts and dependencies), next.config.ts (Next.js build/runtime config), tsconfig.json (TypeScript settings), and drizzle.config.ts (database migrations). Static assets are placed under public, including sounds used by the app.

```mermaid
graph TB
A["package.json"] --> B["Next.js Build<br/>Scripts & Dependencies"]
C["next.config.ts"] --> D["Build Optimizations<br/>Asset Handling<br/>Runtime Config"]
E["tsconfig.json"] --> F["TypeScript Compilation"]
G["drizzle.config.ts"] --> H["Database Migrations"]
I["src/app/*"] --> J["App Router Pages & API Routes"]
K["src/lib/*"] --> L["Server/Client Libraries<br/>Auth, Storage, DB"]
M["public/*"] --> N["Static Assets<br/>Sounds, Images"]
```

**Diagram sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [tsconfig.json](file://tsconfig.json)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [public/sounds/placeholder.txt](file://public/sounds/placeholder.txt)

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [tsconfig.json](file://tsconfig.json)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [public/sounds/placeholder.txt](file://public/sounds/placeholder.txt)

## Core Components
- Build system: Next.js via npm scripts defined in package.json. Typical commands include development server, building for production, and type checking.
- Runtime configuration: next.config.ts controls build-time behavior such as output mode, image optimization, redirects, headers, and environment variables exposure to the client.
- TypeScript compilation: tsconfig.json defines compiler options and paths used across the app.
- Database migrations: drizzle.config.ts configures Drizzle ORM for schema migrations and seeding.
- Internationalization: i18n-config.ts and get-dictionary.ts manage locale dictionaries and runtime language selection.
- External integrations: Firebase Admin SDK for server-side auth operations, Cloudflare R2 for object storage, and custom auth utilities.

Key responsibilities:
- Build pipeline: compile TypeScript, bundle assets, generate static pages/routes, and optimize images.
- Environment configuration: define runtime env vars for database, storage, auth, and third-party services.
- Asset handling: configure static file serving from public and dynamic image processing via Next.js Image Optimization.

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [tsconfig.json](file://tsconfig.json)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)

## Architecture Overview
The application uses Next.js App Router with serverless/server functions for API endpoints. Client-side pages interact with server routes that perform authentication, database operations, and media uploads. Static assets are served from the public directory. The build process compiles TypeScript, bundles code, and generates optimized outputs suitable for deployment on Node.js runtimes or edge platforms.

```mermaid
graph TB
subgraph "Client"
UI["Next.js Pages<br/>(App Router)"]
Assets["Public Assets<br/>(images, sounds)"]
end
subgraph "Server"
API["API Routes<br/>(auth, reviews, lists, upload)"]
Libs["Libraries<br/>(auth, r2, firebaseAdmin)"]
DB["Database<br/>(Drizzle Schema)"]
end
UI --> API
UI --> Assets
API --> Libs
Libs --> DB
Libs --> |"Object Storage"| R2["Cloudflare R2"]
```

**Diagram sources**
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Detailed Component Analysis

### Build Process and Optimizations
- Development: Start the dev server to enable hot reloading, incremental compilation, and debugging.
- Production build: Compile TypeScript, bundle modules, optimize images, and generate static assets/pages where applicable.
- Output mode: Configure whether to produce a standalone Node.js bundle or static export based on platform capabilities.
- Image optimization: Enable automatic image resizing, format conversion, and caching through Next.js Image Optimization.
- Environment variables: Define runtime variables for server-only features; avoid exposing sensitive values to the client.

Recommended steps:
- Ensure all required environment variables are set before building.
- Run type checks to catch errors early.
- Validate build output size and identify large dependencies.

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [tsconfig.json](file://tsconfig.json)

### Environment Configuration and Secrets Management
- Use environment variables for database connections, storage credentials, and service keys.
- Keep secrets out of version control; use platform-specific secret managers (Vercel Env, AWS Secrets Manager, etc.).
- Restrict client-accessible variables using Next.js NEXT_PUBLIC_ prefix only when necessary.
- Validate required variables at startup and fail fast if missing.

Security considerations:
- Rotate secrets regularly and limit access scopes.
- Avoid logging sensitive data.
- Use HTTPS and secure cookies for authentication tokens.

**Section sources**
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)

### Asset Handling and Static File Generation
- Static assets: Place files under public to be served directly at build time.
- Dynamic assets: Use API routes to serve or proxy content (e.g., images, sounds).
- Image optimization: Leverage Next.js Image component to automatically optimize images for different devices and formats.
- Preloading critical assets: Configure preload links for fonts, icons, and hero images.

Best practices:
- Compress images and use modern formats (WebP/AVIF).
- Cache static assets with appropriate headers.
- Separate large audio/video assets into CDN-backed storage.

**Section sources**
- [public/sounds/placeholder.txt](file://public/sounds/placeholder.txt)
- [src/app/api/static/images/[filename]/route.ts](file://src/app/api/static/images/[filename]/route.ts)
- [src/app/api/static/smash/[list]/[file]/route.ts](file://src/app/api/static/smash/[list]/[file]/route.ts)
- [next.config.ts](file://next.config.ts)

### Internationalization (i18n) Build Integration
- Locale dictionaries: Load JSON dictionaries at build or runtime depending on strategy.
- Route-based localization: Use nested routes per language to pre-render localized pages.
- Dictionary fetching: Centralize dictionary loading logic to reduce duplication.

Deployment tips:
- Pre-build dictionaries for each supported language.
- Cache dictionaries at the CDN level.

**Section sources**
- [src/i18n-config.ts](file://src/i18n-config.ts)
- [src/get-dictionary.ts](file://src/get-dictionary.ts)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)

### Database Migrations and Seeding
- Drizzle ORM: Define schema and migrations; apply them during deployment or via a dedicated migration script.
- Migration strategy: Run migrations before starting the app to ensure schema consistency.
- Seeding: Populate initial data in staging/production as needed.

Operational notes:
- Pin database versions and migrate atomically.
- Back up databases before major migrations.

**Section sources**
- [drizzle.config.ts](file://drizzle.config.ts)

### Authentication and Storage Integrations
- Firebase Admin: Server-side token verification and user management.
- Cloudflare R2: Object storage for images and media; configure bucket URLs and credentials.
- Custom auth utilities: Handle session creation, token rotation, and permission checks.

Security checklist:
- Validate tokens on every request.
- Enforce least privilege for storage buckets.
- Rate-limit upload endpoints.

**Section sources**
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)

## Dependency Analysis
The build depends on Next.js, TypeScript, and various libraries for authentication, storage, and database operations. Understanding these dependencies helps plan upgrades and troubleshoot issues.

```mermaid
graph LR
Pkg["package.json"] --> NX["Next.js"]
Pkg --> TS["TypeScript"]
NX --> React["React"]
NX --> Webpack["Webpack/Bundler"]
Pkg --> Drizzle["Drizzle ORM"]
Pkg --> Firebase["Firebase Admin"]
Pkg --> R2["Cloudflare R2 SDK"]
NX --> Opt["Image Optimization"]
```

**Diagram sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)

## Performance Considerations
- Code splitting: Ensure routes are split to minimize initial payload.
- Image optimization: Use Next.js Image component and configure remote patterns for external images.
- Caching: Set cache-control headers for static assets and API responses where appropriate.
- Bundle analysis: Regularly analyze bundle size to remove unused dependencies.
- Edge deployment: Consider deploying API routes to edge runtimes for lower latency.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing environment variables: Validate required variables at startup and provide clear error messages.
- Build failures due to TypeScript errors: Run type checks locally before pushing changes.
- Image optimization errors: Verify allowed domains and image sizes; check network policies.
- Database migration conflicts: Roll back migrations safely and reapply with consistent schema versions.
- Storage access denied: Check bucket permissions and IAM roles for service accounts.

Debugging tips:
- Enable verbose logs in development.
- Use platform-specific debug modes (Vercel logs, AWS CloudWatch).
- Isolate failing routes and test with minimal payloads.

**Section sources**
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/imageUpload.ts](file://src/lib/imageUpload.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Conclusion
By following the build and deployment guidelines outlined here, you can reliably develop, optimize, and deploy the Smash or Pass application across multiple environments. Proper environment configuration, asset handling, and security practices will ensure a robust production experience. Adopt CI/CD pipelines and automated testing to maintain quality and speed up releases.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Step-by-Step Deployment Instructions

#### Vercel Deployment
- Connect your repository to Vercel.
- Configure environment variables in Vercel dashboard.
- Select Next.js framework preset; Vercel auto-detects build settings.
- Deploy preview branches for staging; promote to production after review.
- Use Vercel’s built-in image optimization and CDN.

[No sources needed since this section provides general guidance]

#### AWS Deployment (ECS/Fargate or Lambda + API Gateway)
- Build the app locally or in CI/CD.
- Containerize with Docker (see below) or create a serverless bundle.
- Push artifacts to ECR or S3.
- Deploy to ECS/Fargate or Lambda; configure environment variables and secrets via AWS Secrets Manager.
- Set up CloudFront for CDN and caching.

[No sources needed since this section provides general guidance]

#### Self-Hosted (Docker + Node.js)
- Build the app inside a Docker image.
- Run migrations before starting the server.
- Expose port 3000 (or configured port) behind a reverse proxy (Nginx/Traefik).
- Manage secrets via environment files or orchestration tools (Kubernetes Secrets).

[No sources needed since this section provides general guidance]

### Docker Containerization
- Create a multi-stage Dockerfile:
  - Stage 1: Install dependencies and build the Next.js app.
  - Stage 2: Run the production server with minimal base image.
- Copy .env.production into the runtime image securely.
- Use health checks and resource limits in orchestration.

[No sources needed since this section provides general guidance]

### CI/CD Setup
- Stages:
  - Lint and type-check.
  - Unit tests.
  - Build and analyze bundle size.
  - Deploy to staging.
  - Promote to production after approval.
- Secrets: Store secrets in CI/CD vaults; never hardcode.
- Artifacts: Publish Docker images or Next.js builds to registries.

[No sources needed since this section provides general guidance]

### Environment Variables and Security Checklist
- Required variables:
  - Database connection strings and credentials.
  - Firebase Admin SDK configuration.
  - Cloudflare R2 bucket credentials and region.
  - Auth secrets and JWT signing keys.
- Security:
  - Rotate secrets regularly.
  - Limit scope of service account permissions.
  - Enable HTTPS everywhere.
  - Audit logs for sensitive operations.

[No sources needed since this section provides general guidance]