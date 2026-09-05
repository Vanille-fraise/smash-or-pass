---
kind: logging_system
name: Console-based Logging with No Centralized Logger
category: logging_system
scope:
    - '**'
source_files:
    - src/lib/r2.ts
    - src/lib/gemini.ts
    - src/lib/auth.ts
    - src/lib/imageProcessing.ts
    - src/lib/colorUtils.ts
    - src/lib/smashLists.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/api/dashboard/route.ts
    - src/app/[lang]/edit/page.tsx
---

## What system/approach is used

This Next.js application does **not** use a dedicated logging framework. There is no logger library (e.g., pino, winston, bunyan, debug) installed as a direct dependency, and no custom logger module exists under `src/`. All output to the console is done via the built-in Node.js/browser `console` API (`console.log`, `console.warn`, `console.error`). The only presence of a logging-related package in the lockfile is the `debug` npm package, which is an indirect transitive dependency of tooling (eslint, eslint-import-resolver-node, etc.) and is never imported by application code.

## Key files and packages

- **No central logger file**: there is no `src/lib/logger.ts`, `src/utils/log.ts`, or similar. A search for imports matching `logger` returned zero results across `src/**/*.{ts,tsx}`.
- **Scattered `console.*` calls** are the de facto logging mechanism:
  - `src/app/[lang]/edit/page.tsx` — many `console.error(...)` calls for failed image processing, upload, update, and delete operations.
  - `src/app/api/contact-report/route.ts` — `console.error("Failed to send contact email:", error)`.
  - `src/app/api/dashboard/drilldown/route.ts`, `moderation-verify/route.ts`, `dashboard/route.ts` — `console.error(...)` on API errors.
  - `src/lib/auth.ts` — `console.error('Token verification failed:', error)`.
  - `src/lib/colorUtils.ts` — `console.warn` / `console.error` for color extraction failures.
  - `src/lib/gemini.ts` — `console.error` for moderation errors.
  - `src/lib/imageProcessing.ts` — `console.warn` for compression limits and animation constraints.
  - `src/lib/r2.ts` — `console.log` / `console.warn` / `console.error` prefixed with `[R2]` for object storage operations.
  - `src/lib/smashLists.ts` — `console.error` for R2 deletion failures.
  - `src/app/[lang]/home/page.tsx`, `smashed/page.tsx` — `console.error(err)` in client-side fetch/error handling.

## Architecture and conventions

- **No structured logging**: messages are plain strings concatenated with error objects; there are no JSON log records, no correlation IDs, no request-scoped context.
- **Level usage is informal**: `console.error` is used for failures and exceptions; `console.warn` is used for recoverable warnings (e.g., CORS retry, compression limits, missing credentials); `console.log` is used for informational traces (e.g., R2 batch delete counts). There is no runtime level filtering — all calls emit regardless of environment.
- **Ad-hoc prefixes**: some modules prepend a namespace-like tag inside the message string (e.g., `[R2] Failed to delete file...`) to visually distinguish sinks, but this is purely cosmetic and not parsed by any sink.
- **Error propagation pattern**: most `console.error` calls sit alongside `throw` or return paths after catching errors from external services (Firebase Admin, Gemini, R2, database), so they serve as side-effect diagnostics rather than structured audit trails.

## Conventions and constraints

- **Observed convention (descriptive)**: every external-service call that can fail wraps the operation in try/catch and emits `console.error` with a human-readable prefix describing the failing subsystem before rethrowing or returning an error response. This pattern appears consistently in `r2.ts`, `gemini.ts`, `auth.ts`, and the dashboard API routes.
- **Constraint (enforced by absence)**: because no logger abstraction exists, adding a new logging framework would require replacing every `console.*` call site across ~15 files. There is no lint rule or config enforcing structured logging, and no CI step validates log output format.
- **Environment behavior**: since `console.*` is used, logs go to stdout/stderr in both development (`next dev`) and production (`next start`) without any configuration flag to enable/disable levels.