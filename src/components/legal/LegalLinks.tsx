import Link from 'next/link';
import { i18n, isLocale } from '@/i18n-config';
import { LEGAL_DOCUMENT_IDS, LEGAL_LINK_LABELS, legalPath } from '@/lib/legal';

export default function LegalLinks({
    locale = i18n.defaultLocale,
}: {
    locale?: string;
}) {
    const language = isLocale(locale) ? locale : i18n.defaultLocale;
    return (
        <nav
            aria-label="Legal"
            className="flex flex-wrap justify-center gap-x-6 gap-y-2 px-6 py-8 text-xs text-zinc-400"
        >
            {LEGAL_DOCUMENT_IDS.map((document) => (
                <Link
                    key={document}
                    href={legalPath(document, language)}
                    prefetch={false}
                    className="underline-offset-4 hover:text-zinc-100 hover:underline focus-visible:outline focus-visible:outline-offset-4"
                >
                    {LEGAL_LINK_LABELS[language][document]}
                </Link>
            ))}
        </nav>
    );
}
