import { useEffect, useRef, useState } from "react";
import {
  ENHANCE_ESTIMATE_PER_CARD_MS,
  ENHANCE_ESTIMATE_STARTUP_MS,
  ENHANCE_PROGRESS_CAP,
  ENHANCE_PROGRESS_TICK_MS,
} from "@/lib/constants";

/**
 * Wall-clock estimate (0..1) of the card-image pipeline behind `being_enhanced`.
 * The pipeline publishes no incremental progress - every row sits at `processing`
 * until the whole batch lands - so this is deliberately a guess: STARTUP plus
 * PER_CARD * total. Each sample is derived from absolute timestamps rather than
 * accumulated, so a throttled background tab self-corrects on its next tick.
 *
 * `startedAtMs` seeds the clock for a page that loads mid-run, and is captured
 * once per activation so a later timestamp bump can never drag the bar backwards.
 */
export function useEnhanceProgress({
  active,
  total,
  startedAtMs,
}: {
  active: boolean;
  total: number;
  startedAtMs?: number;
}): number {
  const [now, setNow] = useState(() => Date.now());
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active) {
      startRef.current = null;
      return;
    }
    const seed =
      startedAtMs !== undefined && Number.isFinite(startedAtMs) ? startedAtMs : Date.now();
    startRef.current ??= seed;
    const id = setInterval(() => setNow(Date.now()), ENHANCE_PROGRESS_TICK_MS);
    return () => clearInterval(id);
  }, [active, startedAtMs]);

  if (!active) return 0;
  const estimate = ENHANCE_ESTIMATE_STARTUP_MS + ENHANCE_ESTIMATE_PER_CARD_MS * Math.max(1, total);
  const start = startRef.current ?? now;
  return Math.min(ENHANCE_PROGRESS_CAP, Math.max(0, (now - start) / estimate));
}
