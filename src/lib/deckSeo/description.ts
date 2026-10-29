import { i18n, type Locale } from '../../i18n-config';
import { DECK_SEO_LIMITS } from './config';
import type { DeckSeoDescriptions } from './types';

export function parseSeoDescriptions(value: unknown): DeckSeoDescriptions {
    if (!value || typeof value !== 'object') throw new Error('Invalid SEO descriptions.');
    const result = {} as DeckSeoDescriptions;
    for (const locale of i18n.locales) {
        const raw = (value as Record<string, unknown>)[locale];
        const text = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
        if (!text || text.length > DECK_SEO_LIMITS.maxDescriptionLength || /[<>]/.test(text))
            throw new Error(`Invalid ${locale} SEO description.`);
        result[locale] = text;
    }
    return result;
}

export function selectSeoDescription(
    list: { seoDescriptions?: DeckSeoDescriptions }, language: string, fallback: string,
): string {
    const locale = i18n.locales.includes(language as Locale) ? language as Locale : i18n.defaultLocale;
    return list.seoDescriptions?.[locale] || fallback;
}
