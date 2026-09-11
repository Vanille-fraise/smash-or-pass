---
kind: design
name: Hard-budget watchdog and single-container cap to prevent runaway Modal billing
source: session
category: adr
---

# Hard-budget watchdog and single-container cap to prevent runaway Modal billing

_Source: coding plans from commit period f7e22b2 → 00b6178 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
An overnight $25 charge was caused by repeated L4 container provisions with no concurrency cap, a 60s idle keep-warm window, and long timeouts — each queued probe re-triggered a new container.

## Decision drivers
- hard cost ceiling
- detect hung requests
- prevent concurrent GPU billing

## Considered options
- **Rely on Modal's default scaling** _(rejected)_ — pros: simple, scales out automatically; cons: unbounded concurrent containers, observed $25 bill from probes queuing behind capacity wait
- **`max_containers=1` + in-process kill deadline + shorter timeout** — pros: guarantees at most one billed container, graceful partial return before deadline, hard `os._exit` on hang, outer `timeout` as final backstop; cons: slightly more complex Python lifecycle, requires measured constants

## Decision
Set `max_containers=1`, reduce `startup_timeout` to 120s and `timeout` to a measured bound, and implement a watchdog in `/process` that computes `deadline = _CONTAINER_START + STARTUP_S + AVG_PER_IMAGE_S * n * 1.2 + 5`. Before each item, if the deadline is exceeded, stop and return partial results; a separate `threading.Timer` calls `os._exit(1)` if a single item hangs past the deadline. The client adds `AbortSignal.timeout(budgetMs)` around the fetch.

## Consequences
A stuck or slow request cannot bill indefinitely; the worst case is a partial response plus a terminated container. Measurement phases replace placeholder `STARTUP_S`/`AVG_PER_IMAGE_S` with real values and cap batch sizes to `MAX_BATCH` so the static timeout always exceeds the budget.