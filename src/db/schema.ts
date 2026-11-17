import { pgTable, text, timestamp, boolean, integer, pgEnum, unique, jsonb, real, smallint, bigint, uuid, smallserial, bigserial, index } from 'drizzle-orm/pg-core';
import { sql, relations } from 'drizzle-orm';
import type { ResearchCheckpoint, ResearchEvidence, ResearchReport, SourceStatuses } from '../lib/research/types';
import type { DeckSeoDescriptions } from '../lib/deckSeo/types';

// Enums
export const privacyEnum = pgEnum('privacy', ['public', 'private', 'unlisted']);
export const verifiedEnum = pgEnum('verified', ['not_checked', 'under_verification', 'verified', 'being_enhanced']);

// --- TABLES ---

// Users Table
export const users = pgTable('users', {
    id: text('id').primaryKey(),
    username: text('username').notNull(),
    email: text('email'),
    photoURL: text('photo_url'),
    language: text('language').default('en').notNull(),
    isGuest: boolean('is_guest').default(false).notNull(),
    inappropriateCardPublishAttempts: integer('inappropriate_card_publish_attempts').default(0).notNull(),
    soundsEnabled: boolean('sounds_enabled').default(true).notNull(),
    motionEnabled: boolean('motion_enabled').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Lists Table
export const lists = pgTable('lists', {
    id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
    name: text('name').notNull(),
    description: text('description'),
    seoDescriptions: jsonb('seo_descriptions').$type<DeckSeoDescriptions>(),
    seoFingerprint: text('seo_fingerprint'),
    seoVersion: text('seo_version'),
    seoGeneratedAt: timestamp('seo_generated_at'),
    privacy: privacyEnum('privacy').default('public').notNull(),
    thumbnail: text('thumbnail'),
    verifiedName: text('verified_name'),
    titleBrandingRequestId: uuid('title_branding_request_id'),
    verifiedThumbnail: text('verified_thumbnail'),
    colors: text('colors'), // JSON string of hex codes
    creatorId: text('creator_id').references(() => users.id).notNull(),
    verified: verifiedEnum('verified').default('not_checked').notNull(),
    // Guided list-creation progress marker. Null for a normal/completed list;
    // otherwise the step the in-progress creation is parked on. Values are
    // constrained in app code (see CreationStep in src/lib/smashLists.ts).
    creationStep: text('creation_step'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    version: integer('version').default(1).notNull(),
});

export const deckTitleAssets = pgTable('deck_title_assets', {
    id: text('id').primaryKey(),
    commonsPageId: integer('commons_page_id').notNull(),
    provenance: jsonb('provenance').$type<import('../lib/brand/discovery/types').Provenance>().notNull(),
    payload: jsonb('payload').$type<import('../lib/brand/discovery/types').StoredAsset>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, table => [index('deck_title_assets_commons_page_idx').on(table.commonsPageId)]);

export const deckTitleRevocations = pgTable('deck_title_revocations', {
    commonsPageId: integer('commons_page_id').primaryKey(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }).defaultNow().notNull(),
});

export const deckTitleJobs = pgTable('deck_title_jobs', {
    listId: text('list_id').references(() => lists.id, { onDelete: 'cascade' }).notNull(),
    inputHash: text('input_hash').notNull(),
    status: text('status').$type<'pending' | 'ready' | 'no_match' | 'failed'>().default('pending').notNull(),
    attempts: integer('attempts').default(0).notNull(),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).defaultNow().notNull(),
    leaseToken: uuid('lease_token'),
    leaseUntil: timestamp('lease_until', { withTimezone: true }),
    lastError: text('last_error'),
    topic: text('topic'),
    wordmarkId: text('wordmark_id').references(() => deckTitleAssets.id),
    fontId: text('font_id').references(() => deckTitleAssets.id),
}, table => [
    unique('deck_title_jobs_list_input_key').on(table.listId, table.inputHash),
    index('deck_title_jobs_due_idx').on(table.nextAttemptAt).where(sql`${table.status} = 'pending'`),
]);

// Card Images Table (processed parallax assets + precomputed scalars).
// One row per processed card image; cards.cardImageId points here once ready.
export const cardImages = pgTable('card_images', {
    id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
    originalUrl: text('original_url').notNull(),
    foregroundUrl: text('foreground_url'),
    depthUrl: text('depth_url'),
    kind: text('kind').notNull(), // 'transparent' | 'cutout' | 'scene'
    width: integer('width'),
    height: integer('height'),
    colorStats: jsonb('color_stats'), // { hist: number[256], total, chanSum: [r,g,b], logLumSum }
    depthMin: real('depth_min').default(0).notNull(),
    depthRange: real('depth_range').default(1).notNull(),
    // Silhouette depth discontinuity (0..1): per-image term of the parallax
    // artifact predictor; null until backfilled (renderer falls back to measuring).
    edgeJump: real('edge_jump'),
    status: text('status').default('queued').notNull(), // 'queued' | 'processing' | 'ready' | 'failed'
    error: text('error'),
    pipelineVersion: text('pipeline_version'),
    pipelineCallId: text('pipeline_call_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Cards Table
export const cards = pgTable('cards', {
    id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
    listId: text('list_id').references(() => lists.id, { onDelete: 'cascade' }).notNull(),
    creatorId: text('creator_id').references(() => users.id).notNull(),
    name: text('name').notNull(),
    description: text('description'),
    imageURL: text('image_url').notNull(),
    imageDescription: text('image_description'),
    captionFingerprint: text('caption_fingerprint'),
    captionVersion: text('caption_version'),
    cardImageId: text('card_image_id').references(() => cardImages.id, { onDelete: 'set null' }),
    position: integer('position').default(0).notNull(),
    verified: verifiedEnum('verified').default('not_checked').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const deckSeoJobs = pgTable('deck_seo_jobs', {
    listId: text('list_id').primaryKey().references(() => lists.id, { onDelete: 'cascade' }),
    inputHash: text('input_hash').notNull(),
    pending: boolean('pending').default(true).notNull(),
    attempts: integer('attempts').default(0).notNull(),
    nextAttemptAt: timestamp('next_attempt_at').defaultNow().notNull(),
    leaseToken: text('lease_token'),
    leaseUntil: timestamp('lease_until'),
    lastError: text('last_error'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Reviews Table
export const reviews = pgTable('reviews', {
    id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
    listId: text('list_id').references(() => lists.id, { onDelete: 'cascade' }).notNull(),
    userId: text('user_id').references(() => users.id).notNull(),
    privacy: privacyEnum('privacy').default('unlisted').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => [
    unique('unique_list_user_review').on(table.listId, table.userId),
]);

// Review Votes Table
export const reviewVotes = pgTable('review_votes', {
    id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
    reviewId: text('review_id').references(() => reviews.id, { onDelete: 'cascade' }).notNull(),
    cardId: text('card_id').references(() => cards.id, { onDelete: 'cascade' }).notNull(),
    smashed: boolean('smashed').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Moderation Log Table
export const moderationLog = pgTable('moderation_log', {
    id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
    cardId: text('card_id'),
    cardName: text('card_name'),
    cardDescription: text('card_description'),
    imageURL: text('image_url'),
    listId: text('list_id'),
    listName: text('list_name'),
    creatorId: text('creator_id').references(() => users.id).notNull(),
    creatorUsername: text('creator_username').notNull(),
    reason: text('reason'),
    moderationType: text('moderation_type').notNull(), // 'card_content' | 'list_name' | 'list_thumbnail'
    manuallyVerified: boolean('manually_verified').default(false).notNull(),
    // Set when an admin manually verifies a censored card; the card is only
    // inserted into `cards` after the debounced image pipeline reports it ready,
    // at which point this is cleared back to null (terminal state).
    verifiedAt: timestamp('verified_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// --- ANALYTICS TABLES ---
// First-party event tracking, optimized for Neon storage cost. Repeated strings
// (event name, route, Firebase uid) are dictionary-encoded to small ints; the
// append-only fact table has no primary key (event_id is a monotonic ordering
// proxy) and no FKs (cheap inserts); native uuid (16B) is used instead of text
// (36B) for session/entity ids.

// Event name dictionary: one row per distinct tracked name (bounded ~100).
export const analyticsEventTypes = pgTable('analytics_event_types', {
    eventTypeId: smallserial('event_type_id').primaryKey(),
    name: text('name').notNull().unique(),
});

// Normalized route dictionary: one row per framework route (bounded ~20), so a
// list uuid never becomes its own route row.
export const analyticsRoutes = pgTable('analytics_routes', {
    routeId: smallserial('route_id').primaryKey(),
    route: text('route').notNull().unique(),
});

// Surrogate key for Firebase uids (guests included): one row per user, not per
// event, so the 28-char uid is stored once.
export const analyticsUsers = pgTable('analytics_users', {
    userKey: bigserial('user_key', { mode: 'number' }).primaryKey(),
    uid: text('uid').notNull().unique(),
    firstSeen: timestamp('first_seen', { withTimezone: true }).defaultNow().notNull(),
});

// Append-only fact table. No FKs and no primary key on purpose. Rows insert in
// client emit order, so event_id doubles as the ordering proxy; wall-clock time
// is the server-authoritative ts.
export const analyticsEvents = pgTable('analytics_events', {
    eventId: bigserial('event_id', { mode: 'number' }),
    eventTypeId: smallint('event_type_id').notNull(),
    userKey: bigint('user_key', { mode: 'number' }),
    sessionId: uuid('session_id').notNull(),
    routeId: smallint('route_id').notNull(),
    ts: timestamp('ts', { withTimezone: true }).defaultNow().notNull(),
    // Single numeric payload: durationMs | velocity | count | scrollPct | position.
    value: real('value'),
    // Target entity (cardId or listId) as native uuid; null for entity-less events.
    refId: uuid('ref_id'),
    // Small categorical/bitmask: swipe method, fieldsChanged, folder method, loader card, direction.
    meta: smallint('meta'),
    isMobile: boolean('is_mobile'),
    // Only for genuinely variable payloads (search query, folder stats); null on most rows.
    props: jsonb('props'),
}, (table) => [
    // BRIN stays a few KB even at millions of rows because inserts are time-ordered.
    index('analytics_events_ts_brin').using('brin', table.ts),
    index('analytics_events_type_ts').on(table.eventTypeId, table.ts),
]);

// Research buckets retain source provenance; snapshots keep failed refreshes from clearing the report.
export const deckResearchState = pgTable('deck_research_state', {
    id: text('id').primaryKey(),
    checkpoint: jsonb('checkpoint').$type<ResearchCheckpoint>().notNull(),
    sources: jsonb('sources').$type<SourceStatuses>().notNull(),
    leaseToken: text('lease_token'),
    leaseUntil: timestamp('lease_until', { withTimezone: true }),
});

export const deckResearchEvidence = pgTable('deck_research_evidence', {
    id: text('id').primaryKey(),
    source: text('source').notNull(),
    scope: text('scope').notNull(),
    page: integer('page').default(0).notNull(),
    collectedAt: timestamp('collected_at', { withTimezone: true }).defaultNow().notNull(),
    rows: jsonb('rows').$type<ResearchEvidence[]>().notNull(),
}, table => [index('deck_research_evidence_scope').on(table.scope)]);

export const deckResearchReports = pgTable('deck_research_reports', {
    window: integer('window').primaryKey(),
    report: jsonb('report').$type<ResearchReport>().notNull(),
});

// --- RELATIONS ---

export const usersRelations = relations(users, ({ many }) => ({
    lists: many(lists),
    reviews: many(reviews),
}));

export const listsRelations = relations(lists, ({ one, many }) => ({
    creator: one(users, {
        fields: [lists.creatorId],
        references: [users.id],
    }),
    cards: many(cards),
    reviews: many(reviews),
}));

export const cardsRelations = relations(cards, ({ one, many }) => ({
    list: one(lists, {
        fields: [cards.listId],
        references: [lists.id],
    }),
    creator: one(users, {
        fields: [cards.creatorId],
        references: [users.id],
    }),
    cardImage: one(cardImages, {
        fields: [cards.cardImageId],
        references: [cardImages.id],
    }),
    votes: many(reviewVotes),
}));

export const cardImagesRelations = relations(cardImages, ({ one }) => ({
    card: one(cards, {
        fields: [cardImages.id],
        references: [cards.cardImageId],
    }),
}));

export const reviewsRelations = relations(reviews, ({ one, many }) => ({
    list: one(lists, {
        fields: [reviews.listId],
        references: [lists.id],
    }),
    user: one(users, {
        fields: [reviews.userId],
        references: [users.id],
    }),
    votes: many(reviewVotes),
}));

export const reviewVotesRelations = relations(reviewVotes, ({ one }) => ({
    review: one(reviews, {
        fields: [reviewVotes.reviewId],
        references: [reviews.id],
    }),
    card: one(cards, {
        fields: [reviewVotes.cardId],
        references: [cards.id],
    }),
}));
