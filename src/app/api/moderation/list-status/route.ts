import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth, unauthorizedResponse } from '@/lib/auth';
import { getListById, updateListVerified } from '@/db/repositories/lists';
import { hasPendingCardImages } from '@/lib/deckPublishing';
import { recoverCardImages } from '@/lib/cardImagePipeline';

export const dynamic = 'force-dynamic';

/**
 * Lightweight status poll for a list the caller owns. Returns the list's
 * moderation `status`, which can be the transient `being_enhanced`. The creation
 * wizard and the edit-page header poll this to show "Deck is being enhanced" and
 * clear it once the pipeline finishes. Recovers saved Modal jobs after a caller
 * timeout and expires abandoned claims before promoting the deck to `verified`.
 */
export async function GET(request: NextRequest) {
    try {
        const authResult = await verifyAuth(request);
        if (!authResult.authenticated) {
            return unauthorizedResponse(authResult.error);
        }

        const listId = request.nextUrl.searchParams.get('listId');
        if (!listId) {
            return NextResponse.json({ error: 'listId is required' }, { status: 400 });
        }

        let list = await getListById(listId);
        if (!list) {
            return NextResponse.json({ error: 'List not found' }, { status: 404 });
        }
        if (list.creatorId !== authResult.userId) {
            return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
        }

        if (list.verified === 'being_enhanced') {
            await recoverCardImages(list.cards);
            list = await getListById(listId);
            if (!list) return NextResponse.json({ error: 'List not found' }, { status: 404 });
        }
        let status = list.verified;
        if (status === 'being_enhanced' && !hasPendingCardImages(list)) {
            if (await updateListVerified(listId, 'verified', 'being_enhanced')) status = 'verified';
        }
        return NextResponse.json({ status });
    } catch (error) {
        console.error('Moderation list-status error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
