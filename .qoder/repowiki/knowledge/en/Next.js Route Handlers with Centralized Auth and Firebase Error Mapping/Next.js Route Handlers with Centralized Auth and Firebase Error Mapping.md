---
kind: error_handling
name: Next.js Route Handlers with Centralized Auth and Firebase Error Mapping
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/route.ts
    - src/app/not-found.tsx
---

## System Overview

This Next.js App Router project uses a lightweight, convention-based error handling approach centered around route handlers (`src/app/api/**/route.ts`) that return `NextResponse.json` objects. There is no centralized error class hierarchy or global exception middleware — errors are handled inline per route.

## Key Patterns

### API Route Error Responses
Every API route returns structured JSON responses with an `error` field for failures and a `success` field for success:
- Validation failures return `{ error: "..." }` with HTTP 400 (e.g. missing fields, invalid types, too many/large attachments in `contact-report/route.ts`).
- Authorization failures use the shared `unauthorizedResponse()` helper from `@/lib/auth`, returning status 401.
- Unexpected server errors catch exceptions and return `{ error: "Internal Server Error" }` with status 500 (e.g. `dashboard/drilldown/route.ts`, `dashboard/route.ts`).
- Configuration errors (missing env vars) are caught and mapped to user-friendly messages (e.g. contact email not configured).

### Authentication Errors
The `verifyAuth()` function in `src/lib/auth.ts` returns a discriminated union type `AuthResult`:
```ts
type AuthResult = 
  | { authenticated: true; userId; email; isAnonymous; signInProvider }
  | { authenticated: false; error: string }
```
Route handlers check `authResult.authenticated` and call `unauthorizedResponse(authResult.error)` on failure. This pattern is used consistently across all protected routes (`reviews`, `smash-lists`, `users`, `upload`, `moderation/*`).

### Firebase Auth Error Mapping
`src/lib/firebaseAuthErrorMessage.ts` maps Firebase Auth error codes to localized user-facing messages via a dictionary lookup. It defines constants for known error codes (`EMAIL_ALREADY_IN_USE`, `INVALID_CREDENTIAL`, `TOO_MANY_REQUESTS`, etc.) and falls back to a generic message when unknown. The mapping supports i18n through the app's dictionary system.

### Client-Side Not Found Handling
`src/app/not-found.tsx` is a client component that shows a spinner and toast notification, then redirects users to the home page after a short delay. This handles browser navigation to non-existent pages.

### Environment Variable Validation
Configuration values are validated at startup using a `getRequiredEnvValue()` helper that throws `Error` if required environment variables are missing. Routes wrap their logic in try/catch blocks and map these configuration errors to specific 500 responses (e.g. distinguishing between "email delivery not configured" vs generic failures).

## Conventions Observed

- **No custom error classes**: All errors are plain `Error` instances or string messages.
- **No global error boundary/middleware**: Each route handler manages its own try/catch and response formatting.
- **Consistent JSON shape**: Errors always use `{ error: string }`; success uses `{ success: boolean }` or data payloads.
- **HTTP status codes are explicit**: Every error path sets an appropriate status code (400, 401, 404, 413, 500).
- **User-facing messages only**: Internal details (stack traces, raw error messages) are never returned to clients; they go to `console.error` only.
- **i18n-aware auth errors**: Firebase auth errors are translated through the dictionary system rather than hardcoded strings.

## Constraints

- Protected routes must call `verifyAuth()` first and handle the `authenticated: false` case via `unauthorizedResponse()`.
- Required environment variables must be validated before use; missing config results in a distinct 500 response rather than a cryptic crash.
- No `throw` statements propagate beyond route handlers — all errors are caught and converted to JSON responses.