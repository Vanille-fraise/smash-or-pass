const DATA_URL_PREFIX = "data:";
const COLORS_KEY_PREFIX = "c:";
const THUMBNAIL_KEY_PREFIX = "t:";

const paletteByThumbnail = new Map<string, string[]>();

// A palette source reduced to a primitive, so the hook can key its effect on it
// without an inline array's identity retriggering on every render. Hex codes
// never contain a comma, so the color branch round-trips through split().
export function paletteCacheKey(colors?: string[] | null, thumbnail?: string | null): string {
    if (colors && colors.length > 0) return COLORS_KEY_PREFIX + colors.join(",");
    if (thumbnail) return THUMBNAIL_KEY_PREFIX + thumbnail;
    return "";
}

// Data URLs stay out of the cache: in list-creation the picked thumbnail is a
// local data URL that can be megabytes, and the Map lives for the whole tab.
export function readCachedPalette(url: string): string[] | null {
    if (url.startsWith(DATA_URL_PREFIX)) return null;
    return paletteByThumbnail.get(url) ?? null;
}

// An empty result is never remembered either: extractColors answers [] for any
// failure including a transient CORS/network error, and caching that would pin
// the list to the default palette for the rest of the session.
export function rememberPalette(url: string, colors: string[]): void {
    if (url.startsWith(DATA_URL_PREFIX) || colors.length === 0) return;
    paletteByThumbnail.set(url, colors);
}

export type AmbientResolution =
    | { kind: "palette"; colors: string[] }
    | { kind: "extract"; url: string }
    // No source to derive a palette from yet, e.g. a screen whose list is still
    // loading. Whatever is already on screen stands until one shows up.
    | { kind: "hold" };

// What to show right now: an explicit palette, a thumbnail already sampled, the
// URL still to sample, or nothing to say at all. Sampling is left to the caller
// so this module stays free of async and DOM dependencies.
export function resolveAmbientPalette(key: string): AmbientResolution {
    if (key.startsWith(COLORS_KEY_PREFIX)) {
        return { kind: "palette", colors: key.slice(COLORS_KEY_PREFIX.length).split(",") };
    }
    if (key.startsWith(THUMBNAIL_KEY_PREFIX)) {
        const url = key.slice(THUMBNAIL_KEY_PREFIX.length);
        const cached = readCachedPalette(url);
        return cached ? { kind: "palette", colors: cached } : { kind: "extract", url };
    }
    return { kind: "hold" };
}

type Rgb = [number, number, number];

function parseHex(color: string): Rgb | null {
    const hex = color.startsWith("#") ? color.slice(1) : color;
    const full = hex.length === 3 ? hex.replace(/./g, digit => digit + digit) : hex;
    if (!/^[0-9a-f]{6}$/i.test(full)) return null;
    const value = parseInt(full, 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

const toHexChannel = (channel: number): string =>
    Math.round(Math.min(Math.max(channel, 0), 255)).toString(16).padStart(2, "0");

// The mesh reads exactly three slots; a sampled palette can be shorter, so it is
// padded by repetition rather than by a color that would not belong to the list.
export function normalizePalette(colors: string[]): string[] {
    if (colors.length === 0) return [];
    if (colors.length === 1) return [colors[0], colors[0], colors[0]];
    if (colors.length === 2) return [colors[0], colors[1], colors[0]];
    return colors.slice(0, 3);
}

// Linear blend used to animate one palette into another. Both sides are
// normalized first so palettes of different lengths still line up slot by slot,
// and a color that is not hex falls back to the target instead of poisoning the
// whole gradient string.
export function mixPalette(from: string[], to: string[], t: number): string[] {
    const start = normalizePalette(from);
    const end = normalizePalette(to);
    if (start.length === 0) return end;
    if (end.length === 0) return start;

    return end.map((color, index) => {
        const a = parseHex(start[index] ?? start[0]);
        const b = parseHex(color);
        if (!a || !b) return color;
        return "#" + [
            a[0] + (b[0] - a[0]) * t,
            a[1] + (b[1] - a[1]) * t,
            a[2] + (b[2] - a[2]) * t,
        ].map(toHexChannel).join("");
    });
}
