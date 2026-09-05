---
kind: error_handling
name: Next.js API Route Error Handling with Centralized Auth and Firebase Error Mapping
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/reviews/route.ts
    - src/app/api/users/[uid]/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/not-found.tsx
    - src/app/[lang]/dashboard/page.tsx
    - src/app/[lang]/edit/page.tsx
---

## Overview

This Next.js application uses a pragmatic, route-level error handling strategy rather than a centralized framework. Errors are handled inline in each `src/app/api/*/route.ts` handler using `try/catch` blocks that return structured JSON responses via `NextResponse.json`, with a shared authentication helper for unauthorized access.

## Core Patterns

### Authentication errors
- `src/lib/auth.ts` defines an `AuthResult` discriminated union: `{ authenticated: true, ... } | { authenticated: false, error: string }`. The `verifyAuth(request)` function validates the Firebase ID token and returns this union instead of throwing.
- A shared `unauthorizedResponse(message)` helper returns a `401` JSON response (`{ error: message }`) so every route can reuse consistent auth failure semantics.

### Validation and business-rule errors
- Routes validate inputs early and return `NextResponse.json({ error: "..." }, { status: 400 })` (or other HTTP codes like `403`, `404`, `413`). Examples:
  - `src/app/api/reviews/route.ts`: missing fields → `400`; user mismatch → `403`; review not found → `404`.
  - `src/app/api/contact-report/route.ts`: missing topic/message → `400`; too many/large attachments → `413`; invalid MIME types → `400`.
  - `src/app/api/dashboard/drilldown/route.ts`: missing `listId`/`userId`/invalid type → `400`.

### External-service and runtime errors
- Each route wraps its main logic in `try/catch` and logs via `console.error` before returning a generic `500` response. For example:
  - `contact-report/route.ts` catches SMTP/env failures, distinguishing missing env vars (`status 500` with a specific message) from other failures.
  - `reviews/route.ts` logs the request body and full stack trace on save failures, then returns `{ error: "Internal Server Error", details: String(error) }` at `500`.
  - Dashboard routes similarly catch DB/moderation errors and return `500`.

### Client-side error handling
- Frontend components (e.g., `src/app/[lang]/dashboard/page.tsx`, `edit/page.tsx`, `smashed/page.tsx`) call APIs, check `res.ok`, throw `new Error(...)` on failure, catch it into local state (`setError`), and render a user-facing message. Errors are surfaced through a shared notification system (`showNotification(..., "error")`) used by edit and profile modals.

### Firebase Auth error mapping
- `src/lib/firebaseAuthErrorMessage.ts` maps Firebase Auth error codes (e.g., `auth/email-already-in-use`, `auth/too-many-requests`, `auth/wrong-password`) to localized user messages via a dictionary key lookup, falling back to `DEFAULT_AUTH_ERROR_MESSAGES`. This is the only dedicated error-type system in the codebase.

### Not-found pages
- `src/app/not-found.tsx` is a client component that shows a spinner, displays a toast, and redirects to the default home page after a short delay — no server-side 404 handling exists beyond this file.

## Conventions Observed

1. **API responses use a uniform shape**: `{ error: string }` for failures, typed success payloads for successes.
2. **HTTP status codes are explicit**: `400` for bad input, `401` via `unauthorizedResponse`, `403` for authorization mismatches, `404` for missing resources, `413` for oversized payloads, `500` for unexpected failures.
3. **Environment variable validation throws early**: `getRequiredEnvValue` throws `Error("Missing required environment variable: X")`, which is caught at the route level and translated to a safe `500` message.
4. **No global error middleware or custom error classes**: There is no `error.ts`/`global-error.tsx`, no `zod` schemas, no custom `AppError` class, and no `@/errors/` directory. Error handling is decentralized per route.
5. **Logging is ad-hoc**: `console.error` is used throughout; there is no structured logger or log-level configuration.
6. **Client UI errors are transient**: Components store errors in React state and clear them on retry; there is no persistent error store.