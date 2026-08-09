#!/usr/bin/env python3
"""Parallax image-processing pipeline for smash-or-pass lists.

Produces, for every image of a list:
  - a transparent-background foreground PNG (Hologram-style floating layer)
  - a grayscale depth map PNG (parallax displacement source), masked to the
    foreground so background pixels read 0 (farthest)

Per-image decision logic:
  1. Already transparent (meaningful alpha)      -> copied as-is, no models run
  2. Solid black/white border background         -> Lucida matting + depth model
  3. Other opaque images                         -> Lucida matting + depth model

Models (downloaded once into the Hugging Face cache):
  - egeorcun/lucida (BiRefNet-based matting, MIT)
  - depth-anything/DA3-SMALL (Apache-2.0), with a Depth-Anything-V2 fallback
    implemented from depth-anything/Depth-Anything-V2-Small when DA3 cannot
    be imported (e.g. missing xformers on macOS).

CLI:
  python pipeline.py <list-slug> [<list-slug> ...] [--force]

Inputs:  local-work/apr-lists/<list>/<name>.{jpg,jpeg,png,webp}
Outputs: local-work/parallax/<list>/<name>.png            (transparent fg)
         local-work/parallax/<list>/<name>-depth.png      (depth map)
         local-work/parallax/<list>/report.json           (run report)
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
import time
from dataclasses import dataclass, asdict
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageOps
from torchvision import transforms

REPO_ROOT = Path(__file__).resolve().parents[2]
LISTS_DIR = REPO_ROOT / "local-work" / "apr-lists"
OUT_ROOT = REPO_ROOT / "local-work" / "parallax"

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

# Classification thresholds
TRANSPARENT_PIXEL_FRACTION = 0.02   # >=2% of pixels semi/fully transparent -> already cut out
BORDER_WIDTH = 6                    # px strip sampled around the edges
BLACK_MEAN_MAX = 10.0
WHITE_MEAN_MIN = 245.0
BORDER_STD_MAX = 25.0               # must be near-uniform to count as solid BG
TRIM_MARGIN_FRACTION = 0.03         # margin kept around the subject bbox when trimming


def pick_device() -> torch.device:
    if torch.backends.mps.is_available():
        return torch.device("mps")
    return torch.device("cpu")


# ---------------------------------------------------------------------------
# Classification
# ---------------------------------------------------------------------------

@dataclass
class Classification:
    kind: str  # "transparent" | "solid-black-bg" | "solid-white-bg" | "opaque"
    detail: str


def classify_image(img: Image.Image) -> Classification:
    if img.mode in ("RGBA", "LA", "PA") or (img.mode == "P" and "transparency" in img.info):
        alpha = np.asarray(img.convert("RGBA"))[:, :, 3]
        frac = float((alpha < 250).mean())
        if frac >= TRANSPARENT_PIXEL_FRACTION:
            return Classification("transparent", f"{frac:.1%} of pixels transparent")

    rgb = np.asarray(img.convert("RGB")).astype(np.float32)
    h, w, _ = rgb.shape
    b = max(1, min(BORDER_WIDTH, h // 4, w // 4))
    border = np.concatenate(
        [rgb[:b].reshape(-1, 3), rgb[-b:].reshape(-1, 3),
         rgb[:, :b].reshape(-1, 3), rgb[:, -b:].reshape(-1, 3)]
    )
    lum = border.mean(axis=1)
    mean, std = float(lum.mean()), float(lum.std())
    if std <= BORDER_STD_MAX:
        if mean <= BLACK_MEAN_MAX:
            return Classification("solid-black-bg", f"border mean={mean:.1f} std={std:.1f}")
        if mean >= WHITE_MEAN_MIN:
            return Classification("solid-white-bg", f"border mean={mean:.1f} std={std:.1f}")
    return Classification("opaque", f"border mean={mean:.1f} std={std:.1f}")


# ---------------------------------------------------------------------------
# Lucida background removal
# ---------------------------------------------------------------------------

class LucidaRemover:
    """BiRefNet-based matting via egeorcun/lucida (per its model card)."""

    def __init__(self, device: torch.device):
        from transformers import AutoModelForImageSegmentation

        self.device = device
        self.model = AutoModelForImageSegmentation.from_pretrained(
            "egeorcun/lucida", trust_remote_code=True, dtype=torch.float32
        )
        self.model.eval()
        self.model.to(device)
        self.preprocess = transforms.Compose([
            transforms.Resize((1024, 1024)),
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ])

    def alpha_mask(self, img: Image.Image) -> np.ndarray:
        """Returns a float32 alpha mask (0..1) at the image's original size."""
        rgb = img.convert("RGB")
        tensor = self.preprocess(rgb).unsqueeze(0).to(self.device)
        with torch.no_grad():
            preds = self.model(tensor)[-1].sigmoid()
        alpha = transforms.functional.resize(preds[0], rgb.size[::-1]).squeeze(0)
        return alpha.cpu().numpy()


# ---------------------------------------------------------------------------
# Depth estimation: DA3 with a minimal DA2 fallback
# ---------------------------------------------------------------------------

class DepthModel:
    """Predicts a relative depth map (float32, arbitrary scale) for one image."""

    name = "abstract"

    def predict(self, img: Image.Image) -> np.ndarray:
        raise NotImplementedError


class DA3Depth(DepthModel):
    name = "depth-anything/DA3-SMALL"

    def __init__(self, device: torch.device):
        src_dir = _ensure_da3_sources()
        if str(src_dir) not in sys.path:
            sys.path.insert(0, str(src_dir))
        _install_da3_shims()
        from depth_anything_3.api import DepthAnything3  # noqa: PLC0415

        self.device = device
        self.model = DepthAnything3.from_pretrained("depth-anything/DA3-SMALL")
        self.model.to(device)

    def predict(self, img: Image.Image) -> np.ndarray:
        tmp = Path(OUT_ROOT) / ".tmp_depth_input.png"
        tmp.parent.mkdir(parents=True, exist_ok=True)
        img.convert("RGB").save(tmp)
        try:
            prediction = self.model.inference([str(tmp)])
            return np.asarray(prediction.depth[0], dtype=np.float32)
        finally:
            tmp.unlink(missing_ok=True)


class DA2Depth(DepthModel):
    """Depth-Anything-V2 small, implemented directly from the official repo
    sources (depth-anything/Depth-Anything-V2-Small) so no pip package or
    xformers is required. Apache-2.0."""

    name = "depth-anything/Depth-Anything-V2-Small (fallback)"
    HF_REPO = "depth-anything/Depth-Anything-V2-Small"

    def __init__(self, device: torch.device):
        from huggingface_hub import hf_hub_download

        self.device = device
        sys.path.insert(0, str(_ensure_da2_sources()))
        from depth_anything_v2.dpt import DepthAnythingV2  # noqa: PLC0415

        weights = hf_hub_download(self.HF_REPO, "depth_anything_v2_vits.pth")
        self.model = DepthAnythingV2(encoder="vits", features=64, out_channels=[48, 96, 192, 384])
        self.model.load_state_dict(torch.load(weights, map_location="cpu", weights_only=True))
        self.model.eval()
        self.model.to(device)
        self.preprocess = transforms.Compose([
            transforms.Resize((518, 518)),
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ])

    def predict(self, img: Image.Image) -> np.ndarray:
        rgb = img.convert("RGB")
        tensor = self.preprocess(rgb).unsqueeze(0).to(self.device)
        with torch.no_grad():
            depth = self.model(tensor)
        depth = np.asarray(depth.detach().cpu(), dtype=np.float32).squeeze()
        if depth.ndim != 2:
            raise ValueError(f"Unexpected depth tensor shape: {depth.shape}")
        # Resize the raw map back to the original image size via PIL.
        resized = Image.fromarray(depth, mode="F").resize(rgb.size, Image.BILINEAR)
        return np.asarray(resized, dtype=np.float32)


def _ensure_da3_sources() -> Path:
    """Clone the official Depth-Anything-3 repo (source only) into the
    pipeline's cache dir and return the path of its src/ package. Cloning
    instead of pip-installing avoids the xformers build that fails on macOS."""
    cache = Path(__file__).resolve().parent / ".cache" / "depth-anything-3"
    if not (cache / "src" / "depth_anything_3").exists():
        import subprocess

        cache.parent.mkdir(parents=True, exist_ok=True)
        print("Cloning Depth-Anything-3 sources (first run)...", flush=True)
        subprocess.run(
            ["git", "clone", "--depth", "1",
             "https://github.com/bytedance-seed/depth-anything-3", str(cache)],
            check=True, capture_output=True,
        )
    return cache / "src"


def _install_da3_shims() -> None:
    """Stub out xformers (unavailable on macOS) and numpy.math so the DA3
    sources import cleanly. Monocular inference with DA3-Small never calls the
    shimmed attention kernels. See ByteDance-Seed/Depth-Anything-3 issue #11."""
    import math
    import types
    from unittest.mock import MagicMock

    if "numpy.math" not in sys.modules:
        sys.modules["numpy.math"] = math

    # Heavy optional deps imported at module level by export/video/colmap code
    # paths that monocular inference never touches.
    for name in ("moviepy", "moviepy.editor", "pycolmap", "open3d", "evo",
                 "evo.core", "evo.core.trajectory"):
        sys.modules.setdefault(name, MagicMock(name=name))

    if "xformers" in sys.modules:
        return

    import torch.nn as nn

    class FakeSwiGLU(nn.Module):
        def __init__(self, *args, **kwargs):
            super().__init__()

        def forward(self, x):
            return x

    fake_xformers = types.ModuleType("xformers")
    fake_ops = types.ModuleType("xformers.ops")
    fake_ops.SwiGLU = FakeSwiGLU
    fake_ops.MemoryEfficientAttention = FakeSwiGLU
    fake_ops.flash_attention = lambda *a, **k: None
    fake_ops.unbind = lambda *a, **k: None
    fake_xformers.ops = fake_ops
    sys.modules["xformers"] = fake_xformers
    sys.modules["xformers.ops"] = fake_ops


def _ensure_da2_sources() -> Path:
    """Clone the official Depth-Anything-V2 repo (source only) into the
    pipeline's cache dir and return its path."""
    cache = Path(__file__).resolve().parent / ".cache" / "Depth-Anything-V2"
    if not (cache / "depth_anything_v2").exists():
        import subprocess

        cache.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            ["git", "clone", "--depth", "1",
             "https://github.com/DepthAnything/Depth-Anything-V2", str(cache)],
            check=True, capture_output=True,
        )
    return cache


def load_depth_model(device: torch.device) -> DepthModel:
    try:
        return DA3Depth(device)
    except Exception as exc:  # noqa: BLE001 - any import/runtime issue triggers fallback
        print(f"DA3 unavailable ({exc.__class__.__name__}: {exc}); "
              f"falling back to Depth-Anything-V2 small", file=sys.stderr)
        return DA2Depth(device)


# ---------------------------------------------------------------------------
# Pipeline
# ---------------------------------------------------------------------------

def trim_to_subject(rgba: Image.Image, alpha: np.ndarray) -> Image.Image:
    """Crop to the subject bounding box with a small margin, keeping the
    subject centered in a square canvas (card-friendly)."""
    ys, xs = np.where(alpha > 0.05)
    if ys.size == 0:
        return rgba
    top, bottom, left, right = ys.min(), ys.max(), xs.min(), xs.max()
    w, h = rgba.size
    margin = int(TRIM_MARGIN_FRACTION * max(right - left, bottom - top))
    top, left = max(0, top - margin), max(0, left - margin)
    bottom, right = min(h - 1, bottom + margin), min(w - 1, right + margin)

    cropped = rgba.crop((left, top, right + 1, bottom + 1))
    cw, ch = cropped.size
    if cw == 0 or ch == 0:
        return rgba
    # Upscale tiny subjects so the floating layer has enough resolution.
    if max(cw, ch) < 512:
        factor = min(3.0, 512 / max(cw, ch))
        cropped = cropped.resize((int(cw * factor), int(ch * factor)), Image.LANCZOS)
    side = max(cropped.size)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(cropped, ((side - cropped.width) // 2, (side - cropped.height) // 2))
    return canvas


def depth_to_png(depth: np.ndarray, alpha: np.ndarray | None, size: tuple[int, int]) -> Image.Image:
    """Normalize depth to 0..255 grayscale at the given size, masked by the
    foreground alpha (background -> 0 = farthest)."""
    d = np.asarray(depth, dtype=np.float32)
    if alpha is not None and d.shape != alpha.shape:
        d = np.asarray(Image.fromarray(d).resize(alpha.shape[::-1], Image.BILINEAR))
    # Normalize over foreground pixels only so the subject spans the full
    # 0..255 range usable for parallax displacement.
    fg_mask = (alpha > 0.5) if alpha is not None else np.ones(d.shape, dtype=bool)
    if fg_mask.shape != d.shape:
        fg_mask = np.asarray(Image.fromarray((fg_mask * 255).astype(np.uint8)).resize(d.shape[::-1], Image.NEAREST)) > 127
    fg_vals = d[fg_mask]
    if fg_vals.size == 0:
        d = np.zeros_like(d)
    else:
        lo, hi = float(np.percentile(fg_vals, 1)), float(np.percentile(fg_vals, 99))
        if hi - lo < 1e-6:
            d = np.zeros_like(d)
        else:
            d = np.clip((d - lo) / (hi - lo), 0.0, 1.0)
    if alpha is not None:
        if alpha.shape != d.shape:
            alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).resize(d.shape[::-1], Image.BILINEAR)) / 255.0
        d = d * alpha  # background becomes 0 (farthest)
    out = Image.fromarray((d * 255).astype(np.uint8), mode="L").resize(size, Image.BILINEAR)
    return out


def process_image(
    path: Path,
    out_dir: Path,
    remover: LucidaRemover | None,
    depth_model: DepthModel | None,
    force: bool,
) -> dict:
    entry: dict = {"name": path.name, "started": time.time()}
    fg_out = out_dir / f"{path.stem}.png"
    depth_out = out_dir / f"{path.stem}-depth.png"
    t0 = time.time()

    try:
        img = ImageOps.exif_transpose(Image.open(path))
        classification = classify_image(img)
        entry["classification"] = classification.kind
        entry["detail"] = classification.detail

        if fg_out.exists() and depth_out.exists() and not force:
            entry["decision"] = "skipped-existing"
            entry["models"] = []
        elif classification.kind == "transparent":
            entry["decision"] = "copy-as-is"
            entry["models"] = []
            rgba = img.convert("RGBA")
            rgba.save(fg_out)
            # No depth map needed: the subject already is the foreground.
        else:
            entry["decision"] = "matting+depth"
            entry["models"] = ["lucida", depth_model.name if depth_model else "none"]
            alpha = remover.alpha_mask(img)
            rgba = img.convert("RGB").copy()
            rgba.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8)))
            rgba = trim_to_subject(rgba, alpha)
            rgba.save(fg_out)

            depth = depth_model.predict(img)
            # Mask with the alpha at the trimmed canvas size so depth only
            # encodes the foreground subject.
            full_alpha = np.asarray(rgba.resize(img.size).convert("RGBA"))[:, :, 3] / 255.0
            depth_img = depth_to_png(depth, full_alpha, rgba.size)
            depth_img.save(depth_out)

        entry["duration_s"] = round(time.time() - t0, 2)
        entry["status"] = "ok"
    except Exception as exc:  # noqa: BLE001 - keep processing the rest of the list
        entry["status"] = "error"
        entry["error"] = f"{exc.__class__.__name__}: {exc}"
        entry["duration_s"] = round(time.time() - t0, 2)
    return entry


def process_list(list_slug: str, remover, depth_model, force: bool) -> dict:
    list_dir = LISTS_DIR / list_slug
    if not list_dir.is_dir():
        raise FileNotFoundError(f"List folder not found: {list_dir}")

    out_dir = OUT_ROOT / list_slug
    out_dir.mkdir(parents=True, exist_ok=True)

    images = sorted(
        p for p in list_dir.iterdir()
        if p.suffix.lower() in IMAGE_EXTENSIONS and p.is_file()
    )
    report = {
        "list": list_slug,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "imageCount": len(images),
        "models": {
            "matting": "egeorcun/lucida",
            "depth": depth_model.name if depth_model else None,
            "device": str(pick_device()),
        },
        "items": [],
    }

    for i, path in enumerate(images, 1):
        print(f"[{list_slug}] {i}/{len(images)} {path.name}", flush=True)
        entry = process_image(path, out_dir, remover, depth_model, force)
        report["items"].append(entry)
        decision = entry.get("decision") or entry.get("status")
        print(f"    -> {entry['classification']} / {decision} ({entry.get('duration_s', '?')}s)", flush=True)

    by_decision: dict[str, int] = {}
    for item in report["items"]:
        key = item.get("decision") or item.get("status", "?")
        by_decision[key] = by_decision.get(key, 0) + 1
    report["summary"] = by_decision
    report["errors"] = [i["name"] for i in report["items"] if i.get("status") != "ok"]

    (out_dir / "report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False))
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lists", nargs="+", help="list slugs under local-work/apr-lists/")
    parser.add_argument("--force", action="store_true", help="reprocess even if outputs exist")
    args = parser.parse_args()

    device = pick_device()
    print(f"Device: {device}")

    # Decide whether any list actually needs the models (transparent images
    # skip them entirely).
    needs_models = False
    for slug in args.lists:
        list_dir = LISTS_DIR / slug
        for p in list_dir.iterdir():
            if p.suffix.lower() in IMAGE_EXTENSIONS:
                with Image.open(p) as img:
                    if classify_image(ImageOps.exif_transpose(img)).kind != "transparent":
                        needs_models = True
                        break
        if needs_models:
            break

    remover = None
    depth_model = None
    if needs_models:
        print("Loading Lucida matting model...", flush=True)
        t0 = time.time()
        remover = LucidaRemover(device)
        print(f"Lucida ready in {time.time() - t0:.1f}s", flush=True)
        print("Loading depth model...", flush=True)
        t0 = time.time()
        depth_model = load_depth_model(device)
        print(f"{depth_model.name} ready in {time.time() - t0:.1f}s", flush=True)
    else:
        print("All images already transparent; skipping model downloads.")

    exit_code = 0
    for slug in args.lists:
        report = process_list(slug, remover, depth_model, args.force)
        print(f"== {slug}: {report['summary']} errors={len(report['errors'])}")
        if report["errors"]:
            exit_code = 1
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
