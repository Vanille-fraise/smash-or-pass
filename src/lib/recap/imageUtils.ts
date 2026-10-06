import fs from "node:fs";
import path from "node:path";
import { BRAND, HEADER_LOGO_SIZE_PX } from "./brand";

// Server-side image helpers. All remote card art is normalized through sharp
// (already installed with Next) into small JPEG/PNG data URLs before it reaches
// satori/resvg. This removes two failure modes at once: resvg cannot decode
// every format users upload (e.g. WebP), and 120 full-size images would blow up
// the SVG. Results are cached by URL so all recap designs share one fetch;
// transient fetch failures are retried and kept out of that cache, definitive
// misses are cached as null.

const DEFAULT_MAX_EDGE = 320;
const JPEG_QUALITY = 82;
const TILE_EDGE = 256;
const FETCH_TIMEOUT_MS = 8_000;
// Card art hosts drop connections under parallel load, so a single failed
// fetch is not conclusive: retry twice with a short backoff before giving up.
const FETCH_ATTEMPTS = 3;
const RETRY_BACKOFF_MS = [250, 750];
const MAX_SOURCE_BYTES = 16 * 1024 * 1024;
const CACHE_LIMIT = 512;
const IMAGE_CONCURRENCY = 8;

const dataUrlCache = new Map<string, string | null>();
const inFlight = new Map<string, Promise<string | null>>();
let activeImages = 0;
const imageWaiters: (() => void)[] = [];

// Loaders return this sentinel for transient failures (dropped connection,
// throttling): the caller still sees null, but nothing enters the cache so the
// next render fetches again instead of reusing the failure.
const TRANSIENT = { transient: true };
type LoadResult = string | null | typeof TRANSIENT;

function cachedDataUrl(
  key: string,
  load: () => Promise<LoadResult>,
): Promise<string | null> {
  if (dataUrlCache.has(key))
    return Promise.resolve(dataUrlCache.get(key) ?? null);
  const existing = inFlight.get(key);
  if (existing) return existing;
  const pending = load()
    .catch(() => null)
    .then((value) => {
      inFlight.delete(key);
      // The sentinel: resolve null but keep the failure out of the cache.
      if (value !== null && typeof value === "object") return null;
      dataUrlCache.set(key, value);
      // Evict completed entries only; pending work must never be duplicated.
      if (dataUrlCache.size > CACHE_LIMIT) {
        dataUrlCache.delete(dataUrlCache.keys().next().value!);
      }
      return value;
    });
  inFlight.set(key, pending);
  return pending;
}

async function withImageSlot<T>(load: () => Promise<T>): Promise<T> {
  if (activeImages >= IMAGE_CONCURRENCY) {
    await new Promise<void>((resolve) => imageWaiters.push(resolve));
  } else {
    activeImages++;
  }
  try {
    return await load();
  } finally {
    const next = imageWaiters.shift();
    if (next)
      next(); // Hand the occupied slot directly to the next caller.
    else activeImages--;
  }
}

// sharp is a CJS `export =` callable, so the module type is the function itself
// (there is no `.default` member on the type). At runtime a dynamic import may
// resolve to either the callable or an interop wrapper with `.default`, so accept
// both shapes.
type SharpFn = typeof import("sharp");
let sharpPromise: Promise<SharpFn | null> | null = null;
function getSharp(): Promise<SharpFn | null> {
  if (!sharpPromise) {
    sharpPromise = import("sharp")
      .then(
        (m) =>
          ((m as unknown as { default?: SharpFn }).default ?? m) as SharpFn,
      )
      .catch(() => null);
  }
  return sharpPromise;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const int = parseInt(full.slice(0, 6), 16);
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
}

// Fetch + normalize a remote image to a capped JPEG data URL. Returns null when
// fetching or decoding fails, so callers can supply a deterministic placeholder.
// Never forward unvalidated source bytes to satori/resvg. Transient failures
// (network drops, 429, 5xx) are retried with a backoff and kept out of the
// cache; definitive misses (404, oversize) fail once and stay cached as null.
export async function toImageDataUrl(
  url: string,
  maxEdge = DEFAULT_MAX_EDGE,
): Promise<string | null> {
  return cachedDataUrl(`image|${url}|${maxEdge}`, () =>
    withImageSlot(async () => {
      const sharp = await getSharp();
      if (!sharp) return null;
      let res: Response | null = null;
      for (let attempt = 0; attempt < FETCH_ATTEMPTS; attempt++) {
        let candidate: Response | null = null;
        try {
          candidate = await fetch(url, {
            cache: "force-cache",
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          });
        } catch {
          candidate = null; // dropped connection or timeout
        }
        const retryable =
          !candidate || candidate.status === 429 || candidate.status >= 500;
        if (!retryable) {
          res = candidate;
          break;
        }
        await candidate?.body?.cancel();
        if (attempt === FETCH_ATTEMPTS - 1) return TRANSIENT;
        await new Promise((resolve) =>
          setTimeout(resolve, RETRY_BACKOFF_MS[attempt]),
        );
      }
      if (
        !res ||
        !res.ok ||
        Number(res.headers.get("content-length")) > MAX_SOURCE_BYTES
      ) {
        await res?.body?.cancel();
        return null;
      }
      if (!res.body) return null;
      const reader = res.body.getReader();
      const chunks: Buffer[] = [];
      let byteLength = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          byteLength += value.byteLength;
          if (byteLength > MAX_SOURCE_BYTES) {
            await reader.cancel();
            return null;
          }
          chunks.push(Buffer.from(value));
        }
      } finally {
        reader.releaseLock();
      }
      const pipeline = sharp(Buffer.concat(chunks, byteLength))
        .rotate()
        .resize({
          width: maxEdge,
          height: maxEdge,
          fit: "inside",
          withoutEnlargement: true,
        });
      const out = await pipeline.jpeg({ quality: JPEG_QUALITY }).toBuffer();
      return `data:image/jpeg;base64,${out.toString("base64")}`;
    }),
  );
}

// A deterministic flat-color tile (no gradient) used when a real image is
// unavailable, so example decks of any size still render.
export async function solidTileDataUrl(
  colorHex: string,
  name = "",
): Promise<string> {
  const color = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(colorHex)
    ? colorHex
    : BRAND.muted;
  const label = Array.from(name.replace(/[\u0000-\u001f\u007f]/g, " ").trim())
    .slice(0, 80)
    .join("");
  const escaped = label.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[char]!,
  );
  const background = hexToRgb(color);
  const foreground =
    (background.r + background.g + background.b) / 3 > 150
      ? BRAND.black
      : BRAND.white;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE_EDGE}" height="${TILE_EDGE}"><rect width="100%" height="100%" fill="${color}"/><text x="50%" y="50%" text-anchor="middle" fill="${foreground}" font-family="sans-serif" font-size="16">${escaped}</text></svg>`;
  const fallback = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  const dataUrl = await cachedDataUrl(`solid|${color}|${label}`, () =>
    withImageSlot(async () => {
      const sharp = await getSharp();
      if (!sharp) return fallback;
      const tile = sharp({
        create: {
          width: TILE_EDGE,
          height: TILE_EDGE,
          channels: 3,
          background,
        },
      });
      if (label) {
        const text = await sharp({
          text: {
            text: `<span foreground="${foreground}">${escaped}</span>`,
            font: "Geist Bold 22",
            fontfile: path.join(
              process.cwd(),
              "src/assets/fonts/Geist-Bold.ttf",
            ),
            width: TILE_EDGE - 32,
            height: TILE_EDGE - 64,
            align: "center",
            wrap: "word-char",
            rgba: true,
          },
        })
          .png()
          .toBuffer();
        tile.composite([{ input: text, gravity: "centre" }]);
      }
      const buf = await tile.png().toBuffer();
      return `data:image/png;base64,${buf.toString("base64")}`;
    }),
  );
  return dataUrl ?? fallback;
}

// Preserve the canonical vector paths and viewBox; only normalize the root
// dimensions for satori. Its black paths are displayed on a light chip.
export function logoDataUrl(): Promise<string | null> {
  return cachedDataUrl("logo", async () => {
    const svg = fs
      .readFileSync(path.join(process.cwd(), "public", "logo.svg"), "utf8")
      .replace(
        /(<svg[^>]*?)\swidth="[^"]*"/i,
        `$1 width="${HEADER_LOGO_SIZE_PX}"`,
      )
      .replace(
        /(<svg[^>]*?)\sheight="[^"]*"/i,
        `$1 height="${HEADER_LOGO_SIZE_PX}"`,
      );
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  });
}

// Map with a small concurrency cap so 120-image decks don't open 120 sockets at
// once.
export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new RangeError("Concurrency limit must be a positive integer");
  }
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workers = new Array(Math.min(limit, items.length))
    .fill(0)
    .map(async () => {
      while (cursor < items.length) {
        const index = cursor++;
        results[index] = await fn(items[index], index);
      }
    });
  await Promise.all(workers);
  return results;
}
