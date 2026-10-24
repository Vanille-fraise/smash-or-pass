"""Throwaway benchmark harness for the Modal card-image pipeline.

Measures, on a real L4, what three candidate optimizations actually save over
batches of 3 / 20 / 100 cards:

  (a) compress_level=1 on the PNG saves   (Pillow's default is 6)
  (b) DA3 direct input                    (drop the temp-PNG write/re-read)
  (c) I/O overlap                         (prefetch the GET, offload the PUTs)

Production `modal_app.py` is imported, never edited and never redeployed. This is
a SEPARATE Modal app invoked with `modal run`, so it never becomes a deployment
and never contends with production's `max_containers=1` GPU worker.

Instrumentation is by monkeypatch: `modal_app`'s pipeline helpers are plain
module-level callables that `process_item` resolves from its module globals at
call time, so wrapping them gives exact per-stage attribution while the measured
baseline stays literally production code -- no duplicated pipeline math to drift.

Remote run (the TS driver scripts/bench-card-image-pipeline.ts sets these):

    BENCH_ITEMS=<path/to/items.json> \
    BENCH_SIZES=3,20,100 BENCH_VARIANTS=baseline,all BENCH_REPS=2 \
    BENCH_UPLOAD=1 BENCH_VERIFY=1 BENCH_OUT=<path/to/report.json> \
      scripts/image-pipeline/.venv/bin/modal run \
      scripts/image-pipeline/modal/bench_app.py::main

Free local correctness gate (no Modal, no GPU spend; the venv has no `requests`,
so fetch/put are stubbed to the filesystem):

    scripts/image-pipeline/.venv/bin/python \
      scripts/image-pipeline/modal/bench_app.py --local <image-dir>
"""

from __future__ import annotations

import hashlib
import io
import json
import os
import queue
import sys
import tempfile
import threading
import time
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable

import numpy as np
import torch

import modal
from PIL import Image

_THIS_DIR = Path(__file__).resolve().parent
if str(_THIS_DIR) not in sys.path:
    sys.path.insert(0, str(_THIS_DIR))

# Import is side-effect free: no network, no model download, MODELS stays {}, and
# requests/cv2/transformers are not even pulled in (they are lazy inside the
# constructors and the IO helpers).
import modal_app as P  # noqa: E402

# Production rounds durationS to 0.01s (modal_app.py:574,657), which is coarser
# than the ~57ms encode delta this harness exists to measure.
pc = time.perf_counter

REPO_ROOT = _THIS_DIR.parent.parent.parent
LOCAL_DA3_SRC = REPO_ROOT / "scripts/image-pipeline" / ".cache" / "depth-anything-3" / "src"

# ---------------------------------------------------------------------------
# Bench configuration
# ---------------------------------------------------------------------------
# L4 $0.000222/s + cpu=4 at $0.0000131/core/s + 8 GiB at $0.00000222/GiB/s.
L4_USD_PER_S = 0.000222 + 4 * 0.0000131 + 8 * 0.00000222
SCALEDOWN_WINDOW = 60                # wider than production's 3 so variant calls share one warm container
COLD_GAP_S = SCALEDOWN_WINDOW + 15   # local sleep that forces the next call to be a cold start
WARMUP_IMAGES = 2                    # throwaway images per n group before any measured call
TOTAL_IMAGE_CAP = 4000               # hard stop on images processed in one session
PROJECTION_SIZES = (20, 50, 100)

VARIANTS: dict[str, dict[str, Any]] = {
    "baseline":   {},
    "compress1":  {"compress_level": 1},
    "da3_direct": {"da3_direct": True},
    "overlap":    {"overlap": True},
    "all":        {"compress_level": 1, "da3_direct": True, "overlap": True},
}

# Production now encodes at modal_app.PNG_COMPRESS_LEVEL=1, so `baseline` has to
# name Pillow's default explicitly or it would silently become "whatever
# production does" and stop being a control.
PILLOW_DEFAULT_COMPRESS_LEVEL = 6

# Stages that run on the compute thread and therefore belong inside item_total.
# `put` is added back only for the non-overlap variants (there it runs on a
# worker); `verify` is always excluded as harness overhead.
_MAIN_THREAD_STAGES = (
    "net_wait", "fetch", "decode", "classify", "lucida", "trim",
    "da3_write", "da3_infer", "depth_to_png",
    "stats_color", "stats_depth", "stats_edge",
    "encode", "put_enqueue",
)


@dataclass
class Options:
    compress_level: int | None = None    # None == Pillow's default 6 (the pre-lever control)
    da3_direct: bool = False
    overlap: bool = False
    upload: bool = True
    verify: bool = True                  # hash the pre-encode pixels for the identity gate
    prefetch: int = 2
    upload_workers: int = 2


@dataclass
class Hooks:
    """The un-wrapped originals, so the overlap producer can do real network I/O
    without recursing through its own timer."""
    fetch_source: Callable
    put_bytes: Callable


# ---------------------------------------------------------------------------
# Recorder: one flat thread-safe row list, aggregated after the batch
# ---------------------------------------------------------------------------
class Recorder:
    """`item_key` is written by the compute thread only. Upload workers carry an
    explicit key via `rec_as` because their PUT can land after the item finished."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.rows: list[tuple[str, str, float, dict]] = []
        self.meta: list[tuple[str, str, Any]] = []
        self.item_key = "<none>"
        self._slot = 0

    def reset_item(self, key: str) -> None:
        with self._lock:
            self.item_key = str(key)
            self._slot = 0

    def next_slot(self) -> int:
        with self._lock:
            self._slot += 1
            return self._slot - 1

    def rec(self, stage: str, dt: float, **extra: Any) -> None:
        with self._lock:
            self.rows.append((self.item_key, stage, dt, extra))

    def rec_as(self, key: str, stage: str, dt: float, **extra: Any) -> None:
        with self._lock:
            self.rows.append((str(key), stage, dt, extra))

    def note(self, key: str, name: str, value: Any) -> None:
        with self._lock:
            self.meta.append((str(key), name, value))


def _hash_pixels(img: Image.Image) -> tuple[str, float]:
    arr = np.asarray(img)
    return hashlib.sha256(arr.tobytes()).hexdigest()[:32], float(arr.mean())


def _hash_scalars(result: dict) -> str:
    picked = {k: result.get(k) for k in
              ("ok", "kind", "classification", "width", "height",
               "colorStats", "depthMin", "depthRange", "edgeJump")}
    return hashlib.sha256(json.dumps(picked, sort_keys=True, default=str).encode()).hexdigest()[:32]


# ---------------------------------------------------------------------------
# Instrumentation: wrap modal_app's globals + the two model instance methods
# ---------------------------------------------------------------------------
class _ImageOpsShim:
    """`process_item` does `ImageOps.exif_transpose(fetch_source(...))` on one
    line (modal_app.py:541). Patching PIL's ImageOps would be process-global, so
    shadow the name in modal_app's namespace instead. The source decode happens
    inside exif_transpose (ImageOps calls image.load()), which is exactly the
    cost we want to attribute separately from the HTTP GET."""

    def __init__(self, real: Any, rec: Recorder) -> None:
        self._real = real
        self._rec = rec

    def exif_transpose(self, img: Image.Image) -> Image.Image:
        t = pc()
        out = self._real.exif_transpose(img)
        self._rec.rec("decode", pc() - t)
        return out

    def __getattr__(self, name: str) -> Any:
        return getattr(self._real, name)


def _timed(rec: Recorder, stage: str, fn: Callable) -> Callable:
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        t = pc()
        out = fn(*args, **kwargs)
        rec.rec(stage, pc() - t)
        return out
    return wrapper


def _make_encode_wrapper(rec: Recorder, opts: Options) -> Callable:
    def pil_to_png_bytes(img: Image.Image) -> bytes:
        slot = rec.next_slot()          # 0 == foreground, 1 == depth (production order)
        t = pc()
        level = (PILLOW_DEFAULT_COMPRESS_LEVEL if opts.compress_level is None
                 else opts.compress_level)
        buf = io.BytesIO()
        img.save(buf, format="PNG", compress_level=level)
        data = buf.getvalue()
        rec.rec("encode", pc() - t, slot=slot, bytes=len(data),
                w=img.width, h=img.height, mode=img.mode)
        if opts.verify:
            # Hash the PRE-encode pixels, not a re-decode of the PNG: compress_level
            # changes the bytes by design, so byte equality is the wrong test and a
            # re-decode would add ~19ms/image of harness cost inside the timed loop.
            tv = pc()
            digest, mean = _hash_pixels(img)
            rec.rec("verify", pc() - tv, slot=slot, pixels=digest, pixelsMean=mean)
        return data
    return pil_to_png_bytes


def _make_put_wrapper(orig: Callable, rec: Recorder, opts: Options,
                      pool: ThreadPoolExecutor | None) -> Callable:
    def put_bytes(url: str, data: bytes, content_type: str = "image/png") -> None:
        key = rec.item_key
        n = len(data)
        if not opts.upload:
            rec.rec_as(key, "put_skipped", 0.0, bytes=n)
            return
        if pool is None:
            t = pc()
            orig(url, data, content_type)
            rec.rec_as(key, "put", pc() - t, bytes=n)
            return
        enqueued = pc()

        def _work() -> None:
            tw = pc()
            try:
                orig(url, data, content_type)
                rec.rec_as(key, "put", pc() - tw, bytes=n, hidden=pc() - enqueued)
            except Exception as exc:  # noqa: BLE001 - a failed PUT must not kill the bench
                rec.rec_as(key, "put_error", pc() - tw, bytes=n,
                           error=f"{exc.__class__.__name__}: {exc}")

        pool.submit(_work)
        rec.rec_as(key, "put_enqueue", pc() - enqueued, bytes=n)
    return put_bytes


def _make_predict_tempfile(depth_model: Any, rec: Recorder) -> Callable:
    """Faithful copy of DA3Depth.predict (modal_app.py:299-312) with the two
    halves of the round trip timed separately."""

    def predict(img: Image.Image) -> np.ndarray:
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            tmp_path = tmp.name
        try:
            t = pc()
            img.convert("RGB").save(tmp_path)
            rec.rec("da3_write", pc() - t, bytes=os.path.getsize(tmp_path))
            t = pc()
            prediction = depth_model.model.inference([tmp_path])
            rec.rec("da3_infer", pc() - t)
            return np.asarray(prediction.depth[0], dtype=np.float32)
        finally:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass
    return predict


def _make_predict_direct(depth_model: Any, rec: Recorder) -> Callable:
    """Lever (b). `DepthAnything3.inference` publicly types its first parameter as
    `list[np.ndarray | Image.Image | str]`, and InputProcessor._load_image does
    `.convert("RGB")` on a PIL input -- a no-op on an already-RGB image -- so the
    tensor reaching the model is identical to the temp-file path. Note this does
    NOT remove DA3's per-call ThreadPool(8) (parallel_utils.py:104), which is
    built fresh on every inference() to run exactly one task; that cost stays in
    both baseline and variant, so the measured delta is the round trip alone."""

    def predict(img: Image.Image) -> np.ndarray:
        rec.rec("da3_write", 0.0, bytes=0)
        t = pc()
        prediction = depth_model.model.inference([img.convert("RGB")])
        rec.rec("da3_infer", pc() - t)
        return np.asarray(prediction.depth[0], dtype=np.float32)
    return predict


_PATCHED_GLOBALS = (
    "fetch_source", "pil_to_png_bytes", "put_bytes", "classify_image",
    "trim_to_subject", "depth_to_png", "compute_image_stats",
    "compute_depth_stats", "compute_edge_jump", "ImageOps",
)


def _install(rec: Recorder, opts: Options, remover: Any, depth_model: Any,
             pool: ThreadPoolExecutor | None) -> tuple[Callable[[], None], Hooks]:
    orig = {name: getattr(P, name) for name in _PATCHED_GLOBALS}
    orig_alpha = remover.alpha_mask
    orig_predict = depth_model.predict

    P.fetch_source = _timed(rec, "fetch", orig["fetch_source"])
    P.ImageOps = _ImageOpsShim(orig["ImageOps"], rec)
    P.classify_image = _timed(rec, "classify", orig["classify_image"])
    P.trim_to_subject = _timed(rec, "trim", orig["trim_to_subject"])
    P.depth_to_png = _timed(rec, "depth_to_png", orig["depth_to_png"])
    P.compute_image_stats = _timed(rec, "stats_color", orig["compute_image_stats"])
    P.compute_depth_stats = _timed(rec, "stats_depth", orig["compute_depth_stats"])
    P.compute_edge_jump = _timed(rec, "stats_edge", orig["compute_edge_jump"])
    P.pil_to_png_bytes = _make_encode_wrapper(rec, opts)
    P.put_bytes = _make_put_wrapper(orig["put_bytes"], rec, opts, pool)
    remover.alpha_mask = _timed(rec, "lucida", orig_alpha)
    depth_model.predict = (
        _make_predict_direct(depth_model, rec) if opts.da3_direct
        else _make_predict_tempfile(depth_model, rec)
    )

    def restore() -> None:
        for name, value in orig.items():
            setattr(P, name, value)
        remover.alpha_mask = orig_alpha
        depth_model.predict = orig_predict

    return restore, Hooks(fetch_source=orig["fetch_source"], put_bytes=orig["put_bytes"])


# ---------------------------------------------------------------------------
# Batch loops
# ---------------------------------------------------------------------------
def _finish_item(rec: Recorder, key: str, item: dict, remover: Any, depth_model: Any,
                 started: float) -> dict:
    try:
        result = P.process_item(item, remover, depth_model)
    except Exception as exc:  # noqa: BLE001 - one bad card must not abort the batch
        result = {"id": item.get("id"), "ok": False, "error": f"{exc.__class__.__name__}: {exc}"}
    rec.rec_as(key, "item_total", pc() - started)
    rec.note(key, "scalars", _hash_scalars(result))
    rec.note(key, "kind", result.get("kind"))
    rec.note(key, "classification", result.get("classification"))
    rec.note(key, "error", result.get("error"))
    return result


def _run_sequential(items: list, remover: Any, depth_model: Any, rec: Recorder) -> list:
    """Production's loop shape (modal_app.py:751-768), minus the watchdog."""
    results = []
    for item in items:
        key = str(item.get("id"))
        rec.reset_item(key)
        results.append(_finish_item(rec, key, item, remover, depth_model, pc()))
    return results


_SENTINEL = object()


def _run_overlapped(items: list, remover: Any, depth_model: Any, rec: Recorder,
                    opts: Options, hooks: Hooks) -> list:
    """Lever (c). Three threads, and every GPU call plus every PNG encode stays on
    this one:
      - Pillow's PNG encoder does NOT release the GIL (measured 0.98x against
        pure-Python work), so moving encode to the upload thread gains nothing and
        would serialize against the next item's classify/depth_to_png.
      - DA3 brackets its forward pass with a device-wide torch.cuda.synchronize
        (api.py:379-386), so a concurrent Lucida forward would be absorbed into
        that window and corrupt both stages' timings.
    Only network overlaps: requests releases the GIL for the whole socket op
    (measured 2.11x, wall == max(A,B))."""
    q: queue.Queue = queue.Queue(maxsize=max(1, opts.prefetch))
    stop = threading.Event()

    def _producer() -> None:
        try:
            for item in items:
                if stop.is_set():
                    return
                try:
                    t = pc()
                    img = hooks.fetch_source(item.get("sourceUrl"))
                    fetch_s = pc() - t
                    # fetch_source returns a LAZY Image.open(BytesIO) whose buffer is
                    # kept alive only by the image object; decode here or the compute
                    # thread pays for it and the prefetch measurement lies.
                    t = pc()
                    img.load()
                    load_s = pc() - t
                    q.put((item, img, fetch_s, load_s, None))
                except Exception as exc:  # noqa: BLE001 - let process_item report it
                    q.put((item, None, 0.0, 0.0, exc))
        finally:
            q.put(_SENTINEL)

    # process_item calls fetch_source(url) with no item identity, but the queue is
    # FIFO and items are consumed in order, so a one-slot handoff is unambiguous.
    stash: dict[str, Any] = {"img": None, "exc": None}

    def _fetch_from_stash(url: str) -> Image.Image:
        if stash["exc"] is not None:
            raise stash["exc"]
        return stash["img"]

    producer = threading.Thread(target=_producer, daemon=True)
    producer.start()
    timed_fetch = P.fetch_source
    P.fetch_source = _fetch_from_stash
    results = []
    try:
        for _ in items:
            t_wait = pc()
            entry = q.get()
            if entry is _SENTINEL:
                break
            item, img, fetch_s, load_s, exc = entry
            key = str(item.get("id"))
            rec.reset_item(key)
            rec.rec_as(key, "net_wait", pc() - t_wait)
            rec.rec_as(key, "prefetch_fetch", fetch_s)
            rec.rec_as(key, "prefetch_decode", load_s)
            stash["img"], stash["exc"] = img, exc
            # item_total starts before net_wait so it stays comparable with the
            # sequential variant, where the fetch is inside process_item.
            results.append(_finish_item(rec, key, item, remover, depth_model, t_wait))
    finally:
        stop.set()
        P.fetch_source = timed_fetch
        producer.join(timeout=30.0)
        while producer.is_alive():          # unblock a producer parked on a full queue
            try:
                q.get_nowait()
            except queue.Empty:
                producer.join(timeout=1.0)
    return results


# ---------------------------------------------------------------------------
# One batch: install -> run -> restore -> aggregate
# ---------------------------------------------------------------------------
def _load_models() -> tuple[Any, Any]:
    return P._ensure_models()


_MODEL_LOADER: Callable[[], tuple[Any, Any]] = _load_models


def _run_batch_impl(variant: str, items: list, upload: bool = True,
                    verify: bool = True) -> dict:
    opts = Options(**{**VARIANTS[variant], "upload": upload, "verify": verify})

    was_cold = "remover" not in P.MODELS
    t0 = pc()
    remover, depth_model = _MODEL_LOADER()
    startup_s = pc() - t0

    rec = Recorder()
    pool = ThreadPoolExecutor(max_workers=opts.upload_workers) if opts.overlap else None
    restore, hooks = _install(rec, opts, remover, depth_model, pool)
    error = None
    results: list = []
    t = pc()
    try:
        if opts.overlap:
            results = _run_overlapped(items, remover, depth_model, rec, opts, hooks)
        else:
            results = _run_sequential(items, remover, depth_model, rec)
    except Exception as exc:  # noqa: BLE001 - surface it in the report, keep the rows
        error = f"{exc.__class__.__name__}: {exc}"
    finally:
        batch_s = pc() - t
        if pool is not None:
            pool.shutdown(wait=True)
        restore()

    return {
        "variant": variant,
        "wasCold": was_cold,
        "startupS": round(startup_s, 3),
        "batchS": round(batch_s, 3),
        "device": str(P.MODELS.get("device", "?")),
        "error": error,
        "results": results,
        "rows": rec.rows,
        "meta": rec.meta,
    }


# ---------------------------------------------------------------------------
# Aggregation
# ---------------------------------------------------------------------------
def _aggregate(run: dict) -> dict:
    # per_item preserves processing order: rows are appended as items run, so the
    # first row for a key fixes its position. The trimmed mean below depends on it.
    per_item: dict[str, dict[str, list]] = defaultdict(lambda: defaultdict(list))
    for key, stage, dt, extra in run["rows"]:
        per_item[key][stage].append((dt, extra))

    n_items = len(per_item) or 1
    overlapped = bool(VARIANTS[run["variant"]].get("overlap"))

    stage_totals: dict[str, float] = defaultdict(float)
    for stages in per_item.values():
        for stage, entries in stages.items():
            stage_totals[stage] += sum(dt for dt, _ in entries)

    item_total = stage_totals.get("item_total", 0.0) / n_items
    verify = stage_totals.get("verify", 0.0) / n_items

    # Steady-state per-image cost: drop the first image of the pass, which pays
    # allocator growth and any residual kernel autotune. Measured on MPS the
    # first image cost 3.27s against 0.07s for the rest, so leaving it in biases
    # whichever variant runs first -- and _rotate puts baseline first in rep 0,
    # which would flatter every lever. Needs n>=4 to leave anything to average.
    net_per_item = [
        sum(dt for dt, _ in stages.get("item_total", []))
        - sum(dt for dt, _ in stages.get("verify", []))
        for stages in per_item.values()
    ]
    trimmed = net_per_item[1:] if len(net_per_item) >= 4 else net_per_item

    accounted = sum(stage_totals.get(s, 0.0) / n_items for s in _MAIN_THREAD_STAGES)
    if not overlapped:
        accounted += stage_totals.get("put", 0.0) / n_items

    encodes: dict[int, list] = defaultdict(list)
    pixels: dict[str, dict[str, str]] = {}
    pixel_means: dict[str, dict[str, float]] = {}
    for key, stages in per_item.items():
        for dt, extra in stages.get("encode", []):
            encodes[extra.get("slot", 0)].append((dt, extra.get("bytes", 0)))
        slot_pixels: dict[str, str] = {}
        slot_means: dict[str, float] = {}
        for _dt, extra in stages.get("verify", []):
            slot_pixels[str(extra.get("slot"))] = extra.get("pixels")
            slot_means[str(extra.get("slot"))] = extra.get("pixelsMean")
        pixels[key] = slot_pixels
        pixel_means[key] = slot_means

    put_rows = [(dt, extra) for stages in per_item.values() for dt, extra in stages.get("put", [])]
    skipped = [extra for stages in per_item.values() for _dt, extra in stages.get("put_skipped", [])]
    put_errors = [extra for stages in per_item.values() for _dt, extra in stages.get("put_error", [])]

    meta: dict[str, dict[str, Any]] = defaultdict(dict)
    for key, name, value in run["meta"]:
        meta[key][name] = value

    # Stage means over the same trimmed set, so the attribution is not dominated
    # by the first image either.
    tail_items = list(per_item.values())[1:] if len(per_item) >= 4 else list(per_item.values())
    tail_n = len(tail_items) or 1
    tail_totals: dict[str, float] = defaultdict(float)
    for stages in tail_items:
        for stage, entries in stages.items():
            tail_totals[stage] += sum(dt for dt, _ in entries)

    return {
        "items": len(per_item),
        "ok": sum(1 for r in run["results"] if r.get("ok")),
        "kinds": dict(Counter(v.get("kind") for v in meta.values())),
        "perImageS": round(item_total, 4),
        "perImageVerifyS": round(verify, 4),
        "perImageSNet": round(item_total - verify, 4),
        "perImageTrimmedS": round(sum(trimmed) / len(trimmed), 4) if trimmed else 0.0,
        "trimmedItems": len(trimmed),
        "unaccountedS": round(item_total - verify - accounted, 4),
        "stageMeans": {s: round(v / tail_n, 4) for s, v in sorted(tail_totals.items())},
        "encodeSlots": [
            {"slot": slot, "label": "foreground" if slot == 0 else "depth",
             "meanS": round(sum(d for d, _ in v) / n_items, 4),
             "meanBytes": int(sum(b for _, b in v) / max(1, len(v)))}
            for slot, v in sorted(encodes.items())
        ],
        "puts": {
            "count": len(put_rows) + len(skipped),
            "uploaded": len(put_rows),
            "errors": len(put_errors),
            "meanS": round(sum(dt for dt, _ in put_rows) / len(put_rows), 4) if put_rows else 0.0,
            "totalBytes": (sum(e.get("bytes", 0) for _, e in put_rows)
                           + sum(e.get("bytes", 0) for e in skipped)),
        },
        "pixels": pixels,
        "pixelMeans": pixel_means,
        "scalars": {k: v.get("scalars") for k, v in meta.items()},
        "errors": {k: v.get("error") for k, v in meta.items() if v.get("error")},
    }


# ---------------------------------------------------------------------------
# The remote function
# ---------------------------------------------------------------------------
bench_app = modal.App("card-image-bench")

# `modal run` serializes ONLY this file into the container, so the sibling
# `modal_app.py` has to be baked into the image -- without it the container dies
# at `import modal_app` and the function crash-loops on the L4. Appending one
# thin layer keeps every layer of P.image cached, so no torch re-resolve.
bench_image = P.image.add_local_file(
    _THIS_DIR / "modal_app.py", "/root/modal_app.py", copy=True
)


@bench_app.function(image=bench_image, cpu=1, retries=0, timeout=120)
def ping() -> dict:
    """Free import probe: same image, no GPU, so ~$0. A missing sibling module is
    invisible until a container starts, and on the L4 that surfaces as a
    crash-loop; this catches it before a single GPU second is billed."""
    return {
        "hasProcessItem": callable(getattr(P, "process_item", None)),
        "hasImageSpec": hasattr(P, "image"),
        "da3Src": P.DA3_SRC,
        "python": sys.version.split()[0],
    }


@bench_app.function(
    image=bench_image,
    gpu="L4",
    cpu=4,
    memory=8192,
    volumes={"/models": P.models_volume},   # weights already cached; not timing a download
    max_containers=1,
    scaledown_window=SCALEDOWN_WINDOW,
    timeout=1800,
    retries=0,                              # a crash-looping container must fail fast, not burn L4 seconds
)
def run_batch(variant: str, items: list, upload: bool = True, verify: bool = True) -> dict:
    return _run_batch_impl(variant, items, upload=upload, verify=verify)


# ---------------------------------------------------------------------------
# Session driver
# ---------------------------------------------------------------------------
def _rotate(seq: list, rep: int) -> list:
    """Alternate variant order per rep so drift hits every variant equally."""
    r = rep % len(seq)
    return seq[r:] + seq[:r]


def _diff(base: dict[str, Any], other: dict[str, Any], means: bool = False) -> dict:
    keys = [k for k in base if base.get(k) is not None]
    mismatched = [k for k in keys if base.get(k) != other.get(k)]
    out: dict[str, Any] = {"identical": bool(keys) and not mismatched,
                           "compared": len(keys), "mismatchedIds": mismatched[:5]}
    if means and mismatched:
        # cuDNN/cuBLAS bf16 atomics can shift the last bits between runs regardless
        # of the input path, so report the magnitude next to the exact-equality flag.
        deltas = [abs(float(base[k]) - float(other.get(k, 0.0))) for k in mismatched
                  if isinstance(base.get(k), (int, float)) and isinstance(other.get(k), (int, float))]
        out["maxMeanDelta"] = round(max(deltas), 6) if deltas else None
    return out


def _flatten_means(runs: dict) -> dict:
    """{item: {slot: mean}} -> {"item:slot": mean}. The slot key alone would
    collide across items and silently compare only the last one."""
    return {f"{item}:{slot}": mean for item, slots in runs.items() for slot, mean in slots.items()}


def _diff_pixels(base_run: dict, other_run: dict) -> dict:
    return {
        "exact": _diff(base_run["pixels"], other_run["pixels"]),
        "meanDelta": _diff(
            _flatten_means(base_run["pixelMeans"]),
            _flatten_means(other_run["pixelMeans"]),
            means=True,
        ),
    }


def _run_session(items: list, sizes: list[int], variants: list[str], reps: int,
                 upload: bool, verify: bool, remote: bool, checkpoint=None) -> dict:
    session_start = time.time()
    runs: list[dict] = []
    warmups: list[dict] = []
    processed = 0
    capped = False

    for n in sizes:
        subset = items[:n]
        if not subset:
            print(f"[bench] skipping n={n}: only {len(items)} item(s) available", flush=True)
            continue
        if remote and runs:
            # Force a cold start so every N gets its own queue + model-load number.
            print(f"[bench] sleeping {COLD_GAP_S}s to drop the warm container before n={n}", flush=True)
            time.sleep(COLD_GAP_S)

        if remote:
            # Two throwaway images so cuDNN autotune, the CUDA allocator and the R2
            # TLS handshake are warm before the first MEASURED call. Without this the
            # warm-up lands on whichever variant _rotate puts first -- baseline in
            # rep 0 -- which inflates the control arm and flatters every lever.
            warm = subset[:WARMUP_IMAGES]
            print(f"[bench] warming up on {len(warm)} image(s) (discarded) ...", flush=True)
            t_warm = pc()
            warm_raw = run_batch.remote("baseline", warm, upload, False)
            # The warm-up is the only cold call of the group, so it is the only place
            # the unremovable overhead -- scheduling queue + container + model load --
            # is observable.
            warmups.append({
                "n": n,
                "wasCold": warm_raw["wasCold"],
                "startupS": warm_raw["startupS"],
                "batchS": warm_raw["batchS"],
                "localWallS": round(pc() - t_warm, 3),
            })
            processed += len(warm)

        for rep in range(reps):
            for variant in _rotate(variants, rep):
                if processed + len(subset) > TOTAL_IMAGE_CAP:
                    capped = True
                    break
                processed += len(subset)
                label = f"n={n} rep={rep} variant={variant}"
                print(f"[bench] {label} ...", flush=True)
                t = pc()
                if remote:
                    raw = run_batch.remote(variant, subset, upload, verify)
                else:
                    raw = _run_batch_impl(variant, subset, upload=upload, verify=verify)
                local_wall = pc() - t

                agg = _aggregate(raw)
                runs.append({
                    "n": n, "rep": rep, "variant": variant,
                    "cold": raw["wasCold"],
                    "localWallS": round(local_wall, 3),
                    "startupS": raw["startupS"],
                    "batchS": raw["batchS"],
                    "device": raw["device"],
                    "error": raw["error"],
                    "billedS": round((raw["startupS"] if raw["wasCold"] else 0.0) + raw["batchS"], 3),
                    **agg,
                })
                print(
                    f"[bench] {label}: batch={raw['batchS']:.1f}s img={agg['perImageSNet']:.3f}s "
                    f"ok={agg['ok']}/{agg['items']} unaccounted={agg['unaccountedS']:.3f}s "
                    f"localWall={local_wall:.1f}s cold={raw['wasCold']}",
                    flush=True,
                )
                if raw["error"]:
                    print(f"[bench] {label} ERROR: {raw['error']}", flush=True)
                if agg["errors"]:
                    print(f"[bench] {label} item errors: {agg['errors']}", flush=True)
                # `modal run` keeps the app alive with a heartbeat from this laptop,
                # so a local network blip cancels every remaining call. Without a
                # checkpoint that also throws away the numbers already paid for.
                if checkpoint is not None:
                    checkpoint(runs, warmups, session_start, capped)
            if capped:
                break
        if capped:
            print(f"[bench] TOTAL_IMAGE_CAP={TOTAL_IMAGE_CAP} reached; stopping", flush=True)
            break

    return _summarize(runs, items, sizes, variants, reps, upload, session_start, capped, warmups)


def _summarize(runs: list, items: list, sizes: list, variants: list, reps: int,
               upload: bool, session_start: float, capped: bool,
               warmups: list | None = None) -> dict:
    by_key: dict[tuple[int, str], list] = defaultdict(list)
    for r in runs:
        by_key[(r["n"], r["variant"])].append(r)

    def _mean(rs: list, field_name: str) -> float:
        vals = [r[field_name] for r in rs if r.get(field_name) is not None]
        return round(sum(vals) / len(vals), 4) if vals else 0.0

    table = []
    for n in sizes:
        base = by_key.get((n, "baseline"), [])
        if not base:
            continue
        # Headline number: the trimmed mean when the pass had >=4 images to trim,
        # otherwise the plain net mean. Whatever is chosen, baseline and variants
        # must use the same one, so decide it from the baseline runs.
        trimmed_ok = all(r["trimmedItems"] < r["items"] for r in base)
        field = "perImageTrimmedS" if trimmed_ok else "perImageSNet"
        base_img = _mean(base, field)
        base_batch = _mean(base, "batchS")
        base_cold = [r["localWallS"] for r in base if r["cold"]]
        base_warm = [r["localWallS"] for r in base if not r["cold"]]
        # Control: baseline vs baseline. If this is not identical either, a variant
        # mismatch is GPU nondeterminism, not the lever.
        control = (_diff_pixels(base[0], base[1]) if len(base) > 1 else None)

        for variant in variants:
            rs = by_key.get((n, variant), [])
            if not rs:
                continue
            img = _mean(rs, field)
            batch = _mean(rs, "batchS")
            cold = [r["localWallS"] for r in rs if r["cold"]]
            warm = [r["localWallS"] for r in rs if not r["cold"]]
            identity = None
            if variant != "baseline":
                identity = {"pixels": _diff_pixels(base[0], rs[0]),
                            "scalars": _diff(base[0]["scalars"], rs[0]["scalars"])}
            table.append({
                "n": n,
                "variant": variant,
                "measure": field,
                "perImageSNet": img,
                "perImageSRaw": _mean(rs, "perImageSNet"),
                "perImageS": _mean(rs, "perImageS"),
                "saveSPerImage": round(base_img - img, 4),
                "savePct": round((base_img - img) / base_img * 100, 1) if base_img else 0.0,
                "batchS": batch,
                "saveBatchS": round(base_batch - batch, 3),
                "coldWallS": round(max(cold), 2) if cold else None,
                "warmWallS": round(max(warm), 2) if warm else None,
                "coldWallSaveS": round(max(base_cold) - max(cold), 2) if (cold and base_cold) else None,
                "warmWallSaveS": round(max(base_warm) - max(warm), 2) if (warm and base_warm) else None,
                "startupS": _mean(rs, "startupS"),
                "unaccountedS": _mean(rs, "unaccountedS"),
                "kinds": rs[0]["kinds"],
                "stageMeans": rs[0]["stageMeans"],
                "encodeSlots": rs[0]["encodeSlots"],
                "puts": rs[0]["puts"],
                "bytesPerImage": sum(s["meanBytes"] for s in rs[0]["encodeSlots"]),
                "identity": identity,
                "baselineControl": control,
                "errors": rs[0]["errors"],
            })

    largest = max(sizes) if sizes else 0
    projections = []
    for size in PROJECTION_SIZES:
        for variant in variants:
            rows = [r for r in table if r["variant"] == variant and r["n"] == largest]
            if not rows:
                continue
            row = rows[0]
            billed = (row["startupS"] or 0.0) + size * row["perImageSNet"] + 3.0
            projections.append({
                "projectedN": size, "variant": variant,
                "billedS": round(billed, 1), "wallS": round(billed, 1),
                "costUsd": round(billed * L4_USD_PER_S, 5),
                "costPerImageUsd": round(billed * L4_USD_PER_S / size, 7),
                "note": "cold: one model load + a 3s scaledown tail; excludes Modal's scheduling queue",
            })

    total_billed = sum(r["billedS"] for r in runs)
    return {
        "startedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(session_start)),
        "gpu": "L4",
        "l4UsdPerS": round(L4_USD_PER_S, 8),
        "upload": upload,
        "sizes": sizes,
        "variants": variants,
        "reps": reps,
        "capped": capped,
        "itemsAvailable": len(items),
        "imagesProcessed": sum(r["items"] for r in runs),
        "sessionBilledS": round(total_billed, 1),
        "sessionCostUsd": round(total_billed * L4_USD_PER_S, 4),
        "table": table,
        "projections": projections,
        "runs": runs,
        "warmups": warmups or [],
    }


def _print_summary(report: dict) -> None:
    measure = next((r.get("measure") for r in report["table"]), "perImageSNet")
    label = "s/img trimmed" if measure == "perImageTrimmedS" else "s/img (n<4, untrimmed)"
    print(f"\n=== per-image throughput ({label}, verify overhead excluded) ===", flush=True)
    print(f"{'n':>4} {'variant':<11} {'s/img':>7} {'raw':>7} {'save':>7} {'save%':>6} "
          f"{'batchS':>7} {'unacct':>7} {'bytes/img':>10}  identical", flush=True)
    for row in report["table"]:
        ident = row.get("identity")
        if ident is None:
            flag = "--"
        else:
            flag = ("yes" if (ident["pixels"]["exact"]["identical"]
                             and ident["scalars"]["identical"])
                    else f"NO {ident['pixels']['exact'].get('mismatchedIds')}")
        print(f"{row['n']:>4} {row['variant']:<11} {row['perImageSNet']:>7.3f} "
              f"{row.get('perImageSRaw', row['perImageSNet']):>7.3f} "
              f"{row['saveSPerImage']:>+7.3f} {row['savePct']:>+6.1f} "
              f"{row['batchS']:>7.1f} {row['unaccountedS']:>7.3f} "
              f"{row['bytesPerImage']:>10}  {flag}", flush=True)

    print("\n=== wall clock the user waits (includes queue + model load) ===", flush=True)
    print(f"{'n':>4} {'variant':<11} {'coldS':>8} {'warmS':>8} {'coldSave':>9} {'warmSave':>9}", flush=True)
    for row in report["table"]:
        fmt = lambda v: f"{v:>8.1f}" if isinstance(v, (int, float)) else f"{'-':>8}"  # noqa: E731
        print(f"{row['n']:>4} {row['variant']:<11} {fmt(row['coldWallS'])} {fmt(row['warmWallS'])} "
              f"{fmt(row['coldWallSaveS'])} {fmt(row['warmWallSaveS'])}", flush=True)

    print("\n=== stage attribution (mean s/img, baseline at the largest n) ===", flush=True)
    largest = max((r["n"] for r in report["table"]), default=0)
    base = next((r for r in report["table"] if r["n"] == largest and r["variant"] == "baseline"), None)
    if base:
        # `item_total` IS the sum of the rest and `verify` is harness overhead, so
        # neither belongs in the breakdown; the denominator excludes both.
        denominator = base.get("perImageSNet") or 0.0
        for stage, seconds in sorted(base["stageMeans"].items(), key=lambda kv: -kv[1]):
            if seconds <= 0 or stage in ("item_total", "verify"):
                continue
            share = seconds / denominator * 100 if denominator else 0.0
            print(f"  {stage:<18} {seconds:>7.3f}s  {share:>5.1f}%", flush=True)
        gpu_stages = sum(base["stageMeans"].get(s, 0.0) for s in ("lucida", "da3_infer"))
        gpu_share = gpu_stages / denominator * 100 if denominator else 0.0
        print(f"  {'GPU share':<18} {gpu_stages:>7.3f}s  {gpu_share:>5.1f}%", flush=True)

    print("\n=== projected cost at the largest measured n ===", flush=True)
    for proj in report["projections"]:
        print(f"  n={proj['projectedN']:<4} {proj['variant']:<11} "
              f"{proj['billedS']:>7.1f}s  ${proj['costUsd']:.4f}  "
              f"(${proj['costPerImageUsd']:.6f}/img)", flush=True)

    print(f"\n[bench] session: {report['imagesProcessed']} images processed, "
          f"{report['sessionBilledS']}s billed, ${report['sessionCostUsd']} on the L4", flush=True)


# ---------------------------------------------------------------------------
# Entrypoints
# ---------------------------------------------------------------------------
def _read_items(path: str) -> list:
    with open(path) as fh:
        data = json.load(fh)
    return data["items"] if isinstance(data, dict) else data


def _env(name: str, default: str) -> str:
    return os.environ.get(name, default)


def _parse_lists(sizes: str, variants: str) -> tuple[list[int], list[str]]:
    size_list = [int(s) for s in (sizes or _env("BENCH_SIZES", "3,20,100")).split(",") if s.strip()]
    variant_list = [v.strip() for v in
                    (variants or _env("BENCH_VARIANTS", ",".join(VARIANTS))).split(",") if v.strip()]
    unknown = [v for v in variant_list if v not in VARIANTS]
    if unknown:
        raise SystemExit(f"unknown variant(s) {unknown}; known: {sorted(VARIANTS)}")
    return size_list, variant_list


def _env_flag(name: str, default: bool) -> bool:
    raw = _env(name, "").strip().lower()
    if not raw:
        return default
    return raw not in ("0", "false", "no", "off")


@bench_app.local_entrypoint()
def main(items: str = "", sizes: str = "", variants: str = "", reps: int = 0,
         upload: int = -1, verify: int = -1, out: str = "") -> None:
    items_path = items or _env("BENCH_ITEMS", "")
    if not items_path:
        raise SystemExit("BENCH_ITEMS (or --items) must point at the items.json the TS driver wrote")
    size_list, variant_list = _parse_lists(sizes, variants)
    rep_count = reps or int(_env("BENCH_REPS", "2"))
    # -1 == "not passed on the CLI", so the env var wins; the TS driver sets only
    # the env vars because `modal run` arg forwarding is unverified in this repo.
    do_upload = _env_flag("BENCH_UPLOAD", True) if upload < 0 else bool(upload)
    do_verify = _env_flag("BENCH_VERIFY", True) if verify < 0 else bool(verify)
    out_path = out or _env("BENCH_OUT", "")

    all_items = _read_items(items_path)
    print(f"[bench] {len(all_items)} item(s) from {items_path}; sizes={size_list} "
          f"variants={variant_list} reps={rep_count} upload={do_upload}", flush=True)

    # Fail before billing any GPU second if the container cannot import modal_app.
    print(f"[bench] container import probe: {ping.remote()}", flush=True)

    def _dump(payload: dict) -> None:
        Path(out_path).parent.mkdir(parents=True, exist_ok=True)
        with open(out_path, "w") as fh:
            json.dump(payload, fh, indent=2, default=str)

    def _checkpoint(done_runs: list, done_warmups: list, session_start: float,
                    capped_so_far: bool) -> None:
        if not out_path:
            return
        try:
            partial = _summarize(done_runs, all_items, size_list, variant_list,
                                 rep_count, do_upload, session_start, capped_so_far,
                                 done_warmups)
            partial["itemsPath"] = items_path
            partial["partial"] = True
            _dump(partial)
        except Exception as exc:  # a checkpoint must never kill a session already paid for
            print(f"[bench] checkpoint failed (ignored): {exc}", flush=True)

    report = _run_session(all_items, size_list, variant_list, rep_count,
                          upload=do_upload, verify=do_verify, remote=True,
                          checkpoint=_checkpoint)
    report["itemsPath"] = items_path

    if out_path:
        _dump(report)
        print(f"[bench] report written to {out_path}", flush=True)
    _print_summary(report)


def _local_main(argv: list[str]) -> int:
    """Free correctness gate on this Mac: no Modal, no GPU spend, no `requests`
    (the venv does not have it). Proves the monkeypatch attribution fires and that
    the variants are pixel- and scalar-identical to baseline. Absolute MPS/CPU
    timings do NOT transfer to the L4 -- this gate is correctness only."""
    src = Path(argv[0]) if argv else REPO_ROOT / "local-work/apr-lists/balatro-jokers"
    if not src.is_dir():
        print(f"[bench-local] not a directory: {src}", file=sys.stderr)
        return 2
    exts = {".png", ".jpg", ".jpeg", ".webp"}
    files = sorted(p for p in src.iterdir() if p.suffix.lower() in exts)
    limit = int(_env("BENCH_LIMIT", "0"))
    if limit > 0:
        files = files[:limit]
    if not files:
        print(f"[bench-local] no images in {src}", file=sys.stderr)
        return 2

    out_dir = Path(tempfile.mkdtemp(prefix="card-image-bench-"))
    print(f"[bench-local] {len(files)} image(s) from {src}; PUTs stubbed into {out_dir}", flush=True)

    # modal_app points DA3_SRC at /opt (container-only) and _ensure_models hardcodes
    # cuda-or-cpu, so redirect the sources and build the models on MPS here.
    P.DA3_SRC = str(LOCAL_DA3_SRC)
    device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")

    def _local_fetch(url: str) -> Image.Image:
        return Image.open(url)

    def _local_put(url: str, data: bytes, content_type: str = "image/png") -> None:
        name = hashlib.sha256(url.encode()).hexdigest()[:16]
        (out_dir / f"{name}.png").write_bytes(data)

    P.fetch_source = _local_fetch
    P.put_bytes = _local_put

    print(f"[bench-local] loading Lucida + DA3-SMALL on {device} ...", flush=True)
    t = pc()
    remover = P.LucidaRemover(device)
    depth_model = P.DA3Depth(device)
    P.MODELS.update({"remover": remover, "depth": depth_model,
                     "device": device, "startup_s": pc() - t})
    print(f"[bench-local] models ready in {pc() - t:.1f}s", flush=True)

    global _MODEL_LOADER
    _MODEL_LOADER = lambda: (remover, depth_model)

    items = [{"id": p.stem, "sourceUrl": str(p),
              "foregroundPutUrl": f"stub://{p.stem}/fg.png",
              "foregroundPublicUrl": f"stub://{p.stem}/fg.png",
              "depthPutUrl": f"stub://{p.stem}/depth.png",
              "depthPublicUrl": f"stub://{p.stem}/depth.png"} for p in files]

    size_list, variant_list = _parse_lists("", "")
    report = _run_session(items, size_list, variant_list, 1,
                          upload=True, verify=True, remote=False)
    out_path = _env("BENCH_OUT", "") or str(out_dir / "report.json")
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w") as fh:
        json.dump(report, fh, indent=2, default=str)

    _print_summary(report)
    print(f"\n[bench-local] report: {out_path}", flush=True)

    failed = []
    for row in report["table"]:
        ident = row.get("identity")
        if not ident:
            continue
        ok = ident["pixels"]["exact"]["identical"] and ident["scalars"]["identical"]
        if not ok:
            failed.append(f"n={row['n']}/{row['variant']}")
    if failed:
        print(f"[bench-local] IDENTITY GATE FAILED for: {', '.join(failed)}", file=sys.stderr)
        return 1
    print("[bench-local] identity gate passed for every variant", flush=True)
    return 0


if __name__ == "__main__":
    args = sys.argv[1:]
    if args and args[0] == "--local":
        sys.exit(_local_main(args[1:]))
    print("Remote:      modal run scripts/image-pipeline/modal/bench_app.py::main\n"
          "Local gate:  python bench_app.py --local <image-dir>", file=sys.stderr)
    sys.exit(2)
