import type { CSSProperties } from "react";

// Shared cascade timing for the `.animate-fade-up` entrance animation (defined in
// globals.css). Keeping the step/cap here means every list and grid staggers
// identically without repeating magic numbers at each call site.
export const FADE_UP_STAGGER_STEP_MS = 40;   // delay between consecutive slots
export const FADE_UP_MAX_STAGGER_ITEMS = 15; // cap so long lists/grids finish promptly

/** Inline animation-delay for an `.animate-fade-up` element at `index`. The delay
 *  saturates past the cap (max 600ms) so big grids don't trail off item-by-item. */
export function fadeUpStaggerStyle(index: number): CSSProperties {
    const slot = Math.min(Math.max(index, 0), FADE_UP_MAX_STAGGER_ITEMS);
    return { animationDelay: `${slot * FADE_UP_STAGGER_STEP_MS}ms` };
}
