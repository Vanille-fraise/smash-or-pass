// Source of truth for the modal panel doodle tile (public/modal-doodle.svg is
// generated from this module). The tile is axis-aligned in card space; the CSS
// layer that paints it (.modal-doodle::before in src/app/globals.css) applies
// the -45deg tilt to the whole sheet.
//
// Geometry: COLS columns (u pitch = card + gap) over ROWS rows (v pitch), the
// gap being 10% of the card height on both axes so the within-column and the
// between-column clear gaps match. Each column's phase advances `stagger`
// fractions of the v pitch over the previous column, a staircase down the
// sheet; sliding a whole column along its own axis leaves both gaps untouched,
// which per-card jitter would break. `stagger` is quantized to 1/COLS of the
// pitch so the staircase closes exactly where the tile repeats, and ROWS is
// two so the strong/faint checkerboard survives down a column. Columns that
// cross the tile bottom are drawn again one tile height up, ending one gap
// clear of the row above. Card proportions follow src/lib/card/tokens.ts: 3/4 aspect, radius
// 1/32 of the width.
//
// Faces: one rank per column, A to 10, suits cycling so every rank appears
// twice under two different suits and all four suits are present. Each faced
// card carries its rank over its suit pip in the top-left corner and again
// rotated 180deg in the bottom-right, like a real playing card; `faceRatio`
// spreads the faced slots evenly over the tile (0.2 faces one card in five),
// the remaining slots stay plain outlines. `visibility` scales every card
// alpha, with 0.5 painting the strong/faint pair verbatim and 1 fully opaque.

export type DoodleTuning = {
    // How much each column's phase advances over the previous column, as a
    // fraction of the v pitch; quantized to 1/COLS steps (0..1).
    stagger: number;
    // Card size multiplier; gaps and indices scale with it, stroke weight does not.
    scale: number;
    // How visible the sheet is: 0.5 paints the strong/faint alphas verbatim,
    // 0 hides the sheet, 1 draws every stroke fully opaque.
    visibility: number;
    // Share of card slots drawn as real playing-card faces; the rest stay
    // plain outlines (0.2 faces one card in five).
    faceRatio: number;
    // Clear gap between two cards of the same column, in px at scale 1.
    gapInColumn: number;
    // Clear gap between two neighbouring columns, in px at scale 1.
    gapBetweenColumns: number;
};

const CARD_W = 48;
const CARD_H = 64;
const GAP_RATIO = 0.1;
const COLS = 10;
const ROWS = 2;
const STROKE = "#27272a"; // zinc-800, one quiet step above the panel's zinc-900
const STROKE_W = 1.5;
const CARD_RADIUS = 1.5; // 1/32 of CARD_W
const STRONG = 0.8;
const FAINT = 0.5;

export const DEFAULT_DOODLE_TUNING: DoodleTuning = {
    stagger: 0.5,
    scale: 1.3,
    visibility: 0.3,
    faceRatio: 0.35,
    gapInColumn: CARD_H * GAP_RATIO,
    gapBetweenColumns: CARD_H * GAP_RATIO,
};

const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
const SUITS = ["spade", "heart", "diamond", "club"] as const;
type Suit = (typeof SUITS)[number];

// Suit pips drawn in an 8x8 box, filled.
const SUIT_PATHS: Record<Suit, string> = {
    spade:
        "M4 0C3 1.4 0 3.5 0 5.2 0 6.4 0.9 7.2 2 7.2 2.8 7.2 3.5 6.8 3.8 6.2 3.7 7 3.3 7.6 2.7 8L5.3 8C4.7 7.6 4.3 7 4.2 6.2 4.5 6.8 5.2 7.2 6 7.2 7.1 7.2 8 6.4 8 5.2 8 3.5 5 1.4 4 0Z",
    heart:
        "M4 8C4 8 0 5.3 0 2.8 0 1.2 1.2 0.1 2.5 0.1 3.2 0.1 3.8 0.5 4 1.1 4.2 0.5 4.8 0.1 5.5 0.1 6.8 0.1 8 1.2 8 2.8 8 5.3 4 8 4 8Z",
    diamond: "M4 0L8 4L4 8L0 4Z",
    club:
        "M6 2A2 2 0 1 1 2 2A2 2 0 1 1 6 2ZM4 5.1A2 2 0 1 1 0 5.1A2 2 0 1 1 4 5.1ZM8 5.1A2 2 0 1 1 4 5.1A2 2 0 1 1 8 5.1ZM4 4.2C4 5.8 3.5 7.1 2.7 8L5.3 8C4.5 7.1 4 5.8 4 4.2Z",
};

const fmt = (n: number) => String(Math.round(n * 100) / 100);

// Rank over pip, in card-local coordinates (48x64 box).
function cornerIndex(rank: string, suit: Suit): string {
    return (
        `<text x="7.5" y="11" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" font-weight="600" text-anchor="middle" fill="${STROKE}" stroke="none">${rank}</text>` +
        `<path transform="translate(4 14) scale(0.875)" d="${SUIT_PATHS[suit]}" fill="${STROKE}" stroke="none"/>`
    );
}

function card(x: number, y: number, rank: string, suit: Suit, opacity: number, scale: number, faced: boolean): string {
    const index = cornerIndex(rank, suit);
    return (
        `<g transform="translate(${fmt(x)} ${fmt(y)}) scale(${fmt(scale)})" opacity="${fmt(opacity)}">` +
        `<rect width="${CARD_W}" height="${CARD_H}" rx="${CARD_RADIUS}" stroke-width="${fmt(STROKE_W / scale)}"/>` +
        (faced ? index + `<g transform="rotate(180 24 32)">${index}</g>` : "") +
        `</g>`
    );
}

export function buildDoodleTile({
    stagger,
    scale,
    visibility,
    faceRatio,
    gapInColumn,
    gapBetweenColumns,
}: DoodleTuning): { svg: string; width: number; height: number } {
    const gapU = gapBetweenColumns * scale;
    const gapV = gapInColumn * scale;
    const cardW = CARD_W * scale;
    const cardH = CARD_H * scale;
    const u = cardW + gapU;
    const v = cardH + gapV;
    const width = COLS * u;
    const height = ROWS * v;
    const alpha = 2 * visibility;

    const cards: string[] = [];
    for (let i = 0; i < COLS; i++) {
        const x = gapU / 2 + u * i;
        const shift = ((i * stagger) % 1) * v;
        const rank = RANKS[i];
        for (let j = 0; j < ROWS; j++) {
            const y = gapV / 2 + shift + v * j;
            const slot = i * ROWS + j;
            const base = (i + j) % 2 === 0 ? STRONG : FAINT;
            const opacity = Math.min(1, base * alpha);
            const suit = SUITS[(i + 2 * j) % SUITS.length];
            const faced = Math.floor((slot + 1) * faceRatio) > Math.floor(slot * faceRatio);
            cards.push(card(x, y, rank, suit, opacity, scale, faced));
            if (y + cardH > height) cards.push(card(x, y - height, rank, suit, opacity, scale, faced));
        }
    }

    const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(width)}" height="${fmt(height)}" viewBox="0 0 ${fmt(width)} ${fmt(height)}">\n` +
        `  <!-- Generated by src/lib/modalDoodle.ts; see that module for the lattice geometry. -->\n` +
        `  <g fill="none" stroke="${STROKE}">\n` +
        cards.map(c => `    ${c}`).join("\n") +
        `\n  </g>\n</svg>\n`;
    return { svg, width, height };
}

// background-image value painting the tile straight from the generator, for
// the live tuning preview (see /[lang]/preview/doodle).
export function doodleTileCssImage(tuning: DoodleTuning): string {
    const { svg } = buildDoodleTile(tuning);
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function doodleTileCssSize(tuning: DoodleTuning): string {
    const { width, height } = buildDoodleTile(tuning);
    return `${fmt(width)}px ${fmt(height)}px`;
}
