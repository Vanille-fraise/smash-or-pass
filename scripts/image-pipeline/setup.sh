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
uv pip install --python "$VENV_DIR/bin/python" \
  torch torchvision transformers safetensors pillow numpy einops kornia timm opencv-python-headless

echo "Installing Depth Anything 3 from GitHub..."
# Base install only (no gsplat/app extras) so it stays installable on macOS.
# NOTE: on macOS this is expected to fail (xformers hard dependency cannot
# build); pipeline.py then falls back to Depth-Anything-V2 small, cloning the
# official repo sources and HF weights on first run.
uv pip install --python "$VENV_DIR/bin/python" \
  "git+https://github.com/ByteDance-Seed/Depth-Anything-3.git" || {
  echo "WARNING: Depth Anything 3 failed to install. The pipeline will fall back to Depth-Anything-V2." >&2
  uv pip install --python "$VENV_DIR/bin/python" huggingface_hub || true
}

echo "Verifying imports..."
"$VENV_DIR/bin/python" - <<'PY'
import torch, transformers, PIL, numpy
print(f"torch={torch.__version__} mps={torch.backends.mps.is_available()}")
print(f"transformers={transformers.__version__}")
try:
    import depth_anything_3
    print("depth_anything_3=installed")
except ImportError:
    print("depth_anything_3=missing (DA2 fallback will be used)")
PY

echo "Setup complete. Run the pipeline with:"
echo "  $VENV_DIR/bin/python scripts/image-pipeline/pipeline.py <list-slug> [<list-slug> ...]"
