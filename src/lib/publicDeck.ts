import { cache } from 'react';
import { getList, getListWithVerifiedCards } from './smashLists';
import { isPublicVerifiedList } from './seo';
import type { DeckPayload } from './deckData';

// Request-scoped only: privacy/moderation changes must not leave a shared card cache.
export const loadDeckPage = cache(async (id: string) => {
    const list = await getList(id);
    if (!list || !isPublicVerifiedList(list)) return { list, initialDeck: undefined };

    const playable = await getListWithVerifiedCards(id);
    if (!playable) return { list: null, initialDeck: undefined };
    // Check again against the row returned with the cards, in case visibility or
    // moderation changed between the metadata and verified-card queries.
    if (!isPublicVerifiedList(playable.list)) return { list: playable.list, initialDeck: undefined };

    const initialDeck: DeckPayload = {
        id: playable.list.id,
        items: playable.items.map(({ id: cardId, name, description, imageURL, foregroundUrl, depthUrl, kind, colorStats, depthMin, depthRange, edgeJump }) => ({
            id: cardId, name, description, imageURL, foregroundUrl, depthUrl, kind, colorStats, depthMin, depthRange, edgeJump,
        })),
        colors: playable.list.colors,
        version: playable.list.version,
        thumbnail: playable.list.thumbnail,
        verifiedThumbnail: playable.list.verifiedThumbnail,
        autoThumbnail: playable.list.autoThumbnail,
        totalCards: playable.items.length,
        alreadySeen: 0,
    };
    return { list: playable.list, initialDeck };
});
