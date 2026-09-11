---
kind: error_handling
name: Error Handling in Next.js App — Route-Level JSON Errors, Firebase Auth Mapping, and Client Toasts
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/context/NotificationContext.tsx
    - src/app/not-found.tsx
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
---

## What system/approach is used

The codebase uses a lightweight, ad-hoc error-handling approach built on top of Next.js App Router server routes and React client components. There is no centralized error class hierarchy, no custom `Error` subclasses, and no global error boundary or middleware. Errors are handled at three levels:

1. **Server routes** (`src/app/api/**/route.ts`) return structured JSON responses with an `error` field and an HTTP status code (400, 401, 404, 413, 500). Validation failures use 400; auth failures use 401 via a shared helper; missing resources use 404; configuration/runtime failures use 500.
2. **Client-side notifications** are surfaced through a `NotificationContext` (`src/context/NotificationContext.tsx`) that renders toast messages typed as `"success" | "error" | "info"`, auto-dismissed after `NOTIFICATION_DURATION_MS`.
3. **Firebase Authentication errors** are mapped to user-friendly messages via `src/lib/firebaseAuthErrorMessage.ts`, which translates Firebase `auth/*` error codes into localized dictionary keys with fallback defaults.

There is no `try/catch`-free zone: most route handlers wrap their body in `try { ... } catch (error) { console.error(...); return NextResponse.json({ error: "..." }, { status: 500 }) }`, and environment-variable validation throws early so callers can distinguish misconfiguration from runtime failures.

## Key files and packages

- `src/lib/auth.ts` — Central `verifyAuth(request)` function returning a discriminated union `{ authenticated: true; ... } | { authenticated: false; error: string }`, plus `unauthorizedResponse()` for 401s.
- `src/lib/firebaseAuthErrorMessage.ts` — Maps Firebase `auth/*` error codes to i18n message keys and default English strings.
- `src/context/NotificationContext.tsx` — Global `showNotification(message, type?)` context used by client components to surface success/error/info toasts.
- `src/app/not-found.tsx` — Custom Next.js 404 page that shows a toast and redirects to home after the loader animation completes.
- `src/app/api/contact-report/route.ts` — Representative server route showing input validation, env-var validation, attachment size checks, and a single `catch` block that distinguishes missing-env vs generic failure.
- `src/app/api/dashboard/drilldown/route.ts` and `src/app/api/dashboard/moderation-verify/route.ts` — Admin-only routes using `verifyAuth` + admin-email check, returning uniform `{ error }` JSON responses.
- `src/components/ReportBugModal.tsx`, `src/components/CompleteProfileModal.tsx`, `src/components/EditProfileModal.tsx` — Client-side forms that throw `Error` objects (e.g. username rule violations) which are caught by calling code and surfaced via the notification context.

## Architecture and conventions

### Server routes
- Every mutating or data-fetching route calls `verifyAuth(request)` first. If unauthenticated, it returns `unauthorizedResponse(authResult.error)` (a `Response` with status 401 and `{ error }`).
- Admin-only routes additionally compare `authResult.email` against `process.env.ADMIN_EMAIL`; mismatches return 404 rather than leaking auth state.
- Input validation is done inline with early `return NextResponse.json({ error: "..." }, { status: 400 })` for each missing/invalid field (topic, message, attachments, listId, userId, entryId, type).
- Environment variables are validated eagerly via `getRequiredEnvValue(name)` which throws `new Error("Missing required environment variable: <name>")`. Callers catch this and return a sanitized 500 (`"Contact email delivery is not configured."`).
- All I/O blocks are wrapped in `try/catch`; the catch logs via `console.error` and returns a generic `{ error: "Internal Server Error" }` with status 500. No stack traces leak to clients.
- Successful responses use plain JSON without an `error` field (`{ ok: true }`, `{ success: true }`, `{ cards: [...] }`).

### Client components
- User-facing errors are pushed onto the `NotificationContext` as `type: "error"` toasts. Successes use `"success"`, informational messages use `"info"`.
- Context hooks throw when used outside their provider (e.g. `useGlobalNotification`, `useEmoji`), enforcing correct component tree usage.
- The custom 404 page (`src/app/not-found.tsx`) shows a toast and redirects to `/home` after the loader cycle finishes, avoiding mid-animation navigation.

### Firebase auth error mapping
- `FIREBASE_AUTH_ERROR_CODES` lists every supported `auth/*` code.
- `FIREBASE_AUTH_ERROR_MESSAGE_KEYS` maps multiple Firebase codes to a single user-facing key (e.g. `INVALID_CREDENTIAL`, `INVALID_LOGIN_CREDENTIALS`, `USER_NOT_FOUND`, `WRONG_PASSWORD` all map to `invalid_credentials`).
- `getFirebaseAuthErrorMessage(error, authDictionary?)` resolves the code, looks up the i18n key, falls back to `DEFAULT_AUTH_ERROR_MESSAGES`, and finally to the `generic` fallback.

## Conventions and constraints

- **Uniform error shape**: API responses always carry an `error` string field on failure; there is no unified error object schema beyond that one property.
- **Status-code discipline**: 400 for bad input, 401 for missing/invalid token, 404 for unknown resource or unauthorized admin access, 413 for oversized attachments, 500 for unexpected server failures.
- **No raw exceptions reach clients**: Every route catches its own errors and converts them to JSON; only configuration-time `throw new Error(...)` is allowed inside helpers like `getRequiredEnvValue`.
- **Admin endpoints hide auth failures as 404**: `drilldown` and `moderation-verify` return 404 when the caller is not the admin, preventing enumeration of admin accounts.
- **User-visible messages are i18n-ready**: Firebase auth errors resolve through the same dictionary mechanism used elsewhere (`en.json`, `fr.json`, etc.), with hardcoded English defaults.
- **Toast-based feedback is the sole client error UI**: There are no alert dialogs or modals for transient errors; everything goes through `showNotification` with a fixed duration.
- **No global error boundary or Next.js `error.tsx`**: The repo defines only `not-found.tsx`; unhandled React errors are left to Next.js defaults.