---
kind: error_handling
name: Error Handling in Next.js App Router with Firebase Auth Error Mapping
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
    - src/components/AuthModal.tsx
    - src/components/EmojiContext.tsx
---

## Overview

This Next.js application uses a pragmatic, mostly ad-hoc error handling strategy centered on three layers: server-side API route responses, client-side Firebase auth error mapping, and per-component try/catch blocks. There is no centralized error class hierarchy or global error boundary; instead, errors are represented as plain `Error` objects thrown from helpers and caught locally, while user-facing messages flow through a dictionary-driven Firebase auth error mapper.

## Server-side (API routes)

- **Validation failures** return `NextResponse.json({ error: "..." }, { status: 400 })` directly from the handler — e.g. missing fields in `src/app/api/contact-report/route.ts` and `src/app/api/dashboard/drilldown/route.ts`, invalid parameters, and business-rule violations like too many attachments or wrong MIME types.
- **Authorization failures** use a shared helper `unauthorizedResponse(message)` from `src/lib/auth.ts`, which returns a `Response` with status 401 and `{ error }`. Every protected route calls `verifyAuth(request)` first and early-returns via `unauthorizedResponse(authResult.error)` when not authenticated.
- **Configuration / environment errors** are raised by throwing `new Error("Missing required environment variable: ...")` inside `getRequiredEnvValue()` (`contact-report/route.ts`). The surrounding `try/catch` inspects `error.message.startsWith(...)` to translate this into a friendly 500 response (`"Contact email delivery is not configured."`).
- **Unexpected server errors** are wrapped in `try/catch` blocks that log via `console.error(...)` and respond with `NextResponse.json({ error: "Internal Server Error" }, { status: 500 })` (see `drilldown/route.ts`, `moderation-verify/route.ts`, `dashboard/route.ts`).
- **Not-found cases** return 404 JSON rather than using Next's built-in `not-found()`, except for the top-level `src/app/not-found.tsx` page which renders a redirect-to-home screen with a toast.

There is no custom error middleware or global `error.tsx`; each route handles its own error shape.

## Client-side (React components)

- **Firebase authentication errors** are handled uniformly via `getFirebaseAuthErrorMessage(error, dictionary.auth)` from `src/lib/firebaseAuthErrorMessage.ts`. This function:
  - Extracts the `code` field from a Firebase `AuthError` object.
  - Maps known codes (e.g. `auth/wrong-password`, `auth/email-already-in-use`, `auth/too-many-requests`) to i18n message keys via `FIREBASE_AUTH_ERROR_MESSAGE_KEYS`.
  - Falls back to `DEFAULT_AUTH_ERROR_MESSAGES.generic` when the code is unknown.
  - Allows callers to override messages via an injected `AuthDictionary` for localization.
  - Components like `AuthModal.tsx` catch `err: unknown`, log it, and call `showNotification(getFirebaseAuthErrorMessage(err, dictionary.auth), "error")`.
- **Component-local validation errors** throw plain `new Error("...")` strings (e.g. username rule violations in `CompleteProfileModal.tsx`, `EditProfileModal.tsx`, `ReportBugModal.tsx`) and are caught by the calling component's try/catch, then surfaced through the same notification system.
- **Provider guards**: `EmojiContext.tsx` throws `new Error("useEmoji must be used within an EmojiProvider")` if the hook is misused outside its context — a classic sentinel-error pattern for React context misuse.
- **Async UI flows** use `.catch((error) => ...)` on fetch promises (e.g. `PreviewDeck.tsx`, `TuningPanel.tsx`) to gracefully degrade when network calls fail.

## Patterns and conventions observed

| Area | Pattern | Evidence |
|---|---|---|
| API validation | Return `NextResponse.json({ error }, { status: 400 })` immediately on bad input | `contact-report/route.ts`, `drilldown/route.ts` |
| Auth failures | Use `verifyAuth` + `unauthorizedResponse` helper | `lib/auth.ts`, all protected routes |
| Config errors | Throw typed `Error` with descriptive message, re-catch and map to user-friendly 500 | `contact-report/route.ts` env loading |
| Unexpected errors | `try/catch` → `console.error` → generic 500 JSON | Multiple API routes |
| User-facing auth errors | Map Firebase `code` → i18n key via `getFirebaseAuthErrorMessage` | `lib/firebaseAuthErrorMessage.ts`, `AuthModal.tsx` |
| Context misuse | Throw explicit `Error` with usage hint | `components/EmojiContext.tsx` |
| Not found | Custom `src/app/not-found.tsx` redirects to home after loader cycle | `app/not-found.tsx` |

## Constraints and gaps

- No global `error.tsx` or `src/app/global-error.tsx` exists, so unhandled promise rejections or render-time exceptions in pages are not centrally captured.
- There is no custom error class hierarchy (no `AppError`, `ValidationError`, etc.); errors are plain `Error` instances distinguished only by message content checked via string prefixing.
- Error responses are inconsistent: some routes return `{ error }`, others return `{ success }` on success, and there is no shared schema enforced at the type level.
- The `not-found.tsx` page is the only place where Next's routing error surface is customized; other 404-like conditions are returned as JSON from API routes.