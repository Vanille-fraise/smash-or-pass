import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Deck from "../../../../components/Deck";
import { loadDeckPage } from "../../../../lib/publicDeck";
import { SITE_NAME, deckCanonicalUrl, hreflangLanguages, isListIndexable, ogLocale } from "../../../../lib/seo";
import { ListJsonLd } from "../../../../components/seo/ListJsonLd";
import { selectSeoDescription } from '../../../../lib/deckSeo/description';
import { NAVBAR_OUTER_HEIGHT } from '../../../../lib/constants';
import { loadReadyDeckTitle } from '../../../../lib/brand/discovery/read';

type Params = Promise<{ lang: string; uuid: string }>;

function describe(list: NonNullable<Awaited<ReturnType<typeof loadDeckPage>>['list']>) {
    const title = list.verifiedName ?? list.name;
    const creatorName = list.creator?.username ?? 'Anonymous';
    const cardCount = list.cards.length;
    const cardsPhrase = `${cardCount} card${cardCount === 1 ? '' : 's'}`;
    const summary = `A smash or pass list with ${cardsPhrase}, created by ${creatorName}.`;
    const description =
        list.description?.trim() ||
        `Play "${title}" — a smash or pass list with ${cardsPhrase}, created by ${creatorName}, on ${SITE_NAME}.`;
    return { title, summary, description };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    const { lang, uuid } = await params;
    const { list } = await loadDeckPage(uuid);
    if (!list) return {};

    const { title, description: fallback } = describe(list);
    const description = selectSeoDescription(list, lang, fallback);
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
        robots: isListIndexable(list) ? undefined : { index: false, follow: false },
    };
}

export default async function SmashListPage({ params }: { params: Params }) {
    const { lang, uuid } = await params;
    const { list, initialDeck } = await loadDeckPage(uuid);
    if (!list) notFound();

    const { title, summary, description } = describe(list);
    const branding = await loadReadyDeckTitle(uuid, title, list.privacy);

    return (
        <div className="flex h-[100dvh] flex-col overflow-hidden overscroll-none touch-none items-center justify-center font-sans" style={{ paddingTop: NAVBAR_OUTER_HEIGHT }}>
            <main className="flex h-full w-full max-w-5xl flex-col items-center justify-center px-6 pb-2">
                <Deck key={uuid} title={title} titleBranding={branding} initialListId={uuid} initialDeck={initialDeck} />
            </main>
            <ListJsonLd list={list} lang={lang} uuid={uuid} />
            {/* Additional context without JavaScript; the title already renders above. */}
            <noscript>
                <p>{summary}</p>
                {list.description?.trim() ? <p>{description}</p> : null}
            </noscript>
        </div>
    );
}
