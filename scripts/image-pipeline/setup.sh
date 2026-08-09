#!/usr/bin/env bash
# Sets up the Python environment for the parallax image-processing pipeline.
# Requires: uv (https://docs.astral.sh/uv/) and Homebrew python@3.12.
# Usage: bash scripts/image-pipeline/setup.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENV_DIR="$SCRIPT_DIR/.venv"

if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed. Install it with: brew install uv" >&2
  exit 1
fi

echo "Creating venv at $VENV_DIR (Python 3.12)..."
uv venv --python 3.12 "$VENV_DIR"

echo "Installing core dependencies (torch, torchvision, transformers, pillow, numpy)..."
# einops/kornia/timm are required by the egeorcun/lucida remote modeling code.
# opencv-python-headless is required by the Depth-Anything-V2 fallback sources.
# omegaconf/pyyaml/imageio/trimesh/e3nn/addict/plyfile/matplotlib are the
# Depth Anything 3 runtime deps actually used by monocular inference.
uv pip install --python "$VENV_DIR/bin/python" \
  torch torchvision transformers safetensors pillow numpy einops kornia timm \
  opencv-python-headless omegaconf pyyaml imageio trimesh e3nn addict plyfile matplotlib

# NOTE: Depth Anything 3 is NOT pip-installed: its declared xformers dependency
# cannot build on macOS. pipeline.py clones the official repo lazily into
# scripts/image-pipeline/.cache/depth-anything-3 on first run and shims xformers
# (see ByteDance-Seed/Depth-Anything-3 issue #11). Depth-Anything-V2 remains the
# fallback if DA3 cannot load.

echo "Verifying imports..."
"$VENV_DIR/bin/python" - <<'PY'
import pathlib, sys
import torch, transformers, PIL, numpy
print(f"torch={torch.__version__} mps={torch.backends.mps.is_available()}")
print(f"transformers={transformers.__version__}")
try:
    sys.path.insert(0, str(pathlib.Path("scripts/image-pipeline/.cache/depth-anything-3/src")))
    import depth_anything_3
    print("depth_anything_3=available (cloned sources)")
except ImportError:
    print("depth_anything_3=not cloned yet (pipeline.py clones it on first run)")
PY

echo "Setup complete. Run the pipeline with:"
echo "  $VENV_DIR/bin/python scripts/image-pipeline/pipeline.py <list-slug> [<list-slug> ...]"
