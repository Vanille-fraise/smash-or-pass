"""Modal serverless-GPU image pipeline for smash-or-pass card images.

This is the production runner for the whole image pipeline. It ports the local
`scripts/image-pipeline/pipeline.py` logic (classification, Lucida matting,
Depth-Anything-3 depth, trim, depth_to_png) onto a Modal L4/A10 GPU and exposes it
as an HTTPS web endpoint so both the local backfill script and the Vercel app
can call it with `fetch`.

Per item it:
  1. fetches the source image (http(s) URL or data: URL),
  2. classifies it (transparent | solid-black/white-bg | opaque),
  3. produces the foreground (only for solid-bg -> Lucida cutout) and the depth
     map (always), masked exactly like the local pipeline,
  4. computes the color/depth scalars with the SAME formulas as the frontend
     (ParallaxSwipeCard computeImageStats / computeDepthStats) so the browser can
     skip its getImageData passes and consume the precomputed numbers,
  5. PUTs the PNGs to the presigned R2 URLs supplied by the caller,
  6. returns the scalars + the public URLs it uploaded.

Modal never touches the database and never holds long-lived R2 credentials: the
caller presigns short-lived PUT URLs and persists the returned scalars itself.

Transport is an async job + poll, NOT one long request: a CPU-only
`@modal.asgi_app()` web front (`POST /accept`) spawns a CPU orchestrator
(`run_list`) for the WHOLE list and returns a `call_id` in <1s; the caller polls
`GET /result/{call_id}` (202 pending / 200 done). `run_list` slices the list into
`SERVER_CHUNK` (100) chunks and feeds them to the GPU `process_batch` worker
back-to-back (depth-1 pipelined), so a list of ANY size loads Lucida + DA3
EXACTLY ONCE on the single warm GPU and never idles mid-list; `scaledown_window`
then reclaims both containers seconds after the LAST chunk. Modal hard-caps every
web-function HTTP request at 150s, but an L4 cold start (~15-20s) plus a large
list can exceed it, and the old single-request/redirect-re-POST design
cold-started a fresh GPU that never served the retry (the $24.52
container-cycling runaway). Polling keeps every HTTP call short and immune to
the cap.

Cost-safety: `max_containers=1` on the GPU worker and orchestrator (never
parallel GPUs); a per-CALL watchdog arms a kill-budget (`startup_s +
AVG_PER_IMAGE_S * n * BUDGET_BUFFER + BUDGET_GRACE_S`, where `startup_s` is
`STARTUP_S` only on the cold call that loads the models and 0 on warm chunks,
logged `[pipeline] batch n=.. budget=..s`); `scaledown_window` is short (3s GPU /
orchestrator, 10s front): sporadic lists never reuse a warm GPU across calls, so
a long window only idly bills the L4; the front stays over the 5s poll cadence so
polls never cold-start. Keep-warm is NOT the routing fix -- back-to-back
server-side feeding is.
L4 is preferred, with A10 as a capacity fallback. Each chunk's result wait also
includes a bounded scheduling allowance; execution timeouts alone do not cover
GPU provisioning. A failed wait cancels current/queued work and returns completed
chunks alongside failures for the remaining images.
Real `opencv-python-headless` is installed and cv2 is NOT
shimmed: DA3's `InputProcessor._resize_*_side` runs `cv2.resize(np.asarray(img))`
then `Image.fromarray(...)` on every image, and a MagicMock cv2 raised
`AttributeError: __array_interface__` on all items. Uploads PUT to presigned R2
URLs, so the caller's `CLOUDFLARE_R2_*` token MUST have Object Read & Write on
the bucket or every PUT fails 403 AccessDenied.

Deploy (needs the `modal` client, >= 0.64, and MODAL_TOKEN_ID/MODAL_TOKEN_SECRET
in the environment or .env.local):

    pip install modal
    modal token set --token-id $MODAL_TOKEN_ID --token-secret $MODAL_TOKEN_SECRET
    # create the endpoint secret once:
    #   modal secret create card-image-pipeline PROCESS_ENDPOINT_SECRET=<random>
    modal deploy scripts/image-pipeline/modal/modal_app.py

`modal deploy` prints the web endpoint URL; copy it into CARD_IMAGE_MODAL_URL in
.env.local and set CARD_IMAGE_MODAL_SECRET to the same PROCESS_ENDPOINT_SECRET.
"""

from __future__ import annotations

import base64
import io
import json
import os
import queue
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from typing import Any

import numpy as np
import torch
from PIL import Image, ImageOps
from torchvision import transforms

import modal
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from title_font import REQUEST_MAX_BYTES, sanitize_font

# ---------------------------------------------------------------------------
# Constants (thresholds mirrored from pipeline.py so results are identical)
# ---------------------------------------------------------------------------
TRANSPARENT_PIXEL_FRACTION = 0.02   # >=2% of pixels semi/fully transparent -> already cut out
BORDER_WIDTH = 6                    # px strip sampled around the edges
BLACK_MEAN_MAX = 10.0
WHITE_MEAN_MIN = 245.0
BORDER_STD_MAX = 25.0               # must be near-uniform to count as solid BG
TRIM_MARGIN_FRACTION = 0.03         # margin kept around the subject bbox when trimming
SRGB_TO_LINEAR_EXPONENT = 2.2

# Resolution gate for the parallax stage. `sourceUrl` is the R2 object produced
# by the browser's crop-to-square/portrait + resize (src/lib/imageProcessing.ts),
# so the fetched image is already the post-crop "used" copy: an original above
# the bar can still land below it here. When the used image is under this many
# total pixels, depth/matting is not worth the GPU time and would only amplify
# noise, so we run the COLOR stage only (foreground + colorStats, no depth map).
# The card still renders fully tilted/graded on display, minus depth displacement.
MIN_PARALLAX_PIXELS = 50_000

# PNG compression is lossless at every level, so the pixels the browser reads are
# identical to Pillow's default (6) -- only the byte count moves. Level 1 measured
# 0.362s -> 0.123s of encode per image on the L4 for ~13% more stored bytes
# (local-work/bench/20261023-182008/report.json), which is the right trade while
# encoding sits on the batch's critical path.
PNG_COMPRESS_LEVEL = 1

PIPELINE_VERSION = "modal-1.2.1"
GPU_TYPES = ["L4", "A10"]  # both have 24 GB VRAM; use A10 when L4 capacity is scarce
GPU_SCHEDULING_ALLOWANCE_S = 120.0
DA3_REPO = "https://github.com/bytedance-seed/depth-anything-3"
DA3_SRC = "/opt/depth-anything-3/src"   # cloned at image build time
LUCIDA_MODEL = "egeorcun/lucida"
DA3_MODEL = "depth-anything/DA3-SMALL"

# ---------------------------------------------------------------------------
# Cost-safety watchdog (see AGENTS.md -> "Image pipeline (Modal)")
# ---------------------------------------------------------------------------
# A container hard-kills itself if a batch runs past
#   call_start + startup_s + AVG_PER_IMAGE_S * n * BUDGET_BUFFER + BUDGET_GRACE_S
# for n items, where startup_s is STARTUP_S only on the COLD call that loads the
# models and 0 on a WARM call (models already cached). This per-CALL base is what
# lets one warm GPU serve many back-to-back chunks: with the old _CONTAINER_START
# (import-time) base, chunk 2+ inherited a stale start and looked already over
# budget, so it false-truncated / self-killed. STARTUP_S / AVG_PER_IMAGE_S are
# measured on the L4 and baked in with headroom so the watchdog never false-trips
# a legit batch yet still caps a runaway. `max_containers=1` and the function
# `timeout` are the outer guards; `modal app stop` while idle is the ultimate one.
# Measured on a real L4 (local-work/bench/20261023-182008/report.json): 11.6s to
# load the models once the container is up, and ~0.42s/img for a whole 100-image
# batch with the R2 uploads overlapped. The values below sit far above that ON
# PURPOSE. This watchdog is a cost backstop against a hung container, not a
# performance target -- `timeout=600` and `max_containers=1` are the outer guards,
# and R2 PUT latency varies enough (one degraded upload retries for minutes) that a
# budget sized to the measured mean would false-truncate healthy batches.
# Resulting budget: cold n=100 -> 515s, warm n=100 -> 485s (both < the 600s timeout).
STARTUP_S = 30.0            # budgeted model load; 11.6s measured. Modal's ~12s scheduling
                            # queue + container boot lands BEFORE call_start, so it is not budgeted here
AVG_PER_IMAGE_S = 4.0       # budgeted per-image processing; ~0.42s/img measured, deliberately loose
BUDGET_BUFFER = 1.2         # +20% per-image slack for slower images
BUDGET_GRACE_S = 5.0        # flat grace before the hard kill
_CONTAINER_START = time.time()   # captured at import == container process start


def batch_budget_s(count: int, cold: bool = True) -> float:
    """Execution budget shared by the worker watchdog and orchestrator."""
    return (STARTUP_S if cold else 0.0) + AVG_PER_IMAGE_S * count * BUDGET_BUFFER + BUDGET_GRACE_S


# sRGB->linear lookup (float32) matching the frontend SRGB_TO_LINEAR_LUT exactly:
# the browser stores Math.pow(i/255, 2.2) in a Float32Array, then accumulates in
# float64. We mirror that with a float32 LUT summed in float64.
_SRGB_TO_LINEAR_LUT = np.array(
    [(i / 255.0) ** SRGB_TO_LINEAR_EXPONENT for i in range(256)], dtype=np.float32
)

# ---------------------------------------------------------------------------
# Modal resources
# ---------------------------------------------------------------------------
app = modal.App("card-image-pipeline")

image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("git", "libgl1", "libglib2.0-0")
    # Mirrors scripts/image-pipeline/setup.sh (the proven local dep set) plus the
    # web layer. On Linux the default torch wheels bundle CUDA for the L4.
    .pip_install(
        "torch", "torchvision", "transformers", "safetensors",
        "pillow", "numpy", "einops", "kornia", "timm",
        "omegaconf", "pyyaml", "imageio", "trimesh", "e3nn",
        "addict", "plyfile", "matplotlib",
        "requests", "fastapi", "uvicorn",
    )
    # Clone DA3 sources once at build time (monocular inference imports cleanly
    # with the xformers shim below, same as the local macOS pipeline).
    .run_commands(f"git clone --depth 1 {DA3_REPO} /opt/depth-anything-3")
    # HF weights cache lives on a persistent volume so cold starts never
    # re-download multi-GB weights (see lifespan -> models_volume.commit()).
    .env({"HF_HOME": "/models"})
    # Real OpenCV, appended as its OWN final layer so every layer above stays
    # cached (no re-resolve of the working torch/pillow/numpy, no DA3 re-clone).
    # DA3's InputProcessor._resize_*_side runs cv2.resize(np.asarray(img), ...) on
    # EVERY image, so cv2 must be the real library: the MagicMock stub returned a
    # mock, and Image.fromarray(mock) failed with `AttributeError:
    # __array_interface__` (see _install_da3_shims). headless == no GUI/libGL need.
    .pip_install("opencv-python-headless")
    .add_local_python_source("title_font")
)

OTS_VERSION = "9.3.0"
OTS_LINUX_SHA256 = "1caab4037806688203efd124b97443694794ca69a3dddd9a42b4833a4f8c4967"
font_image = (
    # The upstream binary requires glibc 2.38 and libstdc++ with GLIBCXX_3.4.32.
    modal.Image.from_registry("python:3.12-slim-trixie")
    .apt_install("curl", "unzip", "libstdc++6")
    .run_commands(
        f"curl -fLsS https://github.com/khaledhosny/ots/releases/download/v{OTS_VERSION}/ots-{OTS_VERSION}-Linux.zip -o /tmp/ots.zip",
        f"echo '{OTS_LINUX_SHA256}  /tmp/ots.zip' | sha256sum -c",
        "unzip -q /tmp/ots.zip -d /tmp/ots",
        f"install -m 0755 /tmp/ots/ots-{OTS_VERSION}-Linux/ots-sanitize /usr/local/bin/ots-sanitize",
        "ots-sanitize --version && rm -rf /tmp/ots /tmp/ots.zip",
    )
    .pip_install("fonttools==4.68.0", "Pillow==13.0.0")
    .add_local_python_source("title_font")
)

# Untrusted font parsing runs with no credentials, GPU, or outbound network.
sanitize_title_font = app.function(
    image=font_image, include_source=False, restrict_modal_access=True,
    block_network=True, single_use_containers=True, timeout=10, cpu=1, memory=256,
    max_containers=2,
)(sanitize_font)

models_volume = modal.Volume.from_name("card-image-models", create_if_missing=True)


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
# Lucida background removal (BiRefNet_HR fine-tune)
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
# Depth estimation: Depth Anything 3 (cloned sources + xformers shim)
# ---------------------------------------------------------------------------
def _install_da3_shims() -> None:
    """Stub out xformers and heavy optional deps so the DA3 sources import
    cleanly. Monocular inference with DA3-Small never calls the shimmed
    attention kernels (see ByteDance-Seed/Depth-Anything-3 issue #11)."""
    import math
    import types
    from unittest.mock import MagicMock

    if "numpy.math" not in sys.modules:
        sys.modules["numpy.math"] = math

    # moviepy/pycolmap/open3d/evo are imported at module load by DA3's GS-export
    # and eval chains but are never used by monocular depth inference, so stub
    # them. cv2 is NOT stubbed: DA3's InputProcessor._resize_*_side calls
    # cv2.resize on EVERY image, and a MagicMock there made
    # Image.fromarray(cv2.resize(...)) raise `AttributeError: __array_interface__`.
    # Real OpenCV (opencv-python-headless) is installed in the image, so DA3's
    # `import cv2` resolves to it instead of a stub.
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
        if DA3_SRC not in sys.path:
            sys.path.insert(0, DA3_SRC)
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
# Image ops (ported from pipeline.py)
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
    pipeline.py exactly so the browser reads identical pixels."""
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
# Scalars (mirror ParallaxSwipeCard.tsx computeImageStats / computeDepthStats)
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
# IO helpers
# ---------------------------------------------------------------------------
# A full-list run downloads thousands of source images in one burst, so transient
# network blips (connect/read timeouts, connection resets, CDN 429 rate-limits,
# 5xx) are expected and were the dominant cause of per-image failures. Retry those
# a bounded number of times with exponential backoff. A 4xx like 404/403 is a
# PERMANENT condition (missing/forbidden source) and must NOT be retried -- it
# fails fast so the watchdog budget is not wasted on a dead URL.
_RETRY_STATUS = frozenset({408, 425, 429, 500, 502, 503, 504})
_FETCH_ATTEMPTS = 3
_PUT_ATTEMPTS = 3

# Network I/O was 76% of per-image cost (R2 PUT 1.801s, source fetch 0.510s at
# n=100) while true GPU work was ~2.3%. `requests` releases the GIL, so moving the
# socket ops off the compute thread hides them behind the GPU almost entirely
# (measured 2.11x, wall == max(A,B)). Pillow's PNG encoder does NOT release it
# (0.98x), so encoding stays on the compute thread and only the PUT travels.
# Two of each: enough to keep one PUT and one fetch in flight while the GPU runs,
# few enough to stay inside cpu=4 and to not outrun R2.
UPLOAD_WORKERS = 2
PREFETCH_DEPTH = 2
_IO_POLL_S = 1.0   # queue/future poll granularity, so neither end parks past a truncation


def _retry_backoff(attempt: int) -> float:
    """Exponential backoff (0.5s, 1s, 2s, ... capped at 4s) before retry `attempt`."""
    return min(0.5 * (2 ** attempt), 4.0)


def fetch_source(url: str) -> Image.Image:
    if not url:
        raise ValueError("empty sourceUrl")
    if url.startswith("data:"):
        _header, _sep, b64 = url.partition(",")
        return Image.open(io.BytesIO(base64.b64decode(b64)))
    import requests

    last_exc: Exception | None = None
    for attempt in range(_FETCH_ATTEMPTS):
        try:
            resp = requests.get(url, timeout=(10, 60))
            if resp.status_code in _RETRY_STATUS:
                last_exc = RuntimeError(f"transient HTTP {resp.status_code}")
            else:
                resp.raise_for_status()   # 404/403 -> HTTPError, permanent, no retry
                return Image.open(io.BytesIO(resp.content))
        except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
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
    import requests

    last_exc: Exception | None = None
    for attempt in range(_PUT_ATTEMPTS):
        try:
            resp = requests.put(url, data=data, headers={"Content-Type": content_type}, timeout=(10, 120))
            if resp.status_code in _RETRY_STATUS:
                last_exc = RuntimeError(f"R2 PUT transient {resp.status_code}: {resp.text[:200]}")
            elif resp.status_code >= 300:
                raise RuntimeError(f"R2 PUT failed {resp.status_code}: {resp.text[:200]}")
            else:
                return
        except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
            last_exc = exc
        if attempt < _PUT_ATTEMPTS - 1:
            time.sleep(_retry_backoff(attempt))
    assert last_exc is not None
    raise last_exc


# ---------------------------------------------------------------------------
# Per-item processing
# ---------------------------------------------------------------------------
# The last three params are optional so this stays callable with three positional
# args, which is how the bench harness drives it. With them, the caller has already
# downloaded and decoded the source off-thread and wants each R2 PUT submitted to
# its own executor instead of blocking the GPU: the futures land in `puts`, which
# the caller owns and settles. Keeping them out of the return dict matters -- a
# Future is not serializable and would kill the Modal call. `durationS` then
# measures compute only, not the upload still running in the background.
def process_item(
    item: dict,
    remover: LucidaRemover,
    depth_model: DA3Depth,
    img: Image.Image | None = None,
    pool: ThreadPoolExecutor | None = None,
    puts: list | None = None,
) -> dict:
    card_id = item.get("id")
    source_url = item.get("sourceUrl")
    fg_put = item.get("foregroundPutUrl")
    fg_public = item.get("foregroundPublicUrl")
    depth_put = item.get("depthPutUrl")
    depth_public = item.get("depthPublicUrl")
    t0 = time.time()

    def _put(url: str, data: bytes) -> None:
        if puts is None:
            put_bytes(url, data)
        else:
            puts.append(pool.submit(put_bytes, url, data))

    if img is None:
        img = ImageOps.exif_transpose(fetch_source(source_url))

    # Resolution gate: a too-small used image skips the parallax stage entirely
    # (no Lucida matte, no Depth-Anything-3, no depth PNG). We still upload the
    # foreground to R2 (CORS-clean for the WebGL texture) and compute colorStats,
    # so the card renders graded + tilted on display with no depth displacement.
    gw, gh = img.size
    if gw * gh < MIN_PARALLAX_PIXELS:
        rgba = img.convert("RGBA")
        if fg_put:
            _put(fg_put, pil_to_png_bytes(rgba))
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
        # Upload the foreground to R2 (same-origin/CORS-clean) so the browser can
        # read its pixels into a WebGL texture. Without this the client falls back
        # to the external imageURL, which has no CORS header -> load fails -> flat
        # fallback -> no parallax ("only the no-background ones have it").
        if fg_put:
            _put(fg_put, pil_to_png_bytes(rgba))
            foreground_url = fg_public
        else:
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
            _put(fg_put, pil_to_png_bytes(rgba))
            foreground_url = fg_public
        else:
            foreground_url = None
    else:
        # Real background: keep artwork untouched (foreground == original),
        # full-scene depth only.
        kind = "scene"
        rgba = img.convert("RGBA")
        fg_for_stats = rgba
        fg_size = img.size
        depth = depth_model.predict(img)
        depth_img = depth_to_png(depth, None, img.size)
        # Upload the foreground (the artwork itself, uncut) to R2 for the same
        # CORS/WebGL reason as the transparent branch above.
        if fg_put:
            _put(fg_put, pil_to_png_bytes(rgba))
            foreground_url = fg_public
        else:
            foreground_url = None

    depth_url = None
    if depth_put:
        # Submitting rather than blocking also frees the scalar stats below to run
        # while R2 takes the depth PNG.
        _put(depth_put, pil_to_png_bytes(depth_img))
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
# GPU worker: one chunk per call. Spawned back-to-back by the run_list
# orchestrator (below), which is itself spawned by the CPU web front
# (POST /accept) and polled via GET /result/{call_id}. So this call is NEVER
# bound by Modal's 150s web-function HTTP timeout -- it can absorb the ~165s L4
# cold start (GPU scheduling + model load) and process up to SERVER_CHUNK images
# at its own pace, and a warm container serves the next chunk with no reload.
# ---------------------------------------------------------------------------
MODELS: dict[str, Any] = {}


def _ensure_models() -> tuple[LucidaRemover, DA3Depth]:
    """Load Lucida + DA3 once per GPU container (cached in MODELS). Weights live
    on the `card-image-models` volume (HF_HOME=/models), so a cold start reads
    them from cache in ~15s and never re-downloads."""
    if "remover" in MODELS and "depth" in MODELS:
        return MODELS["remover"], MODELS["depth"]
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    t0 = time.time()
    device_name = torch.cuda.get_device_name(device) if device.type == "cuda" else str(device)
    print(f"[pipeline] loading models on {device} ({device_name})...", flush=True)
    MODELS["device"] = device
    MODELS["remover"] = LucidaRemover(device)
    MODELS["depth"] = DA3Depth(device)
    startup_s = time.time() - _CONTAINER_START   # boot + import + model load
    MODELS["startup_s"] = startup_s
    print(
        f"[pipeline] models ready in {time.time() - t0:.1f}s "
        f"(container startup {startup_s:.1f}s; budget STARTUP_S={STARTUP_S})",
        flush=True,
    )
    try:
        models_volume.commit()  # persist freshly downloaded HF weights (sync ctx)
    except Exception as exc:  # noqa: BLE001 - never fail startup on cache commit
        print(f"[pipeline] volume commit skipped: {exc}", flush=True)
    return MODELS["remover"], MODELS["depth"]


@app.function(
    image=image,
    gpu=GPU_TYPES,
    cpu=4,                   # small: single-image inference is GPU-bound
    memory=8192,             # host RAM for torch/PIL/numpy + checkpoint load; both GPU types have 24 GB VRAM
    max_containers=1,        # cost guard: never more than ONE GPU container alive
    scaledown_window=3,      # sporadic 1-3 batches/day never reuse a warm GPU, and 60s idle can ~double a small batch's billed time; 3s trims that waste (chunk reuse is rare/best-effort)
    timeout=600,             # backstop > the n=100 watchdog budget (30 + 4*100*1.2 + 5 = 515s), so the watchdog below -- not this hard timeout -- is the real per-batch guard
    volumes={"/models": models_volume},
)
def process_batch(items: list) -> dict:
    # Per-CALL timing (NOT _CONTAINER_START): one warm GPU now serves many chunks
    # back-to-back for a single list, so the cold-start allowance must apply only
    # to the call that ACTUALLY loads the models. Snapshot the cache state before
    # _ensure_models() -- else chunk 2+ inherits a stale import-time base and the
    # watchdog below false-truncates / self-kills a healthy warm batch.
    call_start = time.time()
    was_cold = "remover" not in MODELS or "depth" not in MODELS
    startup_s = STARTUP_S if was_cold else 0.0

    # Cost-safety watchdog: bound this batch to
    #   call_start + startup_s + AVG_PER_IMAGE_S * n * buffer + grace.
    # Graceful tier returns partials between items; the hard tier (a thread,
    # because process_item is sync and blocks) covers a single hung item by
    # killing the container so billing stops.
    n = len(items)
    deadline = call_start + batch_budget_s(n, cold=was_cold)
    budget_s = deadline - time.time()
    print(
        f"[pipeline] batch n={n} budget={budget_s:.1f}s "
        f"({'cold' if was_cold else 'warm'} startup_s={startup_s:.0f} "
        f"AVG={AVG_PER_IMAGE_S} buf={BUDGET_BUFFER} grace={BUDGET_GRACE_S})",
        flush=True,
    )

    def _hard_kill() -> None:
        print("[pipeline] WATCHDOG: batch exceeded budget -> terminating container", flush=True)
        os._exit(1)  # container dies -> Modal stops billing; the /result poll returns an error

    watchdog = threading.Timer(max(1.0, budget_s + BUDGET_GRACE_S), _hard_kill)
    watchdog.daemon = True
    watchdog.start()

    # One warm GPU processes the whole batch, so a list costs a single cold start
    # and the GPU is never contended: every model call stays on THIS thread. Only
    # network I/O moves off it -- a producer that downloads and decodes the next
    # sources ahead of the GPU, and a pool that carries the R2 PUTs. Both are
    # per-CALL and never module-level, because run_list feeds back-to-back chunks
    # to the same warm container and a leaked producer would serve chunk k+1 from
    # chunk k's queue.
    results = []
    truncated = False
    inflight: list[tuple[dict, list]] = []   # (result dict, its PUT futures)
    prefetch_q: queue.Queue = queue.Queue(maxsize=PREFETCH_DEPTH)
    stop = threading.Event()

    def _produce() -> None:
        for pending_item in items:
            if stop.is_set():
                return
            try:
                prepared = ImageOps.exif_transpose(fetch_source((pending_item or {}).get("sourceUrl")))
                prepared.load()   # fetch_source returns a lazy Image.open; decode here, not on the GPU thread
                entry = (prepared, None)
            except Exception as exc:  # noqa: BLE001 - travel as data so the consumer fails just this item
                entry = (None, exc)
            while not stop.is_set():
                try:
                    prefetch_q.put(entry, timeout=_IO_POLL_S)
                    break
                except queue.Full:
                    continue   # a truncation that stopped the consumer must not park this thread

    producer = threading.Thread(target=_produce, name="prefetch", daemon=True)
    pool = ThreadPoolExecutor(max_workers=UPLOAD_WORKERS, thread_name_prefix="put")
    # The watchdog hard-kills at deadline + BUDGET_GRACE_S, so settling the PUTs
    # may spend the grace but has to leave enough of it to actually return.
    settle_by = deadline + BUDGET_GRACE_S - _IO_POLL_S
    producer.start()
    try:
        remover, depth_model = _ensure_models()
        batch_t0 = time.time()
        for idx, item in enumerate(items):
            if time.time() > deadline:
                truncated = True
                for rest in items[idx:]:
                    results.append({
                        "id": (rest or {}).get("id"),
                        "ok": False,
                        "error": "budget_exceeded",
                    })
                break
            try:
                # Bounded so a producer that died without queueing an entry cannot
                # hang this loop past the watchdog. One producer + one consumer + a
                # FIFO queue keeps entries aligned with `items`.
                img, fetch_exc = prefetch_q.get(timeout=max(_IO_POLL_S, deadline - time.time()))
                if fetch_exc is not None:
                    raise fetch_exc
                puts: list = []
                result = process_item(item, remover, depth_model, img=img, pool=pool, puts=puts)
                results.append(result)
                inflight.append((result, puts))
            except Exception as exc:  # noqa: BLE001 - keep the rest of the batch alive
                results.append({
                    "id": (item or {}).get("id"),
                    "ok": False,
                    "error": f"{exc.__class__.__name__}: {exc}",
                })

        # Every PUT must land before returning: the caller persists these public
        # URLs and the browser then fetches them, so reporting ok for an object R2
        # never received is silent data loss. Each wait is bounded by the watchdog,
        # which turns a hung upload into that ONE item failing instead of letting
        # _hard_kill os._exit(1) the container and lose the whole batch.
        for result, puts in inflight:
            for put_future in puts:
                try:
                    put_future.result(timeout=max(0.0, settle_by - time.time()))
                except Exception as exc:  # noqa: BLE001 - includes the deadline timeout
                    card_id = result.get("id")
                    result.clear()
                    result.update({
                        "id": card_id,
                        "ok": False,
                        "error": f"R2 PUT {exc.__class__.__name__}: {exc}",
                    })
    finally:
        watchdog.cancel()
        stop.set()
        pool.shutdown(wait=False, cancel_futures=True)
        producer.join(timeout=_IO_POLL_S * 2)   # daemon, so a slow fetch cannot hold the container up

    total_s = time.time() - batch_t0
    done = sum(1 for r in results if r.get("ok"))
    avg = (total_s / done) if done else 0.0
    print(
        f"[pipeline] batch done n={n} ok={done} total={total_s:.1f}s "
        f"avg={avg:.2f}s/img startup={MODELS.get('startup_s', 0.0):.1f}s"
        f"{' TRUNCATED(budget)' if truncated else ''}",
        flush=True,
    )
    return {
        "results": results,
        "pipelineVersion": PIPELINE_VERSION,
        "truncated": truncated,
    }


# ---------------------------------------------------------------------------
# CPU orchestrator: one call per LIST. Owns the chunking so a list of ANY size
# loads the models EXACTLY ONCE and keeps the single warm GPU (max_containers=1)
# busy back-to-back. It slices the list into SERVER_CHUNK chunks and feeds them
# to process_batch with depth-1 pipelining -- chunk k+1 is spawned (queued on the
# warm GPU) before chunk k's result is fetched -- so the GPU never idles between
# chunks and never scales down mid-list. `scaledown_window=3` then only applies
# AFTER the last chunk, so both this orchestrator and the GPU worker are gone
# within seconds of completion. Server-side replacement for the old client-side
# MAX_BATCH split, which re-spawned a cold GPU (model reload) every 100 images.
# ---------------------------------------------------------------------------
SERVER_CHUNK = 100   # images per GPU call; keeps one chunk under timeout=600 (cold n=100 budget 515s)


@app.function(
    image=image,             # needs the module-level torch/PIL imports, but NEVER calls _ensure_models -> loads no models
    cpu=1,
    memory=4096,             # same heavy module import as the web front (torch/torchvision/DA3 at load); default memory would OOM at import
    max_containers=1,        # one orchestrator at a time (matches the single GPU worker it feeds)
    scaledown_window=3,      # exits as soon as the last chunk returns; no idle billing
    timeout=21600,           # 6h ceiling for a very long list (SERVER_CHUNK chunks * ~0.42s/img + one cold start)
)
def run_list(items: list) -> dict:
    total = len(items)
    chunks = [items[i:i + SERVER_CHUNK] for i in range(0, total, SERVER_CHUNK)]
    print(
        f"[pipeline] run_list n={total} chunks={len(chunks)} (SERVER_CHUNK={SERVER_CHUNK})",
        flush=True,
    )
    results: list = []
    truncated = False
    # Depth-1 pipeline: always keep the NEXT chunk queued on the warm GPU so it
    # never goes idle (and thus never scales down / reloads) between chunks.
    current = pending = None
    idx = 0
    try:
        pending = process_batch.spawn(chunks[0]) if chunks else None
        for idx, chunk in enumerate(chunks):
            current, pending = pending, None
            if idx + 1 < len(chunks):
                pending = process_batch.spawn(chunks[idx + 1])
            # Modal's execution timeout excludes scheduling. Bound the whole
            # wait so an unavailable GPU cannot occupy this list for six hours.
            wait_s = GPU_SCHEDULING_ALLOWANCE_S + batch_budget_s(len(chunk)) + BUDGET_GRACE_S
            print(
                f"[pipeline] chunk={idx + 1}/{len(chunks)} call_id={current.object_id} wait={wait_s:.1f}s",
                flush=True,
            )
            out = current.get(timeout=wait_s)
            current = None
            results.extend(out.get("results", []))
            truncated = truncated or bool(out.get("truncated"))
    except Exception as exc:  # preserve completed chunks and fail the remaining items
        truncated = True
        error = f"GPU batch {exc.__class__.__name__}: {exc}"
        print(f"[pipeline] {error}", flush=True)
        results.extend({"id": (item or {}).get("id"), "ok": False, "error": error}
                       for chunk in chunks[idx:] for item in chunk)
    finally:
        # Spawned calls survive their caller. Cancel both the current and
        # prefetched chunk so timed-out work cannot start billing later.
        for call in (current, pending):
            if call is not None:
                try:
                    call.cancel()
                except Exception as exc:
                    print(f"[pipeline] cancel {call.object_id} failed: {exc}", flush=True)
    print(
        f"[pipeline] run_list done n={total} results={len(results)} truncated={truncated}",
        flush=True,
    )
    return {
        "results": results,
        "pipelineVersion": PIPELINE_VERSION,
        "truncated": truncated,
    }


# ---------------------------------------------------------------------------
# CPU web front (no GPU): schedules in seconds, so it never waits on the L4
# queue. Accepts a batch, spawns the GPU worker, and serves short result polls
# -- Modal's documented pattern for requests that outlive the 150s web timeout:
# https://modal.com/docs/guide/webhook-timeouts#polling-solutions
# ---------------------------------------------------------------------------
web_app = FastAPI()


def _require_auth(authorization: str) -> None:
    secret = os.environ.get("PROCESS_ENDPOINT_SECRET", "")
    if not secret:
        raise HTTPException(status_code=500, detail="PROCESS_ENDPOINT_SECRET not configured")
    if authorization != f"Bearer {secret}":
        raise HTTPException(status_code=401, detail="unauthorized")


@web_app.get("/health")
async def health() -> dict:
    # Liveness for the CPU web front only (the models live in the GPU worker).
    return {"ok": True, "version": PIPELINE_VERSION}

@web_app.post("/sanitize-title-font")
async def sanitize_title_font_request(request: Request, authorization: str = Header(default="")):
    _require_auth(authorization)
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > REQUEST_MAX_BYTES:
            raise HTTPException(status_code=413, detail="font request too large")
        data.extend(chunk)
    try:
        payload = json.loads(data)
    except (ValueError, UnicodeError):
        raise HTTPException(status_code=422, detail="invalid font request") from None
    if not isinstance(payload, dict) or set(payload) != {"font", "title"}:
        raise HTTPException(status_code=422, detail="invalid font request")
    result = await sanitize_title_font.remote.aio(payload["font"], payload["title"])
    if result is None:
        raise HTTPException(status_code=422, detail="font could not be verified")
    return result


@web_app.post("/accept")
async def accept(request: Request, authorization: str = Header(default="")) -> dict:
    _require_auth(authorization)
    body = await request.json()
    items = body.get("items") or []
    if not isinstance(items, list) or not items:
        raise HTTPException(status_code=400, detail="items must be a non-empty list")
    # Spawn the CPU orchestrator (run_list) for the WHOLE list and return its
    # call id in <1s. run_list owns the chunking and feeds the GPU worker
    # back-to-back so the models load ONCE per list; the L4 cold start +
    # processing happen server-side and are polled via /result, so they never
    # ride this HTTP connection (which Modal caps at 150s). Use the .aio
    # variants: this handler is async, and Modal's blocking sync proxies would
    # emit an AsyncUsageWarning and stall the event loop.
    call = await run_list.spawn.aio(items)
    print(f"[pipeline] accepted n={len(items)} call_id={call.object_id}", flush=True)
    return {"call_id": call.object_id}


@web_app.get("/result/{call_id}")
async def result(call_id: str, authorization: str = Header(default="")):
    _require_auth(authorization)
    try:
        # from_id is a synchronous handle constructor (Modal deprecated its .aio
        # variant on 2025-11-14): it does no network I/O, so calling it plainly
        # here never stalls the event loop. The result peek below stays .aio.
        function_call = modal.FunctionCall.from_id(call_id)
    except Exception as exc:  # noqa: BLE001 - bad/expired call id
        raise HTTPException(status_code=404, detail=f"unknown call_id: {exc}") from exc
    try:
        payload = await function_call.get.aio(timeout=0)   # non-blocking peek
    except TimeoutError:
        # Still queued/running (cold start or mid-batch): client polls again.
        return JSONResponse({"status": "pending"}, status_code=202)
    except Exception as exc:  # noqa: BLE001 - spawned call failed (watchdog kill, OOM, ...)
        print(f"[pipeline] call {call_id} failed: {exc}", flush=True)
        return JSONResponse(
            {"status": "error", "error": f"{exc.__class__.__name__}: {exc}"},
            status_code=200,
        )
    return JSONResponse(payload)   # 200: {results, pipelineVersion, truncated}


@app.function(
    image=image,
    cpu=2,                   # CPU-only front: no GPU -> schedules in seconds, never waits on the L4 queue
    memory=4096,             # enough to import torch/fastapi at module load (models load only in the GPU worker)
    max_containers=1,        # one cheap web front
    scaledown_window=10,     # must outlast the 5s poll cadence (MODAL_POLL_INTERVAL_MS) so the front never cold-starts mid-loop; cheap CPU, but 10s reclaims ~50s sooner than 60
    timeout=3600,            # /accept + /result are sub-second; high ceiling so a long batch's poll loop is never cut (call_id polling survives a front restart anyway)
    secrets=[modal.Secret.from_name("card-image-pipeline")],
)
@modal.asgi_app()
def web():
    return web_app
