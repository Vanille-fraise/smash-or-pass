---
kind: design
name: Scope dashboard User Funnel metrics to the selected time interval
source: session
category: adr
---

# Scope dashboard User Funnel metrics to the selected time interval

_Source: coding plans from commit period 8dc8220 → bfb913c — records intent at planning time; the implementation may lag or differ._

## Context
The dashboard's funnel query (`registered`, `played`, `created`) previously counted all-time totals, making it impossible to see how activity changes when switching between 3d, 7d, 14d, etc. intervals.

## Decision drivers
- metric relevance to the chosen period
- minimal frontend change — the page already re-fetches on interval switch

## Considered options
- **Keep all-time funnel and add a separate period-scoped KPI** _(rejected)_ — pros: no migration or query change; cons: confusing dual view of the same metric
- **Make funnel queries respect `${interval}`** — pros: single consistent view; matches how other charts already behave; cons: slightly more complex SQL filters

## Decision
Change the funnel query in `src/app/api/dashboard/route.ts` to filter `users.created_at`, `reviews.created_at`, and `lists.created_at` by the selected `${interval}`, so registered / played / created counts reflect only the active period.

## Consequences
Funnel numbers now move with the period selector, giving operators a clearer picture of recent growth. All-time totals must be queried elsewhere if still needed.