import Link from 'next/link';
import {
    LEGAL_CONTACT_EMAIL,
    LEGAL_DOCUMENTS,
    LEGAL_UPDATED_AT,
    type LegalDocumentId,
} from '@/lib/legal';
import { SITE_NAME } from '@/lib/seo';
import { i18n } from '@/i18n-config';
import LegalLinks from './LegalLinks';
import { LEGAL_CONTENT } from '@/lib/legalContent';

export default function LegalDocument({
    document,
}: {
    document: LegalDocumentId;
}) {
    const { title } = LEGAL_DOCUMENTS[document];
    const { introduction, sections } = LEGAL_CONTENT[document];
    return (
        <main
            lang="en"
            className="relative mx-auto max-w-3xl px-6 pb-10 pt-28 text-zinc-300 sm:px-8"
        >
            <header className="border-b border-zinc-800 pb-8">
                <Link
                    href={`/${i18n.defaultLocale}/home`}
                    className="text-sm text-zinc-400 underline-offset-4 hover:text-zinc-100 hover:underline"
                >
                    {SITE_NAME}
                </Link>
                <h1 className="mt-5 text-3xl font-semibold tracking-tight text-zinc-100 sm:text-4xl">
                    {title}
                </h1>
                <p className="mt-3 text-xs text-zinc-400">
                    Last updated{' '}
                    <time dateTime={LEGAL_UPDATED_AT}>{LEGAL_UPDATED_AT}</time>{' '}
                    · English version
                </p>
                <p className="mt-6 text-base leading-7">{introduction}</p>
                <a
                    href={`mailto:${LEGAL_CONTACT_EMAIL}`}
                    className="mt-4 inline-block break-all text-sm text-zinc-100 underline underline-offset-4"
                >
                    {LEGAL_CONTACT_EMAIL}
                </a>
            </header>
            <article className="space-y-9 py-9 text-sm leading-7 sm:text-base">
                {sections.map(({ title: heading, paragraphs }, index) => (
                    <section key={heading} aria-labelledby={`section-${index}`}>
                        <h2
                            id={`section-${index}`}
                            className="mb-3 text-lg font-semibold leading-7 text-zinc-100"
                        >
                            {index + 1}. {heading}
                        </h2>
                        <div className="space-y-4">
                            {paragraphs.map((paragraph) => (
                                <p key={paragraph}>{paragraph}</p>
                            ))}
                        </div>
                    </section>
                ))}
            </article>
            <footer className="border-t border-zinc-800">
                <LegalLinks />
            </footer>
        </main>
    );
}
