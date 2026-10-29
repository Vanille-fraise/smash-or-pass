import { isCronAuthorized } from '@/lib/cron';
import { NextRequest, NextResponse } from 'next/server';
import { refreshResearch } from '@/lib/research/service';
import { PRIVATE_HEADERS, researchError } from '@/lib/research/http';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export async function GET(request: NextRequest) {
    if (!isCronAuthorized(request))
        return NextResponse.json({ error: 'Not Found' }, { status: 404 });
    try {
        await refreshResearch();
        return NextResponse.json({ ok: true }, { headers: PRIVATE_HEADERS });
    } catch (error) {
        return researchError(error);
    }
}
