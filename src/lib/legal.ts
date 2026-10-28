import type { Metadata } from 'next';
import { i18n, type Locale } from '@/i18n-config';
import { SITE_NAME, siteUrl } from './seo';

const CONTACT_EMAIL_DOMAIN = 'smashmaker.cards';
export const LEGAL_CONTACT_EMAIL = `privacy@${CONTACT_EMAIL_DOMAIN}`;
export const SUPPORT_CONTACT_EMAIL = `contact@${CONTACT_EMAIL_DOMAIN}`;
export const LEGAL_UPDATED_AT = '2026-10-28';
export const LEGAL_DOCUMENTS = {
    'privacy-policy': {
        title: 'Privacy Policy',
        contactEmail: LEGAL_CONTACT_EMAIL,
        description: `How ${SITE_NAME} handles account information, game activity, uploaded content and Google data.`,
    },
    'terms-of-service': {
        title: 'Terms of Service',
        contactEmail: SUPPORT_CONTACT_EMAIL,
        description: `The rules for using ${SITE_NAME}, creating decks, sharing content and playing games.`,
    },
} as const;

export type LegalDocumentId = keyof typeof LEGAL_DOCUMENTS;
export const LEGAL_DOCUMENT_IDS = Object.keys(
    LEGAL_DOCUMENTS,
) as LegalDocumentId[];
export const LEGAL_LINK_LABELS: Record<
    Locale,
    Record<LegalDocumentId, string>
> = {
    en: {
        'privacy-policy': 'Privacy Policy',
        'terms-of-service': 'Terms of Service',
    },
    fr: {
        'privacy-policy': 'Confidentialité',
        'terms-of-service': 'Conditions d’utilisation',
    },
    es: {
        'privacy-policy': 'Privacidad',
        'terms-of-service': 'Términos de servicio',
    },
    pt: {
        'privacy-policy': 'Privacidade',
        'terms-of-service': 'Termos de uso',
    },
};

export function legalPath(
    document: LegalDocumentId,
    locale: Locale = i18n.defaultLocale,
): string {
    return `/${locale}/${document}`;
}

export function legalMetadata(document: LegalDocumentId): Metadata {
    const { title, description } = LEGAL_DOCUMENTS[document];
    const url = siteUrl(legalPath(document));
    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: {
            title,
            description,
            url,
            type: 'website',
            locale: 'en_US',
            siteName: SITE_NAME,
        },
    };
}
