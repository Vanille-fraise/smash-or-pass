// Single source of truth for the playing-card visual language shared by the DOM
// <Card> component and the server-rendered recap poster tile. Both surfaces read
// these tokens so the in-app card and the shared recap image can never drift
// apart. Per AGENTS.md there are NO gradients here - flat brand colors only.

// Card geometry. The DOM card uses `aspect-[3/4] rounded-xl`; rounded-xl is 12px.
export const CARD_ASPECT_RATIO = 3 / 4; // width / height
export const CARD_RADIUS_PX = 12;

// Verdict colors mirror the Tailwind green-500 / red-500 used across the app
// (DeckRecap, smashed grid, and the recap poster's BRAND.smash / BRAND.pass).
export const VERDICT_SMASH_COLOR = "#22c55e"; // green-500
export const VERDICT_PASS_COLOR = "#ef4444"; // red-500

// The centered SMASH/PASS stamp rotation, matching Tailwind's `-rotate-12`.
export const VERDICT_STAMP_ROTATE_DEG = -12;
