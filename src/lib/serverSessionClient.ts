import { SERVER_SESSION_PATH } from './sessionConfig';

type SessionUser = { getIdToken(): Promise<string> };

export class ServerSessionSync {
    private pending: Promise<void> = Promise.resolve();
    private revision = 0;
    private lastToken: string | null | undefined;

    sync(user: SessionUser | null): Promise<void> {
        const revision = ++this.revision;
        // Serialize writes: an older login response must never overwrite logout
        // or a newly selected account's Set-Cookie header.
        this.pending = this.pending.catch(() => {}).then(async () => {
            if (revision !== this.revision) return;
            const token = user ? await user.getIdToken() : null;
            if (revision !== this.revision || token === this.lastToken) return;
            const response = await fetch(SERVER_SESSION_PATH, {
                method: token ? 'POST' : 'DELETE',
                headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                credentials: 'same-origin',
                cache: 'no-store',
            });
            if (!response.ok) throw new Error(`Server session synchronization failed: ${response.status}`);
            this.lastToken = token;
        });
        return this.pending;
    }
}

const session = new ServerSessionSync();

export async function syncServerSession(user: SessionUser | null): Promise<void> {
    try {
        await session.sync(user);
    } catch (error) {
        // Public feed personalization must not prevent Firebase login or logout.
        console.error(error);
    }
}

export async function withServerSession<T extends { user: SessionUser }>(credential: Promise<T>): Promise<T> {
    const result = await credential;
    await syncServerSession(result.user);
    return result;
}
