"""Modal serverless-GPU image pipeline for smash-or-pass card images.

This is the production runner for the whole image pipeline. It ports the local
`scripts/image-pipeline/pipeline.py` logic (classification, Lucida matting,
Depth-Anything-3 depth, trim, depth_to_png) onto a Modal L4 GPU and exposes it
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
import os
import sys
import threading
import time
from contextlib import asynccontextmanager
from dataclasses import dataclass
from typing import Any

import numpy as np
import torch
from PIL import Image, ImageOps
from torchvision import transforms

import modal
from fastapi import FastAPI, Header, HTTPException, Request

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

PIPELINE_VERSION = "modal-1.0.0"
DA3_REPO = "https://github.com/bytedance-seed/depth-anything-3"
DA3_SRC = "/opt/depth-anything-3/src"   # cloned at image build time
LUCIDA_MODEL = "egeorcun/lucida"
DA3_MODEL = "depth-anything/DA3-SMALL"

# ---------------------------------------------------------------------------
# Cost-safety watchdog (see AGENTS.md -> "Image pipeline (Modal)")
# ---------------------------------------------------------------------------
# A container hard-kills itself if a batch runs past
#   _CONTAINER_START + STARTUP_S + AVG_PER_IMAGE_S * n * BUDGET_BUFFER + BUDGET_GRACE_S
# for n items. STARTUP_S / AVG_PER_IMAGE_S are measured on the L4 and baked in;
# the placeholders below are deliberately generous so they never false-trip yet
# still cap a runaway. `max_containers=1` and the function `timeout` are the
# outer guards; `modal app stop` while idle is the ultimate one.
STARTUP_S = 30.0            # budgeted cold start (boot + model load); ~14s observed
AVG_PER_IMAGE_S = 5.0       # budgeted per-image processing; tuned after measurement
BUDGET_BUFFER = 1.2         # +20% per-image slack for slower images
BUDGET_GRACE_S = 5.0        # flat grace before the hard kill
_CONTAINER_START = time.time()   # captured at import == container process start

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
)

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

    # cv2 is imported at module load by DA3's GS-export chain
    # (utils.export.gs -> gs_renderer -> camera_trj_helpers) but is never used by
    # monocular depth inference, so stub it like the other export-only deps.
    for name in ("cv2", "moviepy", "moviepy.editor", "pycolmap", "open3d", "evo",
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
        import tempfile

        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            tmp_path = tmp.name
        try:
            img.convert("RGB").save(tmp_path)
            prediction = self.model.inference([tmp_path])
            return np.asarray(prediction.depth[0], dtype=np.float32)
        finally:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass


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


# ---------------------------------------------------------------------------
# IO helpers
# ---------------------------------------------------------------------------
def fetch_source(url: str) -> Image.Image:
    if not url:
        raise ValueError("empty sourceUrl")
    if url.startswith("data:"):
        _header, _sep, b64 = url.partition(",")
        return Image.open(io.BytesIO(base64.b64decode(b64)))
    import requests

    resp = requests.get(url, timeout=60)
    resp.raise_for_status()
    return Image.open(io.BytesIO(resp.content))


def pil_to_png_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def put_bytes(url: str, data: bytes, content_type: str = "image/png") -> None:
    import requests

    resp = requests.put(url, data=data, headers={"Content-Type": content_type}, timeout=120)
    if resp.status_code >= 300:
        raise RuntimeError(f"R2 PUT failed {resp.status_code}: {resp.text[:200]}")


# ---------------------------------------------------------------------------
# Per-item processing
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

    color_stats = compute_image_stats(np.asarray(fg_for_stats.convert("RGBA")))
    depth_stats = compute_depth_stats(np.asarray(depth_img.convert("RGBA")))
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
        "width": int(w),
        "height": int(h),
        "durationS": round(time.time() - t0, 2),
    }


# ---------------------------------------------------------------------------
# FastAPI web app (models loaded once per container in the lifespan)
# ---------------------------------------------------------------------------
MODELS: dict[str, Any] = {}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    t0 = time.time()
    print(f"[pipeline] loading models on {device}...", flush=True)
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
        await models_volume.commit.aio()  # persist freshly downloaded HF weights
    except Exception as exc:  # noqa: BLE001 - never fail startup on cache commit
        print(f"[pipeline] volume commit skipped: {exc}", flush=True)
    try:
        yield
    finally:
        MODELS.clear()


web_app = FastAPI(lifespan=lifespan)


@web_app.get("/health")
async def health() -> dict:
    return {"ok": "remover" in MODELS and "depth" in MODELS, "version": PIPELINE_VERSION}


@web_app.post("/process")
async def process(request: Request, authorization: str = Header(default="")) -> dict:
    secret = os.environ.get("PROCESS_ENDPOINT_SECRET", "")
    if not secret:
        raise HTTPException(status_code=500, detail="PROCESS_ENDPOINT_SECRET not configured")
    if authorization != f"Bearer {secret}":
        raise HTTPException(status_code=401, detail="unauthorized")

    remover = MODELS.get("remover")
    depth_model = MODELS.get("depth")
    if remover is None or depth_model is None:
        raise HTTPException(status_code=503, detail="models not loaded yet")

    body = await request.json()
    items = body.get("items") or []
    if not isinstance(items, list):
        raise HTTPException(status_code=400, detail="items must be a list")

    # Cost-safety watchdog: bound this batch to
    #   start + STARTUP_S + AVG_PER_IMAGE_S * n * buffer + grace.
    # Graceful tier returns partials between items; the hard tier (a thread,
    # because process_item is sync and blocks the event loop) covers a single
    # hung item by killing the container so billing stops.
    n = len(items)
    deadline = (
        _CONTAINER_START + STARTUP_S
        + AVG_PER_IMAGE_S * n * BUDGET_BUFFER + BUDGET_GRACE_S
    )
    budget_s = deadline - time.time()
    print(
        f"[pipeline] batch n={n} budget={budget_s:.1f}s "
        f"(STARTUP_S={STARTUP_S} AVG={AVG_PER_IMAGE_S} "
        f"buf={BUDGET_BUFFER} grace={BUDGET_GRACE_S})",
        flush=True,
    )

    def _hard_kill() -> None:
        print("[pipeline] WATCHDOG: batch exceeded budget -> terminating container", flush=True)
        os._exit(1)  # uvicorn dies -> Modal terminates the container -> billing stops

    watchdog = threading.Timer(max(1.0, budget_s + BUDGET_GRACE_S), _hard_kill)
    watchdog.daemon = True
    watchdog.start()

    # Sequential on purpose: one warm GPU processes the whole batch, so a list
    # costs a single cold start and the GPU is never contended.
    results = []
    truncated = False
    batch_t0 = time.time()
    try:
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
                results.append(process_item(item, remover, depth_model))
            except Exception as exc:  # noqa: BLE001 - keep the rest of the batch alive
                results.append({
                    "id": (item or {}).get("id"),
                    "ok": False,
                    "error": f"{exc.__class__.__name__}: {exc}",
                })
    finally:
        watchdog.cancel()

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


@app.function(
    image=image,
    gpu="L4",
    cpu=4,                   # small: single-image inference is GPU-bound
    memory=8192,             # modest slice schedules faster on scarce L4 capacity
    max_containers=1,        # cost guard: never more than ONE GPU container alive
    scaledown_window=3,      # sporadic lists, each one batched request: keep-warm would only idle-bill the GPU
    timeout=300,             # outer backstop: Modal kills/recycles the container at 300s no matter what
    volumes={"/models": models_volume},
    secrets=[modal.Secret.from_name("card-image-pipeline")],
)
@modal.web_server(port=8000, startup_timeout=120)   # models load in ~14s; fail fast, never bill a 10-min startup
def web() -> None:
    import uvicorn

    # `@modal.web_server` requires a synchronous, nullary function that blocks
    # while serving. uvicorn.run() owns the event loop and blocks for us; the
    # FastAPI lifespan still loads the models into the shared volume on startup.
    uvicorn.run(web_app, host="0.0.0.0", port=8000, log_level="info")
