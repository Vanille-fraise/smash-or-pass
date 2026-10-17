export const i18n = {
    defaultLocale: 'en',
    locales: ['en', 'sp', 'fr', 'pt'],
} as const;

export type Locale = (typeof i18n)['locales'][number];

export function isLocale(value: string): value is Locale {
    return (i18n.locales as readonly string[]).includes(value);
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
