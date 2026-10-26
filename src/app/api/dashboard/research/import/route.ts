import { NextRequest, NextResponse } from 'next/server';
import { requireDashboardAdmin } from '@/lib/dashboard/admin';
import { importSettings, parseKeywordExport } from '@/lib/research/import';
import { importResearch } from '@/lib/research/service';
import { RESEARCH_LIMITS } from '@/lib/research/config';
import { PRIVATE_HEADERS, researchError } from '@/lib/research/http';
import type { ResearchEvidence } from '@/lib/research/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export async function POST(request: NextRequest) {
    const denied = await requireDashboardAdmin(request);
    if (denied) return denied;
    if (
        Number(request.headers.get('content-length')) >
        RESEARCH_LIMITS.importBytes
    )
        return NextResponse.json(
            { error: 'Export exceeds the upload limit.' },
            { status: 413, headers: PRIVATE_HEADERS },
        );
    let rows: ResearchEvidence[];
    try {
        const data = await request.formData();
        const settings = importSettings(Object.fromEntries(data));
        const file = data.get('file');
        if (!(file instanceof File) || file.size > RESEARCH_LIMITS.importBytes)
            throw new Error(
                'Choose a Keyword Planner CSV or TSV export smaller than 5 MB.',
            );
        rows = parseKeywordExport(
            new Uint8Array(await file.arrayBuffer()),
            settings,
        );
    } catch (error) {
        return NextResponse.json(
            {
                error:
                    error instanceof Error ? error.message : 'Invalid import.',
            },
            { status: 400, headers: PRIVATE_HEADERS },
        );
    }
    try {
        await importResearch(rows);
        return NextResponse.json(
            { ok: true, imported: rows.length },
            { headers: PRIVATE_HEADERS },
        );
    } catch (error) {
        return researchError(error);
    }
}
