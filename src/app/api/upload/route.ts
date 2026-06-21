import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth, unauthorizedResponse } from '@/lib/auth';
import { getPresignedUploadUrl } from '@/lib/r2';

export async function POST(request: NextRequest): Promise<Response> {
    try {
        // 1. Verify authentication
        const authResult = await verifyAuth(request);
        if (!authResult.authenticated) {
            return unauthorizedResponse(authResult.error);
        }

        // 2. Parse request details
        const body = await request.json();
        const { filename, contentType } = body;

        if (!filename || !contentType) {
            return NextResponse.json(
                { error: 'Missing filename or contentType in request body.' },
                { status: 400 }
            );
        }

        // 3. Generate presigned PUT URL and final public URL
        const uploadDetails = await getPresignedUploadUrl(filename, contentType);

        return NextResponse.json(uploadDetails);
    } catch (error) {
        console.error('Error generating upload signature:', error);
        return NextResponse.json(
            { error: (error as Error).message || 'Internal Server Error' },
            { status: 500 }
        );
    }
}
