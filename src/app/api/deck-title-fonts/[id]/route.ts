import { readActiveBrandingFont } from '@/db/repositories/deckTitleBranding';
import { sha256Id, titleBrandingEnabled } from '@/lib/brand/discovery/config';

export const dynamic = 'force-dynamic';

const headers = {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex',
    'Cross-Origin-Resource-Policy': 'same-origin',
};

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    if (!titleBrandingEnabled() || !sha256Id.test(id)) return new Response(null, { status: 404, headers });
    try {
        const font = await readActiveBrandingFont(id);
        if (!font) return new Response(null, { status: 404, headers });
        return new Response(Uint8Array.from(Buffer.from(font.bytesBase64, 'base64')), {
            headers: { ...headers, 'Content-Type': font.format === 'truetype' ? 'font/ttf' : 'font/otf' },
        });
    } catch { return new Response(null, { status: 503, headers }); }
}
