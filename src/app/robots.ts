import type { MetadataRoute } from 'next';
import { AI_CRAWLER_AGENTS, siteOrigin } from '../lib/seo';
import { PUBLIC_LISTS_CRAWLER_PATHS } from '../lib/listRoutes';

const ALLOWED = ['/', ...PUBLIC_LISTS_CRAWLER_PATHS];

// Auth-gated, personal, or dev-only paths. Rules are prefix matches and `/*`
// stands in for the [lang] segment, so one entry covers all four locales.
const DISALLOWED = [
    '/api/',
    '/preview/',
    '/*/edit',
    '/*/dashboard',
    '/*/preview/',
    '/*/sound-test',
    '/*/smashed',
    '/*/list-creation',
    // Recap pages are deliberately kept out of the index. Blocked here rather
    // than with a per-page noindex, because a robots.txt block would stop Google
    // from ever seeing that tag.
    '/*/list-reviews/',
];

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: '*',
                allow: ALLOWED,
                disallow: DISALLOWED,
            },
            // Restated for AI agents instead of leaving them to inherit `*`, so a
            // future blanket disallow cannot silently drop them.
            {
                userAgent: [...AI_CRAWLER_AGENTS],
                allow: ALLOWED,
                disallow: DISALLOWED,
            },
        ],
        sitemap: `${siteOrigin()}/sitemap.xml`,
        host: siteOrigin(),
    };
}
