import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { getList } from '../../../../lib/smashLists';
import { OG_COLORS, SITE_NAME, siteHost } from '../../../../lib/seo';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = `${SITE_NAME} smash or pass list`;

const THUMB_WIDTH = 420;
const THUMB_TIMEOUT_MS = 4000;
const MAX_TITLE_CHARS = 60;

/**
 * Card art lives on Cloudflare R2, so a dead or slow URL must never take the
 * whole share card down with it — the layout simply drops the image panel.
 *
 * The bytes are re-encoded through sharp because R2 serves card art as WebP and
 * next/og's rasteriser has no WebP decoder. It returns a data URI because satori
 * only accepts a string or a bare ArrayBuffer here, not the Buffer sharp yields.
 * Cropping to the panel also keeps the <img> off satori's objectFit support.
 */
async function loadThumbnail(url: string | undefined): Promise<string | null> {
    if (!url) return null;
    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(THUMB_TIMEOUT_MS) });
        if (!response.ok) return null;
        const png = await sharp(Buffer.from(await response.arrayBuffer()))
            .resize(THUMB_WIDTH, size.height, { fit: 'cover', position: 'centre' })
            .png()
            .toBuffer();
        return `data:image/png;base64,${png.toString('base64')}`;
    } catch {
        return null;
    }
}

function truncate(value: string, max: number): string {
    const single = value.replace(/\s+/g, ' ').trim();
    return single.length <= max ? single : `${single.slice(0, max - 1).trimEnd()}…`;
}

export default async function ListOpenGraphImage({
    params,
}: {
    params: Promise<{ lang: string; uuid: string }>;
}) {
    const { uuid } = await params;
    const list = await getList(uuid);

    const title = truncate(list?.verifiedName ?? list?.name ?? SITE_NAME, MAX_TITLE_CHARS);
    const creatorName = list?.creator?.username ?? 'Anonymous';
    const cardCount = list?.cards.length ?? 0;
    const thumbnail = await loadThumbnail(
        list?.verifiedThumbnail ?? list?.thumbnail ?? list?.autoThumbnail
    );

    return new ImageResponse(
        (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    background: OG_COLORS.background,
                    color: OG_COLORS.text,
                }}
            >
                {thumbnail ? (
                    <div
                        style={{
                            display: 'flex',
                            width: THUMB_WIDTH,
                            height: '100%',
                            borderRight: `2px solid ${OG_COLORS.border}`,
                        }}
                    >
                        <img
                            src={thumbnail}
                            alt=""
                            style={{ display: 'flex', width: THUMB_WIDTH, height: size.height }}
                        />
                    </div>
                ) : null}

                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        padding: '0 64px',
                        width: thumbnail ? size.width - THUMB_WIDTH : '100%',
                        height: '100%',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            fontSize: 24,
                            letterSpacing: 6,
                            color: OG_COLORS.accent,
                            textTransform: 'uppercase',
                        }}
                    >
                        Smash or pass
                    </div>

                    <div
                        style={{
                            display: 'flex',
                            fontSize: 64,
                            fontWeight: 700,
                            lineHeight: 1.15,
                            marginTop: 20,
                        }}
                    >
                        {title}
                    </div>

                    <div style={{ display: 'flex', fontSize: 30, color: OG_COLORS.muted, marginTop: 20 }}>
                        by {creatorName}
                    </div>

                    <div style={{ display: 'flex', marginTop: 40 }}>
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '0 28px',
                                height: 56,
                                borderRadius: 28,
                                border: `2px solid ${OG_COLORS.border}`,
                                background: OG_COLORS.surface,
                                color: OG_COLORS.text,
                                fontSize: 24,
                                fontWeight: 600,
                            }}
                        >
                            {cardCount} card{cardCount === 1 ? '' : 's'}
                        </div>
                    </div>

                    <div style={{ display: 'flex', fontSize: 22, color: OG_COLORS.muted, marginTop: 40 }}>
                        {siteHost()}
                    </div>
                </div>
            </div>
        ),
        { ...size }
    );
}
