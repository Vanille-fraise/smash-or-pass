# Public policy pages

The public Privacy Policy and Terms of Service use the brand **Smashmaker**, **privacy@smashmaker.cards** for privacy/account-deletion requests, and **contact@smashmaker.cards** for general support, content reports and legal notices. ImprovMX forwards both addresses to the owner's inbox. The documents do not insert `CONTACT_EMAIL`, `ADMIN_EMAIL`, a personal name or private account email. The separate public-profile API also omits stored emails and uses an explicit response allowlist so future internal fields cannot appear accidentally.

After deployment, use these URLs in **Google Auth Platform → Branding → App domain**:

| Google field | URL |
| --- | --- |
| Application home page | `https://smashmaker.cards/en/home` |
| Application privacy policy link | `https://smashmaker.cards/en/privacy-policy` |
| Application Terms of Service link | `https://smashmaker.cards/en/terms-of-service` |

Both documents are server-rendered and readable without signing in or executing JavaScript. Homepage footer links are translated for each UI language. The documents themselves are explicitly English, share an English canonical URL across locale routes, and appear in the sitemap. Do not submit the URLs until the deployed site serves them publicly.

## Owner setup and review

1. **Forwarding configured:** on October 28, 2026, the owner confirmed both public addresses were configured through ImprovMX. Public DNS was checked and returned `mx1.improvmx.com` (priority 10), `mx2.improvmx.com` (priority 20), and SPF `v=spf1 include:spf.improvmx.com ~all`. This verifies domain-level routing, not delivery to each alias; test receipt separately. No test email was sent by the application or assistant. Keep the forwarding destination private and monitor it. Forwarding does not itself configure sending from these addresses: configure an appropriate sender before replying if your personal address must stay hidden.
2. Review both documents against actual operations before publishing them as binding policies. They cover Firebase authentication, identifiable first-party analytics and search text, Vercel analytics, Neon, Cloudflare R2, Modal image processing, Z.ai moderation and generated image/deck descriptions, ImprovMX forwarding, SMTP support and the administrator-only Google research connection. They do not claim all analytics are anonymous or invent automated deletion controls.
3. Determine the operator-identity, business-disclosure and consumer requirements applicable where you operate. The owner requested public use of the brand rather than a personal identity. Brand-only presentation is not a determination that all local operator-disclosure obligations are satisfied; no legal entity, country, postal address or court selection has been invented.
4. Confirm and document retention periods, deletion handling, lawful bases, any required consent, processor agreements and international-transfer safeguards. The current app has no fixed automatic expiry for first-party analytics, moderation or support records, and no self-service account-deletion button. The policy discloses the current retention limitation and offers requests by email; the text does not implement those operational processes. No new analytics/consent behavior is introduced by these pages.
5. Deploy, check both links while logged out, and enter the URLs above in Google’s Branding form. Check the published **user support email** too: Google can display that address on its consent screen. Keep `smashmaker.cards` in authorized domains and complete domain verification and brand publication as requested by Google. Adding pages does not itself grant Google Ads Basic access.

## Maintenance

Document text is in `src/lib/legalContent.ts`. Shared titles, URLs, contact address and revision date are in `src/lib/legal.ts`. Update the fixed revision date when the policies materially change. No new environment variables, dependencies or database migration are required.

Reference requirements: [Google brand verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification), [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), [CNIL transparency guidance](https://www.cnil.fr/fr/conformite-rgpd-information-des-personnes-et-transparence), [Vercel Web Analytics privacy](https://vercel.com/docs/analytics/privacy-policy). These documents are an implementation-grounded draft for owner review, not a legal-compliance certification.
