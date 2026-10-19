import type { Metadata } from "next";
import { getDictionary } from "../../../get-dictionary";
import type { Locale } from "../../../i18n-config";
import { getPublicListPreviews } from "../../../lib/smashLists";
import { SITE_NAME, hreflangLanguages, siteUrl } from "../../../lib/seo";
import HomeClient from "./HomeClient";

// The crawler shell is refreshed hourly rather than frozen at build time, so a
// newly published list can appear here without a redeploy. The interactive feed
// below it stays client-fetched and is unaffected.
export const revalidate = 3600;

// How many lists the no-JS shell links to. It is a signpost for crawlers that
// /home is a directory of lists, not a full mirror of the catalog — the sitemap
// already carries every indexable list.
const CRAWLER_SHELL_LIMIT = 40;

type Params = Promise<{ lang: string }>;

async function homeCopy(lang: string) {
    const dictionary = await getDictionary(lang as Locale);
    const home = dictionary.home;
    return {
        title: home?.title_start
            ? `${home.title_start} ${home.title_end ?? ''}`.trim()
            : SITE_NAME,
        description: home?.subtitle,
        heading: home?.check_this_out,
    };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    const { lang } = await params;
    const { title, description } = await homeCopy(lang);
    const canonical = siteUrl(`/${lang}/home`);

    return {
        title,
        description,
        alternates: {
            canonical,
            // Symmetric across all four locales plus x-default: Google discards
            // hreflang clusters where any variant fails to reference the others.
            languages: hreflangLanguages((locale) => `/${locale}/home`),
        },
        openGraph: { type: 'website', url: canonical, title, description, siteName: SITE_NAME },
        twitter: { card: 'summary_large_image', title, description },
    };
}

export default async function HomePage({ params }: { params: Params }) {
    const { lang } = await params;
    const { heading } = await homeCopy(lang);
    const crawlerLists = await getPublicListPreviews(undefined, CRAWLER_SHELL_LIMIT, 0);

    return (
        <>
            <HomeClient />
            {/* Machine-readable only: crawlers that do not execute JavaScript
                (GPTBot, ClaudeBot, PerplexityBot) otherwise see an empty feed
                here, since the grid above is fetched client-side. Renders
                nothing whenever scripting is enabled. */}
            <noscript>
                <div className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
                    {heading ? <h2 className="text-sm font-semibold text-white">{heading}</h2> : null}
                    <ul className="mt-6 space-y-2">
                        {crawlerLists.map((list) => (
                            <li key={list.id} className="text-sm">
                                <a className="text-zinc-300" href={`/${lang}/smash-list/${list.id}`}>
                                    {list.verifiedName ?? list.name}
                                </a>
                                <span className="text-zinc-500"> — {list.creator?.username}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </noscript>
        </>
    );
}
