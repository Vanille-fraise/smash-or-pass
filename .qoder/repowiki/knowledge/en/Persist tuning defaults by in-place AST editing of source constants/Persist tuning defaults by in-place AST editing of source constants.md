---
kind: design
name: Persist tuning defaults by in-place AST editing of source constants
source: session
category: adr
---

# Persist tuning defaults by in-place AST editing of source constants

_Source: coding plans from commit period d36ae45 → 5f91ad1 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The swipe preview had ad-hoc sliders for parallax parameters with no way to persist changes. The goal was a reusable panel that lets users adjust values and write them back as code defaults that production imports.

## Decision drivers
- no new dependencies beyond dev `typescript`
- human-readable git diffs
- production parity (same constants)
- server-side file writes gated to development

## Considered options
- **Generate a separate config file imported by production** — pros: clean separation of generated vs hand-written code; cons: new artifact to manage; not a clean diff against source
- **Store tuned values in a database or env var** — pros: runtime configurable; cons: breaks the 'defaults live in source' convention; harder to review via git
- **In-place AST edit of existing declarations** — pros: writes only initializer tokens, preserving formatting/comments; produces a normal `git diff`; same constants are imported by production; cons: requires TypeScript parser on the server; must allowlist writable files

## Decision
Create a schema-driven `TuningPanel` backed by `src/lib/tuning/groups.ts` registry entries that point at declaration symbols in `src/lib/parallaxPreview.ts`. A dev-only Next.js route (`/api/preview/tuning/persist`) uses lazy-imported `typescript` to locate VariableDeclarations and splice their initializers, writing back number/string/bool literals rounded to 4 decimals. Production imports the same constants, so persisted values take effect immediately.

## Consequences
Users get a live preview + one-click persistence that produces a clean, reviewable git diff. The feature is guarded to development only and restricts writable files. Future tuning groups can be added by registering a group entry and extending the allowlist — no UI changes needed. The approach ties tuning to source control rather than runtime config.