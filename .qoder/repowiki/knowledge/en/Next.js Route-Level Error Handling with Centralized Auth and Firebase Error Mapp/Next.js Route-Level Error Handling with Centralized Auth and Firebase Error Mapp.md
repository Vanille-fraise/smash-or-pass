---
kind: error_handling
name: Next.js Route-Level Error Handling with Centralized Auth and Firebase Error Mapping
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
    - src/lib/validators.ts
---

## What system/approach is used

This Next.js application handles errors at two layers:

1. **Server-side (API routes)** — Each `src/app/api/**/route.ts` handler validates input, checks auth via a shared `verifyAuth` helper, and returns user-facing JSON error responses using `NextResponse.json({ error: "..." }, { status })`. Unhandled exceptions are caught in per-route `try/catch` blocks that log the error and return a generic 500 `{ error: "Internal Server Error" }`.
2. **Client-side** — A global `src/app/not-found.tsx` page shows a toast and redirects to home when a route does not exist. There is no centralized client-side error boundary or global error handler beyond this file.

There is no custom error class hierarchy, no `zod`/`yup` validation libraries, and no structured logging framework. Errors are plain `Error` objects thrown from helpers and caught inline.

## Key files and packages

- `src/lib/auth.ts` — Defines the `AuthResult` discriminated union (`authenticated: true` with user fields vs `authenticated: false` with an `error` string) and exports `verifyAuth(request)` plus `unauthorizedResponse(message)` returning a 401 `Response`.
- `src/lib/firebaseAuthErrorMessage.ts` — Maps Firebase Auth error codes (e.g. `auth/email-already-in-use`, `auth/too-many-requests`) to i18n message keys via `FIREBASE_AUTH_ERROR_MESSAGE_KEYS`, falling back to `DEFAULT_AUTH_ERROR_MESSAGES` and then to `authDictionary.errors.generic`. Exposed as `getFirebaseAuthErrorMessage(error, authDictionary?)`.
- `src/app/api/contact-report/route.ts` — Representative API route: throws `new Error("Missing required environment variable: ...")` for missing SMTP config, validates form data and returns 400/413 JSON errors, and wraps the whole handler in `try/catch` to map env-missing errors to a friendly 500 message.
- `src/app/api/dashboard/drilldown/route.ts` and `src/app/api/dashboard/moderation-verify/route.ts` — Admin-only routes that check `ADMIN_EMAIL` against the verified token and return 404/400/500 JSON errors; each has its own `try/catch` + `console.error` fallback.
- `src/app/not-found.tsx` — Client-side 404 page showing a toast and redirecting after the loader cycle completes.
- `src/lib/validators.ts` — Minimal server-side validator (`isValidUsername`) paired with a constant `USERNAME_RULES_MESSAGE` used by callers to return a 400 error.

## Architecture and conventions

- **Auth is centralized**: Every protected route calls `verifyAuth(request)` first. If `!authResult.authenticated`, it returns either `unauthorizedResponse(authResult.error)` (401) or a 404 (admin-only endpoints), never leaking internal auth details.
- **Input validation returns typed HTTP errors**: Missing fields → 400 `{ error: "..." }`; too-large attachments → 413; unknown query param → 400 `{ error: "Invalid type parameter" }`.
- **Environment configuration failures throw early**: `getRequiredEnvValue(name)` throws `new Error("Missing required environment variable: <name>")` which is caught by the route's `catch` block and translated into a user-friendly 500 response (`"Contact email delivery is not configured."`).
- **Unhandled runtime errors are swallowed**: Each route wraps its body in `try/catch`, logs via `console.error(...)`, and returns a fixed `{ error: "Internal Server Error" }` with status 500. No stack traces are sent to clients.
- **Firebase Auth errors are localized**: Callers pass the raw Firebase `AuthError` to `getFirebaseAuthErrorMessage`, which maps the SDK code to a dictionary key and resolves through i18n dictionaries before falling back to English defaults.
- **No global middleware or error boundary**: Error handling lives inside individual route handlers and the single `not-found.tsx` page. There is no `src/app/error.tsx` or `src/app/global-error.tsx`.

## Conventions and constraints observed

- All API error responses use the shape `{ error: string }` (or `{ ok: true }` / `{ success: true }` for success). Clients should expect an `error` field on non-success responses.
- Validation failures consistently use HTTP 400; authorization failures use 401 via `unauthorizedResponse` or 404 for admin-only endpoints; payload-size violations use 413; unexpected server failures use 500.
- Environment variables are treated as fatal at startup of a handler: missing SMTP_* / CONTACT_EMAIL values cause an immediate `throw new Error(...)` rather than a graceful fallback.
- Admin-only routes gate access by comparing the verified token's email against `process.env.ADMIN_EMAIL`; mismatches return 404 rather than 403.
- The only client-side error UX is the `not-found.tsx` page, which displays a toast and redirects to the home page after the loader overlay finishes a cycle.
- No `panic`/`recover` equivalent exists (Node.js convention); uncaught exceptions would crash the process, but every route handler shown explicitly catches them.