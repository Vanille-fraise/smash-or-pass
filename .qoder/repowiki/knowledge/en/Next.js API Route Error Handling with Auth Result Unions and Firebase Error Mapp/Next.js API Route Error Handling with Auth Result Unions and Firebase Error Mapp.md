---
kind: error_handling
name: Next.js API Route Error Handling with Auth Result Unions and Firebase Error Mapping
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/route.ts
    - src/app/api/reviews/route.ts
    - src/app/not-found.tsx
    - src/lib/validators.ts
---

## Overview

This Next.js application uses a lightweight, route-level error handling strategy centered on `NextResponse.json` with explicit HTTP status codes, a typed `AuthResult` discriminated union for authentication failures, and a Firebase auth error code-to-user-message mapper. There is no centralized error middleware or custom error class hierarchy; errors are handled inline in each API route.

## Core Patterns

### Authentication errors via a discriminated union

`src/lib/auth.ts` defines `AuthResult` as:
```ts
type AuthResult =
  | { authenticated: true; userId: string; email: string | null; isAnonymous: boolean; signInProvider: string | null }
  | { authenticated: false; error: string };
```
The `verifyAuth` function returns this union instead of throwing, so callers branch on `authenticated` and call the shared `unauthorizedResponse(message)` helper (a `Response` with `{ error: message }`, status 401) to produce consistent 401 responses. This pattern is used across routes like `src/app/api/reviews/route.ts` and `src/app/api/contact-report/route.ts`.

### Validation errors return 4xx with an `error` field

Every API route validates inputs early and returns `NextResponse.json({ error: "..." }, { status: 400 })` (or 403/404/413 where appropriate). Examples:
- Missing fields: `{ error: "listId is required" }` (status 400)
- Authorization mismatch: `{ error: "You can only fetch your own reviews" }` (status 403)
- Resource not found: `{ error: "Review not found" }` (status 404)
- Payload too large: `{ error: "Attachments are still too large..." }` (status 413)

There is no shared validation library — each route performs its own checks (e.g., `contact-report/route.ts` validates topic/message presence, attachment count, MIME types, and total size).

### Server-side configuration errors throw `Error`

`src/app/api/contact-report/route.ts` uses a `getRequiredEnvValue(name)` helper that `throw new Error(`Missing required environment variable: ${name}`)` when a required SMTP/env var is absent. The route's outer `try/catch` then inspects `error.message.startsWith("Missing required environment variable")` and maps it to a user-friendly 500 response (`"Contact email delivery is not configured."`). Other routes do not use this helper; they rely on try/catch blocks around DB calls.

### Catch-all server errors return 500

Each API route wraps its main logic in `try/catch` and returns `NextResponse.json({ error: "Internal Server Error" }, { status: 500 })`. Some routes log more detail before returning:
- `dashboard/route.ts`: `console.error("Dashboard API error:", error)`
- `reviews/route.ts`: logs body + stack then returns `{ error: "Internal Server Error", details: String(error) }` (this leaks internals to clients and is inconsistent with other routes that omit `details`).

### Client-side Firebase auth errors mapped to i18n messages

`src/lib/firebaseAuthErrorMessage.ts` maps Firebase `auth/*` error codes to localized user-facing strings via a dictionary keyed by `dictionaries/en.json["auth"]["errors"]`. It provides a `getFirebaseAuthErrorMessage(error, authDictionary?)` function that falls back to `DEFAULT_AUTH_ERROR_MESSAGES` (e.g., `generic`, `invalid_credentials`, `too_many_requests`) when the code is unknown. This is the only place in the repo that translates low-level auth errors into user messages; client components call this function rather than displaying raw Firebase codes.

### Not-found page

`src/app/not-found.tsx` is a client component that shows a spinner, displays a toast (`"Page doesn't exist, redirected to home"`), and redirects to `/${i18n.defaultLocale}/home` after a short delay. This handles unmatched client-side routes.

## Conventions Observed

| Concern | Convention | Evidence |
|---|---|---|
| Auth failures | Return `unauthorizedResponse()` from `@/lib/auth` | `reviews/route.ts`, `contact-report/route.ts` |
| Input validation | Early-return `NextResponse.json({ error }, { status: 400 })` | All API routes |
| Config errors | Throw `Error` with descriptive message, caught upstream | `contact-report/route.ts` env loading |
| Unexpected errors | `try/catch` → `console.error` → 500 JSON | `dashboard/route.ts`, `reviews/route.ts`, `contact-report/route.ts` |
| Firebase auth UI errors | Map via `getFirebaseAuthErrorMessage` | `firebaseAuthErrorMessage.ts` |
| 404 pages | Custom `not-found.tsx` with redirect | `src/app/not-found.tsx` |

## Gaps / Inconsistencies

- No global error boundary or Next.js `error.ts` / `global-error.ts` file exists under `src/app`; errors are handled per-route.
- `reviews/route.ts` POST leaks `details: String(error)` in its 500 response while other routes intentionally hide internals — a minor inconsistency.
- There is no shared domain-specific error type (e.g., `NotFoundError`, `ValidationError`); all errors are plain strings inside `{ error }` payloads.
- Frontend components appear to handle errors locally (e.g., toast in `not-found.tsx`) rather than through a central error context.

## Key Files

- `src/lib/auth.ts` — `AuthResult` union, `verifyAuth`, `unauthorizedResponse`
- `src/lib/firebaseAuthErrorMessage.ts` — Firebase error code → i18n message mapping
- `src/app/api/contact-report/route.ts` — example of env validation, input validation, try/catch, and config error mapping
- `src/app/api/dashboard/route.ts` — admin-only guard + generic 500 catch
- `src/app/api/reviews/route.ts` — auth check + 400/403/404/500 patterns
- `src/app/not-found.tsx` — client-side 404 handler with toast + redirect
- `src/lib/validators.ts` — minimal shared validator (`isValidUsername`)