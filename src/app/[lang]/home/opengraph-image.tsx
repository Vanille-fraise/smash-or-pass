import { ImageResponse } from 'next/og';
import { OG_COLORS, SITE_NAME, siteHost } from '../../../lib/seo';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function DefaultOpenGraphImage() {
    return new ImageResponse(
        (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: OG_COLORS.background,
                    color: OG_COLORS.text,
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        fontSize: 28,
                        letterSpacing: 8,
                        color: OG_COLORS.accent,
                        textTransform: 'uppercase',
                    }}
                >
                    Smash or pass
                </div>

                <div style={{ display: 'flex', fontSize: 96, fontWeight: 700, marginTop: 20 }}>
                    {SITE_NAME}
                </div>

                <div
                    style={{
                        display: 'flex',
                        fontSize: 32,
                        color: OG_COLORS.muted,
                        marginTop: 20,
                        textAlign: 'center',
                    }}
                >
                    Play public lists, or build your own and share them
                </div>

                <div style={{ display: 'flex', marginTop: 56 }}>
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 200,
                            height: 64,
                            borderRadius: 32,
                            border: `2px solid ${OG_COLORS.border}`,
                            background: OG_COLORS.surface,
                            color: OG_COLORS.smash,
                            fontSize: 26,
                            fontWeight: 600,
                        }}
                    >
                        SMASH
                    </div>
                    <div style={{ display: 'flex', width: 24 }} />
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 200,
                            height: 64,
                            borderRadius: 32,
                            border: `2px solid ${OG_COLORS.border}`,
                            background: OG_COLORS.surface,
                            color: OG_COLORS.pass,
                            fontSize: 26,
                            fontWeight: 600,
                        }}
                    >
                        PASS
                    </div>
                </div>

                <div style={{ display: 'flex', fontSize: 24, color: OG_COLORS.muted, marginTop: 56 }}>
                    {siteHost()}
                </div>
            </div>
        ),
        { ...size }
    );
}
