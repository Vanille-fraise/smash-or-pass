import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Deck from "../../../../components/Deck";
import { loadDeckPage } from "../../../../lib/publicDeck";
import { SITE_NAME, deckCanonicalUrl, hreflangLanguages, ogLocale } from "../../../../lib/seo";
import { ListJsonLd } from "../../../../components/seo/ListJsonLd";
import { buildDeckDescriptionFallback, selectSeoDescription } from '../../../../lib/deckSeo/description';
import { NAVBAR_OUTER_HEIGHT } from '../../../../lib/constants';
import { loadReadyDeckTitle } from '../../../../lib/brand/discovery/read';

type Params = Promise<{ lang: string; uuid: string }>;

type DeckPageData = Awaited<ReturnType<typeof loadDeckPage>>;

function describe(
    list: NonNullable<DeckPageData['list']>,
    lang: string,
    initialDeck: DeckPageData['initialDeck'],
) {
    const title = list.verifiedName ?? list.name;
    const creatorName = list.creator?.username ?? 'Anonymous';
    const cardCount = list.cards.length;
    const cardsPhrase = `${cardCount} card${cardCount === 1 ? '' : 's'}`;
    const summary = `A smash or pass list with ${cardsPhrase}, created by ${creatorName}.`;
    const authoredDescription = list.description?.trim();
    const fallback = authoredDescription ||
        buildDeckDescriptionFallback(title, lang, initialDeck?.items) ||
        `Play "${title}" — a smash or pass list with ${cardsPhrase}, created by ${creatorName}, on ${SITE_NAME}.`;
    return { title, summary, authoredDescription, description: selectSeoDescription(list, lang, fallback) };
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

    const { title, summary, authoredDescription, description } = describe(list, lang, initialDeck);
    const branding = await loadReadyDeckTitle(uuid, title, list.privacy);

    return (
        <div className="flex h-[100dvh] flex-col overflow-hidden overscroll-none touch-none items-center justify-center font-sans" style={{ paddingTop: NAVBAR_OUTER_HEIGHT }}>
            <main className="flex h-full w-full max-w-5xl flex-col items-center justify-center px-6 pb-2">
                <Deck key={uuid} title={title} titleBranding={branding} initialListId={uuid} initialDeck={initialDeck} />
            </main>
            <ListJsonLd list={list} lang={lang} uuid={uuid} description={description} />
            {/* Additional context without JavaScript; the title already renders above. */}
            <noscript>
                <p>{summary}</p>
                {authoredDescription ? <p>{authoredDescription}</p> : null}
            </noscript>
        </div>
    );
}
