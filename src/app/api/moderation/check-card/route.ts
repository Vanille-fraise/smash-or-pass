import { NextRequest, NextResponse, after } from 'next/server';
import { verifyAuth, unauthorizedResponse } from '@/lib/auth';
import { getCardById, updateCardVerified, deleteCard, getListById } from '@/db/repositories/lists';
import { incrementInappropriateAttempts, getUserById } from '@/db/repositories/users';
import { checkCardContent } from '@/lib/glm';
import { db } from '@/db';
import { moderationLog } from '@/db/schema';
import { prepareDeckSeo } from '@/lib/deckSeo/service';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
    try {
        const authResult = await verifyAuth(request);
        if (!authResult.authenticated) {
            return unauthorizedResponse(authResult.error);
        }

        const { cardId } = await request.json();
        if (!cardId) {
            return NextResponse.json({ error: 'cardId is required' }, { status: 400 });
        }

        const card = await getCardById(cardId);
        if (!card) {
            return NextResponse.json({ error: 'Card not found' }, { status: 404 });
        }
        if (card.creatorId !== authResult.userId) {
            return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
        }

        // Check content using GLM (image-only)
        const result = await checkCardContent(card.imageURL);
        if (result.error) {
            return NextResponse.json({ cardId, status: 'not_checked', hasErrors: true }, { status: 503 });
        }

        if (result.appropriate) {
            // Card passes moderation - mark as verified
            const saved = await updateCardVerified(cardId, 'verified', { imageURL: card.imageURL, description: result.imageDescription });
            if (!saved) return NextResponse.json({ error: 'Card changed during moderation; retry.' }, { status: 409 });
            after(() => prepareDeckSeo(card.listId));
            return NextResponse.json({
                cardId,
                status: 'verified',
                appropriate: true,
            });
        } else {
            // Log moderation event before deleting
            const [list, creator] = await Promise.all([
                getListById(card.listId),
                getUserById(card.creatorId),
            ]);
            await db.insert(moderationLog).values({
                cardId: card.id,
                cardName: card.name,
                cardDescription: card.description,
                imageURL: card.imageURL,
                listId: card.listId,
                listName: list?.name ?? null,
                creatorId: card.creatorId,
                creatorUsername: creator?.username ?? 'unknown',
                reason: result.reason ?? null,
                moderationType: 'card_content',
            });

            if (!await deleteCard(cardId, card.imageURL))
                return NextResponse.json({ error: 'Card changed during moderation; retry.' }, { status: 409 });

            // Card fails moderation - delete and increment counter
            await incrementInappropriateAttempts(card.creatorId);

            return NextResponse.json({
                cardId,
                status: 'deleted',
                appropriate: false,
                cardsRemoved: true,
            });
        }
    } catch (error) {
        console.error('Moderation check-card error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

