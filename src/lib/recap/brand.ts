// Single source of truth for the recap poster's brand language and geometry.
// The card geometry and verdict colors are shared with the DOM <Card> through
// lib/card/tokens so the exported image and the in-app card read as the same
// product and can never drift. Per AGENTS.md there are NO gradients here - flat
// brand colors only.

import {
  CARD_ASPECT_RATIO,
  CARD_RADIUS_PX,
  VERDICT_PASS_COLOR,
  VERDICT_SMASH_COLOR,
  VERDICT_STAMP_ROTATE_DEG,
} from "../card/tokens";
import { BRAND_COLORS } from '../brand/tokens';

export const RECAP_SIZE_PX = 1080;

export const BRAND = {
  bg: "#0a0a0a",
  surface: "#18181b", // zinc-900
  surfaceAlt: "#27272a", // zinc-800
  line: "#3f3f46", // zinc-700
  muted: "#71717a", // zinc-500
  subtle: "#a1a1aa", // zinc-400
  fg: "#ededed",
  white: BRAND_COLORS.white,
  black: BRAND_COLORS.black,
  smash: VERDICT_SMASH_COLOR, // green-500
  smashSoft: "#4ade80", // green-400
  smashDeep: "#14532d", // green-900
  pass: VERDICT_PASS_COLOR, // red-500
  passSoft: "#f87171", // red-400
  passDeep: "#7f1d1d", // red-900
} as const;

// satori matches glyphs by family name; every loaded weight is registered under
// this one family so `fontWeight` in the designs resolves correctly.
export const FONT_FAMILY = "Geist";

// Monochrome Noto Emoji face (vendored WOFF1 subset) so verdict marks render as
// real fully-black emoji glyphs instead of color font bitmaps.
export const RECAP_EMOJI_FONT_FAMILY = "Recap Emoji";
export const EMOJI_SMASH = "\u{1F4A5}"; // 💥
export const EMOJI_PASS = "\u{1F494}"; // 💔

// Card geometry echoes the app's `aspect-[3/4] rounded-xl`, shared verbatim with
// the DOM <Card> via lib/card/tokens.
export const CARD_ASPECT = CARD_ASPECT_RATIO; // width / height
export { CARD_RADIUS_PX };

// Poster safe-area padding.
export const POSTER_PADDING_PX = 56;
export const HEADER_HEIGHT_PX = 132;
export const HEADER_LOGO_SIZE_PX = 80;
export const HEADER_LOGO_PADDING_PX = 8;

// Design 1 full-bleed chrome: a slim identity row above an edge-to-edge mosaic.
// The row is sized so the small uppercase labels hover just above the cards.
export const D1_TOP_ROW_HEIGHT_PX = 64;
export const D1_AVATAR_SIZE_PX = 40;
export const D1_SIDE_PADDING_PX = 24;
export const D1_IDENTITY_GAP_PX = 12;
export const D1_IDENTITY_FONT_PX = 20;
export const D1_IDENTITY_BOTTOM_GAP_PX = 10;

// The centered brand watermark: the navbar lockup stacked (raw mark above the
// wordmark) and scaled up big, faded so it sits across the whole poster. The
// wordmark gets a dark outline so its shape reads over light artwork too.
export const WATERMARK_LOGO_SIZE_PX = 200;
export const WATERMARK_FONT_SIZE_PX = 84;
export const WATERMARK_GAP_PX = 32;
export const WATERMARK_OPACITY = 0.2;
export const WATERMARK_STROKE_WIDTH_PX = 4;

// Per-card verdict marks (designs 7 and 8): a corner tab or a bottom banner in
// the verdict color carrying the black emoji glyph. Ratios of the cell height.
export const CORNER_MARK_SIZE_RATIO = 0.16;
export const BANNER_MARK_HEIGHT_RATIO = 0.16;
export const MARK_GLYPH_RATIO = 0.7;

// The rotated SMASH/PASS stamp motif (border-4, font-black, tracking-widest,
// rotated) reused by the designs so the stamp matches the in-app look.
export const STAMP_ROTATE_DEG = VERDICT_STAMP_ROTATE_DEG;
export const STAMP_LETTER_SPACING_EM = 0.1; // tracking-widest
export const STAMP_FONT_WEIGHT = 900;

export const TALLY_LABEL_SMASH = "SMASHED";
export const TALLY_LABEL_PASS = "PASSED";
export const RECAP_SITE = "smashmaker.cards";
