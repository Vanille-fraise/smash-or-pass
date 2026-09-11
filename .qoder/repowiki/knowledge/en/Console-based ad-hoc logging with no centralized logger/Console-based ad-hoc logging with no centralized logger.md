---
kind: logging_system
name: Console-based ad-hoc logging with no centralized logger
category: logging_system
scope:
    - '**'
source_files:
    - package.json
    - src/lib/r2.ts
    - src/lib/imageProcessing.ts
    - src/lib/colorUtils.ts
    - src/lib/gemini.ts
    - src/lib/auth.ts
    - src/lib/smashLists.ts
    - src/app/api/reviews/route.ts
    - src/app/api/smash-lists/[list]/route.ts
    - src/app/api/moderation/check-list/route.ts
---

## What system/approach is used

The repository has **no dedicated logging framework or library**. There are no logging dependencies in `package.json` (no `pino`, `winston`, `bunyan`, `morgan`, `next-logger`, etc.), and no central logger module exists under `src/lib/` or elsewhere. All output goes through Node's built-in `console` methods — primarily `console.error`, `console.warn`, and `console.log` — scattered directly inside API route handlers and server-side utility modules.

## Key files and packages

- `src/app/api/**/route.ts` — Every Next.js App Router API route logs errors via `console.error(...)`. Examples include `reviews/route.ts`, `smash-lists/[list]/route.ts`, `dashboard/drilldown/route.ts`, `moderation/check-list/route.ts`, `static/images/[filename]/route.ts`, and `contact-report/route.ts`.
- `src/lib/r2.ts` — Cloudflare R2 client wraps storage calls; success paths use `console.log` prefixed with `[R2]` (e.g. `[R2] Deleting file: ...`, `[R2] Batch deleting ...`) and failures use `console.error` with the same prefix.
- `src/lib/imageProcessing.ts` — Uses `console.warn` to report when animated images exceed size limits or compression reaches minimum dimensions.
- `src/lib/colorUtils.ts`, `src/lib/gemini.ts`, `src/lib/auth.ts`, `src/lib/smashLists.ts` — Use `console.error` / `console.warn` for failure paths around color extraction, Gemini moderation, token verification, and R2 deletions.
- `package.json` — Confirms absence of any logging dependency; only runtime deps are Next.js, Firebase, Drizzle, Nodemailer, aws4fetch, etc.

## Architecture and conventions

- **No global logger**: Each module imports nothing related to logging and calls `console.*` directly at the call site.
- **Error vs warning distinction**: `console.error` is used for unexpected failures (database errors, network failures, invalid inputs); `console.warn` is used for recoverable conditions (CORS retry, animation preservation, compression limits).
- **Context prefixes**: The R2 module consistently prefixes log lines with `[R2]` so that R2-related output can be filtered from other console noise. Other modules do not use a similar convention.
- **Structured fields**: None. Log messages are plain strings concatenated with template literals; there is no JSON payload, timestamp, request ID, or correlation field attached to log lines.
- **Log levels**: Only the implicit `error`/`warn`/`info` (`log`) levels provided by `console` are used; there is no configuration to toggle them.
- **Sinks**: The only sink is the process stdout/stderr stream produced by the Node runtime running Next.js. There is no middleware, transport, or external sink configured.

## Conventions and constraints

- **Observed convention** (descriptive): Server-side code uses `console.error` for error paths inside try/catch blocks in API routes and lib functions; `console.warn` for non-fatal warnings; `console.log` sparingly for operational traces (notably in `r2.ts`).
- **Enforced rule**: There is no lint rule, config, or build-time check that enforces how logging is done; the pattern is purely conventional and enforced by developer habit rather than tooling.
- **Constraint**: Because there is no structured logger, log output cannot be filtered by severity, tagged with request context, or routed to an external service without adding new infrastructure.