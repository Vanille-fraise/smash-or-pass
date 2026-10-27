import LegalDocument from '@/components/legal/LegalDocument';
import { legalMetadata } from '@/lib/legal';

export const metadata = legalMetadata('privacy-policy');

export default function PrivacyPolicyPage() {
    return <LegalDocument document="privacy-policy" />;
}
