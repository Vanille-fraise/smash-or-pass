// Shared motion easing curves. These are the single source of truth for the
// app's smoothing feel: the loading animation's card angles (LoadingCards) and
// the list-editor's panel scroll both import from here, so changing a curve
// here changes it everywhere for a uniform experience.

// Symmetric cubic ease: slow start, fast middle, slow stop. This is the global
// scroll-smoothing curve and the loader's `smoothInOut` roll feel.
export const easeInOutCubic = (t: number) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// Decelerating cubic ease: fast start, slowing to a stop. Used by the loader's
// release settle (`keep = 1 - easeOutCubic(t)`).
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
