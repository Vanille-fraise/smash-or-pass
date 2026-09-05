---
kind: logging_system
name: Console-based Logging with Ad-hoc Levels and No Central Logger
category: logging_system
scope:
    - '**'
source_files:
    - src/db/repositories/reviews.ts
    - src/lib/r2.ts
    - src/lib/imageProcessing.ts
    - src/lib/firebaseAdmin.ts
    - src/hooks/useDeck.ts
    - src/hooks/useClipboardImage.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/route.ts
    - src/app/[lang]/edit/page.tsx
---

## What system/approach is used

The repository does not use a dedicated logging framework. All application output goes through Node/Next.js built-in `console` methods (`console.log`, `console.warn`, `console.error`). There is no logger module, no log-level configuration, no structured logging library (e.g., pino, winston, bunyan), and no request-scoped context for correlation IDs. The only third-party dependency that could produce logs is the `debug` package, which appears only as a transitive dependency of tooling (eslint-plugin-import, etc.) — it is never imported by application code.

## Key files and packages

- `src/db/repositories/reviews.ts` — uses `console.log('[DEBUG] ...')` prefixed messages to trace review vote handling (e.g., `[DEBUG] getVotedCardIds called:`, `[DEBUG] Review found:`, `[DEBUG] Cleared all votes for review:`).
- `src/lib/r2.ts` — emits operational logs via `console.log` and `console.warn` for R2 storage operations (e.g., `[R2] Deleting file:`, `[R2] Batch deleting ...`, `[R2] Could not extract key from URL for deletion:`).
- `src/lib/imageProcessing.ts` — emits `console.warn` when image compression reaches limits or loses animation.
- `src/lib/firebaseAdmin.ts` — warns when Firebase Admin SDK credentials are missing.
- `src/hooks/useDeck.ts` — uses `console.warn` for expected-not-found cases (e.g., list not found).
- `src/hooks/useClipboardImage.ts` — uses `console.log` for clipboard API availability checks.
- `src/app/api/*` route handlers — use `console.error` in catch blocks for API errors (dashboard, moderation verify, contact report).
- `src/app/[lang]/edit/page.tsx` — heavy use of `console.error` for client-side mutation failures (image upload, card updates, directory picking, conflict resolution, visibility changes, verification).
- `.gitignore` — ignores npm/yarn/pnpm debug log files (`npm-debug.log*`, `yarn-debug.log*`, `.pnpm-debug.log*`) but contains no application log artifacts.

## Architecture and conventions

- **No central logger**: Every module calls `console.*` directly; there is no shared logger utility to import.
- **Ad-hoc level usage**: Developers pick among `console.log`, `console.warn`, and `console.error` without a formal policy:
  - `console.log` is used for informational traces and debug markers (e.g., `[DEBUG]` prefix in reviews repo, `[R2]` prefix in r2 lib).
  - `console.warn` is used for recoverable or expected warnings (missing credentials, compression limits, expected 404s).
  - `console.error` is used for failure paths in API routes and UI mutations.
- **Prefix convention**: Some modules prepend a bracketed tag to identify the source (e.g., `[DEBUG]`, `[R2]`), but this is per-module rather than enforced centrally.
- **Structured fields**: A few calls pass objects as additional arguments (e.g., `{ listId, userId }`, `{ id: review.id, voteCount: review.votes?.length }`), relying on the runtime's object serialization rather than a structured serializer.
- **No log routing or sinks**: Output goes straight to stdout/stderr; there is no middleware, transport, or external sink configured.
- **Environment-driven behavior**: None exists — log verbosity cannot be toggled at runtime.

## Conventions and constraints

Observed patterns (descriptive, not enforced by tooling):
- Debug traces are marked with a `[DEBUG]` prefix and include contextual data as plain objects.
- Storage-layer logs are tagged with `[R2]` to distinguish them from other console output.
- Expected-but-unusual conditions (missing config, compression limits, 404s) use `console.warn` rather than `console.error`.
- Unrecoverable failures in API routes and client mutations use `console.error` with a human-readable message.

There are no documented rules, lint rules, or build-time checks enforcing these conventions; they emerge from developer practice across individual files.