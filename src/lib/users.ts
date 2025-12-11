import path from "path";
import fs from "fs/promises";

export type UserProfile = {
    uid: string;
    email: string | null;
    username: string;
    imageURL: string | null;
    language?: string;
    createdAt: string;
};

const USERS_DIR = path.resolve(process.cwd(), "data", "users");

async function ensureDir(dir: string) {
    await fs.mkdir(dir, { recursive: true });
}

function getUserFilePath(uid: string) {
    return path.join(USERS_DIR, `${uid}.json`);
}

export async function getUser(uid: string): Promise<UserProfile | null> {
    try {
        const filePath = getUserFilePath(uid);
        const raw = await fs.readFile(filePath, "utf8");
        return JSON.parse(raw) as UserProfile;
    } catch {
        return null;
    }
}

export async function createUser(
    uid: string,
    email: string | null,
    username: string,
    imageURL: string | null,
    language: string = "en"
): Promise<UserProfile> {
    await ensureDir(USERS_DIR);

    const profile: UserProfile = {
        uid,
        email,
        username,
        imageURL,
        language,
        createdAt: new Date().toISOString(),
    };

    await fs.writeFile(getUserFilePath(uid), JSON.stringify(profile, null, 2), "utf8");
    return profile;
}

export async function updateUser(
    uid: string,
    data: Partial<Omit<UserProfile, "uid" | "createdAt">>
): Promise<UserProfile | null> {
    const current = await getUser(uid);
    if (!current) return null;

    const updated: UserProfile = {
        ...current,
        ...data,
    };

    await fs.writeFile(getUserFilePath(uid), JSON.stringify(updated, null, 2), "utf8");
    return updated;
}

export async function checkUsernameUnique(username: string, excludeUid?: string): Promise<boolean> {
    await ensureDir(USERS_DIR);
    const files = await fs.readdir(USERS_DIR);

    for (const file of files) {
        if (!file.endsWith(".json")) continue;
        try {
            const raw = await fs.readFile(path.join(USERS_DIR, file), "utf8");
            const user = JSON.parse(raw) as UserProfile;

            if (excludeUid && user.uid === excludeUid) continue;

            if (user.username.toLowerCase() === username.toLowerCase()) {
                return false;
            }
        } catch {
            continue;
        }
    }
    return true;
}
