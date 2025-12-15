import { pgTable, text, timestamp, uuid, boolean, integer, pgEnum } from 'drizzle-orm/pg-core';
import { sql, relations } from 'drizzle-orm';

// Enums
export const privacyEnum = pgEnum('privacy', ['public', 'private', 'unlisted']);

// --- TABLES ---

// Users Table
export const users = pgTable('users', {
    id: text('id').primaryKey(),
    username: text('username').notNull(),
    email: text('email'),
    photoURL: text('photo_url'),
    language: text('language').default('en').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Lists Table
export const lists = pgTable('lists', {
    id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
    name: text('name').notNull(),
    description: text('description'),
    privacy: privacyEnum('privacy').default('public').notNull(),
    thumbnail: text('thumbnail'),
    creatorId: text('creator_id').references(() => users.id).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    version: integer('version').default(1).notNull(),
});

// Cards Table
export const cards = pgTable('cards', {
    id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
    listId: text('list_id').references(() => lists.id, { onDelete: 'cascade' }).notNull(),
    name: text('name').notNull(),
    description: text('description'),
    imageURL: text('image_url').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Reviews Table
export const reviews = pgTable('reviews', {
    id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
    listId: text('list_id').references(() => lists.id).notNull(),
    userId: text('user_id').references(() => users.id),
    privacy: privacyEnum('privacy').default('unlisted').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Review Votes Table
export const reviewVotes = pgTable('review_votes', {
    id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
    reviewId: text('review_id').references(() => reviews.id, { onDelete: 'cascade' }).notNull(),
    cardId: text('card_id').references(() => cards.id).notNull(),
    smashed: boolean('smashed').notNull(),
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
    votes: many(reviewVotes),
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
