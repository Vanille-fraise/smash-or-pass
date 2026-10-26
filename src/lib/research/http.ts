import { NextResponse } from 'next/server';
import { ResearchBusyError } from '@/db/repositories/research';

export const PRIVATE_HEADERS = { 'Cache-Control': 'private, no-store' };
export function researchError(error: unknown): NextResponse {
    if (error instanceof ResearchBusyError)
        return NextResponse.json(
            { error: error.message },
            { status: 409, headers: PRIVATE_HEADERS },
        );
    console.error(
        'Deck research failed:',
        error instanceof Error ? error.message : 'Unknown error',
    );
    return NextResponse.json(
        {
            error: 'Research is temporarily unavailable. The previous report is retained.',
        },
        { status: 503, headers: PRIVATE_HEADERS },
    );
}
