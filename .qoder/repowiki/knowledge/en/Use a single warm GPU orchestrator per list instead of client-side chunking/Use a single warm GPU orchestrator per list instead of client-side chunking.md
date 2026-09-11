---
kind: design
name: Use a single warm GPU orchestrator per list instead of client-side chunking
source: session
category: adr
---

# Use a single warm GPU orchestrator per list instead of client-side chunking

_Source: coding plans from commit period d36ae45 → 5f91ad1 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
A list over 100 images caused the client to split into chunks and POST each one separately. With the GPU container's `scaledown_window` set to 3s, the poll gap between chunks killed the container, so every chunk cold-started and reloaded Lucida + Depth-Anything-3 — one model load per 100 images.

## Decision drivers
- eliminate per-chunk cold starts
- keep GPU at max_containers=1
- preserve existing `/accept` + `/result` contract

## Considered options
- **Client-side chunking with longer poll gaps** _(rejected)_ — pros: minimal server change; cons: still kills the container; requires tuning poll vs scaledown_window; fragile under load
- **Single CPU orchestrator spawning one GPU worker per list** — pros: one warm container serves all chunks back-to-back; models load once; no idle time between chunks; scales down immediately after last chunk; cons: resumability becomes per-list (mid-list failure retries whole list); orchestrator timeout must cover multi-hour lists
- **Keep current per-chunk behavior** — pros: no change; cons: reloads models on every chunk; high GPU cost and latency

## Decision
Move chunking to a server-side Modal function (`run_list`) that slices items by `SERVER_CHUNK=100`, calls `process_batch.remote` sequentially, and returns concatenated results. The client sends the entire list in one transport call and raises presign/poll timeouts to 6h. A watchdog fix switches deadline calculation from import-time `_CONTAINER_START` to per-call timing so warm containers don't false-truncate.

## Consequences
GPU stays at one container per list; total GPU time drops to processing time plus ~3s tail. Resumability is now per-list rather than per-100, so a mid-list failure retriggers the whole list (one extra model load). Client code simplifies by removing `MAX_BATCH`; presigned upload URLs must stay valid for up to 6h.