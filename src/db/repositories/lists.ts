import { and, asc, desc, eq, ilike, inArray, notInArray, or, sql } from 'drizzle-orm';
import { db } from '../index';
import { lists, cards, users, reviews, reviewVotes, cardImages, moderationLog } from '../schema';
import { PUBLIC_LISTS_PAGE_SIZE } from '../../lib/listPagination';
import { titleBrandingEnabled } from '../../lib/brand/discovery/config';

export type DbCard = typeof cards.$inferSelect & {
    cardImage?: typeof cardImages.$inferSelect | null;
};

export type DbList = typeof lists.$inferSelect & {
    cards: DbCard[];
    creator?: typeof users.$inferSelect;
};

export type ListPrivacy = 'public' | 'private' | 'unlisted';

export type DbListDisplay = {
    id: string;
    name: string;
    verifiedName: string | null;
    thumbnail: string | null;
    verifiedThumbnail: string | null;
    autoThumbnail: string | null;
};

export type DbPublicListPreview = DbListDisplay & {
    creatorId: string;
    creatorUsername: string;
    creatorPhotoURL: string | null;
    itemCount: number;
    playCount: number;
    isNew: boolean;
};

export type DbOwnedListSummary = DbListDisplay & {
    privacy: ListPrivacy;
    verified: 'not_checked' | 'under_verification' | 'verified' | 'being_enhanced';
    creationStep: string | null;
    updatedAt: Date;
    itemCount: number;
};

export const PUBLIC_LIST_PREVIEW_LIMIT = PUBLIC_LISTS_PAGE_SIZE;
const SEARCH_TERM_SEPARATOR = /\s+/;
const RANDOM_PUBLIC_LIST_ORDER = sql`random()`;
const NEW_LIST_WINDOW_DAYS = 7;
const NEW_LIST_PROMOTION_LIMIT = 4;
// Single source of truth for "this deck is new": the same predicate feeds the
// client-facing isNew flag and the shuffle promotion below, so the badge and the
// ranking can never disagree.
const IS_NEW_LIST = sql<boolean>`(${lists.createdAt} >= now() - (${NEW_LIST_WINDOW_DAYS} * interval '1 day'))`;
// Correlated on lists.id, so only valid in a query whose outer table is `lists`.
const DISPLAY_CARD_THUMBNAIL = sql<string | null>`(
    select ${cards.imageURL}
    from ${cards}
    where ${cards.listId} = ${lists.id}
      and ${cards.imageURL} <> ''
      and (${lists.privacy} <> 'public' or ${cards.verified} = 'verified')
    order by ${cards.position} asc
    limit 1
)`;

function buildPublicListSearchCondition(query?: string) {
    const normalizedQuery = query?.trim();
    if (!normalizedQuery) {
        return undefined;
    }

    const baseCondition = or(
        ilike(lists.name, `%${normalizedQuery}%`),
        ilike(users.username, `%${normalizedQuery}%`)
    );
    const searchTerms = normalizedQuery.split(SEARCH_TERM_SEPARATOR).filter(Boolean);

    if (searchTerms.length < 2) {
        return baseCondition;
    }

    const firstTerm = searchTerms[0];
    const secondTerm = searchTerms.slice(1).join(' ');

    return or(
        baseCondition,
        and(
            ilike(lists.name, `%${firstTerm}%`),
            ilike(users.username, `%${secondTerm}%`)
        ),
        and(
            ilike(lists.name, `%${secondTerm}%`),
            ilike(users.username, `%${firstTerm}%`)
        )
    );
}

function buildPublicListPreviewQueryParts() {
    const cardCounts = db
        .select({
            listId: cards.listId,
            itemCount: sql<number>`count(*)::int`.as('item_count'),
        })
        .from(cards)
        .groupBy(cards.listId)
        .as('card_counts');

    const playCounts = db
        .select({
            listId: reviews.listId,
            playCount: sql<number>`count(*)::int`.as('play_count'),
        })
        .from(reviews)
        .groupBy(reviews.listId)
        .as('play_counts');

    return { cardCounts, playCounts };
}

// Per-viewer aggregates that decide whether a deck is finished, i.e. whether the
// viewer already swiped every card they are allowed to see. Only built when a viewer
// is known: both are joined into the browse feed to sink finished decks to the end.
function buildViewerDeckProgress(viewerId: string) {
    // Distinct cards, because a handful of replay races left the same card voted twice
    // on one review.
    const viewerVotes = db
        .select({
            listId: reviews.listId,
            swipedCount: sql<number>`count(distinct ${reviewVotes.cardId})::int`.as('swiped_count'),
        })
        .from(reviews)
        .innerJoin(reviewVotes, eq(reviewVotes.reviewId, reviews.id))
        .where(eq(reviews.userId, viewerId))
        .groupBy(reviews.listId)
        .as('viewer_votes');

    const playableCounts = db
        .select({
            listId: cards.listId,
            // Same denominator as public play: a deck's creator can swipe every
            // card, anyone else only its verified ones.
            playableCount: sql<number>`count(*) filter (where ${cards.verified} = 'verified' or ${cards.creatorId} = ${viewerId})::int`.as('playable_count'),
        })
        .from(cards)
        .groupBy(cards.listId)
        .as('playable_counts');

    return { viewerVotes, playableCounts };
}

function buildPublicListPreviewSelect({
    cardCounts,
    playCounts,
}: ReturnType<typeof buildPublicListPreviewQueryParts>) {
    return {
        id: lists.id,
        name: lists.name,
        verifiedName: lists.verifiedName,
        thumbnail: lists.thumbnail,
        verifiedThumbnail: lists.verifiedThumbnail,
        autoThumbnail: DISPLAY_CARD_THUMBNAIL,
        creatorId: lists.creatorId,
        creatorUsername: users.username,
        creatorPhotoURL: users.photoURL,
        itemCount: sql<number>`coalesce(${cardCounts.itemCount}, 0)::int`,
        playCount: sql<number>`coalesce(${playCounts.playCount}, 0)::int`,
        isNew: IS_NEW_LIST,
    };
}

export async function getPublicListPreviews(options: {
    query?: string;
    limit?: number;
    offset?: number;
} = {}): Promise<DbPublicListPreview[]> {
    const queryParts = buildPublicListPreviewQueryParts();
    const searchCondition = buildPublicListSearchCondition(options.query);
    const whereCondition = searchCondition
        ? and(eq(lists.privacy, 'public'), searchCondition)
        : eq(lists.privacy, 'public');

    const queryBuilder = db
        .select(buildPublicListPreviewSelect(queryParts))
        .from(lists)
        .innerJoin(users, eq(lists.creatorId, users.id))
        .leftJoin(queryParts.cardCounts, eq(queryParts.cardCounts.listId, lists.id))
        .leftJoin(queryParts.playCounts, eq(queryParts.playCounts.listId, lists.id))
        .where(whereCondition)
        .orderBy(
            desc(sql`coalesce(${queryParts.playCounts.playCount}, 0)`),
            desc(lists.createdAt),
            // Final unique tiebreaker: makes the order total so offset paging
            // can never return the same list twice.
            asc(lists.id)
        );

    if (options.offset !== undefined) {
        queryBuilder.offset(options.offset);
    }

    if (options.limit === undefined) {
        return await queryBuilder;
    }

    return await queryBuilder.limit(options.limit);
}

export type DbIndexableListEntry = {
    id: string;
    updatedAt: Date;
};

// Sitemap source. Kept separate from getPublicListPreviews on purpose: that one
// filters on privacy alone and selects neither `verified` nor `updatedAt`, while
// the sitemap must not advertise unmoderated lists and needs a real timestamp
// (Google discounts a <lastmod> that moves on every deploy). Ordered by id so
// the emitted sitemap is stable across builds.
export async function getIndexableListEntries(): Promise<DbIndexableListEntry[]> {
    return await db
        .select({
            id: lists.id,
            updatedAt: lists.updatedAt,
        })
        .from(lists)
        .where(
            and(
                eq(lists.privacy, 'public'),
                eq(lists.verified, 'verified'),
                sql`exists (select 1 from ${cards} where ${cards.listId} = ${lists.id})`
            )
        )
        .orderBy(asc(lists.id));
}

export async function getRandomPublicListPreviews(options: {
    limit?: number;
    offset?: number;
    seed?: string;
    viewerId?: string;
} = {}): Promise<DbPublicListPreview[]> {
    const queryParts = buildPublicListPreviewQueryParts();
    const limit = options.limit ?? PUBLIC_LIST_PREVIEW_LIMIT;
    // With a seed the order is a stable pseudo-random permutation keyed by
    // list id, so offset paging across requests never repeats a list. Without
    // a seed each request reshuffles (legacy single-page behavior).
    const orderKey = options.seed
        ? sql`md5(${lists.id} || ${options.seed})`
        : RANDOM_PUBLIC_LIST_ORDER;
    const progress = options.viewerId ? buildViewerDeckProgress(options.viewerId) : undefined;
    // Without a viewer the predicate is a constant false, so signed-out visitors and
    // crawlers keep the exact unpersonalized order.
    const isFinished = progress
        ? sql<boolean>`(coalesce(${progress.viewerVotes.swipedCount}, 0) >= ${progress.playableCounts.playableCount} and coalesce(${progress.playableCounts.playableCount}, 0) > 0)`
        : sql<boolean>`false`;
    const finishedLast = sql`(case when ${isFinished} then 1 else 0 end)`;
    // The first NEW_LIST_PROMOTION_LIMIT promotable decks in shuffle order jump to the
    // front; every other deck keeps its plain shuffle position. A finished deck is on
    // its way to the bottom anyway, so it is excluded here rather than spending one of
    // the slots. All keys are pure functions of (id, seed) plus the viewer's own votes,
    // so the permutation stays total and offset paging still never repeats a deck.
    // Skipped without a seed, where the order is already unstable across requests.
    const promotable = sql`(${IS_NEW_LIST} and not ${isFinished})`;
    const newListRank = sql`row_number() over (partition by ${promotable} order by ${orderKey})`;
    const promotion = sql`(case when ${promotable} and ${newListRank} <= ${NEW_LIST_PROMOTION_LIMIT} then 0 else 1 end)`;

    const queryBuilder = db
        .select(buildPublicListPreviewSelect(queryParts))
        .from(lists)
        .innerJoin(users, eq(lists.creatorId, users.id))
        .leftJoin(queryParts.cardCounts, eq(queryParts.cardCounts.listId, lists.id))
        .leftJoin(queryParts.playCounts, eq(queryParts.playCounts.listId, lists.id))
        .$dynamic();

    if (progress) {
        queryBuilder
            .leftJoin(progress.viewerVotes, eq(progress.viewerVotes.listId, lists.id))
            .leftJoin(progress.playableCounts, eq(progress.playableCounts.listId, lists.id));
    }

    queryBuilder
        .where(and(eq(lists.privacy, 'public'), eq(lists.verified, 'verified')))
        .orderBy(...(options.seed ? [finishedLast, promotion, orderKey] : [orderKey]))
        .limit(limit);

    if (options.offset !== undefined) {
        queryBuilder.offset(options.offset);
    }

    return await queryBuilder;
}

export async function getOwnedListSummaries(ownerId: string): Promise<DbOwnedListSummary[]> {
    // Per-list card aggregates so the edit screen can render the item total and
    // order by last activity instantly from the summary response instead of
    // waiting on the per-list detail fetch.
    const cardAggregates = db
        .select({
            listId: cards.listId,
            itemCount: sql<number>`count(*)::int`.as('item_count'),
            lastCardCreatedAt: sql<Date>`max(${cards.createdAt})`.as('last_card_created_at'),
        })
        .from(cards)
        .groupBy(cards.listId)
        .as('card_aggregates');

    // "Last activity" is the newer of the list's own updates and its newest card,
    // so adding a card surfaces the list without a separate write to it.
    // greatest() ignores NULLs, so a card-less list falls back to lists.updatedAt.
    // mapWith reuses the column decoder: a raw SQL timestamp otherwise arrives as
    // a string over the HTTP driver and would break toISOString() downstream.
    const lastActivityAt = sql<Date>`greatest(${lists.updatedAt}, ${cardAggregates.lastCardCreatedAt})`
        .mapWith(lists.updatedAt);

    return await db
        .select({
            id: lists.id,
            name: lists.name,
            verifiedName: lists.verifiedName,
            thumbnail: lists.thumbnail,
            verifiedThumbnail: lists.verifiedThumbnail,
            autoThumbnail: DISPLAY_CARD_THUMBNAIL,
            privacy: lists.privacy,
            verified: lists.verified,
            creationStep: lists.creationStep,
            updatedAt: lastActivityAt,
            itemCount: sql<number>`coalesce(${cardAggregates.itemCount}, 0)::int`,
        })
        .from(lists)
        .leftJoin(cardAggregates, eq(cardAggregates.listId, lists.id))
        .where(eq(lists.creatorId, ownerId))
        .orderBy(
            desc(lastActivityAt),
            // Final unique tiebreaker: makes the order total so equal timestamps
            // can never reshuffle the sidebar between refetches.
            asc(lists.id)
        );
}

// Name + thumbnail for a known set of lists, with no privacy filter: labels
// reviews of unlisted decks, which the public browse catalog never returns.
export async function getListsDisplayByIds(ids: string[]): Promise<DbListDisplay[]> {
    if (ids.length === 0) return [];

    return await db
        .select({
            id: lists.id,
            name: lists.name,
            verifiedName: lists.verifiedName,
            thumbnail: lists.thumbnail,
            verifiedThumbnail: lists.verifiedThumbnail,
            autoThumbnail: DISPLAY_CARD_THUMBNAIL,
        })
        .from(lists)
        .where(inArray(lists.id, ids));
}

export async function getListById(id: string): Promise<DbList | null> {
    const result = await db.query.lists.findFirst({
        where: eq(lists.id, id),
        with: {
            cards: {
                with: { cardImage: true },
                orderBy: (cards, { asc }) => [asc(cards.position)],
            },
            creator: true,
        },
    });
    return (result as unknown as DbList) || null;
}

export async function getListByCreatorAndName(creatorId: string, name: string): Promise<DbList | null> {
    const result = await db.query.lists.findFirst({
        where: and(eq(lists.creatorId, creatorId), eq(lists.name, name)),
        with: {
            cards: {
                orderBy: (cardsTable, { asc }) => [asc(cardsTable.position)],
            },
            creator: true,
        },
    });

    return (result as unknown as DbList) || null;
}

// Get list with only verified cards (for play page - filters at DB level)
// Optional excludeCardIds parameter filters out already-played cards at DB level
export async function getListByIdWithVerifiedCards(id: string, excludeCardIds?: string[]): Promise<DbList | null> {
    const result = await db.query.lists.findFirst({
        where: eq(lists.id, id),
        with: {
            cards: {
                with: { cardImage: true },
                where: (cardsTable, { eq, and: andOp }) => {
                    const conditions = [eq(cardsTable.verified, 'verified')];
                    if (excludeCardIds && excludeCardIds.length > 0) {
                        conditions.push(notInArray(cardsTable.id, excludeCardIds));
                    }
                    return andOp(...conditions);
                },
                orderBy: (cardsTable, { asc }) => [asc(cardsTable.position)],
            },
            creator: true,
        },
    });
    return (result as unknown as DbList) || null;
}

// Get list with all filtering done in SQL:
// - Filter 1: Public decks expose approved cards to visitors; unlisted decks are playable by link.
// - Filter 2: Hide already-swiped cards UNLESS all playable cards are swiped (replay mode)
export async function getListByIdWithFilteredCards(
    id: string,
    userId: string | null,
    creatorId: string
): Promise<{ list: DbList | null; swipedCount: number; totalPlayable: number }> {
    // Get the list with basic info
    const listResult = await db.query.lists.findFirst({
        where: eq(lists.id, id),
        with: { creator: true },
    });
    if (!listResult) return { list: null, swipedCount: 0, totalPlayable: 0 };

    const canPlayAllCards = userId === creatorId || listResult.privacy === 'unlisted';

    // Count cards before filtering previously played ones.
    const totalPlayableResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(cards)
        .where(
            canPlayAllCards
                ? eq(cards.listId, id)
                : and(eq(cards.listId, id), eq(cards.verified, 'verified'))
        );
    const totalPlayable = totalPlayableResult[0]?.count ?? 0;

    // Get swiped card IDs for this user
    let swipedCardIds: string[] = [];
    let swipedCount = 0;
    if (userId) {
        const review = await db.query.reviews.findFirst({
            where: and(eq(reviews.listId, id), eq(reviews.userId, userId)),
            with: { votes: true },
        });
        if (review && review.votes) {
            swipedCardIds = review.votes.map(v => v.cardId);
            swipedCount = swipedCardIds.length;
        }
    }

    // Determine if this is replay mode (all playable cards are swiped)
    const isReplayMode = swipedCount >= totalPlayable && totalPlayable > 0;

    // Build conditions for card query
    const cardConditions = [eq(cards.listId, id)];
    if (!canPlayAllCards) {
        cardConditions.push(eq(cards.verified, 'verified'));
    }
    if (!isReplayMode && swipedCardIds.length > 0) {
        cardConditions.push(notInArray(cards.id, swipedCardIds));
    }

    // Fetch cards with all filters applied, joined to their processed image
    // assets (parallax foreground/depth + scalars) when present.
    const filteredRows = await db
        .select({ card: cards, cardImage: cardImages })
        .from(cards)
        .leftJoin(cardImages, eq(cards.cardImageId, cardImages.id))
        .where(and(...cardConditions))
        .orderBy(cards.position);

    const filteredCards: DbCard[] = filteredRows.map(({ card, cardImage }) => ({
        ...card,
        cardImage,
    }));

    const list: DbList = {
        ...listResult,
        cards: filteredCards,
    };

    return { list, swipedCount, totalPlayable };
}

export async function createList(data: typeof lists.$inferInsert): Promise<typeof lists.$inferSelect> {
    const result = await db.insert(lists).values(data).returning();
    return result[0];
}

export async function updateList(
    id: string,
    data: Partial<typeof lists.$inferInsert>,
    expected?: Pick<DbList, 'privacy' | 'updatedAt'>
): Promise<typeof lists.$inferSelect | null> {
    const privacy = data.privacy === undefined ? lists.privacy : sql`${data.privacy}::privacy`;
    const name = data.name === undefined ? lists.name : sql`${data.name}::text`;
    const verifiedName = data.verifiedName === undefined ? lists.verifiedName : sql`${data.verifiedName}::text`;
    const displayed = (visibility: typeof privacy, verified: typeof verifiedName, raw: typeof name) =>
        sql`case when ${visibility} = 'public' then coalesce(nullif(${verified}, ''), ${raw}) else ${raw} end`;
    const titleRequest = titleBrandingEnabled() &&
        (data.privacy !== undefined || data.name !== undefined || data.verifiedName !== undefined)
        ? { titleBrandingRequestId: sql`case
            when ${privacy} = 'private' then null
            when ${lists.privacy} = 'private' or ${displayed(privacy, verifiedName, name)}
                is distinct from ${displayed(lists.privacy, lists.verifiedName, lists.name)} then gen_random_uuid()
            else ${lists.titleBrandingRequestId} end` }
        : {};
    const result = await db
        .update(lists)
        .set({ ...data, ...titleRequest, updatedAt: new Date() })
        .where(and(
            eq(lists.id, id),
            expected ? sql`date_trunc('milliseconds', ${lists.updatedAt}) = ${expected.updatedAt.toISOString()}::timestamp` : undefined,
            expected ? eq(lists.privacy, expected.privacy) : undefined,
            data.privacy === 'public' ? sql`not exists (
                select 1 from ${cards} where ${cards.listId} = ${lists.id} and ${cards.verified} <> 'verified'
            )` : undefined
        ))
        .returning();
    return result[0] || null;
}

export async function deleteList(id: string): Promise<void> {
    await db.delete(lists).where(eq(lists.id, id));
}

// Stamp lists.updatedAt with no field change, for mutations that only touch
// child rows (card reorder/delete, private-list card edits) but must still mark
// the list as recently worked on in activity-ordered sidebars.
export async function touchList(listId: string): Promise<void> {
    await db.update(lists).set({ updatedAt: new Date() }).where(eq(lists.id, listId));
}

export async function markListCardsChanged(listId: string): Promise<void> {
    await db.update(lists).set({
        verified: sql`case when ${lists.privacy} <> 'private' then 'not_checked'::verified else ${lists.verified} end`,
        updatedAt: new Date(),
    }).where(eq(lists.id, listId));
}

// Card operations
export async function createCard(data: typeof cards.$inferInsert): Promise<typeof cards.$inferSelect> {
    const result = await db.insert(cards).values(data).returning();
    return result[0];
}

// Batch insert multiple cards in a single query
export async function createCards(data: (typeof cards.$inferInsert)[]): Promise<(typeof cards.$inferSelect)[]> {
    if (data.length === 0) return [];
    const result = await db.insert(cards).values(data).returning();
    return result;
}

export async function deleteCard(id: string, expectedImageURL?: string): Promise<boolean> {
    const removed = await db.delete(cards).where(and(eq(cards.id, id), expectedImageURL ? eq(cards.imageURL, expectedImageURL) : undefined))
        .returning({ id: cards.id });
    return removed.length > 0;
}

export async function removeRejectedCard(
    card: Pick<DbCard, 'id' | 'imageURL'>,
    entry: typeof moderationLog.$inferInsert,
): Promise<boolean> {
    const result = await db.execute(sql`
        with removed as (
            delete from ${cards}
            where ${cards.id} = ${card.id} and ${cards.imageURL} = ${card.imageURL}
                and ${cards.verified} = 'not_checked'
            returning id
        )
        insert into ${moderationLog}
            (card_id, card_name, card_description, image_url, list_id, list_name,
             creator_id, creator_username, reason, moderation_type)
        select id, ${entry.cardName}, ${entry.cardDescription}, ${entry.imageURL}, ${entry.listId},
               ${entry.listName}, ${entry.creatorId}, ${entry.creatorUsername}, ${entry.reason}, ${entry.moderationType}
        from removed
        returning id
    `);
    return result.rows.length > 0;
}

export async function updateCard(id: string, data: Partial<Pick<typeof cards.$inferInsert, 'name' | 'description' | 'imageURL' | 'verified' | 'cardImageId'>>): Promise<typeof cards.$inferSelect | null> {
    const result = await db
        .update(cards)
        .set(data)
        .where(eq(cards.id, id))
        .returning();
    return result[0] || null;
}

export async function getCardById(id: string): Promise<typeof cards.$inferSelect | null> {
    const result = await db.select().from(cards).where(eq(cards.id, id));
    return result[0] || null;
}

export async function updateCardPositions(updates: { id: string; position: number }[]): Promise<void> {
    // Due to Neon HTTP driver limitations with transactions, we'll execute these sequentially
    // Ideally this would be a single transaction
    for (const update of updates) {
        await db
            .update(cards)
            .set({ position: update.position })
            .where(eq(cards.id, update.id));
    }
}

// Get multiple cards by IDs in a single query (ordered by position)
export async function getCardsByIds(ids: string[]): Promise<(typeof cards.$inferSelect)[]> {
    if (ids.length === 0) return [];
    return await db.select().from(cards).where(inArray(cards.id, ids)).orderBy(cards.position);
}

export async function updateCardVerified(cardId: string, imageURL: string): Promise<boolean> {
    const rows = await db.update(cards).set({ verified: 'verified' })
        .where(and(eq(cards.id, cardId), eq(cards.imageURL, imageURL)))
        .returning({ id: cards.id });
    return rows.length > 0;
}

export async function updateListVerified(listId: string, status: DbList['verified'], expected?: DbList['verified']): Promise<boolean> {
    const rows = await db.update(lists).set({ verified: status, updatedAt: new Date() })
        .where(and(eq(lists.id, listId), expected ? eq(lists.verified, expected) : undefined))
        .returning({ id: lists.id });
    return rows.length > 0;
}

// Get all cards for a list
export async function getAllCardsForList(listId: string): Promise<(typeof cards.$inferSelect)[]> {
    return await db.select().from(cards).where(eq(cards.listId, listId));
}
