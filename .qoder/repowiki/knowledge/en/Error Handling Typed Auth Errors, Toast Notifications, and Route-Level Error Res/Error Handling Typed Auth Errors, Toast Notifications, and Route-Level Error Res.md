---
kind: error_handling
name: 'Error Handling: Typed Auth Errors, Toast Notifications, and Route-Level Error Responses'
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/authFetch.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/context/NotificationContext.tsx
    - src/hooks/useNotification.ts
    - src/app/not-found.tsx
    - src/app/api/smash-lists/route.ts
    - src/app/api/reviews/route.ts
    - src/app/[lang]/dashboard/page.tsx
---

## Overview

This Next.js application uses a pragmatic, layered error-handling approach rather than a centralized exception framework. Errors are handled at three layers:

1. **Server-side API routes** return structured `NextResponse` JSON with explicit HTTP status codes (400/401/403/404/500).
2. **Client-side fetch wrappers** throw typed errors for auth failures, which callers catch and surface to the UI.
3. **User-facing feedback** is delivered via a toast/notification system (`NotificationContext` + `useNotification`) rather than alerts or console-only logging.

There is no global error boundary, no custom error class hierarchy, and no `try/catch`-free async error propagation — errors are explicitly caught and converted into user-visible messages or HTTP responses.

## Server-Side Error Handling

### Authentication middleware
`src/lib/auth.ts` defines a single `verifyAuth(request)` function that validates Firebase ID tokens from the `Authorization` header and returns a discriminated union:

```ts
type AuthResult =
  | { authenticated: true; userId: string; email: string | null; isAnonymous: boolean; signInProvider: string | null }
  | { authenticated: false; error: string };
```

A helper `unauthorizedResponse(message)` produces a uniform `{ error: message }` JSON response with status 401. Every protected route calls `verifyAuth` first and short-circuits on failure — e.g. `src/app/api/smash-lists/route.ts` and `src/app/api/reviews/route.ts` both follow this pattern.

### Route-level error responses
API routes consistently return typed JSON objects with an `error` field and appropriate HTTP status codes:

| Status | Meaning | Example |
|--------|---------|---------|
| 400    | Bad request / missing fields | `{ error: "Name is required" }` in list creation |
| 401    | Unauthorized (missing/expired token) | Via `unauthorizedResponse()` |
| 403    | Forbidden (guests, wrong owner) | `{ error: "You can only fetch your own lists" }` |
| 404    | Not found | `{ error: "Review not found" }` |
| 500    | Internal server error | Catch-all `catch` blocks wrapping mutation handlers |

Mutation routes wrap their bodies in `try/catch` and log the full stack via `console.error`, returning a sanitized `{ error: "Internal Server Error", details: String(error) }` response. Validation errors are returned immediately without throwing.

### Client-side fetch helpers
`src/lib/authFetch.ts` provides two wrappers around `fetch`:

- `authFetch(url, options)` — throws `new Error('User not authenticated')` if no Firebase user is present, then attaches a Bearer token.
- `optionalAuthFetch(url, options)` — attaches a token only when a user exists; never throws for auth state.

These centralize token injection so individual routes don't need to handle auth headers themselves.

## Client-Side Error Handling

### Page-level try/catch
Pages like `src/app/[lang]/dashboard/page.tsx` use local `useState<string | null>(null)` for `error` and render a red-bordered banner when set. They call `authFetch`, check `res.ok`, and throw a descriptive `Error` on non-200 responses, which is caught and stored as a user-readable string.

### Firebase auth error mapping
`src/lib/firebaseAuthErrorMessage.ts` maps Firebase Auth error codes (e.g. `auth/wrong-password`, `auth/too-many-requests`) to i18n-safe message keys via a constant lookup table, falling back to a generic message. This ensures users see localized, friendly messages instead of raw Firebase error strings.

### Toast notifications
Two notification systems coexist:

1. **Global context**: `src/context/NotificationContext.tsx` provides a `NotificationProvider` with `showNotification(message, type?)` where `type` is `"success" | "error" | "info"`. It renders stacked toasts at `bottom-6 right-6 z-[9999]` with auto-dismiss timers driven by `NOTIFICATION_DURATION_MS` from `src/lib/constants.ts`.
2. **Per-page hook**: `src/hooks/useNotification.ts` is a lightweight local-state alternative used by pages that don't want global context, supporting only `"success" | "error"` types.

Pages call `showNotification("...", "error")` on validation failures (e.g. guest cannot create list) and `showNotification("Card updated")` on success.

### 404 handling
`src/app/not-found.tsx` is a client component that shows a spinner, briefly displays a toast saying "Page doesn't exist, redirected to home", then navigates to the default locale's home page after a small delay.

## Conventions Observed

- **No custom error classes** — all errors are plain `Error` instances or plain `{ error: string }` JSON objects.
- **Errors are always surfaced to the user** — either via toast, inline banner, or redirect; silent swallowing is rare and limited to cleanup `.catch(() => {})` patterns for fire-and-forget operations.
- **Server errors are logged but not leaked** — `console.error` captures stacks on the server, but responses strip internal details behind a generic message (except one route that echoes `String(error)`).
- **Auth errors are centralized** — `verifyAuth` + `unauthorizedResponse` are the single source of truth for authentication failures across all routes.
- **Firebase auth errors are mapped to i18n keys** — raw Firebase error codes are never shown to users.
- **Toast duration is configurable** — `NOTIFICATION_DURATION_MS` from `src/lib/constants.ts` controls how long toasts persist.

## Key Files

- `src/lib/auth.ts` — `verifyAuth`, `AuthResult` discriminated union, `unauthorizedResponse`
- `src/lib/authFetch.ts` — `authFetch`, `optionalAuthFetch` with Bearer token injection
- `src/lib/firebaseAuthErrorMessage.ts` — Firebase error code → i18n message mapping
- `src/context/NotificationContext.tsx` — Global toast provider with `success/error/info` types
- `src/hooks/useNotification.ts` — Lightweight per-page notification hook
- `src/app/not-found.tsx` — 404 page with toast + redirect
- `src/app/api/smash-lists/route.ts` — Example route with 400/401/403/500 responses
- `src/app/api/reviews/route.ts` — Example route with validation and catch-all error handling
- `src/app/[lang]/dashboard/page.tsx` — Example client-side error state rendering

## Constraints & Rules

- All protected API routes must call `verifyAuth` before accessing user data; there is no implicit auth middleware.
- Unauthenticated requests receive a `{ error }` JSON body with status 401 via `unauthorizedResponse`.
- Guest (anonymous) users receive explicit 403 responses with machine-readable error strings like `"guest_cannot_create_list"` that the frontend translates via dictionary fallbacks.
- Frontend should never display raw Firebase error codes; use `getFirebaseAuthErrorMessage` to resolve them to user-friendly text.