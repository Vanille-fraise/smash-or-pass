import { NextRequest, NextResponse } from 'next/server';
import { requireDashboardAdmin } from '@/lib/dashboard/admin';
import { getResearchReport } from '@/db/repositories/research';
import { PRIVATE_HEADERS, researchError } from '@/lib/research/http';
import {
    RESEARCH_SOURCES,
    RESEARCH_WINDOWS,
    type ResearchWindow,
} from '@/lib/research/types';
import { isLocale } from '@/i18n-config';
import { filterResearchOpportunities } from '@/lib/research/report';

export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
    const denied = await requireDashboardAdmin(request);
    if (denied) return denied;
    const params = request.nextUrl.searchParams;
    const window = Number(params.get('window') ?? RESEARCH_WINDOWS[0]);
    const language = params.get('language');
    const source = params.get('source');
    const kind = params.get('kind');
    if (
        !RESEARCH_WINDOWS.includes(window as ResearchWindow) ||
        (language && language !== 'shared' && !isLocale(language)) ||
        (source && !RESEARCH_SOURCES.some((value) => value === source)) ||
        (kind && !['new', 'existing'].includes(kind))
    ) {
        return NextResponse.json(
            { error: 'Invalid research filters.' },
            { status: 400, headers: PRIVATE_HEADERS },
        );
    }
    try {
        const report = await getResearchReport(window as ResearchWindow);
        report.opportunities = filterResearchOpportunities(
            report.opportunities,
            {
                language: language ?? '',
                source: source ?? '',
                kind: kind ?? '',
                query: params.get('q') ?? '',
            },
        );
        return NextResponse.json(report, { headers: PRIVATE_HEADERS });
    } catch (error) {
        return researchError(error);
    }
}
