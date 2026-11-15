export interface TopicFont {
    family: string;
    weight: number;
    assetId?: string;
    format?: 'truetype' | 'opentype';
}

export interface TopicTitleAsset {
    name: string;
    font?: TopicFont;
    logo?: { src: string; width: number; height: number };
    source: string;
    usage: string;
}

const WORDMARK_USAGE = 'PD-textlogo on Wikimedia Commons; trademark restrictions remain. Monochrome adaptation; see docs/BRAND-ASSETS.md.';

// No font is registered without explicit permission for free web distribution.
export const TOPIC_TITLE_CATALOG: readonly TopicTitleAsset[] = [
    {
        name: 'Fire Emblem',
        logo: { src: '/brand/topics/fire-emblem.svg', width: 500, height: 100 },
        source: 'https://commons.wikimedia.org/wiki/File:Fire_Emblem_logo.svg',
        usage: WORDMARK_USAGE,
    },
    {
        name: 'League of Legends',
        logo: { src: '/brand/topics/league-of-legends.svg', width: 600, height: 229.42 },
        source: 'https://commons.wikimedia.org/wiki/File:League_of_Legends_2019_vector.svg',
        usage: WORDMARK_USAGE,
    },
];
