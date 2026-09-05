---
kind: error_handling
name: Error Handling in Next.js API Routes and Client Components
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/lib/accountUpgrades.ts
    - src/app/api/reviews/route.ts
    - src/app/api/smash-lists/route.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/not-found.tsx
    - src/lib/validators.ts
---

## Overview

This Next.js full-stack application uses a pragmatic, route-level error handling strategy with no centralized error class hierarchy or global middleware. Errors are handled inline within each API route using `try/catch` blocks that return standardized JSON responses via `NextResponse.json`, while client-side errors use React state and toast notifications.

## Server-Side Error Patterns

### API Route Error Responses
Every API route follows the same pattern: validate inputs early and return `NextResponse.json({ error: "..." }, { status: ... })` for client errors (400/401/403/404), and wrap business logic in `try/catch` blocks that log to `console.error` and return a generic 500 response:

- **Validation errors**: Return 400 with descriptive messages (e.g., `"Missing required fields"`, `"listId is required"`, `"Invalid type parameter"`).
- **Auth failures**: Use the shared `unauthorizedResponse()` helper from `src/lib/auth.ts` which returns a 401 `Response` with `{ error }`.
- **Authorization failures**: Explicitly check ownership (e.g., `authResult.userId !== userId`) and return 403 with `"You can only fetch your own reviews/lists"`.
- **Not found**: Return 404 for missing resources (e.g., `"Review not found"`, `"Not Found"`).
- **Unexpected errors**: Catch-all `catch` blocks log the full error object and stack, then return `{ error: "Internal Server Error" }` with status 500.

### Authentication Error Handling
The `verifyAuth` function in `src/lib/auth.ts` returns a discriminated union `AuthResult` — either `{ authenticated: true, userId, email, isAnonymous, signInProvider }` or `{ authenticated: false, error }`. Callers must check `authResult.authenticated` before proceeding; failing auth short-circuits via `unauthorizedResponse(authResult.error)`.

### Firebase Auth Error Mapping
Client-side Firebase authentication errors are mapped to user-friendly messages through `src/lib/firebaseAuthAuthErrorMessage.ts`. It defines a constant map of Firebase error codes (e.g., `auth/email-already-in-use`, `auth/too-many-requests`) to localized message keys, falling back to `DEFAULT_AUTH_ERROR_MESSAGES.generic` for unknown codes. This supports i18n via the app's dictionary system.

### Custom Domain Errors
A single custom error class exists: `GuestUpgradeError extends Error` in `src/lib/accountUpgrades.ts`, carrying a `status` property (400/404) used during guest account upgrades. It is thrown from `mergeGuestUserData` for invalid inputs (same source/target IDs, non-guest source, missing guest profile).

### Client-Side Not Found
The root `src/app/not-found.tsx` component shows a spinner, displays a toast notification (`"Page doesn't exist, redirected to home"`), and redirects to the default locale home page after a brief delay.

## Conventions Observed

1. **No global error boundary or middleware** — each route handles its own errors.
2. **Consistent JSON error shape** — responses use `{ error: string }` as the standard error envelope.
3. **HTTP status codes are explicit** — 400 for validation, 401 for unauthenticated, 403 for unauthorized, 404 for not found, 500 for server errors.
4. **Errors are logged before responding** — catch blocks call `console.error` with the error object and sometimes the request body for debugging.
5. **Environment variable validation throws immediately** — e.g., `throw new Error('Missing required environment variable: ...')` at module load time in `contact-report/route.ts`.
6. **Input validation happens at the route boundary** — query params, body fields, and auth checks are validated before any database calls.
7. **No structured logging framework** — all server logs go to stdout via `console.error`.
8. **No panic/recover pattern** — Node.js exceptions are caught by route-level try/catch blocks.

## Constraints

- There is no shared base error class across the codebase beyond `GuestUpgradeError`.
- There is no Zod or similar schema validation library — input validation is done with manual checks and simple regex (`isValidUsername` in `validators.ts`).
- There is no centralized error reporting or monitoring integration visible in the code.
- The `contact-report` route throws `Error` for missing env vars rather than returning a response, relying on Next.js's built-in error handler for those cases.