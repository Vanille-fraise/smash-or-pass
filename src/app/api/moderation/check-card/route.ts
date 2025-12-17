import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth, unauthorizedResponse } from '@/lib/auth';
import { getCardById, updateCardVerified } from '@/db/repositories/lists';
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

        // Update card verified status
        const newStatus = result.appropriate ? 'verified' : 'inappropriate';
        await updateCardVerified(cardId, newStatus);

        return NextResponse.json({
            cardId,
            status: newStatus,
            appropriate: result.appropriate,
            reason: result.reason,
        });
    } catch (error) {
        console.error('Moderation check-card error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
