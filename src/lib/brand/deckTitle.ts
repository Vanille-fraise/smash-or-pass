import { BRAND_ASSETS } from './tokens';
import metrics from './smash-cards-metrics.json';
import { TOPIC_TITLE_CATALOG, type TopicFont, type TopicTitleAsset } from './topicCatalog';

export interface TitlePart {
    text: string;
    image?: { src: string; width: number; height: number; kind: 'topic' | 'smash' };
}

export interface ResolvedDeckTitle {
    mode: 'font' | 'logo' | 'smash' | 'plain';
    font?: TopicFont;
    parts: TitlePart[];
}

interface TitleMatch {
    start: number;
    end: number;
    image: NonNullable<TitlePart['image']>;
}

export function wordMatches(title: string, word: string) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])${escaped}(?![\\p{L}\\p{M}\\p{N}_])`, 'giu');
    return [...title.matchAll(pattern)];
}

function splitTitle(title: string, matches: TitleMatch[]): TitlePart[] {
    const parts: TitlePart[] = [];
    let cursor = 0;
    // Longest first at the same position prevents a shorter topic hiding its full name.
    for (const match of matches.sort((a, b) => a.start - b.start || b.end - a.end)) {
        if (match.start < cursor) continue;
        if (match.start > cursor) parts.push({ text: title.slice(cursor, match.start) });
        parts.push({ text: title.slice(match.start, match.end), image: match.image });
        cursor = match.end;
    }
    if (cursor < title.length) parts.push({ text: title.slice(cursor) });
    return parts;
}

export function resolveDeckTitle(title: string, catalog: readonly TopicTitleAsset[] = TOPIC_TITLE_CATALOG): ResolvedDeckTitle {
    const topics = catalog.map(topic => ({ topic, matches: wordMatches(title, topic.name) })).filter(entry => entry.matches.length);
    const fontTopic = topics.filter(entry => entry.topic.font).sort((a, b) => b.topic.name.length - a.topic.name.length)[0];
    if (fontTopic) return { mode: 'font', font: fontTopic.topic.font, parts: [{ text: title }] };

    const logos: TitleMatch[] = topics.flatMap(({ topic, matches }) => {
        const logo = topic.logo;
        return logo ? matches.map(match => ({
            start: match.index, end: match.index + match[0].length,
            image: { ...logo, kind: 'topic' as const },
        })) : [];
    });
    if (logos.length) return { mode: 'logo', parts: splitTitle(title, logos) };

    const smashes = wordMatches(title, 'smash').map(match => ({
        start: match.index, end: match.index + match[0].length,
        image: { src: BRAND_ASSETS.fan, width: metrics.width, height: metrics.height, kind: 'smash' as const },
    }));
    return smashes.length ? { mode: 'smash', parts: splitTitle(title, smashes) } : { mode: 'plain', parts: [{ text: title }] };
}
