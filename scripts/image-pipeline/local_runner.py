#!/usr/bin/env python3
"""Local (macOS / MPS) runner for the smash-or-pass card-image pipeline.

This is the one-time-transition counterpart of the Modal L4 pipeline. It mirrors
`scripts/image-pipeline/modal/modal_app.py::process_item` EXACTLY (same
classification, Lucida matting, Depth-Anything-3 depth, trim, depth_to_png, and
the colorStats/depthMin/depthRange scalar precompute) so the PNGs it PUTs to R2
and the scalars it returns are byte-for-byte identical to the Modal path. The
production site therefore consumes local output with no difference.

The ONLY differences from modal_app.py are local plumbing:
  - device = MPS (or CPU), not CUDA;
  - DA3 sources are cloned into scripts/image-pipeline/.cache (pipeline.py's
    `_ensure_da3_sources`) instead of the image-build path /opt/depth-anything-3;
  - there is no Modal runtime at all (no app/image/volume/@app.function, no cost
    watchdog, no CPU web front) -- a local run is free and unbounded;
  - source fetch + R2 PUT use the stdlib `urllib` (the local venv has no
    `requests`); the HTTP library never touches pixel or scalar results, so
    outputs stay identical.
  - it stays sequential. modal_app.py overlaps the source fetches and the R2 PUTs
    with the GPU on threads; that only changes timing, so there is nothing to
    mirror here.

Transport (driven by scripts/backfill-card-images.ts --local):
  stdin  : a JSON array of items, each shaped exactly like a Modal /accept item:
             {id, sourceUrl, foregroundPutUrl, foregroundPublicUrl,
              depthPutUrl, depthPublicUrl}
  stdout : ONE JSON object -- the same shape as Modal's GET /result 200 payload:
             {results: [...], pipelineVersion, truncated: false}
           where each result mirrors modal_app.py::process_item's return dict.
  stderr : per-item progress/logs (stdout stays pure JSON so the TS side can
           JSON.parse it directly).

Models (Lucida + DA3-SMALL) load ONCE per process, then every item is processed
sequentially -- exactly like one warm Modal GPU container serving a batch.
"""

from __future__ import annotations

import base64
import io
import json
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import torch
from PIL import Image, ImageOps
from torchvision import transforms

# ---------------------------------------------------------------------------
# Constants (thresholds mirrored from modal_app.py so results are identical)
# ---------------------------------------------------------------------------
TRANSPARENT_PIXEL_FRACTION = 0.02   # >=2% of pixels semi/fully transparent -> already cut out
BORDER_WIDTH = 6                    # px strip sampled around the edges
BLACK_MEAN_MAX = 10.0
WHITE_MEAN_MIN = 245.0
BORDER_STD_MAX = 25.0               # must be near-uniform to count as solid BG
TRIM_MARGIN_FRACTION = 0.03         # margin kept around the subject bbox when trimming
SRGB_TO_LINEAR_EXPONENT = 2.2

# Resolution gate for the parallax stage (mirrors modal_app.py). The fetched
# source is the browser's post-crop/resize copy; under this many total pixels we
# run the COLOR stage only (foreground + colorStats, no depth map).
MIN_PARALLAX_PIXELS = 50_000

# Mirrors modal_app.py. PNG compression is lossless at every level, so the pixels
# are identical to Pillow's default (6) -- only the byte count moves (~13% more),
# which is what keeps locally-backfilled rows byte-comparable with Modal's.
PNG_COMPRESS_LEVEL = 1

# Keep identical to modal_app.py's PIPELINE_VERSION / CARD_IMAGE_PIPELINE_VERSION
# so locally-processed rows are indistinguishable from Modal-processed ones.
PIPELINE_VERSION = "modal-1.2.0"
DA3_REPO = "https://github.com/bytedance-seed/depth-anything-3"
LUCIDA_MODEL = "egeorcun/lucida"
DA3_MODEL = "depth-anything/DA3-SMALL"

# sRGB->linear lookup (float32) matching the frontend SRGB_TO_LINEAR_LUT exactly:
# the browser stores Math.pow(i/255, 2.2) in a Float32Array, then accumulates in
# float64. We mirror that with a float32 LUT summed in float64.
_SRGB_TO_LINEAR_LUT = np.array(
    [(i / 255.0) ** SRGB_TO_LINEAR_EXPONENT for i in range(256)], dtype=np.float32
)


def log(msg: str) -> None:
    """Progress/logs go to STDERR so STDOUT stays a single clean JSON payload."""
    print(msg, file=sys.stderr, flush=True)


def pick_device() -> torch.device:
    """MPS on Apple Silicon (the proven local device in pipeline.py), else CPU."""
    if torch.backends.mps.is_available():
        return torch.device("mps")
    return torch.device("cpu")


# ---------------------------------------------------------------------------
# Classification (verbatim from modal_app.py)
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
# Lucida background removal (BiRefNet_HR fine-tune; verbatim from modal_app.py)
# ---------------------------------------------------------------------------
class LucidaRemover:
    def __init__(self, device: torch.device):
        from transformers import AutoModelForImageSegmentation

        self.device = device
        self.model = AutoModelForImageSegmentation.from_pretrained(
            LUCIDA_MODEL, trust_remote_code=True, dtype=torch.float32
        )
        self.model.eval()
        self.model.to(device)
        self.preprocess = transforms.Compose([
            transforms.Resize((1024, 1024)),
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ])

    def alpha_mask(self, img: Image.Image) -> np.ndarray:
        rgb = img.convert("RGB")
        tensor = self.preprocess(rgb).unsqueeze(0).to(self.device)
        with torch.no_grad():
            preds = self.model(tensor)[-1].sigmoid()
        alpha = transforms.functional.resize(preds[0], rgb.size[::-1]).squeeze(0)
        return alpha.cpu().numpy()


# ---------------------------------------------------------------------------
# Depth Anything 3: local sources (cloned into .cache) + xformers shim
# ---------------------------------------------------------------------------
def _ensure_da3_sources() -> Path:
    """Clone the official Depth-Anything-3 repo (source only) into the pipeline's
    cache dir and return the path of its src/ package. Cloning instead of
    pip-installing avoids the xformers build that fails on macOS. (Verbatim from
    pipeline.py -- the proven local path; a no-op if already cloned.)"""
    cache = Path(__file__).resolve().parent / ".cache" / "depth-anything-3"
    if not (cache / "src" / "depth_anything_3").exists():
        import subprocess

        cache.parent.mkdir(parents=True, exist_ok=True)
        log("Cloning Depth-Anything-3 sources (first run)...")
        subprocess.run(
            ["git", "clone", "--depth", "1", DA3_REPO, str(cache)],
            check=True, capture_output=True,
        )
    return cache / "src"


def _install_da3_shims() -> None:
    """Stub out xformers and heavy optional deps so the DA3 sources import
    cleanly. Monocular inference with DA3-Small never calls the shimmed attention
    kernels (see ByteDance-Seed/Depth-Anything-3 issue #11). cv2 is NOT stubbed:
    DA3's InputProcessor._resize_*_side runs cv2.resize(np.asarray(img), ...) on
    EVERY image, so the real OpenCV must be importable (it is in this venv)."""
    import math
    import types
    from unittest.mock import MagicMock

    if "numpy.math" not in sys.modules:
        sys.modules["numpy.math"] = math

    # moviepy/pycolmap/open3d/evo are imported at module load by DA3's GS-export
    # and eval chains but are never used by monocular depth inference, so stub
    # them.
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


class DA3Depth:
    name = DA3_MODEL

    def __init__(self, device: torch.device):
        src_dir = _ensure_da3_sources()
        if str(src_dir) not in sys.path:
            sys.path.insert(0, str(src_dir))
        _install_da3_shims()
        from depth_anything_3.api import DepthAnything3  # noqa: PLC0415

        self.device = device
        self.model = DepthAnything3.from_pretrained(DA3_MODEL)
        self.model.to(device)

    def predict(self, img: Image.Image) -> np.ndarray:
        # DA3's inference takes list[np.ndarray | Image.Image | str] and its
        # InputProcessor._load_image calls .convert("RGB") on a PIL image, exactly
        # what the old temp-PNG round trip produced -- so passing the image
        # directly is pixel-identical and drops a PNG encode plus its read back.
        prediction = self.model.inference([img.convert("RGB")])
        return np.asarray(prediction.depth[0], dtype=np.float32)


# ---------------------------------------------------------------------------
# Image ops (verbatim from modal_app.py, which ported them from pipeline.py)
# ---------------------------------------------------------------------------
def trim_to_subject(rgba: Image.Image, alpha: np.ndarray) -> Image.Image:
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
    if max(cw, ch) < 512:
        factor = min(3.0, 512 / max(cw, ch))
        cropped = cropped.resize((int(cw * factor), int(ch * factor)), Image.Resampling.LANCZOS)
    side = max(cropped.size)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(cropped, ((side - cropped.width) // 2, (side - cropped.height) // 2))
    return canvas


def depth_to_png(depth: np.ndarray, alpha: np.ndarray | None, size: tuple[int, int]) -> Image.Image:
    """Normalize depth to 0..255 at `size`, masked by the foreground alpha
    (background -> 0). RGB carries depth, A carries the subject alpha. Matches
    modal_app.py exactly so the browser reads identical pixels."""
    d = np.asarray(depth, dtype=np.float32)
    if alpha is not None and d.shape != alpha.shape:
        d = np.asarray(Image.fromarray(d).resize(alpha.shape[::-1], Image.Resampling.BILINEAR))
    fg_mask = (alpha > 0.5) if alpha is not None else np.ones(d.shape, dtype=bool)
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
            alpha = np.asarray(
                Image.fromarray((alpha * 255).astype(np.uint8)).resize(d.shape[::-1], Image.Resampling.BILINEAR)
            ) / 255.0
        d = d * alpha
    else:
        alpha = np.ones_like(d)
    gray = (d * 255).astype(np.uint8)
    rgba = np.dstack([gray, gray, gray, (np.clip(alpha, 0, 1) * 255).astype(np.uint8)])
    return Image.fromarray(rgba, mode="RGBA").resize(size, Image.Resampling.BILINEAR)


# ---------------------------------------------------------------------------
# Scalars (verbatim from modal_app.py; mirror ParallaxSwipeCard computeImageStats
# / computeDepthStats so the browser skips its getImageData passes)
# ---------------------------------------------------------------------------
def compute_image_stats(rgba: np.ndarray) -> dict:
    """rgba: uint8 HxWx4. Returns JSON-serializable stats over alpha>127 pixels,
    identical to the frontend histogram/LUT/log-luminance pass."""
    mask = rgba[:, :, 3] > 127
    total = int(mask.sum())
    if total == 0:
        return {"hist": [0] * 256, "total": 0, "chanSum": [0.0, 0.0, 0.0], "logLumSum": 0.0}

    r_i = rgba[:, :, 0][mask].astype(np.int64)
    g_i = rgba[:, :, 1][mask].astype(np.int64)
    b_i = rgba[:, :, 2][mask].astype(np.int64)

    # Encoded-luminance histogram: bin = min(255, trunc(lumEnc * 256)).
    lum_enc = (0.2126 * r_i + 0.7152 * g_i + 0.0722 * b_i) / 255.0
    bins = np.minimum(255, (lum_enc * 256.0).astype(np.int64))
    hist = np.bincount(bins, minlength=256)[:256].astype(np.int64)

    # Per-channel linear sums (float32 LUT values accumulated in float64).
    lr = _SRGB_TO_LINEAR_LUT[r_i].astype(np.float64)
    lg = _SRGB_TO_LINEAR_LUT[g_i].astype(np.float64)
    lb = _SRGB_TO_LINEAR_LUT[b_i].astype(np.float64)
    chan_sum = [float(lr.sum()), float(lg.sum()), float(lb.sum())]

    lin_lum = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
    log_lum_sum = float(np.log(np.maximum(lin_lum, 1e-6)).sum())

    return {
        "hist": hist.tolist(),
        "total": total,
        "chanSum": chan_sum,
        "logLumSum": log_lum_sum,
    }


def compute_depth_stats(depth_rgba: np.ndarray) -> dict:
    """min/range of red/255 over alpha>127 pixels of the FINAL depth PNG,
    identical to the frontend computeDepthStats."""
    mask = depth_rgba[:, :, 3] > 127
    if not mask.any():
        return {"min": 0.0, "range": 1.0}
    v = depth_rgba[:, :, 0][mask].astype(np.float64) / 255.0
    v_min = float(v.min())
    v_max = float(v.max())
    return {"min": v_min, "range": max(v_max - v_min, 1e-4)}


def _dilate1(b: np.ndarray) -> np.ndarray:
    """One 8-neighbourhood (Chebyshev radius 1) dilation of a boolean map,
    matching the separable 3-tap max passes of the TS/client mirrors."""
    out = b.copy()
    out[1:, :] |= b[:-1, :]
    out[:-1, :] |= b[1:, :]
    out[:, 1:] |= b[:, :-1]
    out[:, :-1] |= b[:, 1:]
    out[1:, 1:] |= b[:-1, :-1]
    out[:-1, :-1] |= b[1:, 1:]
    out[1:, :-1] |= b[:-1, 1:]
    out[:-1, 1:] |= b[1:, :-1]
    return out


def compute_edge_jump(depth_rgba: np.ndarray, is_cutout: bool) -> float:
    """Silhouette depth discontinuity (0..1 in stored depth units), the
    per-image term of the frontend artifact predictor (parallaxCore.ts
    computeEdgeJump mirrors this): cutouts take p90 of the depth over the mask
    edge ring (Chebyshev distance <=2 of the background; outside is 0 by
    construction), scenes p99.5 of the strongest forward-difference gradient."""
    d = depth_rgba[:, :, 0].astype(np.float64) / 255.0
    mask = depth_rgba[:, :, 3] > 127
    if not mask.any():
        return 0.0
    if is_cutout:
        dil = _dilate1(_dilate1(~mask))
        ring = mask & dil
        if not ring.any():
            return 0.0
        return float(np.percentile(d[ring], 90))
    gx = np.zeros_like(d)
    gy = np.zeros_like(d)
    gx[:, :-1] = np.abs(np.diff(d, axis=1))
    gy[:-1, :] = np.abs(np.diff(d, axis=0))
    return float(np.percentile(np.maximum(gx, gy), 99.5))


# ---------------------------------------------------------------------------
# IO helpers (same contract as modal_app.py, but via stdlib urllib -- the local
# venv has no `requests`; the HTTP library does not affect pixel/scalar output)
# ---------------------------------------------------------------------------
# Mirror modal_app.py's bounded retry: a full-list local run downloads thousands
# of sources in one burst, so transient blips (timeouts, resets, CDN 429/5xx) are
# expected and were the dominant cause of per-image failures. Retry those; NEVER
# retry a permanent 4xx (404/403) -- fail fast so a dead URL is not re-attempted.
_RETRY_STATUS = frozenset({408, 425, 429, 500, 502, 503, 504})
_FETCH_ATTEMPTS = 3
_PUT_ATTEMPTS = 3


def _retry_backoff(attempt: int) -> float:
    """Exponential backoff (0.5s, 1s, 2s, ... capped at 4s) before retry `attempt`."""
    return min(0.5 * (2 ** attempt), 4.0)


def fetch_source(url: str) -> Image.Image:
    if not url:
        raise ValueError("empty sourceUrl")
    if url.startswith("data:"):
        _header, _sep, b64 = url.partition(",")
        return Image.open(io.BytesIO(base64.b64decode(b64)))
    req = urllib.request.Request(url, headers={"User-Agent": "smash-or-pass-local-pipeline"})
    last_exc: Exception | None = None
    for attempt in range(_FETCH_ATTEMPTS):
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:  # noqa: S310 - http(s) only
                data = resp.read()
            return Image.open(io.BytesIO(data))
        except urllib.error.HTTPError as exc:
            if exc.code in _RETRY_STATUS:
                last_exc = exc
            else:
                raise   # 404/403 permanent -> no retry
        except (urllib.error.URLError, TimeoutError, ConnectionError) as exc:
            last_exc = exc
        if attempt < _FETCH_ATTEMPTS - 1:
            time.sleep(_retry_backoff(attempt))
    assert last_exc is not None
    raise last_exc


def pil_to_png_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="PNG", compress_level=PNG_COMPRESS_LEVEL)
    return buf.getvalue()


def put_bytes(url: str, data: bytes, content_type: str = "image/png") -> None:
    # The presigned R2 PUT URL signs Content-Type, so it must be sent exactly as
    # the caller signed it (image/png). urllib follows no redirect for PUT here;
    # R2 returns 200 on success and 4xx otherwise (raised as HTTPError).
    req = urllib.request.Request(
        url, data=data, method="PUT", headers={"Content-Type": content_type}
    )
    last_exc: Exception | None = None
    for attempt in range(_PUT_ATTEMPTS):
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:  # noqa: S310 - http(s) only
                status = resp.getcode()
            if status in _RETRY_STATUS:
                last_exc = RuntimeError(f"R2 PUT transient {status}")
            elif status >= 300:
                raise RuntimeError(f"R2 PUT failed {status}")
            else:
                return
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", "replace")[:200]
            if exc.code in _RETRY_STATUS:
                last_exc = RuntimeError(f"R2 PUT transient {exc.code}: {body}")
            else:
                raise RuntimeError(f"R2 PUT failed {exc.code}: {body}") from exc
        except (urllib.error.URLError, TimeoutError, ConnectionError) as exc:
            last_exc = exc
        if attempt < _PUT_ATTEMPTS - 1:
            time.sleep(_retry_backoff(attempt))
    assert last_exc is not None
    raise last_exc


# ---------------------------------------------------------------------------
# Per-item processing (verbatim from modal_app.py::process_item)
# ---------------------------------------------------------------------------
def process_item(item: dict, remover: LucidaRemover, depth_model: DA3Depth) -> dict:
    card_id = item.get("id")
    source_url = item.get("sourceUrl")
    fg_put = item.get("foregroundPutUrl")
    fg_public = item.get("foregroundPublicUrl")
    depth_put = item.get("depthPutUrl")
    depth_public = item.get("depthPublicUrl")
    t0 = time.time()

    img = ImageOps.exif_transpose(fetch_source(source_url))

    # Resolution gate: a too-small used image skips the parallax stage entirely
    # (no Lucida matte, no Depth-Anything-3, no depth PNG). We still upload the
    # foreground to R2 (CORS-clean for the WebGL texture) and compute colorStats,
    # so the card renders graded + tilted on display with no depth displacement.
    gw, gh = img.size
    if gw * gh < MIN_PARALLAX_PIXELS:
        rgba = img.convert("RGBA")
        if fg_put:
            put_bytes(fg_put, pil_to_png_bytes(rgba))
            foreground_url = fg_public
        else:
            foreground_url = None
        # The client keys letterbox-vs-cover-fit, the subject shadow and the float
        # layer off kind != "scene". No matte runs here, so a solid-bg source keeps
        # its background and stays a scene, but an already-transparent source must
        # keep "transparent" or it gets cropped instead of letterboxed.
        kind = "transparent" if classify_image(img).kind == "transparent" else "scene"
        return {
            "id": card_id,
            "ok": True,
            "kind": kind,
            "classification": "color-only",
            "classificationDetail": f"{gw}x{gh} < {MIN_PARALLAX_PIXELS}px: parallax skipped",
            "foregroundUrl": foreground_url,
            "depthUrl": None,
            "colorStats": compute_image_stats(np.asarray(rgba)),
            "depthMin": 0.0,
            "depthRange": 1.0,
            "edgeJump": None,
            "width": int(gw),
            "height": int(gh),
            "durationS": round(time.time() - t0, 2),
        }

    classification = classify_image(img)
    kind_class = classification.kind

    if kind_class == "transparent":
        # Foreground == original (already cut out); its own alpha masks depth.
        kind = "transparent"
        rgba = img.convert("RGBA")
        fg_for_stats = rgba
        fg_size = rgba.size
        depth = depth_model.predict(img)
        own_alpha = np.asarray(rgba)[:, :, 3] / 255.0
        depth_img = depth_to_png(depth, own_alpha, fg_size)
        foreground_url = None
    elif kind_class in ("solid-black-bg", "solid-white-bg"):
        # Lucida matte + trim; upload the cutout foreground.
        kind = "cutout"
        alpha = remover.alpha_mask(img)
        rgba = img.convert("RGB").copy()
        rgba.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8)))
        rgba = trim_to_subject(rgba, alpha)
        fg_for_stats = rgba
        fg_size = rgba.size
        depth = depth_model.predict(img)
        full_alpha = np.asarray(rgba.resize(img.size).convert("RGBA"))[:, :, 3] / 255.0
        depth_img = depth_to_png(depth, full_alpha, fg_size)
        if fg_put:
            put_bytes(fg_put, pil_to_png_bytes(rgba))
            foreground_url = fg_public
        else:
            foreground_url = None
    else:
        # Real background: keep artwork untouched (foreground == original),
        # full-scene depth only.
        kind = "scene"
        fg_for_stats = img.convert("RGBA")
        fg_size = img.size
        depth = depth_model.predict(img)
        depth_img = depth_to_png(depth, None, img.size)
        foreground_url = None

    depth_url = None
    if depth_put:
        put_bytes(depth_put, pil_to_png_bytes(depth_img))
        depth_url = depth_public

    depth_rgba = np.asarray(depth_img.convert("RGBA"))
    color_stats = compute_image_stats(np.asarray(fg_for_stats.convert("RGBA")))
    depth_stats = compute_depth_stats(depth_rgba)
    edge_jump = compute_edge_jump(depth_rgba, kind != "scene")
    w, h = fg_size

    return {
        "id": card_id,
        "ok": True,
        "kind": kind,
        "classification": kind_class,
        "classificationDetail": classification.detail,
        "foregroundUrl": foreground_url,
        "depthUrl": depth_url,
        "colorStats": color_stats,
        "depthMin": depth_stats["min"],
        "depthRange": depth_stats["range"],
        "edgeJump": edge_jump,
        "width": int(w),
        "height": int(h),
        "durationS": round(time.time() - t0, 2),
    }


# ---------------------------------------------------------------------------
# Model loading (local: MPS/CPU, load once, no Modal volume)
# ---------------------------------------------------------------------------
MODELS: dict[str, Any] = {}


def _ensure_models() -> tuple[LucidaRemover, DA3Depth]:
    """Load Lucida + DA3 once per process (cached in MODELS). Weights come from
    the local Hugging Face cache, so this is a disk read, not a download, once
    the models have been fetched a first time."""
    if "remover" in MODELS and "depth" in MODELS:
        return MODELS["remover"], MODELS["depth"]
    device = pick_device()
    t0 = time.time()
    log(f"[local-pipeline] loading models on {device}...")
    MODELS["device"] = device
    MODELS["remover"] = LucidaRemover(device)
    MODELS["depth"] = DA3Depth(device)
    log(f"[local-pipeline] models ready in {time.time() - t0:.1f}s")
    return MODELS["remover"], MODELS["depth"]


# DA3 (and some transformers paths) print [INFO]/[WARN] progress to STDOUT during
# inference, which would corrupt a bare JSON payload. Delimit the payload with
# unique sentinels so the TypeScript side extracts exactly the JSON regardless of
# surrounding library noise. Keep these in sync with backfill-card-images.ts.
_RESULT_BEGIN = "__CARD_IMAGE_LOCAL_RESULT_v1_BEGIN__"
_RESULT_END = "__CARD_IMAGE_LOCAL_RESULT_v1_END__"


def _emit(payload: dict) -> None:
    sys.stdout.write(f"\n{_RESULT_BEGIN}\n")
    json.dump(payload, sys.stdout)
    sys.stdout.write(f"\n{_RESULT_END}\n")
    sys.stdout.flush()


def main() -> int:
    raw = sys.stdin.read()
    try:
        items = json.loads(raw) if raw.strip() else []
    except json.JSONDecodeError as exc:
        log(f"[local-pipeline] invalid stdin JSON: {exc}")
        return 2

    if not isinstance(items, list) or not items:
        log("[local-pipeline] no items on stdin; nothing to do")
        _emit({"results": [], "pipelineVersion": PIPELINE_VERSION, "truncated": False})
        return 0

    remover, depth_model = _ensure_models()

    results: list[dict] = []
    n = len(items)
    batch_t0 = time.time()
    # Sequential on purpose: one process holds the loaded models and processes the
    # whole batch, exactly like one warm Modal GPU container.
    for idx, item in enumerate(items, 1):
        item_id = (item or {}).get("id")
        try:
            result = process_item(item, remover, depth_model)
            results.append(result)
            log(
                f"[local-pipeline] {idx}/{n} {item_id} ok "
                f"kind={result.get('kind')} {result.get('durationS')}s"
            )
        except Exception as exc:  # noqa: BLE001 - keep the rest of the batch alive
            results.append({
                "id": item_id,
                "ok": False,
                "error": f"{exc.__class__.__name__}: {exc}",
            })
            log(f"[local-pipeline] {idx}/{n} {item_id} FAILED: {exc.__class__.__name__}: {exc}")

    done = sum(1 for r in results if r.get("ok"))
    total_s = time.time() - batch_t0
    avg = (total_s / done) if done else 0.0
    log(f"[local-pipeline] batch done n={n} ok={done} total={total_s:.1f}s avg={avg:.2f}s/img")

    _emit({"results": results, "pipelineVersion": PIPELINE_VERSION, "truncated": False})
    return 0


if __name__ == "__main__":
    sys.exit(main())
