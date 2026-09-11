---
kind: error_handling
name: Error Handling in Next.js API Routes and Libraries
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/lib/gemini.ts
    - src/lib/r2.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/not-found.tsx
---

## Overview

This Next.js full-stack application uses a pragmatic, route-level error handling strategy with no centralized error class hierarchy or global middleware. Errors are handled inline inside each `app/api/.../route.ts` handler using `try/catch`, returning `NextResponse.json({ error: "..." }, { status })` for client-facing errors and throwing `new Error(...)` for configuration/runtime failures that bubble up to the framework.

## API Route Error Patterns

- **Validation errors** return 400 with a descriptive message:
  - `{ error: "listId is required" }`, `{ error: "cardId is required" }`, `{ error: "Invalid type parameter" }`, etc.
  - Payload-size validation returns 413 (e.g. contact form attachments exceeding `CONTACT_EMAIL_TOTAL_PAYLOAD_MAX_BYTES`).
- **Auth failures** use a shared helper `unauthorizedResponse(message)` from `src/lib/auth.ts` which returns a plain `Response` with status 401 and `{ error }` body.
- **Not found** routes early-return `{ error: "Not Found" }` at status 404.
- **Unexpected server errors** fall through to a catch block that logs via `console.error` and returns `{ error: "Internal Server Error" }` at status 500.
- **Environment misconfiguration** throws typed `new Error("Missing required environment variable: ...")` from `getRequiredEnvValue()`; callers catch it and map it to a user-friendly 500 response (e.g. "Contact email delivery is not configured.").

Example: `src/app/api/contact-report/route.ts` validates topic/message/attachments, then wraps the whole handler in `try/catch`; config errors are distinguished from generic SMTP failures.

## Authentication & Authorization Errors

`src/lib/auth.ts` defines an `AuthResult` discriminated union:
```ts
type AuthResult =
  | { authenticated: true; userId; email; isAnonymous; signInProvider }
  | { authenticated: false; error: string };
```
`verifyAuth()` parses the Firebase ID token and returns either success or a human-readable error string (`"Missing or invalid Authorization header"`, `"Auth not configured"`, `"Invalid or expired token"`). Callers check `authResult.authenticated` and short-circuit with `unauthorizedResponse(authResult.error)`. This avoids throwing exceptions for auth failures and keeps them as normal control flow.

## Third-Party / External Service Errors

- **Firebase Auth (client-side)**: `src/lib/firebaseAuthErrorMessage.ts` maps Firebase `AuthError.code` values (e.g. `auth/email-already-in-use`, `auth/too-many-requests`) to localized user messages via a dictionary keyed by `errors.*` from the i18n JSON files. Unknown codes fall back to `errors.generic`.
- **Gemini moderation**: `src/lib/gemini.ts` catches fetch/API errors and returns a `ModerationResult` with `appropriate: true, error: true, reason: "API error - could not verify content"` — treating external failures as non-blocking so moderation can be skipped gracefully.
- **Cloudflare R2**: `src/lib/r2.ts` uses an `assertR2Configured()` guard that throws if credentials/bucket/env vars are missing. Network failures on upload/delete throw `Error` with the HTTP status embedded in the message; callers log and rethrow.

## Database / Repository Layer

The Drizzle ORM layer (`src/db/repositories/*.ts`) does not define custom error types. Failures propagate as thrown exceptions from `db.query.*` / `db.update.*` calls. Route handlers wrap these in `try/catch` blocks and convert them to 500 responses. There is no repository-level error wrapping or sentinel error objects.

## Frontend / Client-Side Errors

- **404 pages**: `src/app/not-found.tsx` shows a spinner, displays a toast, and redirects to the home page after a short delay.
- **Notifications**: The app uses a `NotificationContext` / `useNotification` hook pattern (inferred from component usage) to surface user-facing messages rather than alerts.
- **No global error boundary** was found in the visible codebase; errors are handled per-route or per-component.

## Conventions Observed

1. Every API route returns a JSON object with an `error` field for failure cases — never raw exception dumps to the client.
2. Status codes are explicit: 400 for bad input, 401 for auth, 404 for missing resources, 413 for oversized payloads, 500 for server errors.
3. Configuration errors are surfaced by throwing `Error` with a clear message, then caught at the route level and mapped to a user-friendly 500.
4. External service failures are treated as soft failures where possible (Gemini moderation returns `error: true` instead of throwing), allowing the feature to degrade gracefully.
5. User-visible error messages are kept out of business logic and surfaced via i18n dictionaries (Firebase auth) or hardcoded strings in routes.
6. No `throw new CustomError(...)` classes exist — all errors are plain `Error` instances or structured result objects like `AuthResult` and `ModerationResult`.