import { NextRequest, NextResponse } from 'next/server';
import { requireDashboardAdmin } from '@/lib/dashboard/admin';
import { refreshResearch } from '@/lib/research/service';
import { PRIVATE_HEADERS, researchError } from '@/lib/research/http';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export async function POST(request: NextRequest) {
    const denied = await requireDashboardAdmin(request);
    if (denied) return denied;
    try {
        await refreshResearch();
        return NextResponse.json({ ok: true }, { headers: PRIVATE_HEADERS });
    } catch (error) {
        return researchError(error);
    }
}
