---
kind: error_handling
name: Error Handling in Next.js API Routes and Client-Side Auth
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/app/not-found.tsx
    - src/app/api/contact-report/route.ts
    - src/app/api/reviews/vote/route.ts
    - src/app/api/upload/route.ts
    - src/app/api/dashboard/route.ts
    - src/db/repositories/reviews.ts
---

## Overview

This Next.js application uses a lightweight, per-route error handling pattern with no centralized error middleware or custom error class hierarchy. Errors are handled at the boundary of each API route via try/catch blocks that return `NextResponse.json` objects with an `{ error }` shape, while client-side authentication errors are mapped to user-friendly messages through a dedicated Firebase auth error mapper.

## System/Approach

- **No global error middleware**: There is no Next.js `error.ts` catch-all for API routes (only a page-level `not-found.tsx`). Each route handles its own errors.
- **Typed auth result union**: Authentication failures use a discriminated union type (`AuthResult`) from `src/lib/auth.ts`, returning either `{ authenticated: true, ... }` or `{ authenticated: false, error: string }`. This forces callers to handle both branches explicitly.
- **Centralized unauthorized response helper**: `unauthorizedResponse(message)` in `src/lib/auth.ts` returns a `Response` with status 401 and JSON body — reused by every protected route.
- **Firebase auth error mapping**: `src/lib/firebaseAuthErrorMessage.ts` maps Firebase Auth error codes (e.g. `auth/wrong-password`, `auth/too-many-requests`) to localized user-facing strings via a dictionary lookup, falling back to English defaults. This is the only place where external SDK errors are translated into UI messages.
- **Per-route try/catch**: Every mutating API route wraps its body in try/catch and returns a uniform `{ error }` JSON response with appropriate HTTP status codes.

## Key Files

- `src/lib/auth.ts` — `verifyAuth()` and `unauthorizedResponse()`; defines the `AuthResult` discriminated union used across all protected endpoints.
- `src/lib/firebaseAuthErrorMessage.ts` — Maps Firebase Auth error codes to i18n keys and default English messages.
- `src/app/not-found.tsx` — Client-side 404 handler that shows a toast and redirects to home.
- `src/app/api/contact-report/route.ts` — Heaviest example of the pattern: validates env vars, validates form fields, catches configuration errors vs. runtime errors, and returns distinct 400/413/500 responses.
- `src/app/api/reviews/vote/route.ts` — Minimal example: validates required fields, delegates to repository, catches and returns 500.
- `src/app/api/upload/route.ts` — Returns raw error message on failure (inconsistent with other routes).
- `src/app/api/dashboard/route.ts` — Admin-only endpoint that returns 404 for non-admins and 400 for invalid query params.

## Architecture & Conventions

1. **Route-level validation first**: Input validation (missing fields, invalid types, file size/type) returns 400 with a human-readable `{ error }` message before any business logic runs.
2. **Authentication as a gate**: Every protected route calls `verifyAuth(request)` first; if not authenticated, it returns `unauthorizedResponse(authResult.error)` — never leaking internal details.
3. **Environment variable validation**: Required env vars are loaded via a `getRequiredEnvValue()` helper that throws descriptive errors (e.g. `Missing required environment variable: SMTP_HOST`), which are then caught and mapped to a generic 500 response.
4. **Uniform error envelope**: All API errors return `NextResponse.json({ error: "..." }, { status })`. The field name `error` is consistent across every route.
5. **Status code discipline**:
   - 400 for bad input / missing fields
   - 401 for unauthenticated via `unauthorizedResponse`
   - 404 for not found (including admin-only routes masquerading as 404)
   - 413 for oversized attachments
   - 500 for unexpected server errors, with `console.error` logged first
6. **Repository layer swallows DB errors**: `src/db/repositories/reviews.ts` uses `.catch()` on Drizzle's `onConflictDoUpdate` to fall back to an update path when conflict handling isn't supported — database errors bubble up to the route level rather than being typed exceptions.
7. **Client-side 404**: The app-level `not-found.tsx` shows a spinner, displays a toast, and redirects to the default locale home — no error state is propagated to the user beyond the toast.

## Conventions & Constraints

- **Every protected route must call `verifyAuth`**: Enforced by convention; there is no middleware wrapper. Missing this check leaves endpoints open.
- **Errors must be wrapped in try/catch at the route boundary**: Observed consistently — no unhandled promise rejections are expected to escape to the Next.js runtime.
- **User-facing messages go through the `{ error }` JSON field**: No logging of user-facing strings directly to the response body; internal stack traces are never returned to clients.
- **Firebase auth errors are never exposed raw**: They are always funneled through `getFirebaseAuthErrorMessage`, which maps codes to i18n keys.
- **Inconsistency observed**: `src/app/api/upload/route.ts` returns `(error as Error).message` directly in the 500 response, unlike other routes that return a fixed `Internal Server Error` string. This is a deviation from the established convention.
- **No custom error classes or sentinel errors**: Errors are plain `Error` instances or string messages; there is no domain-specific error type hierarchy.
- **No `throw` propagation from repositories**: Database operations do not throw typed domain errors — they either resolve normally or let the route-level catch block handle them.