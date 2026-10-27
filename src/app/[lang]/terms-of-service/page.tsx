import LegalDocument from '@/components/legal/LegalDocument';
import { legalMetadata } from '@/lib/legal';

export const metadata = legalMetadata('terms-of-service');

export default function TermsOfServicePage() {
    return <LegalDocument document="terms-of-service" />;
}
