---
kind: error_handling
name: Next.js Route-Level Errors, Firebase Auth Error Mapping, and Client Toast Notifications
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/hooks/useNotification.ts
    - src/context/NotificationContext.tsx
    - src/app/not-found.tsx
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/components/ReportBugModal.tsx
---

## Overview

This Next.js application uses a lightweight, route-centric error-handling approach with no centralized error class hierarchy. Errors are handled at three layers: (1) client-side validation and toast notifications, (2) Next.js API routes returning typed `NextResponse` JSON errors, and (3) a dedicated Firebase Authentication error-to-localized-message mapper.

## Server-Side (API Routes)

- **Validation failures** return `NextResponse.json({ error: "..." }, { status: 400 })` directly from the handler — there is no shared `BadRequestError` or exception type. Examples appear in every route under `src/app/api/`, e.g. `contact-report/route.ts` checks topic/message/attachment limits and returns 400/413 responses; `dashboard/moderation-verify/route.ts` returns 400 for invalid state transitions.
- **Auth failures** go through a single helper: `verifyAuth(request)` in `src/lib/auth.ts` returns a discriminated union `{ authenticated: true, ... } | { authenticated: false, error: string }`. Callers check `authResult.authenticated` and call `unauthorizedResponse(authResult.error)`, which produces a `Response` with status 401 and `{ error }` body. This is used consistently across protected routes.
- **Unexpected server errors** are caught by per-route `try/catch` blocks that log via `console.error(...)` and return a generic `{ error: "Internal Server Error" }` with status 500. There is no global error boundary for API routes; each route wraps its own logic.
- **Environment misconfiguration** is treated as a fatal setup error: `getRequiredEnvValue` throws `new Error("Missing required environment variable: <name>")`, which is caught by the route's catch block and mapped to a user-friendly 500 message (`"Contact email delivery is not configured."`).
- **Not-found routing**: the app-level `src/app/not-found.tsx` renders a friendly page and redirects to home after the loader cycle completes, showing a toast-style banner (`"Page doesn't exist, redirected to home"`).

## Client-Side

- **Form/validation errors** set local component state (`setError(...)`) and display inline messages. The `ReportBugModal` validates inputs before submitting and shows localized dictionary strings from `dictionary.profile.report_bug.errors.*`.
- **Network errors** are surfaced via two notification mechanisms:
  - A hook-based `useNotification()` in `src/hooks/useNotification.ts` provides a simple `{ showNotification(message, type) }` API with auto-dismiss timers driven by `NOTIFICATION_DURATION_MS` from `src/lib/constants.ts`.
  - A context-based `NotificationProvider` in `src/context/NotificationContext.tsx` exposes `useGlobalNotification()` and renders stacked toasts at bottom-right with color-coded types (`success` = green, `error` = red, `info` = zinc).
- **Firebase Auth errors** are translated into user-facing messages via `src/lib/firebaseAuthErrorMessage.ts`. It maps Firebase `AuthError.code` values (e.g. `auth/email-already-in-use`, `auth/too-many-requests`, `auth/network-request-failed`) to i18n keys using `FIREBASE_AUTH_ERROR_MESSAGE_KEYS`, then resolves the message from the current language dictionary with fallbacks to `DEFAULT_AUTH_ERROR_MESSAGES`. Unknown codes fall back to `errors.generic`.

## Conventions Observed

| Area | Convention | Evidence |
|---|---|---|
| API error shape | All JSON error responses use `{ error: string }` with an explicit HTTP status code. | Every route's success path returns `{ ok: true }` / `{ success: true }`; failures return `{ error }` with 400/401/404/413/500. |
| Auth flow | Centralized token verification via `verifyAuth`; unauthorized callers get 401 via `unauthorizedResponse`. | Used in `contact-report`, `moderation-verify`, and other protected routes. |
| Unhandled errors | Per-route `try/catch` + `console.error` + generic 500 response. No global error middleware. | Consistent pattern across all `app/api/*` routes. |
| User feedback | Success/error/info toasts via `showNotification` with duration from constants. | `useNotification` hook and `NotificationContext` provider. |
| Auth error UX | Firebase error codes → i18n keys → dictionary lookup with defaults. | `firebaseAuthErrorMessage.ts` centralizes the mapping. |
| Not found | App-level `not-found.tsx` handles 404 pages with redirect + toast. | Single file under `src/app/`. |

## Constraints & Rules Enforced by Code

- Protected API routes must call `verifyAuth(request)` first and branch on `authResult.authenticated`; failing to do so leaves the route unprotected.
- Required SMTP/environment variables must be present at runtime; missing ones throw during request processing and surface as a 500 with a safe message rather than leaking env names.
- Contact form attachments are validated client-side against `CONTACT_EMAIL_TOTAL_PAYLOAD_MAX_BYTES` before upload, mirroring the server-side limit.
- Notification toasts auto-dismiss after `NOTIFICATION_DURATION_MS`; components should not manually clear them except via the provided `showNotification` API.