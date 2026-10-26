import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { getDictionary } from "../../../get-dictionary";
import type { Locale } from "../../../i18n-config";
import { getRandomPublicListPreviews } from "../../../lib/smashLists";
import { PUBLIC_LISTS_PAGE_SIZE } from "../../../lib/listPagination";
import { SITE_NAME, hreflangLanguages, siteUrl } from "../../../lib/seo";
import { getServerViewerId } from "../../../lib/serverSession";
import HomeClient from "./HomeClient";

// A viewer's ordering must never enter the shared route cache.
export const dynamic = 'force-dynamic';

type Params = Promise<{ lang: string }>;

async function homeCopy(lang: string) {
    const dictionary = await getDictionary(lang as Locale);
    const home = dictionary.home;
    return {
        title: home?.title_start
            ? `${home.title_start} ${home.title_end ?? ''}`.trim()
            : SITE_NAME,
        description: home?.subtitle,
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

export default async function HomePage() {
    const initialSeed = randomUUID();
    const initialViewerId = await getServerViewerId();
    const initialLists = await getRandomPublicListPreviews(PUBLIC_LISTS_PAGE_SIZE, 0, initialSeed, initialViewerId ?? undefined);
    return <HomeClient initialLists={initialLists} initialSeed={initialSeed} initialViewerId={initialViewerId} />;
}
