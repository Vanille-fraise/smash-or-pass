import { NextRequest, NextResponse } from 'next/server';
import { getBearerToken, unauthorizedResponse, verifyAuth } from '@/lib/auth';
import { getFirebaseAdmin } from '@/lib/firebaseAdmin';
import { withNoIndex } from '@/lib/apiResponses';
import { SERVER_SESSION_COOKIE, SERVER_SESSION_DURATION_MS, SERVER_SESSION_MAX_AGE_SECONDS } from '@/lib/sessionConfig';

const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SERVER_SESSION_MAX_AGE_SECONDS,
};

function checkOrigin(request: NextRequest): Response | undefined {
    if (request.headers.get('origin') !== request.nextUrl.origin) {
        return NextResponse.json({ error: 'Same-origin request required' }, { status: 403 });
    }
}

export const POST = withNoIndex(async (request: NextRequest) => {
    const rejected = checkOrigin(request);
    if (rejected) return rejected;
    const viewer = await verifyAuth(request, true);
    if (!viewer.authenticated) return unauthorizedResponse(viewer.error);
    const { auth } = getFirebaseAdmin();
    if (!auth) return unauthorizedResponse('Auth not configured');
    try {
        const session = await auth.createSessionCookie(getBearerToken(request)!, { expiresIn: SERVER_SESSION_DURATION_MS });
        const response = NextResponse.json({ ok: true });
        response.cookies.set(SERVER_SESSION_COOKIE, session, COOKIE_OPTIONS);
        return response;
    } catch {
        return NextResponse.json({ error: 'Could not establish server session' }, { status: 503 });
    }
});

export const DELETE = withNoIndex(async (request: NextRequest) => {
    const rejected = checkOrigin(request);
    if (rejected) return rejected;
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SERVER_SESSION_COOKIE, '', { ...COOKIE_OPTIONS, maxAge: 0 });
    return response;
});
