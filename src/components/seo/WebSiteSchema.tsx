import { JsonLd } from './JsonLd';
import { SITE_NAME, siteOrigin } from '../../lib/seo';

// No SearchAction: Google removed the sitelinks search box on 2024-11-21, so it
// earns nothing. WebSite still feeds the site name in results.
export function WebSiteSchema() {
    return (
        <JsonLd
            data={{
                '@context': 'https://schema.org',
                '@type': 'WebSite',
                name: SITE_NAME,
                url: siteOrigin(),
                description:
                    'Create and play smash or pass lists. Browse public lists or make your own.',
                publisher: { '@id': `${siteOrigin()}/#organization` },
            }}
        />
    );
}
