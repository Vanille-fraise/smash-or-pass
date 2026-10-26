import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth';

export async function requireDashboardAdmin(
    request: NextRequest,
): Promise<NextResponse | null> {
    const result = await verifyAuth(request);
    return result.authenticated &&
        !!result.email &&
        !!process.env.ADMIN_EMAIL &&
        result.email === process.env.ADMIN_EMAIL
        ? null
        : NextResponse.json({ error: 'Not Found' }, { status: 404 });
}
