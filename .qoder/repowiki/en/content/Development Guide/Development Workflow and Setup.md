# Development Workflow and Setup

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [README.md](file://README.md)
- [.gitignore](file://.gitignore)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive development tunnel setup section covering Cloudflare tunnel management
- Updated local environment setup to include CLOUDFLARE_TUNNEL_HOSTNAME configuration
- Enhanced development server documentation with tunnel options (dev:tunnel script)
- Added LAN access configuration for convenient testing across Wi-Fi networks
- Updated troubleshooting guide with tunnel-related issues and solutions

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
This document provides a comprehensive development workflow for contributing to the Smash or Pass project. It covers local environment setup, dependency installation, environment variables, Next.js development server usage, hot reloading, debugging techniques, Git workflows, database migrations with Drizzle, and collaboration best practices. The goal is to help contributors set up efficiently, work confidently, and maintain code quality across the team.

## Project Structure
The project follows a modern Next.js App Router structure with TypeScript, Drizzle ORM for database schema and migrations, and modular client/server components. Key areas include:
- src/app: Route segments and layouts for internationalized pages and API routes
- src/components: Reusable UI components
- src/context: React contexts for state management
- src/db: Database configuration, schema definitions, and repositories
- drizzle: SQL migration files and metadata
- Configuration files at the root for Next.js, Drizzle, ESLint, PostCSS, and package management

```mermaid
graph TB
A["Root"] --> B["src/app (Routes & Layouts)"]
A --> C["src/components (UI)"]
A --> D["src/context (State)"]
A --> E["src/db (Schema & Repositories)"]
A --> F["drizzle (Migrations)"]
A --> G["Config Files<br/>package.json, next.config.ts,<br/>drizzle.config.ts, eslint.config.mjs,<br/>postcss.config.mjs, tsconfig.json"]
B --> H["API Routes under src/app/api/*"]
B --> I["Internationalized Pages under src/app/[lang]/*"]
```

**Diagram sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

**Section sources**
- [README.md](file://README.md)
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Core Components
- Next.js App Router: Provides file-based routing, layouts, and API endpoints. Internationalization is handled via dynamic route segments.
- Drizzle ORM: Manages database schema and migrations through SQL files and a configuration file.
- Environment Variables: Required for runtime configuration such as database connections and third-party services.
- Package Scripts: Defined in package.json for development, building, linting, and database tasks.

Key responsibilities:
- Routing and layout composition are centralized in src/app
- Database access is abstracted through src/db with schema definitions and repositories
- Migrations are versioned under drizzle and orchestrated by drizzle.config.ts

**Section sources**
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [package.json](file://package.json)

## Architecture Overview
At a high level, the application serves both frontend pages and backend API routes within the same Next.js app. Client-side components interact with API endpoints that perform business logic and database operations using Drizzle. Migrations ensure schema consistency across environments.

```mermaid
graph TB
subgraph "Frontend"
UI["Next.js Pages & Components"]
Context["React Contexts"]
end
subgraph "Backend"
API["API Routes (App Router)"]
DBAccess["Database Access (Drizzle)"]
end
subgraph "Data Layer"
Schema["Schema Definitions"]
Migrations["SQL Migrations"]
end
UI --> API
Context --> UI
API --> DBAccess
DBAccess --> Schema
Schema --> Migrations
```

**Diagram sources**
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/[lang]/layout.tsx](file://src/app/[lang]/layout.tsx)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Detailed Component Analysis

### Local Environment Setup
- Node.js requirements: Ensure you have a compatible Node.js version as specified by the project's package manager configuration.
- Dependency installation: Use the package manager defined in package.json to install dependencies.
- Environment variables: Create a .env file at the repository root with required keys for database and external services. Refer to .gitignore to avoid committing sensitive data.

Recommended steps:
- Install dependencies using the project's package manager script
- Copy example environment variables into .env and fill in values
- Verify the development server starts without errors

**Section sources**
- [package.json](file://package.json)
- [.gitignore](file://.gitignore)

### Development Server and Tunnel Options
The project provides multiple development server options to support different testing scenarios:

**Standard Development Server:**
- Run `npm run dev` to start the Next.js development server with automatic database setup and migrations
- Hot reloading is enabled by default; changes to components and routes reflect immediately
- Default port: 3000

**Development Tunnel Server:**
- Run `npm run dev:tunnel` to start the enhanced development server with Cloudflare tunnel support
- Supports stable public hostnames via CLOUDFLARE_TUNNEL_HOSTNAME environment variable
- Includes quick tunnels with LAN redirect servers on port 4000 for convenient testing across Wi-Fi networks
- Provides automatic redirects for seamless LAN access

**Tunnel Configuration:**
- Set `CLOUDFLARE_TUNNEL_HOSTNAME` for stable public URLs during development
- Configure LAN access for team members to test from different devices on the same network
- Use port 3005 for named tunnels and port 4000 for quick tunnel redirects

**Section sources**
- [package.json:5-22](file://package.json#L5-L22)

### Debugging Techniques
- Frontend debugging: Use browser DevTools for network requests, console logs, and component inspection.
- Backend debugging: Add structured logs in API routes and inspect them in the terminal.
- Performance profiling: Utilize browser performance tab and Next.js profiling features.

Best practices:
- Centralize error handling in API routes
- Use consistent log formats for easier correlation

**Section sources**
- [next.config.ts](file://next.config.ts)
- [package.json](file://package.json)

### Git Workflow
Branching strategy:
- Main branch: Stable release line
- Feature branches: Prefix with feature/ or fix/
- Release branches: Prefix with release/

Commit message conventions:
- Use conventional commits (e.g., feat:, fix:, docs:)
- Keep messages concise and descriptive

Pull request process:
- Open PRs against main or designated target branches
- Request reviews from relevant maintainers
- Ensure CI checks pass before merging

Collaboration tips:
- Discuss significant changes in issues first
- Keep PRs small and focused

**Section sources**
- [.gitignore](file://.gitignore)

### Database Migrations and Drizzle Studio
- Migration files are stored under drizzle and managed via drizzle.config.ts.
- Run migrations to apply schema changes to your local database.
- Use Drizzle Studio to visualize and interact with the schema locally.

Steps:
- Configure database connection in environment variables
- Apply pending migrations
- Launch Drizzle Studio for schema exploration

Notes:
- Always review generated SQL before applying migrations in production
- Keep migration files ordered and descriptive

**Section sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

### Code Review and Collaboration Best Practices
- Provide clear descriptions in PRs linking to related issues
- Request reviews from domain experts when applicable
- Address feedback promptly and keep discussions constructive
- Maintain consistent coding standards enforced by ESLint and TypeScript

Review checklist:
- Functionality meets requirements
- No regressions introduced
- Tests updated where applicable
- Documentation updated if necessary

**Section sources**
- [package.json](file://package.json)

## Dependency Analysis
The project relies on Next.js for routing and rendering, Drizzle for database interactions, and standard tooling for linting and styling. Understanding these dependencies helps troubleshoot build issues and upgrade paths.

```mermaid
graph TB
Pkg["package.json"] --> Next["Next.js Runtime"]
Pkg --> Drizzle["Drizzle ORM"]
Pkg --> Lint["ESLint"]
Pkg --> Style["PostCSS"]
Next --> AppRouter["App Router"]
Drizzle --> Schema["Schema Definitions"]
Drizzle --> Migrations["SQL Migrations"]
```

**Diagram sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

**Section sources**
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [drizzle.config.ts](file://drizzle.config.ts)

## Performance Considerations
- Enable incremental static regeneration where appropriate for pages that do not require real-time data.
- Optimize images and assets to reduce payload size.
- Profile API routes to identify bottlenecks and optimize database queries.
- Use caching strategies for frequently accessed data.

Recommendations:
- Monitor bundle size and split code dynamically
- Implement pagination and lazy loading for large datasets

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing environment variables: Ensure all required keys are present in .env and correctly referenced
- Migration failures: Validate SQL syntax and check database connectivity
- Build errors: Clear caches and reinstall dependencies
- Hot reload not working: Restart the dev server and verify file watchers
- Tunnel connection issues: Verify CLOUDFLARE_TUNNEL_HOSTNAME is properly configured and accessible
- LAN access problems: Check firewall settings and ensure port 4000 is open for quick tunnels

Debugging steps:
- Inspect terminal logs for stack traces
- Use browser DevTools Network tab to trace API calls
- Temporarily disable non-essential features to isolate issues
- Test tunnel connectivity using curl or browser access to the configured hostname

**Section sources**
- [.gitignore](file://.gitignore)
- [package.json](file://package.json)

## Conclusion
This guide outlines the essential steps and best practices for contributing to the Smash or Pass project. By following the setup instructions, adhering to Git workflows, leveraging Drizzle for database management, and utilizing the enhanced development tunnel capabilities, contributors can develop efficiently and collaborate effectively. Continuous improvement through code reviews and performance profiling ensures a robust and maintainable codebase.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Environment Variables Reference
Create a .env file with the following keys (values should be provided by your environment):
- DATABASE_URL: Connection string for your database
- FIREBASE_CONFIG_*: Firebase service account or configuration keys
- R2_*: Cloudflare R2 storage credentials
- CLOUDFLARE_TUNNEL_HOSTNAME: Stable public hostname for development tunnel access
- Other service-specific keys as required by API routes

Ensure sensitive values are never committed to version control.

**Section sources**
- [.gitignore](file://.gitignore)
- [package.json](file://package.json)

### Running Migrations
- Apply migrations using the scripts defined in package.json
- Verify schema changes in Drizzle Studio
- Rollback only by creating new forward-compatible migrations

**Section sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

### Development Tunnel Commands
- Standard development: `npm run dev`
- Development with tunnel: `npm run dev:tunnel`
- Database setup: `npm run db:setup`
- Database studio: `npm run db:studio`

**Section sources**
- [package.json:5-22](file://package.json#L5-L22)