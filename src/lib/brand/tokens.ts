import { CARD_ASPECT_RATIO } from '../card/tokens';

export const BRAND_COLORS = { white: '#ffffff', black: '#000000' } as const;

export const BRAND_CARD = {
    width: 42,
    height: 42 / CARD_ASPECT_RATIO,
    radius: 6,
    stroke: 1.5,
    overlap: 6,
    letterSize: 29,
    flameWidth: 26,
    flameHeight: 29,
    flameStroke: 2.2,
} as const;

export const BRAND_FAN = [
    { letter: 'S', angle: -15, lift: 7 },
    { letter: 'M', angle: -7, lift: 1 },
    { letter: null, angle: 0, lift: -2 },
    { letter: 'S', angle: 7, lift: 1 },
    { letter: 'H', angle: 15, lift: 7 },
] as const;

// Lucide's flame, filled to match the approved card. ISC notice travels in each SVG.
export const FLAME_PATH = 'M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4';

export const BRAND_ASSETS = {
    fan: '/brand/smash-cards.svg',
    card: '/brand/flame-card.svg',
} as const;
