import Image from 'next/image';
import Text from './Text';
import { resolveDeckTitle } from '../lib/brand/deckTitle';
import metrics from '../lib/brand/smash-cards-metrics.json';
import { TOPIC_TITLE_CATALOG, type TopicTitleAsset } from '../lib/brand/topicCatalog';
import { sha256Id } from '../lib/brand/discovery/config';
import styles from './DeckTitle.module.css';

const CAP_CENTER = 0.5;
const SMASH_SIZE = {
    width: `calc(1cap * ${metrics.width / metrics.letterHeight})`,
    height: `calc(1cap * ${metrics.height / metrics.letterHeight})`,
    verticalAlign: `calc(1cap * ${CAP_CENTER - (metrics.height - metrics.letterCenterY) / metrics.letterHeight})`,
};

export default function DeckTitle({ title, branding }: { title: string; branding?: TopicTitleAsset }) {
    const resolved = resolveDeckTitle(title, branding ? [...TOPIC_TITLE_CATALOG, branding] : TOPIC_TITLE_CATALOG);
    const font = resolved.font;
    const fontId = font?.assetId;
    const format = font?.format;
    const weight = font?.weight ?? 0;
    const safeFontId = fontId && sha256Id.test(fontId) && (format === 'truetype' || format === 'opentype') &&
        Number.isInteger(weight) && weight >= 1 && weight <= 1000 ? fontId : null;
    return (
        <>
            {safeFontId && <style>{`@font-face{font-family:DeckTopic_${safeFontId};src:url("/api/deck-title-fonts/${safeFontId}") format("${format}");font-weight:${weight};font-display:swap;}`}</style>}
            <Text variant="h2" as="h1" className={styles.title} title={title} aria-label={title}
                style={font ? { fontFamily: `${font.family}, var(--font-geist-sans), sans-serif`, fontWeight: font.weight } : undefined}>
                {resolved.parts.map((part, index) => part.image ? (
                    <span key={index} className={styles.wordmark}>
                        <span className="sr-only">{part.text}</span>
                        <Image
                            src={part.image.src}
                            alt=""
                            aria-hidden="true"
                            width={Math.ceil(part.image.width)}
                            height={Math.ceil(part.image.height)}
                            className={part.image.kind === 'smash' ? styles.smash : styles.topic}
                            style={part.image.kind === 'smash' ? SMASH_SIZE : undefined}
                            unoptimized
                        />
                    </span>
                ) : part.text)}
            </Text>
        </>
    );
}
