---
kind: error_handling
name: Next.js Route-Level Error Handling with Typed Auth Result and Firebase Error Mapping
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/lib/validators.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/not-found.tsx
    - src/app/[lang]/edit/page.tsx
    - src/app/[lang]/dashboard/page.tsx
---

## Overview

This Next.js app uses a lightweight, route-centric error handling strategy. There is no centralized error class hierarchy or global exception middleware. Instead, errors are handled per-route using `try`/`catch` blocks around async operations, explicit validation returns via `NextResponse.json`, and a typed discriminated union for authentication results.

## Core Patterns

### Authentication Errors — Typed Discriminated Union
The central auth helper in `src/lib/auth.ts` defines `AuthResult` as a discriminated union:
- `{ authenticated: true; userId; email; isAnonymous; signInProvider }`
- `{ authenticated: false; error: string }`

`verifyAuth()` returns this union instead of throwing, so callers check `authResult.authenticated` and call the shared `unauthorizedResponse(message)` helper (returns a 401 JSON response). This pattern is used consistently across API routes (`contact-report`, `dashboard/*`, `reviews/*`, `users/*`).

### API Route Validation — Early Returns with Status Codes
Validation failures return structured JSON responses directly from the route handler rather than throwing:
- Missing fields → `{ error: "..." }` with status `400`
- Invalid parameters → `{ error: "Invalid type parameter" }` with status `400`
- Not found → `{ error: "Not Found" }` with status `404`
- Payload too large → status `413`

Example from `src/app/api/contact-report/route.ts`: topic/message/attachment validation all return `NextResponse.json({ error: ... }, { status: 400 })`.

### Unhandled Errors — try/catch Wrappers
Each route wraps its body in `try`/`catch`. On catch, it logs via `console.error` and returns a generic `{ error: "Internal Server Error" }` with status `500`. Some routes special-case specific errors:
- `contact-report/route.ts` checks `error.message.startsWith("Missing required environment variable")` to return a distinct 500 message when SMTP config is missing.
- `dashboard/drilldown/route.ts` and `dashboard/moderation-verify/route.ts` both log and return a generic 500.

### Environment Variable Errors
A local `getRequiredEnvValue(name)` helper throws `new Error(`Missing required environment variable: ${name}`)` when env vars are absent. Callers catch these and translate them into user-friendly 500 responses.

### Client-Side Firebase Auth Errors
`src/lib/firebaseAuthErrorMessage.ts` maps Firebase Auth error codes (e.g. `auth/email-already-in-use`, `auth/too-many-requests`) to i18n keys via a constant map, falling back to default messages. It accepts an optional dictionary override so client-side UI can render localized error text.

### Client-Side 404 Handling
`src/app/not-found.tsx` is a client component that shows a spinner, displays a toast notification, then redirects to the home page after a short delay. This is the only dedicated not-found UI; there is no `global-error.tsx` or custom error boundary observed.

### Input Validation Utilities
`src/lib/validators.ts` provides a simple `isValidUsername` regex checker plus a `USERNAME_RULES_MESSAGE` constant. Validation logic lives alongside the data being validated rather than in a separate schema layer.

## Conventions Observed

1. **No thrown exceptions for expected failure paths** — validation and authorization failures return `NextResponse.json` with appropriate HTTP status codes.
2. **Only unexpected/runtime errors are caught** — `try`/`catch` blocks exist around I/O (DB queries, network calls, file uploads) and convert them to 500 JSON responses.
3. **Authentication is never expressed as an exception** — `verifyAuth` always returns a result object, making unauthorized access explicit at every call site.
4. **Error messages are inline strings** — there is no centralized error code/message registry beyond the Firebase auth mapping.
5. **Logging uses `console.error`** — no structured logger or error reporting service is configured.
6. **Client-side errors rely on React state** — `not-found.tsx` uses `useState`/`useEffect` to show transient feedback before navigation.
7. **No `throw new CustomError(...)` classes** — errors are plain `Error` instances or string messages.

## Key Files

- `src/lib/auth.ts` — typed `AuthResult` union, `verifyAuth()`, `unauthorizedResponse()`
- `src/lib/firebaseAuthErrorMessage.ts` — Firebase error code → i18n key mapping
- `src/lib/validators.ts` — input validation helpers and rules messages
- `src/app/api/contact-report/route.ts` — example of full validation + try/catch pattern
- `src/app/api/dashboard/drilldown/route.ts` — admin-only route with early-return validation
- `src/app/api/dashboard/moderation-verify/route.ts` — another route following the same pattern
- `src/app/not-found.tsx` — client-side 404 handling with toast + redirect
- `src/app/[lang]/edit/page.tsx` — client-side form with many nested try/catch blocks for upload/validation flows
- `src/app/[lang]/dashboard/page.tsx` — client-side dashboard fetching with try/catch error handling

## Constraints

- No global error boundary or `global-error.tsx` was found; unhandled server errors will fall through to Next.js's default error page.
- No custom error types or sentinel errors are defined — all domain-specific errors are represented as plain strings inside `NextResponse.json` bodies.
- There is no request-scoped error context or middleware-level error aggregation.