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

const FALLBACK_CARD_NAME_LIMIT = 3;
const FALLBACK_WITH_NAMES: Record<Locale, (title: string, names: string) => string> = {
    en: (title, names) => `Play Smash or Pass with “${title}”, featuring ${names}.`,
    fr: (title, names) => `Jouez à Smash or Pass avec « ${title} », dont ${names}.`,
    es: (title, names) => `Juega a Smash or Pass con «${title}», que incluye ${names}.`,
    pt: (title, names) => `Jogue Smash or Pass com “${title}”, que inclui ${names}.`,
};

function descriptionLocale(language: string): Locale {
    return i18n.locales.includes(language as Locale) ? language as Locale : i18n.defaultLocale;
}

export function buildDeckDescriptionFallback(
    title: string,
    language: string,
    cards?: ReadonlyArray<{ name: string }>,
): string | undefined {
    if (!cards?.length) return;
    const locale = descriptionLocale(language);
    const format = new Intl.ListFormat(locale, { type: 'conjunction' });
    const names = [...new Set(cards.map(card => card.name.trim().replace(/\s+/g, ' ')))]
        .filter(Boolean);
    const examples: string[] = [];
    for (const name of names) {
        const candidate = FALLBACK_WITH_NAMES[locale](title, format.format([...examples, name]));
        if (candidate.length > DECK_SEO_LIMITS.maxDescriptionLength) continue;
        examples.push(name);
        if (examples.length === FALLBACK_CARD_NAME_LIMIT) break;
    }
    if (examples.length > 0) return FALLBACK_WITH_NAMES[locale](title, format.format(examples));
}

export function selectSeoDescription(
    list: { seoDescriptions?: DeckSeoDescriptions }, language: string, fallback: string,
): string {
    const locale = descriptionLocale(language);
    return list.seoDescriptions?.[locale] || fallback;
}
