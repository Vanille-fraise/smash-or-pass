import { Locale, i18n } from '../../i18n-config';
import { getDictionary } from '../../get-dictionary';
import { LanguageProvider } from '../../context/LanguageContext';
import { AuthProvider } from '../../context/AuthContext';
import { NotificationProvider } from '../../context/NotificationContext';
import { EmojiProvider } from '../../components/EmojiContext';
import TopNav from '../../components/TopNav';
import BrandLogo from '../../components/BrandLogo';
import LanguageRedirectGuard from '../../components/LanguageRedirectGuard';
import AnalyticsTracker from '../../components/AnalyticsTracker';
import { Analytics } from "@vercel/analytics/next"

// Generate static params for all locales to enable static optimization where possible
export async function generateStaticParams() {
    return i18n.locales.map((locale) => ({ lang: locale }));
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
                    <EmojiProvider>
                        <Analytics />
                        <AnalyticsTracker />
                        <LanguageRedirectGuard />
                        <TopNav logo={<BrandLogo className="h-11 w-11 object-contain" />} />
                        {children}
                    </EmojiProvider>
                </AuthProvider>
            </LanguageProvider>
        </NotificationProvider>
    );
}
