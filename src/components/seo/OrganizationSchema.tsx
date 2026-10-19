import { JsonLd } from './JsonLd';
import { SITE_NAME, siteOrigin } from '../../lib/seo';

export function OrganizationSchema() {
    return (
        <JsonLd
            data={{
                '@context': 'https://schema.org',
                '@type': 'Organization',
                '@id': `${siteOrigin()}/#organization`,
                name: SITE_NAME,
                url: siteOrigin(),
                logo: `${siteOrigin()}/icon.svg`,
            }}
        />
    );
}
