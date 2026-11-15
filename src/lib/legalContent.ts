import { SITE_NAME } from './seo';
import { LEGAL_CONTACT_EMAIL, SUPPORT_CONTACT_EMAIL } from './legal';

export const LEGAL_CONTENT = {
    'privacy-policy': {
        introduction: `${SITE_NAME} is an independently operated service for creating, sharing and playing Smash or Pass decks. This policy explains the information handled when you browse, play, create content or contact us.`,
        sections: [
            {
                title: 'Who handles your information',
                paragraphs: [
                    `${SITE_NAME} is responsible for the service described here. For privacy questions, access requests or account deletion, email ${LEGAL_CONTACT_EMAIL}. You can use this address without signing in.`,
                ],
            },
            {
                title: 'Information collected',
                paragraphs: [
                    'Account information: a user identifier, email address, username, profile image, language and account preferences. Firebase Authentication handles sign-in, including email/password and Google Sign-In. Guest sessions also receive an identifier. Passwords are handled by Firebase rather than stored in the Smashmaker application database.',
                    'Content and gameplay: deck and card names, descriptions, images, visibility settings, saved games, votes and related timestamps. Information is required when needed to provide the feature you choose; optional profile fields and uploads are your choice.',
                    'Usage and technical information: first-party events include page visits, searches typed into the deck catalog, clicks, swipe activity, timing, device category, session identifiers and the relevant deck or card. These events can be linked to your registered or guest user identifier. Hosting and infrastructure providers also process technical connection and security information such as IP addresses.',
                    'Support messages: the subject, message, attachments, account identifier, username, email address, language and time supplied with a report. Please avoid including unnecessary personal or sensitive information in messages or uploaded content.',
                ],
            },
            {
                title: 'How information is used',
                paragraphs: [
                    'We use account and gameplay information to authenticate you, maintain preferences, save your choices, manage decks, and personalize the order of the public feed based on completed decks. This supports the service you request.',
                    'We use technical, analytics and moderation information to understand use of the service, improve features, prevent abuse, investigate reports and protect users. Where applicable, these purposes rely on legitimate interests in operating and securing the service, subject to your rights. We process information to meet legal obligations where required, and seek consent where applicable law requires it.',
                    'Smashmaker does not make decisions with legal or similarly significant effects about you. Automated moderation can flag or remove submitted content; you can contact us to request review.',
                ],
            },
            {
                title: 'Public content and visibility',
                paragraphs: [
                    'Public decks, their cards, creator usernames and profile images can be viewed by others and indexed or copied by search engines. Unlisted content is accessible to anyone with its link; it is not private. Private content is intended to be restricted to its owner. Games and reviews have their own visibility settings.',
                    'Your account email is not part of the public profile response. Choose a public username and profile image that you are comfortable sharing. Removing content from Smashmaker does not automatically remove copies, downloads or search-engine caches held by other parties.',
                ],
            },
            {
                title: 'Google Sign-In and Google API data',
                paragraphs: [
                    'If you choose Google Sign-In, Firebase receives the information needed to authenticate your Google account, including its identifier, email, display name and profile image. Smashmaker uses the resulting identity and profile information for your account. The sign-in integration does not request access to your Gmail messages, Drive files or contacts.',
                    'An administrator-only research feature accesses the operator’s authorized Search Console property and Google Ads keyword-planning data using a server-side service account. It stores search queries, landing pages, site-performance metrics, estimated keyword volumes and measurement periods to research deck topics. Visitors are not asked to connect their own Search Console or advertising accounts.',
                    'Google account information and research data are used for the features described in this policy, not sold or used to train AI models. Account credentials and access tokens are not published. Access to Google API research data is restricted to authorized administrators and the infrastructure needed to provide the feature.',
                ],
            },
            {
                title: 'Providers and sharing',
                paragraphs: [
                    'The service uses Google Firebase for authentication; Vercel for hosting and Web Analytics; Neon for application database storage; Cloudflare R2 for uploaded and processed images; Modal for image processing; Z.ai for automated content moderation, image descriptions and multilingual deck descriptions; ImprovMX for forwarding messages sent to our public email addresses; and the configured email provider for support correspondence. These providers process information needed for their respective tasks.',
                    'Submitted card or deck text and images may be sent to Z.ai for moderation and to generate image descriptions and multilingual deck descriptions for search and sharing. Relevant search phrases from the administrator research report may also be supplied to help describe matching topics accurately; account credentials, search-volume figures and site-performance metrics are not included. Images may be processed through Modal to generate display assets. Authorized administrators may review flagged content and support requests.',
                    'When you share a deck publicly or by link, Smashmaker may send its displayed title to Z.ai to identify its topic and search Wikimedia Commons for reusable title artwork or fonts. Z.ai may review previews of the Commons candidates. Modal may process a Commons font with the shared title to verify that it renders correctly. Private drafts are excluded from title branding discovery.',
                    'We may also disclose information when required by law or necessary to address fraud, security incidents or legal claims. Public content is shared according to its visibility setting. External images and links may cause your browser to contact other websites, whose own policies apply.',
                    'Providers may process information outside your country, including outside the European Economic Area. Contact us for information about the providers, processing locations and transfer safeguards relevant to your information.',
                ],
            },
            {
                title: 'Cookies, browser storage and analytics',
                paragraphs: [
                    'Firebase uses browser storage to maintain authentication. Smashmaker also uses browser storage for preferences and session behavior, and a secure, HTTP-only sign-in cookie on the production site to support personalized server-rendered pages. That server cookie lasts up to 14 days and is cleared from the browser on logout.',
                    'First-party analytics use a browser-session identifier and may link activity to your account or guest identifier. These analytics are separate from Vercel Web Analytics, which provides aggregated traffic statistics without third-party analytics cookies. Blocking storage or analytics requests can affect measurement, and blocking authentication storage can prevent account features from working.',
                    'You can manage cookies and site storage in your browser. Clearing guest-session storage or signing out can affect access to unsaved or guest activity. Contact us to exercise applicable rights concerning analytics linked to your identifier.',
                ],
            },
            {
                title: 'Retention and deletion',
                paragraphs: [
                    'Account, content and saved-game records are retained to provide your account and the activity you keep on the service, until removed through available controls or an account-deletion request. First-party analytics, moderation and support records are retained for service analysis, handling reports, security investigations and applicable legal obligations. They do not currently have a fixed automatic deletion schedule.',
                    'We assess deletion requests against the purpose of the records and any remaining legal or security need. Deletion can include removal or anonymization of associated information. Copies in provider backups or caches may remain until their normal replacement or expiry. We cannot remove copies independently retained by other people.',
                    `To request account closure or deletion, email ${LEGAL_CONTACT_EMAIL} with enough information to identify the account. We may ask for proportionate verification of ownership before acting. Do not send passwords or access tokens.`,
                ],
            },
            {
                title: 'Your choices and rights',
                paragraphs: [
                    'Depending on applicable law, you may request access, correction, deletion, restriction, portability or an objection to processing, and withdraw consent where processing relies on it. You can edit available profile fields and remove your own decks through the application. Contact us for other requests, including data associated with a guest session.',
                    'We respond within the periods required by applicable law; under the GDPR this is generally one month, with extensions where permitted. You may complain to the data-protection authority in your country or, where applicable, the authority where you live, work or believe an infringement occurred.',
                ],
            },
            {
                title: 'Children and sensitive information',
                paragraphs: [
                    'Smashmaker is an entertainment service and is not designed to collect personal information from young children. Use must comply with applicable age and consent requirements. If you believe a child has provided information without the necessary authorization, contact us so we can investigate and take appropriate action.',
                    'Do not upload confidential information about yourself or other people, or content that unlawfully exposes personal information. Entertainment preferences can be personal; consider the visibility of your decks and reviews before sharing them.',
                ],
            },
            {
                title: 'Updates and contact',
                paragraphs: [
                    `We update this page when the described practices change and revise its date. Material changes will be brought to users’ attention where required. Privacy requests can be sent to ${LEGAL_CONTACT_EMAIL}; general service questions can be sent to ${SUPPORT_CONTACT_EMAIL}.`,
                ],
            },
        ],
    },
    'terms-of-service': {
        introduction: `These terms govern use of ${SITE_NAME}, an independently operated platform for creating, sharing and playing Smash or Pass decks. By using the service, you agree to these terms to the extent permitted by applicable law.`,
        sections: [
            {
                title: 'Using the service',
                paragraphs: [
                    'Use Smashmaker only where you meet applicable age and consent requirements and can lawfully agree to these terms. If you need permission from a parent or guardian, obtain it before using the service.',
                    'Decks and votes are for entertainment. They do not establish facts about a person, their consent, their value or their endorsement of the service. Use the service respectfully and do not use it to harass or target people.',
                ],
            },
            {
                title: 'Accounts and guest sessions',
                paragraphs: [
                    'Keep your login credentials secure and provide accurate information where required for account operation. You are responsible for activity you authorize through your account. Tell us if you suspect unauthorized access.',
                    'Guest activity depends on a guest identity stored through your browser and authentication session. Losing that identity, clearing browser storage or using another device can prevent recovery of guest content. Registering or linking an account can make ongoing access more reliable.',
                ],
            },
            {
                title: 'Content you submit',
                paragraphs: [
                    'You retain the rights you have in your submitted text, images and decks. You must have the rights, permissions or other lawful basis needed to upload and share them, including applicable copyright, trademark, image and privacy rights.',
                    'You grant Smashmaker the non-exclusive permission needed to host, store, reproduce, resize, process, moderate and display that content, and to share it according to the visibility you select. Publicly shared content can be discovered, viewed and played by others. This permission lasts while necessary to provide the requested service, subject to deletion, backups and legal obligations described in the Privacy Policy.',
                    'Use a public username and profile image that you are comfortable displaying. Public, unlisted and private visibility have different effects. Anyone with an unlisted link can access that content; sharing a link can therefore expand its audience.',
                ],
            },
            {
                title: 'Prohibited behavior',
                paragraphs: [
                    'Do not submit unlawful content, sexual exploitation, sexualized depictions of minors, full nudity, explicit sexual imagery, threats, harassment, hateful abuse, private information about others, or material that infringes their rights. Content involving minors must never place them in an inappropriate context.',
                    'Do not distribute malware, impersonate others, bypass access controls, interfere with the service, automate abusive traffic, manipulate activity statistics or access private content without permission. Do not use the service to promote unlawful drug use or excessive violence.',
                ],
            },
            {
                title: 'Moderation and reports',
                paragraphs: [
                    'We use automated tools and administrative review to enforce content rules. Submitted text and images may be processed by service providers for moderation and image preparation. Automated decisions can be mistaken; you may contact us to contest a restriction or request review.',
                    'We may remove or restrict content or access where reasonably necessary to enforce these terms, address legal obligations, prevent abuse or protect the service and its users. Where required by law, we provide reasons and an opportunity to challenge the decision.',
                    `Report unlawful or infringing content to ${SUPPORT_CONTACT_EMAIL}. Include the relevant URL, the reason for the report, your relationship to any affected rights and a way to contact you. Share only information needed to assess the report.`,
                ],
            },
            {
                title: 'Third-party content and research estimates',
                paragraphs: [
                    'Third-party names, characters, images and trademarks remain subject to their owners’ rights. Their appearance in a deck does not imply sponsorship, affiliation or endorsement. Links and externally hosted material are subject to the third party’s own terms and policies.',
                    'Search-demand reports and SEO suggestions are research aids. Google Ads and imported Keyword Planner numbers are estimates, may group similar queries, and can omit information. Search Console impressions measure site visibility; autocomplete suggestions do not establish search volume. Research does not guarantee traffic, rankings or commercial results.',
                ],
            },
            {
                title: 'Availability and responsibility',
                paragraphs: [
                    'We work to provide a usable service, but features, compatibility and availability may change or be interrupted. Keep independent copies of content you need. We do not guarantee that all content is accurate, lawful, continuously available or free of technical problems.',
                    'To the extent permitted by applicable law, the service is provided as available without additional guarantees. Nothing in these terms excludes mandatory consumer rights or liability that cannot lawfully be excluded, including liability for fraud, deliberate misconduct or other protected circumstances.',
                ],
            },
            {
                title: 'Leaving the service and changes to these terms',
                paragraphs: [
                    `You can stop using the service at any time, remove content through available controls, and request account closure at ${LEGAL_CONTACT_EMAIL}. Information handling following closure is explained in the Privacy Policy.`,
                    'We may update these terms as the service or applicable requirements change. The updated version will carry a revised date. Where required, material changes will be notified before they take effect or will require renewed agreement.',
                ],
            },
            {
                title: 'Contact and applicable rights',
                paragraphs: [
                    `For service questions, disputes or legal notices, contact ${SITE_NAME} at ${SUPPORT_CONTACT_EMAIL}. Send privacy and account-deletion requests to ${LEGAL_CONTACT_EMAIL}. Please describe the issue and include relevant links so we can investigate.`,
                    'These terms do not remove protections provided by mandatory law in your jurisdiction or restrict your right to contact a competent authority or court. Where a provision cannot be enforced, the remaining terms continue to apply to the extent permitted by law.',
                ],
            },
        ],
    },
} as const;
