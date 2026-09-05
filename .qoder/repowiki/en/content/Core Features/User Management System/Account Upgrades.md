# Account Upgrades

<cite>
**Referenced Files in This Document**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [schema.ts](file://src/db/schema.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [auth.ts](file://src/lib/auth.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)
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
This document explains the Account Upgrades system, focusing on feature gating, permission management, and user tier differentiation. It describes how upgrades affect capabilities, access control, and feature availability, and provides guidance for upgrade checks, permission validation, integration with user profiles, database schema changes, migration strategies, verification, rollback procedures, and testing across tiers.

## Project Structure
The Account Upgrades functionality is implemented through a combination of:
- A dedicated upgrade logic module that defines tiers, permissions, and feature flags
- Database schema definitions and migrations for storing account tier and related metadata
- Repository layer to read/write user profile data including tier information
- Authentication utilities to resolve current user context
- UI components that gate features based on the authenticated user’s tier

```mermaid
graph TB
subgraph "Frontend"
TopNav["TopNav.tsx"]
DashboardLayout["DashboardLayout.tsx"]
AuthContext["AuthContext.tsx"]
end
subgraph "Libraries"
AccountUpgrades["accountUpgrades.ts"]
AuthUtils["auth.ts"]
end
subgraph "Data Layer"
UsersRepo["users.ts (repository)"]
Schema["schema.ts"]
Migrations["Drizzle migrations"]
end
TopNav --> AccountUpgrades
DashboardLayout --> AccountUpgrades
AuthContext --> AuthUtils
AccountUpgrades --> UsersRepo
UsersRepo --> Schema
Schema --> Migrations
```

**Diagram sources**
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [auth.ts](file://src/lib/auth.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

**Section sources**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [schema.ts](file://src/db/schema.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [auth.ts](file://src/lib/auth.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

## Core Components
- Upgrade logic module: Defines tiers, permissions, and feature gates; exposes functions to check eligibility and compute effective capabilities.
- User repository: Reads and updates user profile fields relevant to upgrades (e.g., tier, subscription status, expiration).
- Authentication utilities: Resolve the current user identity and attach claims or metadata used by upgrade checks.
- UI components: Gate features and UI elements based on the user’s computed tier and permissions.

Key responsibilities:
- Centralize upgrade rules to avoid scattered conditionals
- Provide deterministic, testable checks for feature availability
- Keep UI consistent with server-side authorization decisions
- Maintain clear separation between business rules and persistence

**Section sources**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [auth.ts](file://src/lib/auth.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)

## Architecture Overview
The Account Upgrades system follows a layered approach:
- Presentation layer (UI) queries upgrade state via the upgrade logic module
- Upgrade logic resolves the current user context and reads profile data from the repository
- The repository interacts with the database schema and migrations manage schema evolution
- Authorization decisions are enforced consistently across client and server surfaces

```mermaid
sequenceDiagram
participant UI as "UI Component"
participant Upgrades as "accountUpgrades.ts"
participant Auth as "auth.ts"
participant Repo as "users.ts"
participant DB as "Database"
UI->>Upgrades : "checkFeature(feature)"
Upgrades->>Auth : "resolveCurrentUser()"
Auth-->>Upgrades : "user context"
Upgrades->>Repo : "getProfile(userId)"
Repo->>DB : "query users table"
DB-->>Repo : "profile record"
Repo-->>Upgrades : "profile with tier"
Upgrades-->>UI : "allowed? true/false"
```

**Diagram sources**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [auth.ts](file://src/lib/auth.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)

**Section sources**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [auth.ts](file://src/lib/auth.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)

## Detailed Component Analysis

### Upgrade Logic Module
Responsibilities:
- Define tiers and their associated permissions
- Implement feature gating functions that evaluate user capabilities
- Expose helpers to compute effective permissions from profile data
- Encapsulate upgrade-related constants and rules

Implementation patterns:
- Centralized configuration for tiers and feature sets
- Pure functions for deterministic checks
- Clear error handling for missing or invalid user contexts

Upgrade checks example flow:
```mermaid
flowchart TD
Start(["Function Entry"]) --> GetCtx["Resolve current user context"]
GetCtx --> HasUser{"User present?"}
HasUser --> |No| Deny["Return false / deny access"]
HasUser --> |Yes| LoadProfile["Load user profile from repository"]
LoadProfile --> ProfileOK{"Profile loaded?"}
ProfileOK --> |No| Deny
ProfileOK --> |Yes| ComputeTier["Compute effective tier"]
ComputeTier --> CheckFeature["Evaluate feature against tier"]
CheckFeature --> Result{"Allowed?"}
Result --> |Yes| Allow["Return true / allow"]
Result --> |No| Deny
```

**Diagram sources**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [auth.ts](file://src/lib/auth.ts)

**Section sources**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)

### User Repository
Responsibilities:
- Read and update user profile records, including tier and subscription fields
- Normalize profile data for use by upgrade logic
- Handle errors and edge cases such as missing profiles

Integration points:
- Called by upgrade logic to fetch profile data
- Used by authentication utilities to enrich user context

**Section sources**
- [users.ts](file://src/db/repositories/users.ts)

### Authentication Utilities
Responsibilities:
- Resolve the current user identity and any relevant claims
- Provide a stable interface for upgrade checks to obtain user context

Integration points:
- Consumed by upgrade logic to ensure checks run against the correct user
- Used by UI components to render context-aware content

**Section sources**
- [auth.ts](file://src/lib/auth.ts)
- [AuthContext.tsx](file://src/context/AuthContext.tsx)

### UI Components
Responsibilities:
- Gate features and UI elements based on upgrade checks
- Display appropriate messaging when features are unavailable
- Ensure consistent behavior across navigation and dashboard layouts

Examples:
- Navigation items hidden or disabled for non-upgraded users
- Feature-specific panels shown only when allowed by tier

**Section sources**
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)

## Dependency Analysis
The upgrade system has clear dependencies:
- UI components depend on the upgrade logic module
- Upgrade logic depends on authentication utilities and user repository
- Repository depends on the database schema and migrations

```mermaid
graph LR
UI["UI Components"] --> Upgrades["accountUpgrades.ts"]
Upgrades --> Auth["auth.ts"]
Upgrades --> Repo["users.ts"]
Repo --> Schema["schema.ts"]
Schema --> Migrations["Drizzle migrations"]
```

**Diagram sources**
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [DashboardLayout.tsx](file://src/components/layout/DashboardLayout.tsx)
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [auth.ts](file://src/lib/auth.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

**Section sources**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [auth.ts](file://src/lib/auth.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [schema.ts](file://src/db/schema.ts)
- [0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

## Performance Considerations
- Cache user profile data where appropriate to reduce repeated database calls during frequent upgrade checks
- Avoid heavy computations in hot paths; precompute effective tier when possible
- Use efficient queries in the repository layer to minimize latency
- Defer non-critical UI updates until after upgrade checks complete

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing user context: Ensure authentication utilities return a valid user before calling upgrade checks
- Inconsistent profile data: Validate that the repository normalizes profile fields expected by upgrade logic
- Migration mismatches: Confirm that the database schema matches the latest migration set before running upgrade operations
- UI inconsistencies: Verify that all UI components consume the same upgrade checks rather than duplicating logic

Verification steps:
- Assert upgrade checks return expected results for known user states
- Inspect network requests to confirm profile data is fetched correctly
- Review logs around upgrade checks for errors or unexpected values

Rollback procedures:
- Revert migrations using the provided rollback commands
- Restore previous application versions if upgrade logic changes introduce regressions
- Validate data integrity after rollback by re-running upgrade checks

Testing approaches:
- Unit tests for upgrade logic functions covering all tiers and edge cases
- Integration tests verifying repository interactions and profile normalization
- End-to-end tests simulating user flows across different tiers

**Section sources**
- [accountUpgrades.ts](file://src/lib/accountUpgrades.ts)
- [users.ts](file://src/db/repositories/users.ts)
- [auth.ts](file://src/lib/auth.ts)

## Conclusion
The Account Upgrades system centralizes tier-based feature gating and permission management, ensuring consistent behavior across UI and data layers. By leveraging a modular architecture, clear upgrade logic, and robust database migrations, the system supports scalable feature rollouts and reliable user experience differentiation across account tiers.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Database Schema and Migrations
- Schema definitions define tables and columns used by the user repository
- Migrations evolve the schema over time; each file represents a versioned change
- Ensure migrations are applied in order and validated before deployment

**Section sources**
- [schema.ts](file://src/db/schema.ts)
- [0000_round_shaman.sql](file://drizzle/0000_round_shaman.sql)
- [0001_melodic_emma_frost.sql](file://drizzle/0001_melodic_emma_frost.sql)
- [0002_marvelous_kree.sql](file://drizzle/0002_marvelous_kree.sql)
- [0003_white_human_cannonball.sql](file://drizzle/0003_white_human_cannonball.sql)
- [0004_legal_microchip.sql](file://drizzle/0004_legal_microchip.sql)
- [0005_smart_tigra.sql](file://drizzle/0005_smart_tigra.sql)

### Upgrade Verification Checklist
- Confirm user context resolution works for all authentication flows
- Validate profile loading and normalization for all expected fields
- Test upgrade checks for each tier and feature combination
- Verify UI gating aligns with backend authorization decisions
- Execute migration rollback and re-run upgrade checks to ensure idempotency

[No sources needed since this section provides general guidance]