---
kind: design
name: Additive `card_images` table with nullable FK instead of replacing `cards.imageURL`
source: session
category: adr
---

# Additive `card_images` table with nullable FK instead of replacing `cards.imageURL`

_Source: coding plans from commit period f7e22b2 → 00b6178 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The existing `cards.imageURL` column stores the original uploaded image and is used as a fallback everywhere. Introducing processed assets (foreground cutout, depth map, scalars) should not break existing flows.

## Decision drivers
- zero data loss migration
- backward compatibility
- separation of raw vs derived assets

## Considered options
- **Replace `imageURL` with processed URLs** _(rejected)_ — pros: simpler schema, one URL field; cons: breaking change, requires migrating every consumer, risky if processing fails
- **Additive `card_images` table + nullable `cards.cardImageId`** — pros: non-breaking, `imageURL` stays as fallback, status tracking for retry, clean separation of concerns; cons: extra join/lookup in queries, slightly more complex card shape

## Decision
Create an additive `card_images` pgTable (originalUrl, foregroundUrl, depthUrl, kind, width, height, colorStats jsonb, depthMin, depthRange, status, error, pipelineVersion, timestamps) and add a nullable `cards.cardImageId` FK referencing it with `onDelete: set null`. Drizzle relations expose `cards.cardImage` so repositories can eagerly load it when available.

## Consequences
Existing code continues to fall back to `cards.imageURL` when no processed assets exist. Consumers (lists API → SmashCard → useDeck → SwipeCard) spread `cardImage` fields only when `status='ready'`, keeping the UI unchanged for unprocessed cards.