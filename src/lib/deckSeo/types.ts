import type { Locale } from '../../i18n-config';

export type DeckSeoDescriptions = Record<Locale, string>;
export interface CaptionCard {
    id: string;
    name: string;
    description?: string | null;
    imageURL: string;
    imageDescription?: string | null;
    captionFingerprint?: string | null;
}
export interface SeoDeck {
    id: string;
    name: string;
    verifiedName?: string | null;
    description?: string | null;
}
