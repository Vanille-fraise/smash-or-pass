import { NextRequest } from 'next/server';
import { getFirebaseAdmin } from './firebaseAdmin';

export type AuthResult =
    | { authenticated: true; userId: string }
    | { authenticated: false; error: string };

/**
 * Verifies Firebase ID token from Authorization header.
 * Returns userId if authenticated, error message otherwise.
 */
export async function verifyAuth(request: NextRequest): Promise<AuthResult> {
    const authHeader = request.headers.get('authorization');

    if (!authHeader?.startsWith('Bearer ')) {
        return { authenticated: false, error: 'Missing or invalid Authorization header' };
    }

    const token = authHeader.substring(7);
    const { auth } = getFirebaseAdmin();

    if (!auth) {
        return { authenticated: false, error: 'Auth not configured' };
    }

    try {
        const decodedToken = await auth.verifyIdToken(token);
        return { authenticated: true, userId: decodedToken.uid };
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
