import type { Metadata } from 'next';
import { Locale, i18n } from '../../i18n-config';
import { getDictionary } from '../../get-dictionary';
import { SITE_NAME, ogLocale } from '../../lib/seo';
import { LanguageProvider } from '../../context/LanguageContext';
import { AuthProvider } from '../../context/AuthContext';
import { NotificationProvider } from '../../context/NotificationContext';
import TopNav from '../../components/TopNav';
import BrandLogo from '../../components/BrandLogo';
import LanguageRedirectGuard from '../../components/LanguageRedirectGuard';
import AnalyticsTracker from '../../components/AnalyticsTracker';
import { OrganizationSchema } from '../../components/seo/OrganizationSchema';
import { WebSiteSchema } from '../../components/seo/WebSiteSchema';
import { Analytics } from "@vercel/analytics/next"

// Generate static params for all locales to enable static optimization where possible
export async function generateStaticParams() {
    return i18n.locales.map((locale) => ({ lang: locale }));
}

// Locale-scoped defaults only. `alternates` and `openGraph.url` are
// deliberately absent: this layout wraps every [lang] route, and Next inherits
// layout metadata into child pages, so a canonical here would be claimed by
// /dashboard, /edit and friends too. Each content page sets its own.
export async function generateMetadata({
    params,
}: {
    params: Promise<{ lang: string }>;
}): Promise<Metadata> {
    const { lang } = await params;
    const dictionary = await getDictionary(lang as Locale);

    const homeTitle = dictionary.home?.title_start
        ? `${dictionary.home.title_start} ${dictionary.home.title_end ?? ''}`.trim()
        : undefined;

    return {
        title: {
            template: `%s | ${SITE_NAME}`,
            default: homeTitle ? `${homeTitle} | ${SITE_NAME}` : SITE_NAME,
        },
        description: dictionary.home?.subtitle ?? undefined,
        openGraph: { locale: ogLocale(lang) },
    };
}

export default async function LocalizedLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ lang: string }>;
}) {
    const { lang } = await params;
    const dictionary = await getDictionary(lang as Locale);

    return (
        <NotificationProvider>
            <LanguageProvider dictionary={dictionary} lang={lang}>
                <AuthProvider>
                    <Analytics />
                    <AnalyticsTracker />
                    <LanguageRedirectGuard />
                    <OrganizationSchema />
                    <WebSiteSchema />
                    <TopNav logo={<BrandLogo className="object-contain" />} />
                    {children}
                </AuthProvider>
            </LanguageProvider>
        </NotificationProvider>
    );
}
