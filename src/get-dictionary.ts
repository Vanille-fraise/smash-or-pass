import 'server-only';
import type { Locale } from './i18n-config';

// We enumerate all dictionaries here for better tree-shaking
const dictionaries = {
    en: () => import('./dictionaries/en.json').then((module) => module.default),
    sp: () => import('./dictionaries/sp.json').then((module) => module.default),
    fr: () => import('./dictionaries/fr.json').then((module) => module.default),
    pt: () => import('./dictionaries/pt.json').then((module) => module.default),
};

export type Dictionary = typeof import('./dictionaries/en.json');

export const getDictionary = async (locale: Locale): Promise<Dictionary> => {
    if (!dictionaries[locale]) {
        console.error(`Dictionary not found for locale: "${locale}". Defaulting to "en".`);
        return dictionaries.en() as Promise<Dictionary>;
    }
    return dictionaries[locale]() as Promise<Dictionary>;
};
