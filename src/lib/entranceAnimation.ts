import { useEffect, useState, type CSSProperties } from "react";

// Shared cascade timing for the `.animate-fade-up` entrance animation (defined in
// globals.css). Keeping the step/cap here means every list and grid staggers
// identically without repeating magic numbers at each call site.
export const FADE_UP_STAGGER_STEP_MS = 25;   // delay between consecutive slots
export const FADE_UP_MAX_STAGGER_ITEMS = 15; // cap so long lists/grids finish promptly

/** Inline animation-delay for an `.animate-fade-up` element at `index`. The delay
 *  saturates past the cap (max 375ms) so big grids don't trail off item-by-item. */
export function fadeUpStaggerStyle(index: number): CSSProperties {
    const slot = Math.min(Math.max(index, 0), FADE_UP_MAX_STAGGER_ITEMS);
    return { animationDelay: `${slot * FADE_UP_STAGGER_STEP_MS}ms` };
}

// Client-only, per-page-load registry of collections that have already played
// their entrance animation. Null on the server, so SSR always renders the
// animation and a fresh client load starts empty -> server and client agree
// (no hydration mismatch, no flash). Resets on reload by design (in-memory).
const animatedThisSession: Set<string> | null =
    typeof window !== "undefined" ? new Set<string>() : null;

function hasAnimated(key: string): boolean {
    return animatedThisSession?.has(key) ?? false;
}
function markAnimated(key: string): void {
    animatedThisSession?.add(key);
}

/** True the first time `key` is seen this session (play the entrance cascade),
 *  false afterwards. Re-evaluates when `key` changes without a remount (e.g.
 *  switching the selected review) via React's derive-state-during-render
 *  pattern; for a stable key it behaves as a plain once-per-mount gate. The key
 *  is marked seen after commit so the cascade plays exactly once. */
export function useEntranceOnce(key: string): boolean {
    const [state, setState] = useState(() => ({ key, animate: !hasAnimated(key) }));
    if (state.key !== key) setState({ key, animate: !hasAnimated(key) });
    useEffect(() => {
        if (state.animate) markAnimated(state.key);
    }, [state]);
    return state.animate;
}
