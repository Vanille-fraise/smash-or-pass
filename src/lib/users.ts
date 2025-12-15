import {
    getUserById,
    upsertUser,
    DbUser,
    DbUserInsert
} from "../db/repositories/users";
import { db } from "../db";
import { users } from "../db/schema";
import { eq, not } from "drizzle-orm";

export type UserProfile = {
    uid: string;
    email: string | null;
    username: string;
    imageURL: string | null;
    language?: string;
    createdAt: string;
};

// Adapter function to map DbUser to UserProfile
function mapDbUserToProfile(user: DbUser): UserProfile {
    return {
        uid: user.id,
        email: user.email,
        username: user.username,
        imageURL: user.photoURL,
        language: user.language,
        createdAt: user.createdAt.toISOString(),
    };
}

export async function getUser(uid: string): Promise<UserProfile | null> {
    const user = await getUserById(uid);
    if (!user) return null;
    return mapDbUserToProfile(user);
}

export async function createUser(
    uid: string,
    email: string | null,
    username: string,
    imageURL: string | null,
    language: string = "en"
): Promise<UserProfile> {
    // Determine creation time if new, but upsert handles it.
    // If we want to strictly follow "create", upsert is fine as long as we preserve logical expectations.

    const userData: DbUserInsert = {
        id: uid,
        username,
        email,
        photoURL: imageURL,
        language,
        // createdAt defaults to now() in DB
    };

    const user = await upsertUser(userData);
    return mapDbUserToProfile(user);
}

export async function updateUser(
    uid: string,
    data: Partial<Omit<UserProfile, "uid" | "createdAt">>
): Promise<UserProfile | null> {
    const current = await getUserById(uid);
    if (!current) return null;

    const updates: Partial<DbUserInsert> = {};
    if (data.username !== undefined) updates.username = data.username;
    if (data.email !== undefined) updates.email = data.email;
    if (data.imageURL !== undefined) updates.photoURL = data.imageURL;
    if (data.language !== undefined) updates.language = data.language;

    // Use specific update logic or reuse upsert if we have all data?
    // Drizzle update is better here.

    // We already have upsertUser in repo, but that replaces/conflicts.
    // Let's do a direct update here or add update to repo.
    // Direct usage of db here is acceptable if we consider this the implementation of the "Service".

    const [updated] = await db.update(users)
        .set(updates)
        .where(eq(users.id, uid))
        .returning();

    if (!updated) return null;
    return mapDbUserToProfile(updated);
}

export async function checkUsernameUnique(username: string, excludeUid?: string): Promise<boolean> {
    // Case insensitive check
    // We need to check if ANY user has this username
    // implementation: select count where lower(username) = lower(param) AND id != excludeUid

    const conditions = [eq(users.username, username)]; // Strict match or lower?
    // Postgres is case sensitive by default, but we might want case insensitive.
    // Let's stick to strict for now or use ilike if defined/supported easily.
    // Previous logic was: user.username.toLowerCase() === username.toLowerCase()

    // Drizzle doesn't have ilike in core without extensions often, but 'drizzle-orm' standard likely supports it or we use sql `lower()`.

    const result = await db.query.users.findFirst({
        where: (table, { eq, and, ne, sql }) => {
            const nameCheck = sql`lower(${table.username}) = lower(${username})`;
            if (excludeUid) {
                return and(nameCheck, ne(table.id, excludeUid));
            }
            return nameCheck;
        }
    });

    return !result;
}
