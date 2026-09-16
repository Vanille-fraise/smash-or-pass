import { eq, sql } from 'drizzle-orm';
import { db } from '../index';
import { users } from '../schema';

export type DbUser = typeof users.$inferSelect;
export type DbUserInsert = typeof users.$inferInsert;

export async function getUserById(id: string): Promise<DbUser | null> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0] || null;
}

export async function getUserByEmail(email: string): Promise<DbUser | null> {
    const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return result[0] || null;
}

export async function upsertUser(user: DbUserInsert): Promise<DbUser> {
    const result = await db
        .insert(users)
        .values(user)
        .onConflictDoUpdate({
            target: users.id,
            set: {
                username: user.username,
                email: user.email,
                photoURL: user.photoURL,
                isGuest: user.isGuest,
                soundsEnabled: user.soundsEnabled,
                emojisEnabled: user.emojisEnabled,
                motionEnabled: user.motionEnabled,
            },
        })
        .returning();
    return result[0];
}

export async function incrementInappropriateAttempts(userId: string): Promise<void> {
    await db.update(users)
        .set({
            inappropriateCardPublishAttempts: sql`${users.inappropriateCardPublishAttempts} + 1`
        })
        .where(eq(users.id, userId));
}

export async function decrementInappropriateAttempts(userId: string): Promise<void> {
    await db.update(users)
        .set({
            inappropriateCardPublishAttempts: sql`greatest(${users.inappropriateCardPublishAttempts} - 1, 0)`
        })
        .where(eq(users.id, userId));
}
