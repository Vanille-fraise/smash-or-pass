import { JsonLd } from './JsonLd';
import type { PublicSmashList } from '../../lib/smashLists';
import { deckCanonicalUrl, siteOrigin, siteUrl } from '../../lib/seo';
import { selectSeoDescription } from '../../lib/deckSeo/description';

const MAX_INDEXED_CARDS = 50;

export function ListJsonLd({
    list,
    lang,
    uuid,
}: {
    list: PublicSmashList;
    lang: string;
    uuid: string;
}) {
    const title = list.verifiedName ?? list.name;
    const url = deckCanonicalUrl(uuid);
    const creatorName = list.creator?.username ?? 'Anonymous';
    const cardCount = list.cards?.length ?? 0;
    const fallback =
        list.description?.trim() ||
        `A smash or pass list with ${cardCount} cards by ${creatorName}.`;
    const description = selectSeoDescription(list, lang, fallback);

    return (
        <>
            <JsonLd
                data={{
                    '@context': 'https://schema.org',
                    // VideoGame alone earns no Google rich result; co-typing with
                    // WebApplication plus a free offer is what makes the
                    // software-app result reachable at all.
                    '@type': ['VideoGame', 'WebApplication'],
                    name: title,
                    description,
                    url,
                    image: list.verifiedThumbnail ?? list.thumbnail ?? undefined,
                    datePublished: list.createdAt,
                    dateModified: list.updatedAt,
                    applicationCategory: 'Game',
                    operatingSystem: 'Web',
                    playMode: 'SinglePlayer',
                    numberOfPlayers: { '@type': 'QuantitativeValue', value: 1 },
                    offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
                    author: { '@type': 'Person', name: creatorName },
                    publisher: { '@id': `${siteOrigin()}/#organization` },
                }}
            />
            {cardCount > 0 && (
                <JsonLd
                    data={{
                        '@context': 'https://schema.org',
                        '@type': 'ItemList',
                        name: `${title} — cards`,
                        url,
                        numberOfItems: cardCount,
                        // Position-only items: card names are not on
                        // PublicSmashList, and position-only is valid markup.
                        itemListElement: list.cards.slice(0, MAX_INDEXED_CARDS).map((_, index) => ({
                            '@type': 'ListItem',
                            position: index + 1,
                        })),
                    }}
                />
            )}
            <JsonLd
                data={{
                    '@context': 'https://schema.org',
                    '@type': 'BreadcrumbList',
                    itemListElement: [
                        {
                            '@type': 'ListItem',
                            position: 1,
                            name: 'Home',
                            item: siteUrl(`/${lang}/home`),
                        },
                        { '@type': 'ListItem', position: 2, name: title, item: url },
                    ],
                }}
            />
        </>
    );
}
