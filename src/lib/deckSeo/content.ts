import { createHash } from 'node:crypto';
import { CAPTION_VERSION, DECK_SEO_VERSION } from './config';
import type { CaptionCard, SeoDeck } from './types';

const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function captionFingerprint(imageURL: string): string {
    return hash([CAPTION_VERSION, imageURL]);
}

export function deckSeoFingerprint(deck: SeoDeck, cards: CaptionCard[]): string {
    return hash([
        DECK_SEO_VERSION, CAPTION_VERSION, deck.verifiedName ?? deck.name, deck.description ?? '',
        [...cards].sort((a, b) => a.id.localeCompare(b.id)).map(card => [
            card.id, card.name, card.description ?? '', card.imageURL,
        ]),
    ]);
}

export function hasCurrentCaption(card: CaptionCard): boolean {
    return Boolean(card.imageDescription?.trim()) && card.captionFingerprint === captionFingerprint(card.imageURL);
}
