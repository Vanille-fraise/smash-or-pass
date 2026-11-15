import type { TopicTitleAsset } from '../topicCatalog';
import { eligibleDiscoveryTitle, titleFingerprint } from './state';
import { sha256Id, titleBrandingEnabled } from './config';

export async function loadReadyDeckTitle(listId: string, title: string, privacy: string): Promise<TopicTitleAsset | undefined> {
    if (!titleBrandingEnabled() || privacy === 'private' || !eligibleDiscoveryTitle(title)) return undefined;
    try {
        const { readBrandingResult } = await import('../../../db/repositories/deckTitleBranding');
        const rows = await readBrandingResult(listId, titleFingerprint(title));
        const name = rows[0]?.topic;
        if (!name) return undefined;
        const asset: TopicTitleAsset = { name, source: 'Wikimedia Commons', usage: 'Verified public domain or CC0' };
        for (const row of rows) {
            if (row.kind === 'font' && sha256Id.test(row.id) && (row.format === 'truetype' || row.format === 'opentype')) {
                const weight = Number(row.weight);
                if (Number.isInteger(weight) && weight >= 1 && weight <= 1000) {
                    asset.font = { family: `DeckTopic_${row.id}`, weight, assetId: row.id, format: row.format };
                }
            } else if (row.kind === 'wordmark' && row.src) {
                const width = Number(row.width);
                const height = Number(row.height);
                if (width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height)) asset.logo = { src: row.src, width, height };
            }
        }
        return asset.font || asset.logo ? asset : undefined;
    } catch {
        console.warn('[deck-title-branding] Could not load an optional title asset.');
        return undefined;
    }
}
