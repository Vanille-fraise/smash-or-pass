import type { PublicSmashList, PublicSmashListPreview, SmashCard } from '../../src/lib/smashLists';
import type { DeckPayload } from '../../src/lib/deckData';

export const TEST_DECK_ID = 'test-deck';
export const TEST_CARD: SmashCard = {
    id: 'first-card', name: 'First verified card', imageURL: '/icon.svg',
    listId: TEST_DECK_ID, creatorId: 'creator', createdAt: '2026-01-01T00:00:00Z',
};

export function deckList(overrides: Partial<PublicSmashList> = {}): PublicSmashList {
    return {
        id: TEST_DECK_ID, name: 'Test deck', cards: [TEST_CARD.id], privacy: 'public', verified: 'verified',
        creatorId: 'creator', creator: { uid: 'creator', username: 'Test creator' },
        version: 1, createdAt: TEST_CARD.createdAt, updatedAt: TEST_CARD.createdAt, ...overrides,
    };
}

export function deckPayload(overrides: Partial<DeckPayload> = {}): DeckPayload {
    return { id: TEST_DECK_ID, items: [TEST_CARD], totalCards: 1, alreadySeen: 0, ...overrides };
}

export function listPreview(index = 0): PublicSmashListPreview {
    return {
        id: `deck-${index}`, name: `Public deck ${index}`, creatorId: 'creator',
        creator: { uid: 'creator', username: 'Test creator' }, itemCount: 1, playCount: 0, isNew: false,
        thumbnail: '/icon.svg',
    };
}
