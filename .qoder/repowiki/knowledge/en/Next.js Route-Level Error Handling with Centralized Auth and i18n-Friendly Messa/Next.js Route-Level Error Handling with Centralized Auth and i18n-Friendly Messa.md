---
kind: error_handling
name: Next.js Route-Level Error Handling with Centralized Auth and i18n-Friendly Messages
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/api/moderation/check-card/route.ts
    - src/app/api/moderation/check-list/route.ts
    - src/app/not-found.tsx
---

## What system/approach is used

The codebase uses a lightweight, route-centric error handling strategy built on Next.js App Router server routes. There is no centralized error class hierarchy or global middleware; instead, each API route validates inputs, returns typed `NextResponse.json({ error: ... })` responses with explicit HTTP status codes, and wraps async operations in `try/catch` blocks that log via `console.error` and return generic 500 responses. Client-side authentication errors are surfaced through a discriminated union type rather than exceptions.

## Key files and packages

- **`src/lib/auth.ts`** — Defines the `AuthResult` discriminated union (`{ authenticated: true, userId, email, isAnonymous, signInProvider } | { authenticated: false, error: string }`) and exports `verifyAuth(request)` plus a shared `unauthorizedResponse(message)` helper that returns a 401 `Response`. This is the single source of truth for auth failure propagation to routes.
- **`src/lib/firebaseAuthErrorMessage.ts`** — Maps Firebase Auth error codes (e.g. `auth/email-already-in-use`, `auth/invalid-login-credentials`) to user-facing message keys, which are then resolved against an i18n dictionary (`../dictionaries/en.json`). Provides a default English fallback. Used to translate low-level auth failures into localized UI messages.
- **`src/app/api/contact-report/route.ts`** — Representative example of input validation returning 400/413 JSON errors, environment variable validation throwing `Error` with a distinctive prefix (`Missing required environment variable: ...`), and a top-level `catch` block that logs and returns either a configured-missing 500 or a generic failure 500.
- **`src/app/not-found.tsx`** — The Next.js 404 page; it shows a toast and redirects to home after the loader cycle completes, demonstrating client-side error presentation.
- Other API routes (`dashboard/drilldown`, `dashboard/moderation-verify`, `moderation/check-card`, `moderation/check-list`, `migrate-images-v2`) follow the same pattern: early `verifyAuth` + `unauthorizedResponse`, parameter validation returning `{ error }` with 400/404, and `catch` blocks logging via `console.error` before returning 500.

## Architecture and conventions

1. **Server routes as error boundaries.** Each `route.ts` file is its own boundary. Validation failures return structured JSON with an `error` field and an appropriate HTTP status (400 for bad input, 401 for unauthorized, 404 for not found, 413 for oversized payloads, 500 for unexpected failures). There is no global error handler middleware; unhandled rejections bubble to Next.js's default error response.

2. **Authentication errors are non-exceptional.** `verifyAuth` never throws; it resolves to the `AuthResult` union. Callers check `authResult.authenticated` and call `unauthorizedResponse(authResult.error)` to produce a 401. This keeps auth failures composable and testable without try/catch.

3. **Environment configuration errors throw.** `getRequiredEnvValue` throws `new Error('Missing required environment variable: X')` when env vars are absent. Routes catch these at the top level and map them to a friendly 500 (`Contact email delivery is not configured.`) by checking `error.message.startsWith('Missing required environment variable')`.

4. **Firebase Auth errors are localized.** When client-side code catches a Firebase `AuthError`, it passes the error to `getFirebaseAuthErrorMessage`, which extracts the `code`, maps it to a message key via `FIREBASE_AUTH_ERROR_MESSAGE_KEYS`, and resolves the message from the active i18n dictionary or a hardcoded default. This ensures users see consistent, translated messages regardless of the underlying SDK error.

5. **Logging convention.** All `catch` blocks use `console.error('<context> error:', error)` with a route-specific prefix (e.g. `Dashboard drilldown error:`, `Moderation verify error:`). No structured logger is used; this is the de facto observability mechanism.

6. **Client-side 404 UX.** The root `not-found.tsx` renders a minimal page, shows a toast (`Page doesn't exist, redirected to home`), and uses `router.replace` to navigate back to the home page once the card loader animation settles — avoiding mid-animation redirects.

## Conventions and constraints

- **Every API route returns JSON with an `error` field on failure.** Observed across all routes under `src/app/api/*`; there are no bare `throw`s outside of env-validation helpers.
- **HTTP status codes are explicit per error kind:** 400 for missing/invalid parameters, 401 for auth failures, 404 for unknown endpoints or resources, 413 for payload size violations, 500 for internal/server errors.
- **Auth failures go through `unauthorizedResponse`**, not ad-hoc `NextResponse.json` with 401 — ensuring consistent content-type and shape.
- **No custom error classes or sentinel errors** are defined in the codebase; errors are represented as plain `Error` instances or strings inside the `AuthResult` union.
- **i18n applies to user-visible error messages** for auth flows via the dictionary lookup; other route error messages are currently hardcoded English strings.
- **There is no global error boundary** for React components beyond the built-in Next.js `not-found.tsx` and `error.tsx` (if present); client-side error handling is mostly limited to the 404 page shown here.