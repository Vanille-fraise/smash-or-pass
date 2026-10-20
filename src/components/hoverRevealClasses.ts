// Phones have no hover, so an affordance hidden behind `opacity-0
// group-hover:opacity-100` never appears there. Append this to such a control to
// keep it revealed below the phone breakpoint (PHONE_SWIPE_MAX_WIDTH_PX, which
// is Tailwind's md). Controls that must stay hover-only on phones — the card
// grid's delete crosses — simply do not use it.
export const PHONE_REVEAL_CLASS_NAME = "max-md:opacity-100";
