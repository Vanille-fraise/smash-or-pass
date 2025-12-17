import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth, unauthorizedResponse } from '@/lib/auth';
import { getListById, getCardsForModeration, getAllCardsForList, updateCardVerified, updateListVerified } from '@/db/repositories/lists';
import { checkCardContent } from '@/lib/gemini';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
    try {
        const authResult = await verifyAuth(request);
        if (!authResult.authenticated) {
            return unauthorizedResponse(authResult.error);
        }

        const { listId } = await request.json();
        if (!listId) {
            return NextResponse.json({ error: 'listId is required' }, { status: 400 });
        }

        const list = await getListById(listId);
        if (!list) {
            return NextResponse.json({ error: 'List not found' }, { status: 404 });
        }

        // Verify ownership
        if (list.creatorId !== authResult.userId) {
            return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
        }

        // Get only cards that need moderation (not_checked status)
        const cardsToCheck = await getCardsForModeration(listId);
        // Also get all cards to determine if list has any cards at all
        const allCards = await getAllCardsForList(listId);

        if (allCards.length === 0) {
            await updateListVerified(listId, 'verified');
            return NextResponse.json({ status: 'verified', results: [] });
        }

        // If no cards need checking, determine status from existing card statuses
        if (cardsToCheck.length === 0) {
            const hasExistingInappropriate = allCards.some(c => c.verified === 'inappropriate');
            const listStatus = hasExistingInappropriate ? 'inappropriate' : 'verified';
            await updateListVerified(listId, listStatus);
            return NextResponse.json({ status: listStatus, results: [], alreadyVerified: true });
        }

        // Set list to under_verification state at start (persists across page reloads)
        await updateListVerified(listId, 'under_verification');

        // Check only unchecked cards in parallel
        const moderationPromises = cardsToCheck.map(async (card) => {
            const result = await checkCardContent(card.imageURL, card.name, card.description || undefined);

            // Only update card status if we got a real moderation result (no API error)
            if (!result.error) {
                const newStatus = result.appropriate ? 'verified' : 'inappropriate';
                await updateCardVerified(card.id, newStatus);
                return {
                    cardId: card.id,
                    status: newStatus,
                    appropriate: result.appropriate,
                    reason: result.reason,
                    error: false,
                };
            } else {
                // API error - don't update card status, keep as not_checked
                return {
                    cardId: card.id,
                    status: 'not_checked' as const,
                    appropriate: true,
                    reason: result.reason,
                    error: true,
                };
            }
        });

        const results = await Promise.all(moderationPromises);

        // Check for API errors and actual moderation failures (including existing inappropriate cards)
        const hasErrors = results.some(r => r.error);
        const hasNewInappropriate = results.some(r => !r.error && !r.appropriate);
        const hasExistingInappropriate = allCards.some(c => c.verified === 'inappropriate');
        const hasInappropriate = hasNewInappropriate || hasExistingInappropriate;

        // Determine final list status
        let listStatus: 'verified' | 'inappropriate' | 'not_checked';
        if (hasErrors) {
            // Some cards couldn't be checked - set to not_checked so user can retry
            listStatus = 'not_checked';
        } else if (hasInappropriate) {
            listStatus = 'inappropriate';
        } else {
            listStatus = 'verified';
        }

        await updateListVerified(listId, listStatus);

        return NextResponse.json({
            listId,
            status: listStatus,
            results,
            hasErrors,
        });
    } catch (error) {
        console.error('Moderation check-list error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

// GET endpoint to check moderation status
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const listId = searchParams.get('listId');

        if (!listId) {
            return NextResponse.json({ error: 'listId is required' }, { status: 400 });
        }

        const list = await getListById(listId);
        if (!list) {
            return NextResponse.json({ error: 'List not found' }, { status: 404 });
        }

        const cards = await getAllCardsForList(listId);
        const cardStatuses = cards.map(c => ({
            cardId: c.id,
            status: c.verified,
        }));

        return NextResponse.json({
            listId,
            listStatus: list.verified,
            cards: cardStatuses,
        });
    } catch (error) {
        console.error('Moderation status error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
