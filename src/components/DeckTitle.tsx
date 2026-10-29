import Image from 'next/image';
import Text from './Text';
import { resolveDeckTitle } from '../lib/brand/deckTitle';
import metrics from '../lib/brand/smash-cards-metrics.json';
import styles from './DeckTitle.module.css';

const CAP_CENTER = 0.5;
const SMASH_SIZE = {
    width: `calc(1cap * ${metrics.width / metrics.letterHeight})`,
    height: `calc(1cap * ${metrics.height / metrics.letterHeight})`,
    verticalAlign: `calc(1cap * ${CAP_CENTER - (metrics.height - metrics.letterCenterY) / metrics.letterHeight})`,
};

export default function DeckTitle({ title }: { title: string }) {
    const resolved = resolveDeckTitle(title);
    return (
        <Text variant="h2" as="h1" className={styles.title} title={title} aria-label={title} style={resolved.font ? { fontFamily: resolved.font.family, fontWeight: resolved.font.weight } : undefined}>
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
    );
}
