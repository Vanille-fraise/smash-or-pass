---
kind: error_handling
name: Next.js Route Error Handling with Toast Notifications and Auth Error Mapping
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/context/NotificationContext.tsx
    - src/app/api/smash-lists/route.ts
    - src/app/api/reviews/route.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/not-found.tsx
    - src/app/[lang]/not-found.tsx
    - src/app/[lang]/dashboard/page.tsx
---

## System Overview

This Next.js app uses a mixed, mostly ad-hoc error handling approach across client components and server routes. There is no centralized error class hierarchy or global error boundary; instead, errors are handled at the point of failure using try/catch blocks, `throw new Error`, and `.catch()` chains.

## Server-Side (API Routes)

- **Authentication**: A shared `verifyAuth` helper in `src/lib/auth.ts` returns a discriminated union `{ authenticated: true, ... } | { authenticated: false, error: string }`. Routes call it and return `unauthorizedResponse(message)` — a plain `new Response(...)` with status 401 — when unauthenticated.
- **Validation & business errors**: Each route validates inputs and returns `NextResponse.json({ error: "..." }, { status: 4xx })` directly (e.g. 400 for missing fields, 403 for authorization failures like guest users creating lists, 404 for not found). Examples include `src/app/api/smash-lists/route.ts`, `src/app/api/reviews/route.ts`, `src/app/api/dashboard/drilldown/route.ts`, and `src/app/api/contact-report/route.ts`.
- **Unexpected errors**: Routes wrap their bodies in `try/catch`, log via `console.error`, and return a generic 500 JSON response. Some routes (e.g. `contact-report/route.ts`) inspect the caught error to differentiate configuration errors from transport failures.
- **Environment validation**: `getRequiredEnvValue` throws `new Error("Missing required environment variable: X")`; callers catch this and convert it into a user-friendly 500 response.
- No custom error types, no Zod schemas, no global API error middleware — each route handles its own errors inline.

## Client-Side (React Components)

- **Toast notifications**: A `NotificationContext` (`src/context/NotificationContext.tsx`) provides a `showNotification(message, type?)` function with typed values `"success" | "error" | "info"`. It renders fixed-position toast messages that auto-dismiss after `NOTIFICATION_DURATION_MS` (defined in `src/lib/constants.ts`). Components call it to surface user-facing errors (e.g. failed uploads, permission denied).
- **Page-level error state**: Pages like `dashboard/page.tsx` keep local `useState<string | null>(null)` for an error message, set it inside `.catch()` handlers, and render it conditionally alongside loading states.
- **Firebase auth errors**: `src/lib/firebaseAuthErrorMessage.ts` maps Firebase Auth error codes (e.g. `auth/wrong-password`, `auth/too-many-requests`) to i18n keys via a constant table, falling back to `DEFAULT_AUTH_ERROR_MESSAGES`. This is used to translate raw SDK errors into user-friendly messages before showing them via `showNotification`.
- **Not-found pages**: Both `src/app/not-found.tsx` and `src/app/[lang]/not-found.tsx` show a brief toast then redirect to home after the loader animation completes, coordinating with `useLoader().revealAfterCycle` so the transition never cuts mid-animation.
- **Silent catches**: Some `.catch(() => {})` patterns exist (e.g. dashboard logout) where failures are intentionally ignored.

## Conventions Observed

1. **Server routes always return structured JSON** with an `error` field and an explicit HTTP status code — never throw unhandled exceptions to the Next.js runtime.
2. **Auth failures go through `verifyAuth` + `unauthorizedResponse`**; routes do not re-implement token verification.
3. **User-visible errors on the client go through `showNotification`** with a typed severity; there is no separate logging layer for user errors.
4. **Firebase Auth errors are normalized** through `getFirebaseAuthErrorMessage` before reaching the UI, so callers never need to handle raw SDK error objects.
5. **404 handling is split**: a root `not-found.tsx` and a per-language `[lang]/not-found.tsx`, both redirecting after the loader cycle.
6. **No global React error boundary** was found; errors bubble as unhandled promise rejections unless wrapped by try/catch or `.catch()`.
7. **Errors are logged with `console.error`** in server routes but not forwarded to any external monitoring service.