# Migration Management

<cite>
**Referenced Files in This Document**
- [drizzle.config.ts](file://drizzle.config.ts)
- [package.json](file://package.json)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
- [drizzle/meta/0000_snapshot.json](file://drizzle/meta/0000_snapshot.json)
- [drizzle/meta/0001_snapshot.json](file://drizzle/meta/0001_snapshot.json)
- [drizzle/meta/0002_snapshot.json](file://drizzle/meta/0002_snapshot.json)
- [drizzle/meta/0003_snapshot.json](file://drizzle/meta/0003_snapshot.json)
- [drizzle/meta/0004_snapshot.json](file://drizzle/meta/0004_snapshot.json)
- [drizzle/meta/0005_snapshot.json](file://drizzle/meta/0005_snapshot.json)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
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
This document explains how the Smash or Pass application manages database migrations using Drizzle ORM. It covers migration file structure, naming conventions, version control strategies, creation and rollback procedures, deployment workflows, environment-specific configurations, testing approaches, safety measures, backup and disaster recovery, and best practices for maintaining backward compatibility across development, staging, and production environments.

## Project Structure
The migration system is centered around the drizzle directory, which contains:
- SQL migration files (one per change)
- A metadata folder with snapshots and a journal tracking applied migrations
- Configuration for Drizzle CLI and runtime behavior

```mermaid
graph TB
subgraph "Drizzle Migrations"
A["drizzle/"] --> B["*.sql (migrations)"]
A --> C["meta/"]
C --> D["_journal.json"]
C --> E["*_snapshot.json"]
end
subgraph "App Code"
F["src/db/index.ts"]
G["src/db/schema.ts"]
end
H["drizzle.config.ts"] --> A
I["package.json"] --> H
```

**Diagram sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [package.json](file://package.json)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
- [drizzle/meta/0000_snapshot.json](file://drizzle/meta/0000_snapshot.json)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

**Section sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [package.json](file://package.json)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
- [drizzle/meta/0000_snapshot.json](file://drizzle/meta/0000_snapshot.json)
- [drizzle/meta/0001_snapshot.json](file://drizzle/meta/0001_snapshot.json)
- [drizzle/meta/0002_snapshot.json](file://drizzle/meta/0002_snapshot.json)
- [drizzle/meta/0003_snapshot.json](file://drizzle/meta/0004_snapshot.json)
- [drizzle/meta/0004_snapshot.json](file://drizzle/meta/0004_snapshot.json)
- [drizzle/meta/0005_snapshot.json](file://drizzle/meta/0005_snapshot.json)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

## Core Components
- Drizzle configuration file defines the database connection, migration directory, and output schema path.
- Migration files are plain SQL scripts executed in order.
- The metadata folder tracks applied migrations and stores snapshots used to generate diffs.
- Application code references the database client and schema definitions.

Key responsibilities:
- drizzle.config.ts: Centralizes DB credentials, dialect, and paths for migrations and generated schema.
- package.json: Provides npm scripts that wrap Drizzle CLI commands for generating and running migrations.
- drizzle/*.sql: Immutable, ordered migration scripts describing schema changes.
- drizzle/meta/*: Journal and snapshots ensuring safe, repeatable migrations.
- src/db/index.ts: Database client initialization and connection management.
- src/db/schema.ts: TypeScript schema used by Drizzle to generate migrations and validate types.

**Section sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [package.json](file://package.json)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)

## Architecture Overview
The migration architecture follows a standard Drizzle workflow:
- Developers modify the TypeScript schema.
- Drizzle CLI generates SQL migration files and updates snapshots/journal.
- CI/CD or local runs apply migrations against target databases.
- Runtime code uses the generated schema and DB client.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant Schema as "schema.ts"
participant CLI as "Drizzle CLI"
participant FS as "File System"
participant DB as "Database"
participant App as "Application"
Dev->>Schema : "Edit schema"
Dev->>CLI : "Generate migrations"
CLI->>FS : "Write *.sql + update snapshots"
Dev->>CLI : "Run migrations"
CLI->>DB : "Apply pending migrations"
DB-->>CLI : "Status and results"
App->>DB : "Use DB client"
```

**Diagram sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [package.json](file://package.json)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

## Detailed Component Analysis

### Migration File Structure and Naming Conventions
- Each migration is a standalone SQL file named with a numeric prefix followed by a descriptive slug (e.g., 0000_round_shaman.sql).
- Numeric prefixes enforce strict ordering; Drizzle applies them in ascending order.
- Filenames must remain immutable after committing to avoid breaking replayability.

Best practices:
- Use clear, human-readable slugs describing the change.
- Keep each migration focused on a single logical change.
- Avoid conditional logic; prefer explicit statements.

**Section sources**
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

### Version Control Strategy
- Commit all migration SQL files and updated snapshots to version control.
- Never edit an already-applied migration; create a new one instead.
- Tag releases when deploying to production to enable precise rollbacks.
- Maintain separate branches for feature work and merge via PRs with review checks.

Recommended workflow:
- Feature branch -> Generate migration -> Review -> Merge -> Deploy.
- Hotfixes should follow the same pattern with expedited reviews.

**Section sources**
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
- [drizzle/meta/0000_snapshot.json](file://drizzle/meta/0000_snapshot.json)
- [drizzle/meta/0001_snapshot.json](file://drizzle/meta/0001_snapshot.json)
- [drizzle/meta/0002_snapshot.json](file://drizzle/meta/0002_snapshot.json)
- [drizzle/meta/0003_snapshot.json](file://drizzle/meta/0003_snapshot.json)
- [drizzle/meta/0004_snapshot.json](file://drizzle/meta/0004_snapshot.json)
- [drizzle/meta/0005_snapshot.json](file://drizzle/meta/0005_snapshot.json)

### Migration Creation Process
Steps:
1. Update src/db/schema.ts to reflect desired state.
2. Run the Drizzle CLI command defined in package.json to generate SQL migrations.
3. Review generated SQL files for correctness and idempotency where applicable.
4. Commit both SQL migrations and updated snapshots.

Notes:
- Ensure environment variables for DB connections are set locally before generating or running migrations.
- Validate schema changes against tests before committing.

**Section sources**
- [src/db/schema.ts](file://src/db/schema.ts)
- [package.json](file://package.json)
- [drizzle.config.ts](file://drizzle.config.ts)

### Rollback Procedures
- Drizzle does not auto-generate reverse migrations; you must write explicit rollback SQL if needed.
- For destructive changes, create a compensating migration that undoes the effect.
- In emergencies, restore from backups and reapply necessary migrations.

Guidelines:
- Prefer additive changes (new columns, tables) over destructive ones.
- When dropping columns or tables, ensure dependent queries are updated first.
- Document rollback steps in PR descriptions.

**Section sources**
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [drizzle/0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [drizzle/0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [drizzle/0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [drizzle/0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

### Deployment Workflows
- Pre-deploy: Run migrations in CI against a staging database mirroring production.
- Post-deploy: Apply migrations to production during zero-downtime deployments.
- Guardrails: Lock dependencies, pin Drizzle versions, and use environment-specific configs.

Deployment checklist:
- Verify migration status on target DB.
- Confirm no long-running transactions block schema changes.
- Monitor error logs post-migration.

**Section sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [package.json](file://package.json)
- [src/db/index.ts](file://src/db/index.ts)

### Environment-Specific Configurations
- Use different DB connection strings per environment (dev, staging, prod).
- Store secrets securely (environment variables, secret managers).
- Ensure consistent dialect settings across environments.

Recommendations:
- Separate .env files per environment and never commit secrets.
- Validate connectivity at startup and fail fast on misconfiguration.

**Section sources**
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/db/index.ts](file://src/db/index.ts)

### Testing Approaches for Migrations
- Unit tests: Validate schema types and query builders against a test DB.
- Integration tests: Spin up ephemeral DB instances and run migrations to verify success.
- Dry-run: Use Drizzle CLI features to preview changes without applying.

Test strategy:
- Create a dedicated test database per CI job.
- Reset schema between tests by re-applying migrations.
- Assert expected table/column existence and constraints.

**Section sources**
- [package.json](file://package.json)
- [drizzle.config.ts](file://drizzle.config.ts)

### Safety Measures, Backups, and Disaster Recovery
Safety:
- Always back up before running destructive migrations.
- Use transactions where supported to group related changes.
- Test migrations thoroughly in staging before production.

Backup strategy:
- Automated snapshots before major schema changes.
- Retain multiple generations of backups for recovery windows.

Disaster recovery:
- Restore latest known-good backup.
- Reapply only necessary migrations to reach desired state.
- Validate data integrity post-recovery.

**Section sources**
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

### Common Migration Scenarios
- Adding tables: Create new tables with appropriate constraints and indexes.
- Modifying columns: Add nullable columns first, backfill data, then enforce constraints.
- Data transformations: Perform incremental updates with batched operations to avoid locks.

Examples (conceptual):
- New table: Define primary keys, foreign keys, and default values.
- Column addition: Introduce optional fields to maintain backward compatibility.
- Data migration: Use UPDATE statements with conditions to transform existing rows safely.

[No sources needed since this section provides conceptual examples]

### Best Practices for Backward Compatibility and Breaking Changes
- Additive-only changes in early phases; deprecate gradually.
- Support both old and new schemas temporarily during rollout.
- Coordinate API changes with schema changes to prevent downtime.
- Use feature flags to toggle new behaviors behind toggles.

Release cadence:
- Staging validation -> Canary release -> Full rollout.
- Monitor metrics and errors closely during transitions.

[No sources needed since this section provides general guidance]

## Dependency Analysis
Migrations depend on:
- Drizzle CLI configured via drizzle.config.ts
- Database credentials and dialect settings
- Generated schema and snapshots for diffing and verification

```mermaid
graph LR
P["package.json"] --> C["drizzle.config.ts"]
C --> D["drizzle/*.sql"]
C --> M["drizzle/meta/*"]
S["src/db/schema.ts"] --> D
R["src/db/index.ts"] --> DB["Database"]
D --> DB
M --> DB
```

**Diagram sources**
- [package.json](file://package.json)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [drizzle/0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

**Section sources**
- [package.json](file://package.json)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [src/db/index.ts](file://src/db/index.ts)

## Performance Considerations
- Batch large data transformations to minimize lock contention.
- Avoid heavy DDL during peak traffic; schedule maintenance windows.
- Use appropriate indexes to support new queries introduced by schema changes.
- Monitor slow queries and adjust indexes accordingly.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Migration fails due to constraint violations: Inspect affected rows and fix data before reapplying.
- Connection errors: Verify DB credentials and network access.
- Snapshot mismatch: Regenerate snapshots and ensure they match current schema.
- Long-running migrations: Break into smaller migrations and add progress logging.

Debugging steps:
- Check _journal.json for applied vs pending migrations.
- Compare snapshots to identify drift.
- Run migrations locally against a copy of production data.

**Section sources**
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)
- [drizzle/meta/0000_snapshot.json](file://drizzle/meta/0000_snapshot.json)
- [drizzle/meta/0001_snapshot.json](file://drizzle/meta/0001_snapshot.json)
- [drizzle/meta/0002_snapshot.json](file://drizzle/meta/0002_snapshot.json)
- [drizzle/meta/0003_snapshot.json](file://drizzle/meta/0003_snapshot.json)
- [drizzle/meta/0004_snapshot.json](file://drizzle/meta/0004_snapshot.json)
- [drizzle/meta/0005_snapshot.json](file://drizzle/meta/0005_snapshot.json)

## Conclusion
Adopting a disciplined approach to Drizzle migrations ensures reliable schema evolution across environments. By following the outlined processes for creation, versioning, deployment, and rollback—along with robust safety and testing practices—the Smash or Pass application can maintain data integrity and minimize downtime during changes.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Appendix A: Migration Commands Reference
- Generate migrations: Use the script defined in package.json to create SQL files from schema changes.
- Apply migrations: Execute the run command against target databases.
- Status check: Inspect _journal.json to see applied and pending migrations.

**Section sources**
- [package.json](file://package.json)
- [drizzle/meta/_journal.json](file://drizzle/meta/_journal.json)

### Appendix B: Example Migration Scenarios
- Add a new table: Define structure and constraints in a new SQL file.
- Modify a column: Add a new nullable column, backfill data, then enforce NOT NULL.
- Transform data: Use UPDATE statements with careful batching and validation.

[No sources needed since this section provides conceptual examples]