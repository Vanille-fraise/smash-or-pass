export const i18n = {
    defaultLocale: 'en',
    // 'es', not 'sp': hreflang requires a valid ISO 639-1 code and 'sp' is not
    // one, so Google would have discarded the Spanish annotation entirely.
    locales: ['en', 'es', 'fr', 'pt'],
} as const;

export type Locale = (typeof i18n)['locales'][number];

export function isLocale(value: string): value is Locale {
    return (i18n.locales as readonly string[]).includes(value);
}

// Locale codes that were once valid here but are no longer configured. A client
// bundle cached across a deploy can still post one, and persisting it would
// leave the row failing isLocale() forever after.
const LEGACY_LOCALES: Record<string, Locale> = {
    sp: 'es',
};

/** Coerce an externally supplied language tag to a supported locale, or null. */
export function normalizeLocale(value: unknown): Locale | null {
    if (typeof value !== 'string') return null;
    const candidate = LEGACY_LOCALES[value] ?? value;
    return isLocale(candidate) ? candidate : null;
}

export function getLocaleFromPath(pathname: string): Locale {
    const segment = pathname.split('/')[1];
    return isLocale(segment) ? segment : i18n.defaultLocale;
}

export function withLocale(pathname: string, locale: string): string {
    const segments = pathname.split('/');
    segments[1] = locale;
    return segments.join('/');
}
