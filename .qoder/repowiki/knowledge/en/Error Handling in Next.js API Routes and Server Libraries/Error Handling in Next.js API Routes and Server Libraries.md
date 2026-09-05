---
kind: error_handling
name: Error Handling in Next.js API Routes and Server Libraries
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/accountUpgrades.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/reviews/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/moderation/check-card/route.ts
    - src/lib/authFetch.ts
    - src/lib/imagePipeline.ts
    - src/lib/imageUpload.ts
    - src/lib/smashLists.ts
    - src/db/index.ts
---

## Overview

This Next.js application uses a pragmatic, mostly ad-hoc error handling strategy centered on `throw new Error(...)` for server-side failures and `NextResponse.json({ error: ... }, { status })` for HTTP responses. There is no centralized error class hierarchy or global error middleware; instead, each API route handles its own errors inline.

## Custom Error Types

A single custom error type exists:
- `GuestUpgradeError` (`src/lib/accountUpgrades.ts`) — extends `Error`, adds a numeric `status` field (e.g. 400, 404), and is exported for callers to inspect. It is used when merging guest user data (invalid input, missing guest profile, non-guest source).

No other domain-specific error classes are defined. Most other failures use plain `Error` instances with descriptive messages.

## Environment & Startup Errors

Environment variable validation happens at module load time via early `throw new Error(...)`:n- `src/db/index.ts` throws if `DATABASE_URL` is missing.
- `src/app/api/contact-report/route.ts` has a `getRequiredEnvValue()` helper that throws when SMTP/CONTACT_EMAIL env vars are absent.
- `src/lib/imagePipeline.ts` throws when the Python venv or pipeline script is missing.
- `src/lib/r2.ts` throws when Cloudflare R2 credentials are not configured.

These fail fast before any request is served, surfacing misconfiguration immediately.

## Authentication Errors

Authentication is handled centrally in `src/lib/auth.ts`:
- `verifyAuth(request)` returns an `AuthResult` discriminated union: `{ authenticated: true, userId, email, isAnonymous, signInProvider }` or `{ authenticated: false, error }`. Token verification failures return `{ authenticated: false, error: 'Invalid or expired token' }`.
- `unauthorizedResponse(message)` is a shared helper that returns a `Response` with status 401 and `{ error }` body. Every protected API route calls `verifyAuth` first and returns `unauthorizedResponse(authResult.error)` when unauthenticated.

Frontend auth helpers (`src/lib/authFetch.ts`) throw `Error('User not authenticated')` from `authFetch()` when there is no Firebase user, while `optionalAuthFetch()` silently omits the token for public endpoints.

## API Route Error Patterns

Every API route follows the same shape:
1. Validate required fields → return `NextResponse.json({ error: "..." }, { status: 400 })`.
2. Check authorization via `verifyAuth` → return `unauthorizedResponse(...)`.
3. Perform business logic inside a `try/catch` block.
4. On catch, log with `console.error` and return a generic 500 JSON response.

Examples observed across routes (`contact-report`, `reviews`, `dashboard/drilldown`, `moderation/check-card`, `migrate-images-v2`):
- Validation errors: 400 with human-readable `{ error }` messages.
- Missing resources: 404 (`"Review not found"`, `"Card not found"`).
- Permission errors: 403 (`"You can can only fetch your own reviews"`).
- Payload too large: 413 (`Attachments are still too large...`).
- Unconfigured services: 500 with specific message (e.g. `"Contact email delivery is not configured."` when SMTP env vars are missing).
- Generic fallback: 500 `"Internal Server Error"` or `"Failed to send your report."`.

The `contact-report` route special-cases environment-missing errors by checking `error.message.startsWith("Missing required environment variable")` and returning a friendlier 500 message.

## Business Logic Errors

Business-layer functions throw `Error` directly:
- `saveReview` throws `"Authentication required to save a review"` when `userId` is missing.
- `imageUpload.ts` throws on invalid file types, presigned URL failures, and R2 upload failures.
- `imageProcessing.ts` throws on canvas context failures.
- `colorUtils.ts` throws on image load failure.

These propagate up to the calling API route's `try/catch`, which logs and converts them to a 500 JSON response.

## Frontend Error Presentation

On the client side, errors are surfaced through React state rather than thrown. Components like `ImageUpload`, `SwipeCard`, and modals set UI error messages via local state after catching `fetch`/`authFetch` rejections. There is no global toast/error boundary for API errors — each component decides how to display failures.

## Conventions Observed

- **HTTP errors** are always returned as `NextResponse.json({ error: string }, { status })`.
- **Server-side configuration/runtime errors** are raised as `throw new Error(...)` so they bubble to the route-level `try/catch`.
- **Auth failures** go through the shared `verifyAuth` + `unauthorizedResponse` pair; routes do not construct 401s manually.
- **Domain-specific business errors** use either plain `Error` or the `GuestUpgradeError` class (which carries a `status` code).
- **Logging**: all caught errors are logged via `console.error` before returning a 500 response; some routes also log the parsed request body for diagnostics.
- No `try/catch` is used for read-only paths that simply return data; only mutating endpoints wrap their logic in try blocks.
- No `react-error-boundary` or similar global error boundary was found — errors remain per-component.