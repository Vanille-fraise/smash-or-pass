import 'server-only';
import { cookies } from 'next/headers';
import { getFirebaseAdmin } from './firebaseAdmin';
import { SERVER_SESSION_COOKIE } from './sessionConfig';

/** Public feed ordering only; mutations and private resources still require a bearer token. */
export async function getServerViewerId(): Promise<string | null> {
    const session = (await cookies()).get(SERVER_SESSION_COOKIE)?.value;
    if (!session) return null;
    const { auth } = getFirebaseAdmin();
    if (!auth) return null;
    try {
        const claims = await auth.verifySessionCookie(session, true);
        return claims.uid;
    } catch {
        // An expired, revoked or unavailable session falls back to real public content.
        return null;
    }
}
