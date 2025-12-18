import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth, unauthorizedResponse } from '@/lib/auth';
import { getCardById, updateCardVerified, deleteCard } from '@/db/repositories/lists';
import { incrementInappropriateAttempts } from '@/db/repositories/users';
import { checkCardContent } from '@/lib/gemini';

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

        // Check content using Gemini
        const result = await checkCardContent(card.imageURL, card.name, card.description || undefined);

        if (result.appropriate) {
            // Card passes moderation - mark as verified
            await updateCardVerified(cardId, 'verified');
            return NextResponse.json({
                cardId,
                status: 'verified',
                appropriate: true,
            });
        } else {
            // Card fails moderation - shadow delete and increment counter
            await deleteCard(cardId);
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

