import { NextRequest, NextResponse } from 'next/server';
import { getUser } from '@/lib/users';
import { withNoIndex } from '@/lib/apiResponses';

export const GET = withNoIndex(
    async (
        request: NextRequest,
        { params }: { params: Promise<{ uid: string }> },
    ) => {
        const { uid } = await params;
        const user = await getUser(uid);

        if (!user) {
            return NextResponse.json(
                { error: 'User not found' },
                { status: 404 },
            );
        }

        return NextResponse.json({
            uid: user.uid,
            username: user.username,
            imageURL: user.imageURL,
            language: user.language,
            isGuest: user.isGuest,
            soundsEnabled: user.soundsEnabled,
            motionEnabled: user.motionEnabled,
            createdAt: user.createdAt,
        });
    },
);
