import { DEFAULT_BACKGROUND_COLORS } from "./constants";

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
    | { kind: "extract"; url: string };

// What to show right now: an explicit palette, a thumbnail already sampled, or
// the URL still to sample. Sampling is left to the caller so this module stays
// free of async and DOM dependencies.
export function resolveAmbientPalette(key: string): AmbientResolution {
    if (key.startsWith(COLORS_KEY_PREFIX)) {
        return { kind: "palette", colors: key.slice(COLORS_KEY_PREFIX.length).split(",") };
    }
    if (key.startsWith(THUMBNAIL_KEY_PREFIX)) {
        const url = key.slice(THUMBNAIL_KEY_PREFIX.length);
        const cached = readCachedPalette(url);
        return cached ? { kind: "palette", colors: cached } : { kind: "extract", url };
    }
    return { kind: "palette", colors: DEFAULT_BACKGROUND_COLORS };
}
