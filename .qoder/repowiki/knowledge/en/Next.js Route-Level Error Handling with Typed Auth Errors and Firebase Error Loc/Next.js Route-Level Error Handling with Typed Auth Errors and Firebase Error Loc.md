---
kind: error_handling
name: Next.js Route-Level Error Handling with Typed Auth Errors and Firebase Error Localization
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/lib/accountUpgrades.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/route.ts
    - src/app/api/moderation/check-card/route.ts
    - src/app/not-found.tsx
    - src/app/[lang]/not-found.tsx
    - src/lib/r2.ts
    - src/lib/imageUpload.ts
    - src/lib/cardImagePipeline.ts
---

## Overview

The Smash-or-Pass monorepo uses a **route-level error handling pattern** built on Next.js App Router route handlers. There is no centralized exception middleware; instead, each API route wraps its body in `try/catch` blocks and returns structured JSON responses via `NextResponse.json`. Client-side errors are surfaced through React toast notifications and localized messages.

## Core Patterns

### 1. Route Handlers Return Structured JSON
Every API route under `src/app/api/...` follows the same shape:
- Validation failures return `{ error: string }` with `400` status.
- Authorization failures return `401` or `404` via the shared `unauthorizedResponse` helper.
- Unexpected runtime errors fall into a `catch` block that logs via `console.error` and returns `{ error: "Internal Server Error" }` with `500` status.

Examples observed across multiple routes (`dashboard/route.ts`, `moderation/check-card/route.ts`, `contact-report/route.ts`, `migrate-images-v2/route.ts`, `dashboard/drilldown/route.ts`, `dashboard/moderation-verify/route.ts`).

### 2. Centralized Auth Result Type
`src/lib/auth.ts` defines a discriminated union `AuthResult`:
```ts
type AuthResult =
  | { authenticated: true; userId: string; email: string | null; isAnonymous: boolean; signInProvider: string | null }
  | { authenticated: false; error: string };
```
The `verifyAuth(request)` function always returns this type — it never throws. Callers check `authResult.authenticated` and short-circuit with `unauthorizedResponse(authResult.error)`, which produces a `401` JSON response. This makes auth failure a normal control-flow path rather than an exception.

### 3. Domain-Specific Error Classes
`src/lib/accountUpgrades.ts` defines `GuestUpgradeError extends Error` carrying both a message and an HTTP status code (e.g. `400`, `404`). This is the only custom error class found in the codebase and is used to signal business-rule violations during guest account merging. It demonstrates the convention of attaching an HTTP status to domain errors so callers can map them to appropriate responses.

### 4. Firebase Auth Error Localization
`src/lib/firebaseAuthErrorMessage.ts` maps Firebase Auth SDK error codes (e.g. `auth/email-already-in-use`, `auth/too-many-requests`) to i18n-friendly message keys, then resolves those keys against the current locale dictionary (`dictionaries/en.json`'s `auth.errors` shape). A fallback `DEFAULT_AUTH_ERROR_MESSAGES` provides English defaults. The exported `getFirebaseAuthErrorMessage(error, authDictionary?)` is the single place where raw Firebase exceptions are turned into user-facing strings.

### 5. Environment Variable Validation
Configuration loading functions like `getRequiredEnvValue` in `contact-report/route.ts` throw `Error` immediately when required env vars are missing. Routes catch these specifically by checking `error.message.startsWith("Missing required environment variable")` and return a sanitized `500` response (`"Contact email delivery is not configured."`) so misconfiguration is not exposed to clients.

### 6. Client-Side Not Found Pages
Two `not-found.tsx` files exist:
- `src/app/not-found.tsx` — redirects to `/defaultLocale/home` after showing a brief toast.
- `src/app/[lang]/not-found.tsx` — waits for auth to load, picks the user's preferred language, shows a global notification via `useGlobalNotification`, then redirects to `/${preferredLang}/home`.
Both use a spinning disc emoji as a loading indicator while redirecting.

### 7. Library-Level Errors
Libraries under `src/lib/` throw plain `Error` objects for I/O and processing failures (R2 uploads, Gemini calls, image processing, canvas operations, Modal pipeline calls). These are expected to be caught by the calling route handler. For example:
- `r2.ts`: throws on R2 configuration issues and upload failures.
- `imageUpload.ts`: throws on invalid file types, presigned URL failures, and R2 upload failures.
- `cardImagePipeline.ts`: throws on Modal process failures.
- `gemini.ts`: catches and re-throws Gemini API errors.

## Conventions Observed

| Concern | Convention | Evidence |
|---|---|---|
| API validation | Return `{ error }` with `400` early, before any DB/network call | All route handlers validate inputs first |
| Auth failures | Use `verifyAuth` + `unauthorizedResponse` — never throw | `auth.ts`, all protected routes |
| Runtime errors | Wrap in `try/catch`, log with `console.error`, return `500` | Every route handler |
| User-facing messages | Map SDK errors to i18n keys via `firebaseAuthErrorMessage.ts` | Firebase sign-in flows |
| Config errors | Throw early from config loaders; routes sanitize the message | SMTP/env validation in contact report |
| Business rule errors | Use typed `extends Error` classes with embedded status | `GuestUpgradeError` |
| 404 client routing | Dedicated `not-found.tsx` pages redirect to home | Root and `[lang]` layouts |

## Constraints / Rules Enforced by Code

- Protected routes **must** call `verifyAuth` and handle `!authenticated` via `unauthorizedResponse`; there is no global auth middleware.
- Firebase Auth errors **must** be passed through `getFirebaseAuthErrorMessage` to get localized user messages — raw SDK error codes are never shown directly.
- Route handlers **must** return JSON with an `error` field for all error paths; success paths return typed payloads without an `error` key.
- Missing environment variables are treated as fatal at startup/config time (throw), not silently defaulted.

## Key Files

- `src/lib/auth.ts` — `AuthResult` type, `verifyAuth`, `unauthorizedResponse`
- `src/lib/firebaseAuthErrorMessage.ts` — Firebase error code → i18n message mapping
- `src/lib/accountUpgrades.ts` — `GuestUpgradeError` domain error class
- `src/app/api/contact-report/route.ts` — env-var validation, structured error responses
- `src/app/api/dashboard/route.ts` — canonical `try/catch` + `console.error` + `500` pattern
- `src/app/api/moderation/check-card/route.ts` — auth-gated route with structured error flow
- `src/app/not-found.tsx` and `src/app/[lang]/not-found.tsx` — client-side 404 handling
- `src/lib/r2.ts`, `src/lib/imageUpload.ts`, `src/lib/cardImagePipeline.ts` — library-level error throwing conventions