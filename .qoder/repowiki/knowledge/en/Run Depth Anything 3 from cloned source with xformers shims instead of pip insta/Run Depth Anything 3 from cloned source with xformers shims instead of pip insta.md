---
kind: design
name: Run Depth Anything 3 from cloned source with xformers shims instead of pip install
source: session
category: adr
---

# Run Depth Anything 3 from cloned source with xformers shims instead of pip install

_Source: coding plans from commit period 9944aa9 → a68d261 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The image pipeline must use a depth model on macOS (M2). `pip install git+.../Depth-Anything-3.git` fails because it tries to compile the declared `xformers` dependency, which cannot build with clang. The official DA3 repo provides a verified monkey-patch that stubs `xformers` and `numpy.math`, enabling monocular inference without the heavy CUDA stack.

## Decision drivers
- macOS compatibility without CUDA/xformers compilation
- reuse existing shallow-clone pattern already used for DA2 sources
- keep Apache-2.0 licensed DA3-SMALL model in place

## Considered options
- **Install DA3 via pip from git** _(rejected)_ — pros: standard Python packaging; no path manipulation; cons: fails on macOS due to xformers clang build; requires CUDA toolchain
- **Fall back to Depth-Anything-V2 small** _(rejected)_ — pros: works out of the box; no extra setup; cons: lower-quality depth maps; not the intended model upgrade
- **Clone DA3 repo and shim xformers at runtime** — pros: bypasses pip dependency resolution; uses proven ByteDance issue #11 patch; keeps DA3-SMALL license; fits existing `_ensure_da*_sources()` pattern; cons: requires maintaining a local clone and shim code; fragile if upstream changes internal imports

## Decision
Shallow-clone `bytedance-seed/depth-anything-3` into `.cache/depth-anything-3`, prepend its `src/` to `sys.path`, register fake `xformers`/`xformers.ops` modules plus a `numpy.math` alias before import, then load `depth-anything/DA3-SMALL`. Keep the existing DA2 fallback so the pipeline still works if DA3 import or weight loading fails.

## Consequences
Pipeline now runs DA3 on macOS without CUDA/toolchain requirements. Adds a one-time clone step and shim maintenance burden; future DA3 upstream changes may break the shims and require updates. Runtime deps are reduced to `omegaconf pyyaml imageio trimesh e3nn` installed via `uv pip install`.