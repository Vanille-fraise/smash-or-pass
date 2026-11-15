import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Deck from "../../../../components/Deck";
import { loadDeckPage } from "../../../../lib/publicDeck";
import { SITE_NAME, deckCanonicalUrl, hreflangLanguages, ogLocale } from "../../../../lib/seo";
import { ListJsonLd } from "../../../../components/seo/ListJsonLd";
import { buildDeckDescriptionFallback, selectSeoDescription } from '../../../../lib/deckSeo/description';
import { NAVBAR_OUTER_HEIGHT, PUBLIC_DECK_STARTUP_TIMEOUT_MS } from '../../../../lib/constants';
import { loadReadyDeckTitle } from '../../../../lib/brand/discovery/read';

type Params = Promise<{ lang: string; uuid: string }>;

type DeckPageData = Awaited<ReturnType<typeof loadDeckPage>>;

// Keep the fallback usable even when the main stylesheet and client bundles fail.
const deckSummaryStyles = `
    [data-deck-summary] {
        position: fixed;
        inset-inline: 1rem;
        inset-block-end: 15%;
        max-inline-size: 32rem;
        margin: 0 auto;
        padding: 0.75rem 1rem;
        border-radius: 0.75rem;
        background: var(--background, Canvas);
        color: var(--foreground, CanvasText);
        text-align: center;
        line-height: 1.5;
        z-index: 21;
        visibility: hidden;
        animation: reveal-deck-summary 0s ${PUBLIC_DECK_STARTUP_TIMEOUT_MS}ms forwards;
    }
    @keyframes reveal-deck-summary { to { visibility: visible; } }
    @media (scripting: none) {
        [data-deck-summary] { animation: none; visibility: visible; }
    }
    [data-deck-startup-settled] ~ [data-deck-summary] { display: none; }
`;

function describe(
    list: NonNullable<DeckPageData['list']>,
    lang: string,
    initialDeck: DeckPageData['initialDeck'],
) {
    const title = list.verifiedName ?? list.name;
    const creatorName = list.creator?.username ?? 'Anonymous';
    const cardCount = list.cards.length;
    const cardsPhrase = `${cardCount} card${cardCount === 1 ? '' : 's'}`;
    const authoredDescription = list.description?.trim();
    const fallback = authoredDescription ||
        buildDeckDescriptionFallback(title, lang, initialDeck?.items) ||
        `Play "${title}" — a smash or pass list with ${cardsPhrase}, created by ${creatorName}, on ${SITE_NAME}.`;
    return { title, description: selectSeoDescription(list, lang, fallback) };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    const { lang, uuid } = await params;
    const { list, initialDeck } = await loadDeckPage(uuid);
    if (!list) return {};

    const { title, description } = describe(list, lang, initialDeck);
    const canonical = deckCanonicalUrl(uuid);

    return {
        title,
        description,
        alternates: {
            canonical,
            languages: hreflangLanguages((locale) => `/${locale}/smash-list/${uuid}`),
        },
        openGraph: {
            type: 'website',
            url: canonical,
            title,
            description,
            siteName: SITE_NAME,
            locale: ogLocale(lang),
        },
        twitter: { card: 'summary_large_image', title, description },
        // Unlisted lists stay shareable (that is their purpose) but must not be
        // indexed; the OG/Twitter tags above are what makes the share render.
        robots: initialDeck?.items.length ? undefined : { index: false, follow: false },
    };
}

export default async function SmashListPage({ params }: { params: Params }) {
    const { lang, uuid } = await params;
    const { list, initialDeck } = await loadDeckPage(uuid);
    if (!list) notFound();

    const { title, description } = describe(list, lang, initialDeck);
    const branding = await loadReadyDeckTitle(uuid, title, list.privacy);
    const hasPublicCards = !!initialDeck?.items.length;

    return (
        <div className="flex h-[100dvh] flex-col overflow-hidden overscroll-none touch-none items-center justify-center font-sans" style={{ paddingTop: NAVBAR_OUTER_HEIGHT }}>
            <main className="flex h-full w-full max-w-5xl flex-col items-center justify-center px-6 pb-2">
                {hasPublicCards && <style>{deckSummaryStyles}</style>}
                <Deck key={uuid} title={title} titleBranding={branding} initialListId={uuid} initialDeck={initialDeck} />
                {hasPublicCards && <p data-deck-summary="">{description}</p>}
            </main>
            <ListJsonLd list={list} lang={lang} uuid={uuid} description={description} />
        </div>
    );
}
