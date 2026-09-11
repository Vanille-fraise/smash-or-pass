---
kind: dependency_management
name: Node.js (npm) + Python (uv venv) Dual Dependency Management with Modal Image Pinning
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/modal/modal_app.py
    - scripts/image-pipeline/local_runner.py
---

## What system/approach is used

The repository manages dependencies for two distinct runtime surfaces:

1. **Next.js application** — standard npm dependency management via `package.json` and a lockfile (`package-lock.json`). Dependencies are declared as caret-ranged versions (e.g. `^6.3.1`, `^0.45.1`) under `dependencies` and `devDependencies`. No vendoring or private registry is configured; packages resolve from the public npm registry.
2. **Image-processing pipeline (Python)** — a per-script virtual environment created by `scripts/image-pipeline/setup.sh`, which requires `uv` (Astral's uv package manager) installed via Homebrew (`brew install uv`) and pins Python to 3.12. The script runs `uv venv --python 3.12 scripts/image-pipeline/.venv` and then `uv pip install ...` with an explicit list of pinned packages: `torch torchvision transformers safetensors pillow numpy einops kornia timm omegaconf pyyaml imageio trimesh e3nn addict plyfile matplotlib`. There is no `requirements.txt`, `Pipfile`, or `pyproject.toml`; the dependency set lives inline in the shell script.

## Key files and packages

- `package.json` — declares all Node/TypeScript dependencies, including Next 16, React 19, Three.js 0.185, Drizzle ORM, Firebase, Framer Motion, Tailwind CSS v4, and the data pipeline libraries (`cheerio`, `@google/genai`, `aws4fetch`, `nodemailer`).
- `package-lock.json` — locks exact transitive resolution for reproducible builds.
- `scripts/image-pipeline/setup.sh` — the single source of truth for the Python venv: enforces `uv` presence, creates the `.venv` at `scripts/image-pipeline/.venv`, installs the full ML stack, and verifies imports of `torch`, `transformers`, `PIL`, `numpy`.
- `scripts/image-pipeline/modal/modal_app.py` — defines the production Modal container image via `modal.Image.debian_slim(python_version="3.12").pip_install(...)`, which mirrors the local `setup.sh` dependency list plus `requests`, `fastapi`, `uvicorn`, and `opencv-python-headless`. It also clones `ByteDance-Seed/Depth-Anything-3` from GitHub into `/opt/depth-anything-3` at image build time.
- `scripts/image-pipeline/local_runner.py` — mirrors the Modal pipeline's logic and dependency surface for local development (MPS/CPU), cloning DA3 sources into `scripts/image-pipeline/.cache/depth-anything-3` on first run.

## Architecture and conventions

- **Dual-runtime separation**: Node deps live only in `package.json`; Python deps live only in `setup.sh` and the Modal `modal.Image.pip_install()` call. Both must be kept in sync — the Modal image comment explicitly says it "Mirrors scripts/image-pipeline/setup.sh (the proven local dep set)".
- **No lockfiles for Python**: The Python side has no `requirements.lock` or `uv.lock`; reproducibility relies on exact version pinning inside the `uv pip install` command and the fixed Python 3.12 interpreter enforced by `uv venv --python 3.12`.
- **Git-cloned third-party source instead of pip-installed**: Depth Anything 3 is not installed via pip because its declared `xformers` dependency cannot build on macOS. Instead, both the local runner and the Modal image clone the repo (`git clone --depth 1 https://github.com/bytedance-seed/depth-anything-3`) and import directly from the cloned `src/` directory. A runtime shim (`_install_da3_shims`) stubs out `xformers`, `moviepy`, `pycolmap`, `open3d`, `evo`, and `numpy.math` so the sources import cleanly without those heavy optional deps.
- **Model weights cached externally**: In the Modal path, Hugging Face weights are persisted to a Modal Volume named `card-image-models` mounted at `/models` (`HF_HOME=/models`); on the local path they go to the default HF cache. This keeps cold starts fast without baking multi-GB models into the Docker image.
- **Strictly scoped Python env**: The `.venv` lives under `scripts/image-pipeline/.venv` and is recreated fresh each time `setup.sh` runs; there is no global Python dependency management.

## Conventions and constraints

- **Node dependencies use caret ranges** in `package.json` (e.g. `^0.185.1` for `three`, `^19.2.0` for `react`), allowing minor/patch updates while keeping major-version compatibility.
- **Python dependencies are pinned inline** in `setup.sh` and `modal_app.py` with no version specifiers beyond what `uv pip install` resolves; any update requires editing both locations to keep local and production environments aligned.
- **Python interpreter is locked to 3.12** — `setup.sh` fails if `uv` is absent and always provisions a 3.12 venv; the Modal image uses `debian_slim(python_version="3.12")`.
- **DA3 must never be pip-installed**: comments in `setup.sh` and `modal_app.py` document that installing `depth-anything-3` via pip is intentionally avoided because of the `xformers` build failure on macOS; the codebase clones the repo and shims missing modules instead.
- **OpenCV must be real, not mocked**: `opencv-python-headless` is installed explicitly in the Modal image because DA3's `InputProcessor._resize_*_side` calls `cv2.resize` on every image; a mock `cv2` was previously rejected with `AttributeError: __array_interface__`.
- **Modal container image layers are ordered for cacheability**: model installs, the DA3 git clone, and `opencv-python-headless` are added as separate `.pip_install` / `.run_commands` steps so that changes to one layer do not invalidate earlier ones.