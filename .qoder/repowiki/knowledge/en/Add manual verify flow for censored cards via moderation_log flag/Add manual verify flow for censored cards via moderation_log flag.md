---
kind: design
name: Add manual verify flow for censored cards via moderation_log flag
source: session
category: adr
---

# Add manual verify flow for censored cards via moderation_log flag

_Source: coding plans from commit period 8dc8220 → bfb913c — records intent at planning time; the implementation may lag or differ._

## Context
Auto-moderation deletes offending cards and snapshots them into `moderation_log`, but there was no way to restore a mistakenly censored card. Admins needed a safe, auditable way to re-approve content without bypassing the moderation pipeline.

## Decision drivers
- auditability of moderation actions
- idempotent restoration (avoid duplicate cards)
- reversal of user penalty on approval

## Considered options
- **Soft-delete flag on `cards` table** _(rejected)_ — pros: simple toggle, preserves original position; cons: pollutes production data with moderation state; harder to distinguish auto vs manual decisions
- **New `approved_cards` table** _(rejected)_ — pros: clean separation from moderation log; cons: extra join, more schema surface area
- **Flag on existing `moderation_log` + re-insert via snapshot** — pros: keeps full audit trail in one place; snapshot already contains all fields needed to recreate the card; no backfill needed thanks to `default(false)`; cons: restored card is appended at end of list since original position is not stored

## Decision
Add a `manually_verified` boolean column to `moderation_log` and a new POST `/api/dashboard/moderation-verify` endpoint that re-inserts the card snapshot into `cards` (marked `verified: 'verified'`), sets the flag, and decrements the creator's `inappropriate_card_publish_attempts`. The original log row stays as an immutable audit record.

## Consequences
Admins can recover censored cards with full traceability. Restored cards are placed at the end of their list because the snapshot does not preserve original position. The UI shows a 'Manually verified' badge and hides Verify/Cancel buttons once flagged.