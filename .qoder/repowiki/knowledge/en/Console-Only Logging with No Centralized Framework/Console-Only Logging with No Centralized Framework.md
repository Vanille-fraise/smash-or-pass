---
kind: logging_system
name: Console-Only Logging with No Centralized Framework
category: logging_system
scope:
    - '**'
source_files:
    - src/lib/r2.ts
    - src/lib/imageProcessing.ts
    - src/lib/smashLists.ts
    - src/lib/gemini.ts
    - src/lib/auth.ts
    - src/lib/colorUtils.ts
    - src/lib/firebaseAdmin.ts
    - src/app/[lang]/edit/page.tsx
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/route.ts
---

## What system/approach is used

The repository has **no dedicated logging framework or library**. There are no logging dependencies in `package.json` (no pino, winston, bunyan, morgan, signale, debug, etc.) and no logger initialization anywhere in the codebase. All output is produced via the built-in Node/Next.js `console.*` methods (`console.log`, `console.error`, `console.warn`).

## Key files and packages

Logging calls are scattered across the application rather than centralized:

- **Server-side API routes** under `src/app/[lang]/edit/page.tsx`, `src/app/api/contact-report/route.ts`, `src/app/api/dashboard/drilldown/route.ts`, `src/app/api/dashboard/route.ts`, `src/app/api/migrate-images-v2/route.ts` — all use `console.error` for error reporting.
- **Shared libraries** under `src/lib/` contain the bulk of operational logging: `auth.ts`, `colorUtils.ts`, `firebaseAdmin.ts`, `gemini.ts`, `imageProcessing.ts`, `r2.ts`, `smashLists.ts` — these log warnings and errors for things like Firebase credential issues, R2 bucket operations, image compression limits, and moderation failures.
- **No scripts directory logging**: The `scripts/` folder contains data migration and build utilities but uses no console logging (they likely rely on tsx/Node default stderr behavior).

## Architecture and conventions

- **Ad-hoc per-module logging**: Each module logs directly where an operation occurs. There is no shared logger module, no log level configuration, and no central sink.
- **Structured-ish prefixes**: Some modules prepend a contextual tag to messages, e.g. `[R2] Deleting file: ${key}`, `[R2] Failed to delete file...`, which helps distinguish R2-related logs from other output. This is a local convention in `src/lib/r2.ts`, not enforced globally.
- **Error vs. warning usage**: `console.error` is used for failure paths (failed uploads, DB operations, moderation errors), while `console.warn` is used for recoverable conditions (e.g., animated images exceeding size limits, missing Firebase Admin SDK credentials). `console.log` is used sparingly for informational traces (e.g., R2 deletion confirmation).
- **No log levels, filtering, or sinks**: Because there is no framework, there is no way to enable/disable logs by severity, format them as JSON, or route them to external services. Output goes straight to stdout/stderr, which Next.js/Vercel will capture as platform logs.

## Conventions and constraints

Observed patterns (descriptive, not enforced):

1. Errors are logged with `console.error` and include a human-readable message plus the thrown error object when available (e.g., `console.error("Failed to update card:", error)`).
2. Recoverable or non-fatal conditions use `console.warn` (e.g., animation preservation warnings, CORS fallbacks).
3. A small subset of modules add a bracketed prefix to identify the subsystem (e.g., `[R2] ...`), but this is not applied consistently across the codebase.
4. There is no structured field schema (no timestamp, request ID, user ID, correlation ID) — messages are plain strings.
5. No environment-based log level control exists; logs are always emitted at runtime.
6. Frontend/client components do not appear to emit logs in the searched scope — logging is concentrated in server-side pages and `src/lib` modules that run in the Next.js server context.

Because the project relies entirely on raw `console.*` calls without any abstraction layer, adding a centralized logger would require refactoring every call site. As-is, logging is best-effort diagnostic output suitable for development and basic production inspection via the hosting platform's log viewer.