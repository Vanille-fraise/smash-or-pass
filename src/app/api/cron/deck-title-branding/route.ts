import { NextResponse } from 'next/server';
import { withNoIndex } from '@/lib/apiResponses';
import { isCronAuthorized } from '@/lib/cron';
import { recoverDeckTitleBranding } from '@/lib/brand/discovery/service';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export const GET = withNoIndex(async (request: Request) => {
    if (!isCronAuthorized(request)) return NextResponse.json({ error: 'Not Found' }, { status: 404 });
    try { return NextResponse.json({ results: await recoverDeckTitleBranding() }); }
    catch {
        console.error('[deck-title-branding] Recovery could not load due jobs.');
        return NextResponse.json({ error: 'Title branding recovery failed.' }, { status: 500 });
    }
});
