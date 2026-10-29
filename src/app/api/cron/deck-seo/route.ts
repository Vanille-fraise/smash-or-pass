import { NextResponse } from 'next/server';
import { isCronAuthorized } from '@/lib/cron';
import { runDeckSeoBatch } from '@/lib/deckSeo/service';
import { withNoIndex } from '@/lib/apiResponses';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export const GET = withNoIndex(async (request: Request) => {
    if (!isCronAuthorized(request)) return NextResponse.json({ error: 'Not Found' }, { status: 404 });
    try { return NextResponse.json({ results: await runDeckSeoBatch() }); }
    catch (error) {
        console.error('[deck-seo] Recovery failed.', error);
        return NextResponse.json({ error: 'SEO recovery failed; saved work is retained.' }, { status: 500 });
    }
});
