---
kind: design
name: Upload foreground images for scene and transparent cards to R2
source: session
category: adr
---

# Upload foreground images for scene and transparent cards to R2

_Source: coding plans from commit period 418d981 → d36ae45 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Cards with `scene` or `transparent` kinds were not getting parallax in production because the pipeline only uploaded an R2 foreground for `cutout` cards. Without a same-origin `foregroundUrl`, the client fell back to the external `imageURL`, which failed CORS on `crossOrigin="anonymous"`, so WebGL parallax never activated.

## Decision drivers
- enable parallax on all card kinds without client changes
- reuse existing presign/upload flow already built into the pipeline

## Considered options
- **Upload RGBA foreground for scene/transparent branches (same as cutout)** — pros: fixes parallax uniformly; no client-side change needed; leverages existing `foregroundPutUrl`/`foregroundPublicUrl` infrastructure; cons: adds a second per-image upload, increasing GPU run time; watchdog budget has headroom but must be monitored
- **Client-side CORS workaround / different loading strategy** _(rejected)_ — pros: avoids extra upload cost; cons: requires client changes; external URLs cannot load cross-origin with anonymous credentials reliably

## Decision
Mirror the cutout branch's `put_bytes` call in the `transparent` and `scene` branches of `process_item` so every card kind gets an R2-hosted `foregroundUrl`; rely on the existing presigned upload pipeline and keep the client unchanged.

## Consequences
Scene and transparent cards now parallax in production. Per-image processing time increases slightly; future GPU runs must watch the watchdog timeout (AVG_PER_IMAGE_S=4.0) and may need to lower `SERVER_CHUNK` if truncation occurs.