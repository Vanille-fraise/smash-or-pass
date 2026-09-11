---
kind: error_handling
name: Next.js API Route Error Handling with Centralized Auth and i18n-Backed Firebase Errors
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

The codebase uses a lightweight, per-route error handling pattern built on Next.js App Router server routes. There is no centralized error class hierarchy or global error middleware; instead, each route handler validates inputs, returns typed `NextResponse.json` objects with an `error` field and an explicit HTTP status code, and wraps risky operations in `try/catch` blocks that log via `console.error` and return a generic 500 response. Client-side authentication errors from Firebase are mapped to user-friendly messages through a dedicated helper.

## Key files and packages

- `src/lib/auth.ts` — central auth verification returning a discriminated union `{ authenticated: true, ... } | { authenticated: false; error: string }`, plus a shared `unauthorizedResponse()` helper that builds a 401 JSON response.
- `src/lib/firebaseAuthErrorMessage.ts` — maps Firebase Auth error codes (e.g. `auth/invalid-login-credentials`, `auth/network-request-failed`) to localized message keys, falling back to English defaults defined in `DEFAULT_AUTH_ERROR_MESSAGES`. Uses the project's i18n dictionary type (`../dictionaries/en.json["auth"]["errors"]`).
- `src/app/api/contact-report/route.ts` — example route that validates environment variables by throwing `Error` with a distinctive prefix, validates form fields, and catches errors to return 400/413/500 responses.
- `src/app/api/dashboard/drilldown/route.ts` — admin-only route that gates access via `verifyAuth` + admin email check and returns 404 for unauthorized callers.
- `src/app/api/dashboard/moderation-verify/route.ts` — another admin route using the same auth gate and returning domain-specific 400/404 validation errors.
- `src/app/not-found.tsx` — client-side 404 page that shows a toast and redirects to home after the loader animation completes.

## Architecture and conventions

**Server routes (API layer)**
- Input validation is done inline at the top of each handler, returning `NextResponse.json({ error: "..." }, { status: 400 })` for missing/invalid parameters.
- Authorization is handled uniformly: call `verifyAuth(request)` first; if not authenticated, return `unauthorizedResponse(authResult.error)` (401). Admin-only routes additionally compare `authResult.email` against `process.env.ADMIN_EMAIL` and return 404 for non-admins.
- Environment variable requirements use a small `getRequiredEnvValue(name)` helper that throws `new Error("Missing required environment variable: <name>")`; callers catch this specific message prefix to return a user-facing 500 (see contact report route).
- All I/O-bound or exception-prone blocks are wrapped in `try/catch`; caught errors are logged with `console.error(...)` and converted into a generic `{ error: "Internal Server Error" }` 500 response. No stack traces are leaked to clients.
- Validation errors consistently use 400, authorization failures 401/404, payload size issues 413, and unexpected failures 500.

**Client-side / auth flow**
- Firebase Auth errors thrown by the SDK are never surfaced raw. Instead, `getFirebaseAuthErrorMessage(error, authDictionary?)` extracts the `code` property, looks it up in `FIREBASE_AUTH_ERROR_MESSAGE_KEYS`, and resolves either a localized message from the current language dictionary or a hardcoded default in `DEFAULT_AUTH_ERROR_MESSAGES`. This keeps UI copy consistent and translatable.

**Not found pages**
- A single `src/app/not-found.tsx` client component handles unknown routes, showing a toast and redirecting to the home page once the loader cycle finishes.

## Conventions and constraints observed

- **No custom error classes**: Errors are plain `Error` instances or ad-hoc strings; there is no shared base error type across modules.
- **Every route handler is self-contained**: Each route performs its own auth check, input validation, and error wrapping rather than relying on middleware or an error-handling library.
- **Consistent response shape**: Client-facing errors use `{ error: string }` as the body key, paired with an explicit HTTP status — this is the de facto contract between server routes and their callers.
- **Environment misconfiguration is treated as a recoverable server error**: Missing SMTP/config env vars throw, then are caught and translated into a friendly 500 message rather than crashing the process.
- **Admin endpoints hide 404 for unauthorized callers**: Rather than returning 401, admin-only routes return 404 when the caller lacks permission, reducing information leakage about protected endpoints.
- **User-facing messages are localized where possible**: Firebase auth errors go through the i18n-aware mapper; other routes currently hard-code English strings but follow the same pattern of short, actionable messages.