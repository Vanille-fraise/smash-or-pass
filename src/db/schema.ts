import { pgTable, text, timestamp, boolean, integer, pgEnum, unique, jsonb, real } from 'drizzle-orm/pg-core';
import { sql, relations } from 'drizzle-orm';

// Enums
export const privacyEnum = pgEnum('privacy', ['public', 'private', 'unlisted']);
export const verifiedEnum = pgEnum('verified', ['not_checked', 'under_verification', 'verified']);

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
    emojisEnabled: boolean('emojis_enabled').default(false).notNull(),
    motionEnabled: boolean('motion_enabled').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Lists Table
export const lists = pgTable('lists', {
    id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
    name: text('name').notNull(),
    description: text('description'),
    privacy: privacyEnum('privacy').default('public').notNull(),
    thumbnail: text('thumbnail'),
    verifiedName: text('verified_name'),
    verifiedThumbnail: text('verified_thumbnail'),
    colors: text('colors'), // JSON string of hex codes
    creatorId: text('creator_id').references(() => users.id).notNull(),
    verified: verifiedEnum('verified').default('not_checked').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    version: integer('version').default(1).notNull(),
});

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
    cardImageId: text('card_image_id').references(() => cardImages.id, { onDelete: 'set null' }),
    position: integer('position').default(0).notNull(),
    verified: verifiedEnum('verified').default('not_checked').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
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
    createdAt: timestamp('created_at').defaultNow().notNull(),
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
