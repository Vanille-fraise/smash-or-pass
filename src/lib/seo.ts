import type { PublicSmashList } from './smashLists';
import { i18n } from '../i18n-config';

/**
 * Canonical production origin. Backs metadataBase, every canonical/hreflang URL,
 * robots.txt and the sitemap, so it is defined once here and never re-spelled.
 * A trailing slash in the env var would produce `//path` URLs, so it is trimmed.
 */
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://smashmaker.cards').replace(
    /\/+$/,
    ''
);

export const SITE_NAME = 'Smashmaker';

// Significant public rendering update; deliberately fixed, never the build clock.
const PUBLIC_CONTENT_UPDATED_AT = Date.parse('2026-10-26T17:02:48Z');

export function contentLastModified(updatedAt?: Date): Date {
    return new Date(Math.max(updatedAt?.getTime() ?? PUBLIC_CONTENT_UPDATED_AT, PUBLIC_CONTENT_UPDATED_AT));
}

/** Deck content is untranslated; locale variants share the sitemap's preferred URL. */
export function deckCanonicalUrl(id: string): string {
    return siteUrl(`/${i18n.defaultLocale}/smash-list/${encodeURIComponent(id)}`);
}

/** Absolute canonical URL for an app path. `siteUrl()` returns the bare origin. */
export function siteUrl(path = '/'): string {
    return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Bare origin, for metadataBase and robots `host`. */
export function siteOrigin(): string {
    return SITE_URL;
}

/** Bare host (no scheme), for display in generated OG images. */
export function siteHost(): string {
    return new URL(SITE_URL).host;
}

/**
 * Flat palette for generated Open Graph images, lifted from the app's own
 * colors (globals.css --background plus the Tailwind zinc/purple/green/red
 * shades used across the UI). Shared by every og-image route; no gradients.
 */
export const OG_COLORS = {
    background: '#0a0a0a',
    surface: '#18181b',
    border: '#27272a',
    text: '#f4f4f5',
    muted: '#a1a1aa',
    accent: '#a855f7',
    smash: '#22c55e',
    pass: '#ef4444',
} as const;

/**
 * App locale code -> OpenGraph locale tag. hreflang uses the bare locale from
 * `i18n.locales`; OG wants a full language_TERRITORY tag.
 */
const LOCALE_TO_OG: Record<string, string> = {
    en: 'en_US',
    es: 'es_ES',
    fr: 'fr_FR',
    pt: 'pt_BR',
};

export function ogLocale(lang: string): string {
    return LOCALE_TO_OG[lang] ?? 'en_US';
}

/**
 * Symmetric hreflang map for a per-locale path template. Google ignores the
 * annotation unless every locale variant references every other one plus an
 * x-default, which this guarantees by building all of them from one template.
 */
export function hreflangLanguages(pathTemplate: (locale: string) => string): Record<string, string> {
    const languages: Record<string, string> = {};
    for (const locale of i18n.locales) {
        languages[locale] = siteUrl(pathTemplate(locale));
    }
    languages['x-default'] = siteUrl(pathTemplate(i18n.defaultLocale));
    return languages;
}

/**
 * Only moderated, publicly browsable lists may be indexed or appear in the
 * sitemap. Private/unlisted must stay reachable for their owner but noindex;
 * unverified has not passed moderation yet and flips over automatically on the
 * next crawl once it does.
 */
export function isListIndexable(
    list: Pick<PublicSmashList, 'privacy' | 'verified'>
): boolean {
    return list.privacy === 'public' && list.verified === 'verified';
}

/**
 * AI/LLM crawlers, allowed explicitly rather than relying on the `*` rule.
 * Most do not execute JavaScript, which is why the list page ships a
 * server-rendered <noscript> shell alongside its metadata.
 *
 * Deliberately includes the training agents (GPTBot, CCBot, Google-Extended,
 * Applebot-Extended): the chosen posture is maximum AI visibility. Note
 * Google-Extended governs Gemini/Vertex training only and has no effect on
 * Google Search indexing or AI Overviews, which use Googlebot.
 */
export const AI_CRAWLER_AGENTS = [
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'ClaudeBot',
    'Claude-SearchBot',
    'anthropic-ai',
    'PerplexityBot',
    'Perplexity-User',
    'Google-Extended',
    'CCBot',
    'Applebot-Extended',
    'Bytespider',
    'Amazonbot',
    'cohere-ai',
    'YouBot',
    'DuckAssistBot',
    'Meta-ExternalAgent',
] as const;
