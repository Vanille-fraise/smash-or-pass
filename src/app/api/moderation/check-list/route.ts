import { NextRequest, NextResponse, after } from 'next/server';
import { verifyAuth, unauthorizedResponse } from '@/lib/auth';
import { getListById, getCardsForModeration, getAllCardsForList, updateCardVerified, updateListVerified, deleteCard, updateListVerifiedMetadata, getFirstVerifiedCard } from '@/db/repositories/lists';
import { incrementInappropriateAttempts, getUserById } from '@/db/repositories/users';
import { checkCardContent, checkListMetadata } from '@/lib/glm';
import { processCards } from '@/lib/cardImagePipeline';
import { db } from '@/db';
import { moderationLog } from '@/db/schema';
import { prepareDeckSeo } from '@/lib/deckSeo/service';
import { runIndependentTasks } from '@/lib/deckSeo/background';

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

        // Set list to under_verification state at start
        await updateListVerified(listId, 'under_verification');

        let hasErrors = false;
        let cardsRemoved = false;
        let nameVerified = list.verifiedName === list.name;
        let thumbnailVerified = !list.thumbnail || list.verifiedThumbnail === list.thumbnail;

        // Step 1: Check list metadata if name or thumbnail changed
        const needsNameCheck = list.name !== list.verifiedName;
        const needsThumbnailCheck = list.thumbnail && list.thumbnail !== list.verifiedThumbnail;

        if (needsNameCheck || needsThumbnailCheck) {
            const metadataResult = await checkListMetadata(list.name, list.thumbnail || undefined);

            if (metadataResult.error) {
                hasErrors = true;
            } else if (metadataResult.appropriate) {
                // Metadata passes - update verified fields
                const updates: { verifiedName?: string; verifiedThumbnail?: string | null } = {};
                if (needsNameCheck) {
                    updates.verifiedName = list.name;
                    nameVerified = true;
                }
                if (needsThumbnailCheck) {
                    updates.verifiedThumbnail = list.thumbnail;
                    thumbnailVerified = true;
                }
                await updateListVerifiedMetadata(listId, updates);
            } else {
                // Metadata fails - log, keep unverified, increment counter
                const creator = await getUserById(list.creatorId);
                await db.insert(moderationLog).values({
                    cardId: null,
                    cardName: null,
                    cardDescription: null,
                    imageURL: needsThumbnailCheck ? list.thumbnail : null,
                    listId: list.id,
                    listName: list.name,
                    creatorId: list.creatorId,
                    creatorUsername: creator?.username ?? 'unknown',
                    reason: metadataResult.reason ?? null,
                    moderationType: needsThumbnailCheck ? 'list_thumbnail' : 'list_name',
                });
                await incrementInappropriateAttempts(list.creatorId);
            }
        }

        // Step 2: Check cards
        const cardsToCheck = await getCardsForModeration(listId);
        const allCards = await getAllCardsForList(listId);

        if (cardsToCheck.length > 0) {
            const moderationPromises = cardsToCheck.map(async (card) => {
                const result = await checkCardContent(card.imageURL);

                if (result.error) {
                    return { error: true, removed: false };
                }

                if (result.appropriate) {
                    const saved = await updateCardVerified(card.id, 'verified', { imageURL: card.imageURL, description: result.imageDescription });
                    return { error: !saved, removed: false };
                } else {
                    // Preserve the audit record before removing the rejected source.
                    const creator = await getUserById(card.creatorId);
                    await db.insert(moderationLog).values({
                        cardId: card.id,
                        cardName: card.name,
                        cardDescription: card.description,
                        imageURL: card.imageURL,
                        listId: card.listId,
                        listName: list.name,
                        creatorId: card.creatorId,
                        creatorUsername: creator?.username ?? 'unknown',
                        reason: result.reason ?? null,
                        moderationType: 'card_content',
                    });
                    if (!await deleteCard(card.id, card.imageURL)) return { error: true, removed: false };
                    await incrementInappropriateAttempts(card.creatorId);
                    return { error: false, removed: true };
                }
            });

            const results = await Promise.all(moderationPromises);
            hasErrors = hasErrors || results.some(r => r.error);
            cardsRemoved = results.some(r => r.removed);
        }

        // Step 3: Handle auto-thumbnail verification
        // If no custom thumbnail, verified thumbnail = first verified card's image (if any)
        if (!list.thumbnail) {
            const firstVerified = await getFirstVerifiedCard(listId);
            // No custom thumbnail = always considered verified (uses auto from verified cards)
            thumbnailVerified = true;
            if (firstVerified) {
                await updateListVerifiedMetadata(listId, { verifiedThumbnail: firstVerified.imageURL });
            } else {
                await updateListVerifiedMetadata(listId, { verifiedThumbnail: null });
            }
        }

        // Determine final status
        const metadataFullyVerified = nameVerified && thumbnailVerified;
        let listStatus: 'verified' | 'not_checked';

        if (hasErrors) {
            listStatus = 'not_checked';
        } else if (metadataFullyVerified && allCards.length === 0) {
            // Empty list with verified metadata
            listStatus = 'verified';
        } else if (metadataFullyVerified) {
            listStatus = 'verified';
        } else {
            listStatus = 'not_checked';
        }

        // A verified list with images still to process enters the transient
        // `being_enhanced` status; the background pipeline promotes it to
        // `verified` once every card settles. A verified list with nothing to
        // process (empty, or no card images) is `verified` outright.
        const freshCards = await getAllCardsForList(listId);
        const verifiedCards = freshCards
            .filter((card) => card.verified === 'verified' && card.imageURL)
            .map((card) => ({ id: card.id, imageURL: card.imageURL }));
        const finalStatus: 'verified' | 'not_checked' | 'being_enhanced' =
            listStatus === 'verified' && verifiedCards.length > 0 ? 'being_enhanced' : listStatus;

        await updateListVerified(listId, finalStatus);

        // Generate the parallax/color assets in the background (Modal L4 GPU).
        // This never blocks the response: cards are playable immediately with the
        // flat image and gain depth/parallax when the pipeline finishes. The list
        // is promoted to `verified` once processing settles - a failed image still
        // renders flat, so it must not hold the deck back (the `list-status` poll
        // self-heals the rare case where this hook never runs).
        if (listStatus === 'verified') {
            after(async () => {
                await runIndependentTasks(async () => {
                    if (finalStatus !== 'being_enhanced') return;
                    try {
                        await processCards(verifiedCards);
                    } catch (error) {
                        console.error('[check-list] card image pipeline failed:', error);
                    } finally {
                        await updateListVerified(listId, 'verified');
                    }
                }, () => prepareDeckSeo(listId));
            });
        }

        return NextResponse.json({
            listId,
            status: finalStatus,
            cardsRemoved,
            hasErrors,
            nameVerified,
            thumbnailVerified,
            metadataFullyVerified,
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

        // Check if metadata is verified
        const nameVerified = list.verifiedName === list.name;
        const thumbnailVerified = !list.thumbnail || list.verifiedThumbnail === list.thumbnail;

        return NextResponse.json({
            listId,
            listStatus: list.verified,
            nameVerified,
            thumbnailVerified,
            cards: cardStatuses,
        });
    } catch (error) {
        console.error('Moderation status error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
