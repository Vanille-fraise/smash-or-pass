import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Deck from '../../../../components/Deck';
import type { DeckPayload } from '../../../../lib/deckData';
import { BRAND_ASSETS, BRAND_CARD, BRAND_COLORS } from '../../../../lib/brand/tokens';
import { NAVBAR_OUTER_HEIGHT } from '../../../../lib/constants';

export const dynamic = 'force-dynamic';

const PREVIEW_DECK: DeckPayload = {
    id: 'brand-title-preview',
    items: [{ id: 'flame-card-preview', name: 'Flame card', imageURL: BRAND_ASSETS.card }],
};
// An edge-to-edge face exposes Card's CSS curve instead of the logo's baked-in corners.
const PLAIN_CARD_IMAGE = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BRAND_CARD.width} ${BRAND_CARD.height}"><rect width="100%" height="100%" fill="${BRAND_COLORS.white}"/></svg>`)}`;
const TITLE_EXAMPLES = [
    'League of smash skins', 'Fantasy favourites', 'Smash or pass Fire Emblem',
    'League of Legends Champions', 'Smash! SMASH? smash.',
    'My favourite smash characters across every universe and all of their alternate skins',
];
const EXPORTS = ['smash-cards', 'smash-maker', 'flame-card'] as const;

export default async function BrandTitlePreview({ params, searchParams }: {
    params: Promise<{ lang: string }>;
    searchParams: Promise<{ title?: string; surface?: string }>;
}) {
    if (process.env.NODE_ENV !== 'development') notFound();
    const { lang } = await params;
    const { title = TITLE_EXAMPLES[0], surface } = await searchParams;
    const previewDeck = surface === 'plain' ? {
        ...PREVIEW_DECK,
        items: PREVIEW_DECK.items.map(item => ({ ...item, name: 'Playing card', imageURL: PLAIN_CARD_IMAGE })),
    } : PREVIEW_DECK;
    return (
        <>
            <div className="flex h-[100dvh] flex-col items-center overflow-hidden font-sans" style={{ paddingTop: NAVBAR_OUTER_HEIGHT }}>
                <main className="flex h-full w-full max-w-5xl flex-col items-center justify-center px-6 pb-2">
                    <Deck title={title} initialDeck={previewDeck} />
                </main>
            </div>
            <section className="mx-auto flex max-w-3xl flex-col gap-6 p-6 font-sans">
                <h2 className="text-2xl font-bold">Title examples</h2>
                {TITLE_EXAMPLES.map(example => <Link key={example} className="underline" href={`/${lang}/preview/brand-title?title=${encodeURIComponent(example)}`}>{example}</Link>)}
                <h2 className="text-2xl font-bold">Brand exports</h2>
                {EXPORTS.map(name => (
                    <div key={name} className="flex flex-col items-start gap-3">
                        <Image src={`/brand/${name}.svg`} alt={name} width={240} height={160} className="h-40 w-60 object-contain" unoptimized />
                        <div className="flex gap-4"><a href={`/brand/${name}.svg`} download>SVG</a><a href={`/brand/${name}.png`} download>PNG</a></div>
                    </div>
                ))}
                <Link className="underline" href={`/${lang}/preview/recap`}>Recap branding preview</Link>
            </section>
        </>
    );
}
