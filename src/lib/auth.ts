import { NextRequest } from 'next/server';
import { getFirebaseAdmin } from './firebaseAdmin';

export type AuthResult =
    | {
        authenticated: true;
        userId: string;
        email: string | null;
        isAnonymous: boolean;
        signInProvider: string | null;
    }
    | { authenticated: false; error: string };

export function getBearerToken(request: NextRequest): string | undefined {
    const authHeader = request.headers.get('authorization');
    return authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : undefined;
}

/** Verify a bearer token; session creation also checks account revocation. */
export async function verifyAuth(request: NextRequest, checkRevoked = false): Promise<AuthResult> {
    const token = getBearerToken(request);
    if (!token) {
        return { authenticated: false, error: 'Missing or invalid Authorization header' };
    }

    const { auth } = getFirebaseAdmin();

    if (!auth) {
        return { authenticated: false, error: 'Auth not configured' };
    }

    try {
        const decodedToken = await auth.verifyIdToken(token, checkRevoked);
        const signInProvider = decodedToken.firebase?.sign_in_provider ?? null;
        return {
            authenticated: true,
            userId: decodedToken.uid,
            email: decodedToken.email ?? null,
            isAnonymous: signInProvider === 'anonymous',
            signInProvider,
        };
    } catch (error) {
        console.error('Token verification failed:', error);
        return { authenticated: false, error: 'Invalid or expired token' };
    }
}

/**
 * Helper to create a 401 response.
 */
export function unauthorizedResponse(message: string = 'Unauthorized') {
    return new Response(JSON.stringify({ error: message }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
    });
}
