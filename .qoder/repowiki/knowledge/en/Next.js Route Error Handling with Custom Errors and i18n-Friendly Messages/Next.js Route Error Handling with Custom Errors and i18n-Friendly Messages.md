---
kind: error_handling
name: Next.js Route Error Handling with Custom Errors and i18n-Friendly Messages
category: error_handling
scope:
    - '**'
source_files:
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/lib/accountUpgrades.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/db/index.ts
    - src/app/not-found.tsx
---

## Overview

This Next.js application uses a mixed error-handling strategy: plain `Error` objects for configuration/validation failures, a small set of domain-specific custom error classes (e.g. `GuestUpgradeError`) that carry HTTP status codes, and per-route `try/catch` blocks in Server Actions/Route Handlers that convert thrown errors into `NextResponse.json({ error }, { status })` responses. There is no centralized error middleware; each route handler is responsible for its own error surface.

## Key Patterns

### 1. Configuration / startup-time failures via `throw new Error`
- Missing environment variables are surfaced by throwing `Error` at module load or function entry time:
  - `src/db/index.ts`: throws if `DATABASE_URL` is absent.
  - `src/app/api/contact-report/route.ts`: `getRequiredEnvValue` throws `Error("Missing required environment variable: ${name}")`; SMTP port parsing throws `Error("SMTP_PORT must be a valid number")`.
- These are caught by the route's outer `catch` block and mapped to user-friendly 500 responses (`"Contact email delivery is not configured."`, generic `"Failed to send your report."`).

### 2. Domain-specific custom error class
- `src/lib/accountUpgrades.ts` defines `class GuestUpgradeError extends Error` with an extra `status: number` field, used to encode client-facing HTTP semantics inside business logic:
  - `400` for invalid input (source/target same, not a guest).
  - `404` for missing guest profile.
- The class is re-exported so callers can distinguish it from generic `Error`s.

### 3. Route Handler validation → `NextResponse.json({ error }, { status })`
- Every API route validates inputs early and returns explicit JSON error responses rather than throwing:
  - `contact-report/route.ts`: 400 for missing topic/message, 400 for bad attachment types, 413 for oversized payloads.
  - `dashboard/drilldown/route.ts`: 400 for missing `listId`/`userId`, 400 for unknown `type`, 404 for unauthorized access.
  - `dashboard/moderation-verify/route.ts`: 400/404 for malformed requests, idempotency checks, and missing parent list.
- Unauthorized/denied access consistently returns `{ error: "Not Found" }` with 404 (a deliberate choice across dashboard routes).

### 4. Global catch-all for unexpected server errors
- Each route wraps its body in `try/catch`, logs via `console.error(...)`, and returns a uniform 500 JSON response:
  - `contact-report/route.ts`: `console.error("Failed to send contact email:", error)` → `{ error: "Failed to send your report." }`.
  - `dashboard/drilldown/route.ts`: `console.error("Dashboard drilldown error:", error)` → `{ error: "Internal Server Error" }`.
  - `dashboard/moderation-verify/route.ts`: `console.error("Moderation verify error:", error)` → `{ error: "Internal Server Error" }`.
- Some routes special-case known error shapes before falling back to the generic message (e.g. `contact-report` checks `error.message.startsWith("Missing required environment variable")` to return `"Contact email delivery is not configured."`).

### 5. Client-side Firebase Auth error mapping
- `src/lib/firebaseAuthErrorMessage.ts` maps Firebase `auth/*` error codes to human-readable messages using a constant dictionary (`FIREBASE_AUTH_ERROR_CODES`) and a default message map (`DEFAULT_AUTH_ERROR_MESSAGES`).
- It supports i18n fallbacks through an optional `authDictionary` parameter typed against the app's `dictionaries/en.json["auth"]`, falling back to English defaults when unavailable.
- This is the only place where third-party SDK errors are translated — other client-side errors are logged or surfaced as-is.

### 6. Frontend 404 handling
- `src/app/not-found.tsx` is a client component that shows a spinner, briefly displays a toast (`"Page doesn't exist, redirected to home"`), then redirects to `${defaultLocale}/home` via `router.replace`. No error state is propagated to the rest of the app.

### 7. Library-level throw patterns
- Business libraries throw plain `Error` instances for unrecoverable conditions:
  - `cardImagePipeline.ts`: throws on modal job timeouts, non-200 `/accept` or `/result` responses, missing `call_id`, missing payload.
  - `imageProcessing.ts`: throws when canvas context or pixel data is null.
  - `colorUtils.ts`: throws on image load failure.
  - `authFetch.ts`: throws `'User not authenticated'` when auth state is missing.
- These propagate up to the nearest route handler `try/catch`, which converts them to 500 JSON responses.

## Conventions Observed

| Area | Convention | Evidence |
|---|---|---|
| Route handlers | Validate inputs first, return `{ error, status }` JSON; wrap async work in `try/catch` returning 500 | All `app/api/**/route.ts` files |
| Config errors | Throw `Error` at startup/config read time; route catches and maps to 500 | `db/index.ts`, `contact-report/route.ts` |
| Domain errors | Use custom `Error` subclass carrying `status` code | `GuestUpgradeError` in `accountUpgrades.ts` |
| Third-party auth errors | Map SDK error codes to i18n-friendly strings via a central mapper | `firebaseAuthErrorMessage.ts` |
| Client 404 | Show toast + redirect to home | `not-found.tsx` |
| Logging | `console.error` with a descriptive prefix before returning 500 | Multiple route handlers |

## Constraints & Gaps

- There is **no global error boundary** or Next.js `error.tsx`/`global-error.tsx` catching unhandled route exceptions — each route handles its own errors.
- There is **no centralized error type registry**; error shapes vary between routes (some use `{ error }`, others `{ ok }`, some embed nested fields like `{ cards }`).
- Authorization failures uniformly masquerade as 404 (`"Not Found"`) across dashboard routes, which hides the real reason from clients.
- Only Firebase Auth errors are localized; other user-facing errors (validation messages, moderation messages) are hardcoded English strings.