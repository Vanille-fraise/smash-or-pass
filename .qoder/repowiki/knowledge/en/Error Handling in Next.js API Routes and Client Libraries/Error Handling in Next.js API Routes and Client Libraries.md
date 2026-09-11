---
kind: error_handling
name: Error Handling in Next.js API Routes and Client Libraries
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/firebaseAuthErrorMessage.ts
    - src/lib/accountUpgrades.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/moderation/check-card/route.ts
    - src/app/api/moderation/check-list/route.ts
    - src/app/api/preview/parallax/file/[...path]/route.ts
    - src/app/not-found.tsx
    - src/db/index.ts
    - src/lib/imageUpload.ts
    - src/lib/cardImagePipeline.ts
---

## What system/approach is used

The codebase uses a pragmatic, per-route error handling strategy built on Node/Next.js primitives — no centralized error framework or global middleware. Errors are handled by:
- Throwing `Error` (and one custom subclass) from library functions to signal failures up the call stack.
- Wrapping each Route Handler body in a `try/catch` that logs via `console.error` and returns a JSON `{ error }` response with an appropriate HTTP status.
- Returning structured validation errors directly as `NextResponse.json({ error: "..." }, { status })` for client input problems.
- A dedicated Firebase Auth error-to-user-message mapper (`src/lib/firebaseAuthErrorMessage.ts`) that translates Firebase SDK error codes into i18n-friendly user-facing strings.
- A root `not-found.tsx` page that renders a friendly fallback and redirects to home after a short animation.

There is no global error boundary, no custom `Error` base class hierarchy, no Zod-style schema-driven validation returning typed error unions, and no `unhandledrejection` handler.

## Key files and packages

- `src/lib/firebaseAuthErrorMessage.ts` — centralizes mapping of Firebase Auth error codes to localized message keys; provides `getFirebaseAuthErrorMessage(error, authDictionary?)`.
- `src/lib/accountUpgrades.ts` — defines the only custom error class in the repo: `class GuestUpgradeError extends Error { ... }` carrying a numeric HTTP status code alongside the message.
- `src/app/api/contact-report/route.ts` — representative route: validates env vars via `throw new Error(...)`, validates form fields with early `NextResponse.json(..., { status: 400/413 })`, wraps the whole handler in `try/catch`, and special-cases missing SMTP env vars to return a sanitized 500.
- `src/app/api/dashboard/drilldown/route.ts`, `src/app/api/moderation/check-card/route.ts`, `src/app/api/moderation/check-list/route.ts`, `src/app/api/preview/parallax/file/[...path]/route.ts` — all follow the same pattern: auth check → input validation → business logic wrapped in `try/catch` → generic `{ error: "Internal Server Error" }` 500 response.
- `src/app/not-found.tsx` — client-side 404 page that shows a toast and redirects to the default locale home.
- `src/db/index.ts` — throws immediately at module load if `DATABASE_URL` is missing, failing fast before any request.
- `src/lib/imageUpload.ts`, `src/lib/cardImagePipeline.ts`, `src/lib/parallaxPreview.ts`, `src/lib/r2.ts`, `src/lib/colorUtils.ts`, `src/lib/imageProcessing.ts` — throw descriptive `Error` messages for network, upload, canvas, and image-loading failures; callers handle them via try/catch in their routes.

## Architecture and conventions

1. **Per-route try/catch** — Every server action that performs I/O (database, external APIs, file system, email transport) is wrapped in its own `try/catch`. The catch block always logs with `console.error("<context>", error)` and returns a uniform `{ error: "..." }` JSON response with a 500 status. No unhandled promise rejections are expected to escape route handlers.

2. **Early validation returns 4xx** — Missing required fields, invalid MIME types, oversized attachments, and bad parameters are detected synchronously and returned as `NextResponse.json({ error: "..." }, { status: 400 | 413 })`. This keeps error responses explicit and avoids entering the try/catch path.

3. **Environment variable validation via helper** — `contact-report/route.ts` defines `getRequiredEnvValue(name)` which throws `new Error(`Missing required environment variable: ${name}`)`. Callers can then inspect `error.message.startsWith("Missing required environment variable")` in their catch blocks to produce a user-safe 500 message instead of leaking env names.

4. **Custom domain-specific error type** — `GuestUpgradeError` extends `Error` and stores both a human-readable message and an HTTP status code (e.g. 400, 404). It is thrown from `mergeGuestUserData` and intended to be caught by the caller to translate into an appropriate response. This is the only place in the repo where a typed error class is used to carry structured failure information.

5. **Firebase Auth error localization** — `firebaseAuthErrorMessage.ts` maintains a closed map `FIREBASE_AUTH_ERROR_CODES` → `messageKey` → i18n dictionary key, falling back to `DEFAULT_AUTH_ERROR_MESSAGES` when a code has no mapping or when the error object lacks a `code` property. Consumers call `getFirebaseAuthErrorMessage(error, authDictionary)` to get a safe user-facing string.

6. **Client-side 404 UX** — The root `not-found.tsx` is a React client component that renders a loading card animation, shows a toast saying "Page doesn't exist, redirected to home", and calls `router.replace` once the animation completes. It does not use a Next.js `error.tsx` boundary.

7. **Defense-in-depth for file serving** — The preview file route rejects non-development environments, rejects paths containing `..` or null bytes, resolves the target path and verifies it stays under `local-work/parallax`, and serves only `.png` files. Any failure returns 404 rather than leaking filesystem details.

## Conventions and constraints

- **Route handlers must wrap their bodies in try/catch** — observed consistently across every API route in `src/app/api/*`; this is enforced by code review practice rather than linting.
- **User-visible errors must never leak internal details** — env var names, stack traces, and raw error objects are stripped; only the sanitized messages shown in `contact-report/route.ts`'s catch block are returned to clients.
- **Validation errors use explicit HTTP status codes** — 400 for malformed input, 404 for missing resources, 413 for oversized payloads, 500 for unexpected server failures. There is no shared `HttpError` type enforcing this; it is a convention followed manually.
- **Database connection failures fail fast** — `src/db/index.ts` throws at import time if `DATABASE_URL` is absent, so misconfiguration is caught before any request is served.
- **No global error middleware or Next.js `error.tsx`** — errors are handled locally per route; there is no application-wide error boundary or centralized logging pipeline beyond `console.error`.
- **Custom errors should extend `Error` and carry a status** — demonstrated by `GuestUpgradeError`; this is the only established pattern for typed domain errors in the codebase.