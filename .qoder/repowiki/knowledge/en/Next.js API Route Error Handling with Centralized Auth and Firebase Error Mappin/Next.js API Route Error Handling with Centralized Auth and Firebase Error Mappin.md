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
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/not-found.tsx
---

## What system/approach is used

This Next.js App Router project handles errors in two distinct layers:

1. **Server-side (API routes)** — Errors are returned as JSON responses via `NextResponse.json({ error: "..." }, { status })` or a shared `unauthorizedResponse()` helper that returns a `Response` with status 401. There is no centralized error class hierarchy; each route validates inputs inline and returns typed HTTP status codes (400, 401, 404, 413, 500).
2. **Client-side** — A single global `not-found.tsx` page renders a toast and redirects to home after the persistent loader overlay finishes its animation cycle. There is no React Error Boundary defined at the app root.

No `try/catch`/`throw`-based domain error types exist for business logic; failures are represented by plain strings inside `{ error }` response bodies.

## Key files and packages

- `src/lib/auth.ts` — Defines the discriminated union `AuthResult = { authenticated: true, ... } | { authenticated: false, error: string }` and the `verifyAuth(request)` function plus the shared `unauthorizedResponse(message)` helper used by every protected route.
- `src/lib/firebaseAuthErrorMessage.ts` — Maps Firebase Auth error codes (`auth/wrong-password`, `auth/email-already-in-use`, etc.) to user-friendly message keys and falls back to default English messages when i18n dictionaries are missing.
- `src/app/api/contact-report/route.ts` — Representative example of input validation returning 400/413, environment-missing handling throwing `Error("Missing required environment variable: …")` caught in a top-level `try/catch` that maps it to a 500 with a safe message, and generic failure mapping to a user-facing 500.
- `src/app/api/dashboard/drilldown/route.ts` and `src/app/api/dashboard/moderation-verify/route.ts` — Show the pattern of early-returning `{ error, status }` for bad requests and wrapping DB calls in `try/catch` that log and return a generic 500.
- `src/app/not-found.tsx` — The only client-side error surface: shows a toast and navigates away after the loader overlay completes a full card-roll cycle.

## Architecture and conventions

### API routes
- **Input validation**: Each route checks required fields immediately after parsing `request.formData()` / `searchParams` and returns `NextResponse.json({ error: "…" }, { status: 400 })`. Validation constants live in `@/lib/contact` (e.g. `CONTACT_ATTACHMENT_MAX_COUNT`, accepted MIME sets).
- **Authentication**: Every mutating/admin route calls `verifyAuth(request)` first. If `!authResult.authenticated`, it returns `unauthorizedResponse(authResult.error)` — a consistent 401 JSON response. Admin-only endpoints additionally compare `authResult.email` against `process.env.ADMIN_EMAIL`.
- **Environment configuration errors**: `getRequiredEnvValue(name)` throws `new Error(`Missing required environment variable: ${name}`)`. Routes catch this in a top-level `try/catch` and distinguish it from other failures so callers see a safe message like "Contact email delivery is not configured." instead of leaking env names.
- **Unhandled server errors**: All API routes wrap their main body in `try/catch`, `console.error(...)` the thrown value, then return `NextResponse.json({ error: "Internal Server Error" }, { status: 500 })`. No stack traces or raw error objects are sent to clients.
- **HTTP semantics**: 400 for malformed input, 401 for missing/invalid auth, 404 for unknown resources, 413 for oversized attachments, 500 for unexpected failures.

### Client-side
- **404 handling**: `src/app/[lang]/not-found.tsx` and the root `src/app/not-found.tsx` both render a minimal page with a toast and use `useLoader().revealAfterCycle(handleFinished)` to ensure the persistent loader overlay has finished animating before redirecting to `/home`.
- **No global error boundary**: There is no `error.tsx` or `global-error.tsx` file; unhandled React errors would fall through to Next.js defaults.
- **Firebase auth UI errors**: `firebaseAuthErrorMessage.ts` centralizes the mapping from Firebase `AuthError.code` values to localized message keys, with a `generic` fallback. This is consumed by login/signup flows to present friendly messages instead of raw Firebase codes.

### Conventions observed
- Error payloads are always `{ error: string }` on the server side — clients should check `response.ok` and read `data.error`.
- Success payloads are explicit: `{ success: true }` or `{ ok: true }` rather than relying on HTTP status alone.
- Environment variables are validated eagerly at startup of the handler via `getRequiredEnvValue`, failing fast with descriptive messages.
- No custom `Error` subclasses or sentinel errors are used for application-domain failures; all such cases are expressed as plain strings in response bodies.
- Logging uses `console.error` directly; there is no structured logger or log level management.