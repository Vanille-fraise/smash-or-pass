import type { SmashCard } from './smashLists';
import type { CardItem } from '../types';
import { getThumbnail, type ThumbnailSource } from '../utils/listUtils';

export const DEFAULT_LIST_VERSION = 1;

export type DeckPayload = ThumbnailSource & {
    id: string;
    items: Pick<SmashCard, 'id' | 'name' | 'description' | 'imageURL' | 'foregroundUrl' | 'depthUrl' | 'kind' | 'colorStats' | 'depthMin' | 'depthRange' | 'edgeJump'>[];
    colors?: string[];
    version?: number;
    totalCards?: number;
    alreadySeen?: number;
};

export function normalizeDeckData(data?: DeckPayload) {
    const cards: CardItem[] = (data?.items ?? []).map(item => ({
        id: item.id,
        name: item.name,
        description: item.description,
        imageSrc: item.foregroundUrl || item.imageURL || undefined,
        depthSrc: item.depthUrl || undefined,
        kind: item.kind === 'scene' ? 'scene' : item.kind === 'cutout' || item.kind === 'transparent' ? 'cutout' : undefined,
        colorStats: item.colorStats,
        depthMin: item.depthMin,
        depthRange: item.depthRange,
        edgeJump: item.edgeJump,
    }));
    const totalCards = data?.totalCards ?? cards.length;
    const seen = data?.alreadySeen ?? 0;
    const replay = totalCards > 0 && seen >= totalCards && cards.length === totalCards;

    return {
        cards,
        listId: data?.id ?? null,
        colors: data?.colors ?? [],
        thumbnail: getThumbnail(data, false),
        version: data?.version ?? DEFAULT_LIST_VERSION,
        totalCards,
        alreadySeen: replay ? 0 : seen,
    };
}
