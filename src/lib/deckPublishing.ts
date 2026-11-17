import { db } from '@/db';
import { moderationLog } from '@/db/schema';
import { getListById, updateCardVerified, removeRejectedCard, updateListVerified } from '@/db/repositories/lists';
import { incrementInappropriateAttempts } from '@/db/repositories/users';
import { processCards } from './cardImagePipeline';
import { imageJobExpired } from './cardImageModal';
import { mapLimit } from './concurrency';
import { checkCardContent } from './glm';
import type { DbList } from '@/db/repositories/lists';

const PUBLIC_IMAGE_CHECK_CONCURRENCY = 16;
const TERMINAL_CARD_IMAGE_STATUSES = new Set(['ready', 'failed']);

function eligibleImages(list: DbList) {
    return list.cards.filter(card => card.imageURL && (list.privacy !== 'public' || card.verified === 'verified'));
}

function currentImageStatus(card: DbList['cards'][number]) {
    return card.cardImage?.originalUrl === card.imageURL ? card.cardImage.status : undefined;
}

function imageStillPending(card: DbList['cards'][number]) {
    return !TERMINAL_CARD_IMAGE_STATUSES.has(currentImageStatus(card) ?? '');
}

export function hasPendingCardImages(list: DbList): boolean {
    return eligibleImages(list).some(card => imageStillPending(card) &&
        !imageJobExpired(card.cardImage?.updatedAt ?? list.updatedAt, card.cardImage?.pipelineCallId ?? null));
}

export function cardsToEnhance(list: DbList) {
    return eligibleImages(list)
        .filter(card => currentImageStatus(card) !== 'ready')
        .map(({ id, imageURL }) => ({ id, imageURL }));
}

export async function checkPublicDeckImages(list: DbList) {
    const uncheckedCards = list.cards.filter(card => card.verified !== 'verified');
    // Reuse a card's safety outcome when the custom thumbnail uses its image.
    const checks = new Map<string, ReturnType<typeof checkCardContent>>();
    function check(imageURL: string) {
        let result = checks.get(imageURL);
        if (!result) {
            result = checkCardContent(imageURL);
            checks.set(imageURL, result);
        }
        return result;
    }
    const [thumbnailResult, cardResults] = await Promise.all([
        list.thumbnail && list.thumbnail !== list.verifiedThumbnail ? check(list.thumbnail) : null,
        mapLimit(uncheckedCards, PUBLIC_IMAGE_CHECK_CONCURRENCY, async card => {
            const result = await check(card.imageURL);
            if (result.error) return { error: true, removed: false };
            if (result.appropriate) {
                const saved = await updateCardVerified(card.id, card.imageURL);
                return { error: !saved, removed: false };
            }

            const removed = await removeRejectedCard(card, {
                cardId: card.id,
                cardName: card.name,
                cardDescription: card.description,
                imageURL: card.imageURL,
                listId: list.id,
                listName: list.name,
                creatorId: card.creatorId,
                creatorUsername: list.creator?.username ?? 'unknown',
                reason: result.reason ?? null,
                moderationType: 'card_content',
            });
            if (!removed) return { error: true, removed: false };
            await incrementInappropriateAttempts(card.creatorId);
            return { error: false, removed: true };
        }),
    ]);

    return {
        hasErrors: Boolean(thumbnailResult?.error) || cardResults.some(result => result.error),
        cardsRemoved: cardResults.some(result => result.removed),
        thumbnailRejected: thumbnailResult?.appropriate === false,
        thumbnailReason: thumbnailResult?.reason,
    };
}

export async function logRejectedThumbnail(list: DbList, reason?: string) {
    await db.insert(moderationLog).values({
        imageURL: list.thumbnail,
        listId: list.id,
        listName: list.name,
        creatorId: list.creatorId,
        creatorUsername: list.creator?.username ?? 'unknown',
        reason: reason ?? null,
        moderationType: 'list_thumbnail',
    });
    await incrementInappropriateAttempts(list.creatorId);
}

export async function enhanceDeck(listId: string, inputs: ReturnType<typeof cardsToEnhance>) {
    try {
        await processCards(inputs);
    } catch (error) {
        console.error('[deck-publishing] Card image pipeline failed:', error);
    } finally {
        const list = await getListById(listId);
        const processed = new Map(inputs.map(card => [card.id, card.imageURL]));
        const pendingAnotherRun = list && eligibleImages(list).some(card =>
            imageStillPending(card) && processed.get(card.id) !== card.imageURL
        );
        if (list?.verified === 'being_enhanced' && !pendingAnotherRun) {
            await updateListVerified(listId, 'verified', 'being_enhanced');
        }
    }
}
