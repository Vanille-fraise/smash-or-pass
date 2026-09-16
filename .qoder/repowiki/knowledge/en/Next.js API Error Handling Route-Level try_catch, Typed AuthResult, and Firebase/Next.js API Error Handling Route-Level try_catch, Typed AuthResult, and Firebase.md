---
kind: error_handling
name: 'Next.js API Error Handling: Route-Level try/catch, Typed AuthResult, and Firebase Error Mapping'
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/lib/accountUpgrades.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/api/dashboard/route.ts
    - src/app/not-found.tsx
---

## What system/approach is used

The codebase uses a lightweight, route-centric error handling approach built on Next.js App Router server routes. There is no centralized error middleware or global error boundary for API routes; instead, each `src/app/api/**/route.ts` file wraps its handler in a local `try/catch` block and returns `NextResponse.json({ error: "..." }, { status })`. Client-side authentication errors are surfaced through a typed discriminated union (`AuthResult`) rather than exceptions, and Firebase Auth error codes are mapped to user-friendly messages via a dedicated mapper.

## Key files and packages

- `src/lib/auth.ts` — defines the `AuthResult` discriminated union (`authenticated: true | false`) and the `verifyAuth(request)` helper that validates Firebase ID tokens. It also exports `unauthorizedResponse(message)`, a small helper returning a `401` JSON response.
- `src/lib/firebaseAuthErrorMessage.ts` — maps Firebase Auth error codes (e.g. `auth/email-already-in-use`, `auth/too-many-requests`) to i18n dictionary keys with fallback defaults, so UI can display localized auth failure messages.
- `src/lib/accountUpgrades.ts` — defines a custom domain error class `GuestUpgradeError extends Error` that carries both a message and an HTTP status code (e.g. `400`, `404`), thrown from business logic and caught by callers.
- `src/app/not-found.tsx` — the Next.js app-level 404 page; it shows a toast and redirects to home after the loader animation finishes.
- `src/app/api/contact-report/route.ts` — representative example of the pattern: per-route validation returning `NextResponse.json({ error }, { status: 400|413 })`, environment-variable validation throwing `new Error("Missing required environment variable: ...")`, and a top-level `catch` that logs via `console.error` and returns a sanitized `500` JSON response, with special-casing for missing SMTP env vars.
- Other API routes (`dashboard/drilldown/route.ts`, `dashboard/moderation-verify/route.ts`, `dashboard/route.ts`) follow the same shape: early parameter validation → `NextResponse.json({ error }, 400|404)` → `try/catch` → generic `500`.

## Architecture and conventions

1. **Route-local try/catch**: Every mutating or I/O-heavy API handler wraps its body in `try { ... } catch (error) { console.error(...); return NextResponse.json({ error: "Internal Server Error" }, { status: 500 }); }`. Errors are never re-thrown upward; they are collapsed into a uniform `{ error }` JSON envelope.
2. **Validation failures use 4xx with `{ error }`**: Missing fields, invalid types, too many/large attachments, and domain preconditions all return `NextResponse.json({ error: "..." }, { status: 400|404|413 })`. The field name is always `error` and the value is a plain English string.
3. **Authentication is returned, not thrown**: `verifyAuth` returns `{ authenticated: false, error }` instead of throwing, so callers explicitly check `authResult.authenticated` and call `unauthorizedResponse(authResult.error)` to produce a `401`.
4. **Environment misconfiguration throws early**: `getRequiredEnvValue` throws `new Error("Missing required environment variable: X")`; the route catches this and converts it to a user-facing `500` message (`"Contact email delivery is not configured."`).
5. **Domain-specific error classes**: `GuestUpgradeError extends Error` carries a numeric HTTP status alongside the message, allowing business-layer functions to signal client vs server errors without leaking DB internals.
6. **Firebase Auth errors are normalized**: `getFirebaseAuthErrorMessage` translates raw Firebase `AuthError.code` strings into i18n-safe message keys, falling back to a `generic` default. This keeps UI code free of Firebase-specific error strings.
7. **No global error middleware**: There is no `src/app/error.tsx` or `src/app/global-error.tsx` for API routes; error shaping lives at the route level. The only app-level error UI is the `not-found.tsx` page.
8. **Logging convention**: Unhandled errors are logged with `console.error("...")` before returning a sanitized response. No structured logger or external service is used.

## Conventions and constraints

- Every API route must return a JSON object with an `error` key for failure responses; success responses omit it (e.g. `{ success: true }`).
- Validation errors use HTTP 400/404/413 with human-readable messages; internal/server errors collapse to 500 with the literal message `"Internal Server Error"` (or a domain-specific variant like `"Failed to send your report."`).
- Authentication failures go through `verifyAuth` + `unauthorizedResponse`; do not return 401 directly from routes.
- Environment variables required by a route are validated at startup of the handler via `getRequiredEnvValue`, which throws; routes must catch and translate these into user-friendly 500s.
- Custom domain errors should extend `Error` and carry an HTTP status (as `GuestUpgradeError` does) so callers can map them to appropriate responses.
- Firebase Auth errors must be passed through `getFirebaseAuthErrorMessage` to obtain i18n-safe messages; raw Firebase codes should not be shown to users.
- The `not-found.tsx` page is the single place for 404 UX; it auto-transitions to the home page after the loader cycle completes.