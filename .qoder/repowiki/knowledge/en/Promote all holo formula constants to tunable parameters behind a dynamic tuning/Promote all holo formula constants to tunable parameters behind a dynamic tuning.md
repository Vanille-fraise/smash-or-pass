---
kind: design
name: Promote all holo formula constants to tunable parameters behind a dynamic tuning panel
source: session
category: adr
---

# Promote all holo formula constants to tunable parameters behind a dynamic tuning panel

_Source: coding plans from commit period cbc27ff → 3158bde — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Circle and firework holo formulas had their ring counts, radii, wobble, edge width, burst counts, spoke counts, falloff, silver mix, and every texture's scale/octaves/lacunarity/gain/sharpness/jitter hard-coded as literals in the shader, making visual iteration require code changes.

## Decision drivers
- visual tuning without recompiling shaders
- preserving exact default look for regression baselines
- keeping GLSL ES 1.00 loop bounds constant-bound

## Considered options
- **Keep hardcoded constants in shader** _(rejected)_ — pros: fewer uniforms, simpler code; cons: any tweak requires a rebuild and risks drifting from baseline captures
- **Expose each constant as a uniform driven by a typed tuning registry** — pros: defaults equal today's render (value-preserving); panel shows only fields relevant to current edition/texture via `tags`; persist route validates `int` types against static group; cons: adds 29 new uniforms plus a small `TunableFieldType.int` UI branch; shader loops must use `if (i >= uXxx) break` to satisfy constant-bound requirement

## Decision
Define `CircleHoloParams`, `FireworkHoloParams`, and a unified `HoloTextureFormulaParams` shape with per-texture default constants; wire them into new `uCircle*`, `uFw*`, `uTf*` uniforms in `parallaxCore.ts` and drive them from `ParallaxCanvas` props. The tuning system gains an `int` type, section headers, and a `parallaxGroupView(edition, texture)` filter so the visible field set follows the Edition and Holo Texture dropdowns. All defaults reproduce the previous render exactly.

## Consequences
The shader remains GLSL ES 1.00 compatible because loop bounds stay literal and uniforms short-circuit iterations. Persist-to-source validation accepts `int` values with min/max bounds. Production `Deck.tsx` is unaffected; only preview components carry the new state and props.