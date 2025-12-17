import { auth } from './firebase';

/**
 * Fetch wrapper that automatically adds Firebase auth token to requests.
 * Use this for all authenticated API calls.
 * Throws if user is not authenticated.
 */
export async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
    const user = auth.currentUser;

    if (!user) {
        throw new Error('User not authenticated');
    }

    const token = await user.getIdToken();

    const headers = new Headers(options.headers);
    headers.set('Authorization', `Bearer ${token}`);

    return fetch(url, {
        ...options,
        headers,
    });
}

/**
 * Fetch wrapper that adds auth token if available, but doesn't throw if not.
 * Use this for endpoints that work for public content but need auth for private content.
 */
export async function optionalAuthFetch(url: string, options: RequestInit = {}): Promise<Response> {
    const user = auth.currentUser;

    const headers = new Headers(options.headers);

    if (user) {
        const token = await user.getIdToken();
        headers.set('Authorization', `Bearer ${token}`);
    }

    return fetch(url, {
        ...options,
        headers,
    });
}
