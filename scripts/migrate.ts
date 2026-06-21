import fs from 'fs/promises';
import path from 'path';
import { config } from 'dotenv';
import { eq } from 'drizzle-orm';

// Load env vars FIRST
config({ path: '.env.local' });

// Dynamic imports will be used inside the function

const DATA_ROOT = path.resolve(process.cwd(), "data");
const USERS_DIR = path.join(DATA_ROOT, "users");
const LISTS_DIR = path.join(DATA_ROOT, "lists");
const CARDS_DIR = path.join(DATA_ROOT, "cards");
const REVIEWS_DIR = path.join(DATA_ROOT, "list-reviews");

async function migrate() {
    console.log('Starting migration...');

    // Dynamic imports to ensure env vars are present before db connection
    const { db } = await import('../src/db/index');
    const { users, lists, cards, reviews, reviewVotes } = await import('../src/db/schema');

    // 1. Migrate Users
    console.log('Migrating Users...');
    try {
        const userFiles = await fs.readdir(USERS_DIR).catch(() => []);
        for (const file of userFiles) {
            if (!file.endsWith('.json')) continue;
            const data = JSON.parse(await fs.readFile(path.join(USERS_DIR, file), 'utf8'));

            await db.insert(users).values({
                id: data.uid,
                username: data.username,
                email: data.email,
                photoURL: data.imageURL,
                language: data.language || 'en',
                soundsEnabled: data.soundsEnabled ?? true,
                emojisEnabled: data.emojisEnabled ?? false,
                createdAt: new Date(data.createdAt || Date.now()),
            }).onConflictDoUpdate({
                target: users.id,
                set: {
                    username: data.username,
                    email: data.email,
                    photoURL: data.imageURL,
                    language: data.language || 'en',
                    soundsEnabled: data.soundsEnabled ?? true,
                    emojisEnabled: data.emojisEnabled ?? false,
                }
            });
        }
    } catch (e: unknown) {
        console.error('Error migrating users:', e);
    }

    // Ensure default user exists if not found (used in smashLists.ts fallback)
    const defaultUserId = "LRYMXXsM6YYb67sBoXRHyQLt5YC2";
    const defaultUser = await db.select().from(users).where(eq(users.id, defaultUserId));
    if (defaultUser.length === 0) {
        console.log('Creating default user...');
        await db.insert(users).values({
            id: defaultUserId,
            username: "Default User",
            createdAt: new Date(),
        });
    }

    // 2. Migrate Lists & Cards
    console.log('Migrating Lists & Cards...');
    try {
        const listFiles = await fs.readdir(LISTS_DIR).catch(() => []);
        for (const file of listFiles) {
            if (!file.endsWith('.json')) continue;
            const listData = JSON.parse(await fs.readFile(path.join(LISTS_DIR, file), 'utf8'));

            // Upsert List
            await db.insert(lists).values({
                id: listData.id,
                name: listData.name,
                description: listData.description,
                privacy: listData.privacy || 'public',
                thumbnail: listData.thumbnail,
                verifiedName: listData.name, // Initialize as verified for existing lists
                verifiedThumbnail: listData.thumbnail, // Initialize as verified for existing lists
                creatorId: listData.creatorId || defaultUserId,
                createdAt: new Date(listData.createdAt || Date.now()),
                updatedAt: new Date(listData.updatedAt || Date.now()),
                version: listData.version || 1,
            }).onConflictDoNothing(); // Skip if exists

            // Migrate Cards for this list
            if (listData.cards && Array.isArray(listData.cards)) {
                for (const cardId of listData.cards) {
                    try {
                        const cardPath = path.join(CARDS_DIR, `${cardId}.json`);
                        const cardData = JSON.parse(await fs.readFile(cardPath, 'utf8'));

                        await db.insert(cards).values({
                            id: cardData.id,
                            listId: listData.id,
                            creatorId: listData.creatorId || defaultUserId,
                            name: cardData.name,
                            description: cardData.description,
                            imageURL: cardData.imageURL || '', // Should ensure not null
                            createdAt: new Date(cardData.createdAt || Date.now()),
                        }).onConflictDoNothing();
                    } catch {
                        // Card file might be missing or error
                        console.warn(`Skipping card ${cardId} (might be missing file)`);
                    }
                }
            }
        }
    } catch (e: unknown) {
        console.error('Error migrating lists:', e);
    }

    // 3. Migrate Reviews
    console.log('Migrating Reviews...');
    try {
        const reviewFiles = await fs.readdir(REVIEWS_DIR).catch(() => []);
        for (const file of reviewFiles) {
            if (!file.endsWith('.json')) continue;
            const reviewData = JSON.parse(await fs.readFile(path.join(REVIEWS_DIR, file), 'utf8'));

            // Insert Review
            await db.insert(reviews).values({
                id: reviewData.id,
                listId: reviewData.listId,
                userId: reviewData.userId,
                privacy: reviewData.privacy || 'unlisted',
                createdAt: new Date(reviewData.createdAt || Date.now()),
            }).onConflictDoNothing();

            // Insert Votes
            if (reviewData.cards && Array.isArray(reviewData.cards)) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const voteValues = reviewData.cards.map((vote: any) => ({
                    reviewId: reviewData.id,
                    cardId: vote.cardId,
                    smashed: vote.smashed,
                    createdAt: new Date(vote.createdAt || reviewData.createdAt || Date.now()),
                }));

                if (voteValues.length > 0) {
                    // Need to handle potential duplicate votes if running multiple times?
                    // review_votes has a random UUID PK, so we can't easily dedup unless we check first.
                    // For now, assume fresh migration or clean DB.
                    await db.insert(reviewVotes).values(voteValues);
                }
            }
        }
    } catch (e: unknown) {
        console.error('Error migrating reviews:', e);
    }

    console.log('Migration complete.');
}

migrate()
    .then(() => {
        console.log('Exiting migration script...');
        process.exit(0);
    })
    .catch((e) => { console.error(e); process.exit(1); });

// Failsafe: force exit after 5s in case something holds the event loop
setTimeout(() => { console.warn('Force-exiting migration script.'); process.exit(0); }, 5000).unref();

