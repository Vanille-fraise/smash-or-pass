import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';

export async function POST(request: Request): Promise<NextResponse> {
    const body = (await request.json()) as HandleUploadBody;

    try {
        const jsonResponse = await handleUpload({
            body,
            request,
            onBeforeGenerateToken: async (/* pathname */ /* clientPayload */) => {
                // Generate a client token for the browser to upload the file
                // ⚠️ Authenticate and authorize users here, not in the browser

                // Example: only allow image uploads
                // if (!pathname.match(/\.(jpg|jpeg|png|gif|webp|svg)$/i)) {
                //   throw new Error('Invalid file type');
                // }

                return {
                    allowedContentTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'],
                    tokenPayload: JSON.stringify({
                        // optional, sent to your server on upload completion
                        // user_id: user.id,
                    }),
                };
            },
            onUploadCompleted: async ({ blob /* tokenPayload */ }) => {
                // Get notified of client upload completion
                // ⚠️ This will not work on Vercel Edge Functions, use Node.js
                console.log('blob uploaded', blob.url);

                try {
                    // Run any logic after the file upload completed
                    // const { user_id } = JSON.parse(tokenPayload);
                    // await db.update({ avatar: blob.url, userId: user_id });
                } catch {
                    throw new Error('Could not update user');
                }
            },
        });

        return NextResponse.json(jsonResponse);
    } catch (error) {
        return NextResponse.json(
            { error: (error as Error).message },
            { status: 400 }, // The webhook will retry 5 times waiting for a 200
        );
    }
}
