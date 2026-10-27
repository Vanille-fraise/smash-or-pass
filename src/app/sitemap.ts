import type { MetadataRoute } from 'next';
import { i18n } from '../i18n-config';
import { getIndexableListEntries } from '../lib/smashLists';
import { contentLastModified, deckCanonicalUrl, siteUrl } from '../lib/seo';
import { LEGAL_DOCUMENT_IDS, LEGAL_UPDATED_AT, legalPath } from '../lib/legal';

// Only `lastmod` is emitted: Google ignores `priority` and `changefreq` outright
// and only trusts a `lastmod` that is verifiably accurate, so every timestamp
// here reflects content or the fixed significant template revision, never the build clock.
//
// Google caps a single sitemap at 50,000 URLs / 50MB. Shard with
// generateSitemaps() if the catalog approaches ~45k (docs/SEO.md Appendix A.3).
//
// Revalidated hourly: without this the route prerenders once at build time and
// a list published afterwards would stay out of the sitemap until a redeploy.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const lists = await getIndexableListEntries();

    // Lists are authored in one language and only the UI chrome is translated, so
    // a single locale URL per list is correct; the page's own hreflang lets Google
    // discover the other three.
    const listRoutes: MetadataRoute.Sitemap = lists.map((list) => ({
        url: deckCanonicalUrl(list.id),
        lastModified: contentLastModified(list.updatedAt),
    }));

    // The home feed changes whenever the catalog does, so it borrows the newest
    // list's timestamp instead of shifting on every deploy.
    const newestListUpdate = lists.reduce<Date | undefined>(
        (newest, list) => (!newest || list.updatedAt > newest ? list.updatedAt : newest),
        undefined
    );
    const homeRoutes: MetadataRoute.Sitemap = i18n.locales.map((locale) => ({
        url: siteUrl(`/${locale}/home`),
        lastModified: contentLastModified(newestListUpdate),
    }));

    const legalRoutes: MetadataRoute.Sitemap = LEGAL_DOCUMENT_IDS.map((document) => ({
        url: siteUrl(legalPath(document)),
        lastModified: new Date(LEGAL_UPDATED_AT),
    }));

    return [...homeRoutes, ...legalRoutes, ...listRoutes];
}
