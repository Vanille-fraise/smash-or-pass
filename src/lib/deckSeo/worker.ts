import { mapLimit } from '../concurrency';
import { DECK_SEO_LIMITS } from './config';
import { captionFingerprint, deckSeoFingerprint, hasCurrentCaption } from './content';
import { parseSeoDescriptions } from './description';
import type { CaptionCard, DeckSeoDescriptions, SeoDeck } from './types';

export interface SeoSource extends SeoDeck {
    cards: CaptionCard[];
    seoFingerprint?: string | null;
    seoDescriptions?: unknown;
}
export interface SeoWorkerDependencies {
    clock(): number;
    load(id: string): Promise<SeoSource | null>;
    prepare(id: string, hash: string, retry: boolean): Promise<void>;
    acquire(id: string, hash: string): Promise<{ token: string } | null>;
    finish(id: string, hash: string, token: string, error?: string, interrupted?: boolean): Promise<void>;
    caption(card: CaptionCard, signal: AbortSignal): Promise<string>;
    saveCaption(card: CaptionCard, caption: string): Promise<boolean>;
    generate(deck: SeoDeck, cards: CaptionCard[], signal?: AbortSignal): Promise<DeckSeoDescriptions>;
    save(id: string, hash: string, descriptions: DeckSeoDescriptions): Promise<void>;
}

export function hasCurrentDescriptions(source: SeoSource): boolean {
    if (source.seoFingerprint !== deckSeoFingerprint(source, source.cards)) return false;
    try { parseSeoDescriptions(source.seoDescriptions); return true; } catch { return false; }
}

export async function processSeoJob(
    id: string,
    deps: SeoWorkerDependencies,
    deadline: number,
    { retry = false, captions = true, requestMs = DECK_SEO_LIMITS.requestMs }: {
        retry?: boolean;
        captions?: boolean;
        requestMs?: number;
    } = {},
) {
    const source = await deps.load(id);
    if (!source?.cards.length) return 'skipped';
    const hash = deckSeoFingerprint(source, source.cards);
    const currentDescriptions = hasCurrentDescriptions(source);
    await deps.prepare(id, hash, retry && !currentDescriptions);
    const lease = await deps.acquire(id, hash);
    if (!lease) return currentDescriptions ? 'cached' : 'busy';
    let interrupted = false;
    let failure: string | undefined;
    try {
        if (currentDescriptions) return 'cached';
        const enoughTime = () => deps.clock() + requestMs < deadline;
        if (captions && deps.clock() + DECK_SEO_LIMITS.captionBudgetMs + requestMs < deadline) {
            // Reserve time for the description even if an image is unavailable.
            const signal = AbortSignal.timeout(DECK_SEO_LIMITS.captionBudgetMs);
            await mapLimit(source.cards.filter(card => !hasCurrentCaption(card)), DECK_SEO_LIMITS.concurrency, async card => {
                if (!enoughTime() || signal.aborted) return;
                try {
                    const description = await deps.caption(card, signal);
                    if (!await deps.saveCaption(card, description)) return;
                    card.imageDescription = description;
                    card.captionFingerprint = captionFingerprint(card.imageURL);
                } catch {
                    // The approved names and any current captions still describe the deck.
                }
            });
        }
        if (!enoughTime()) { interrupted = true; return 'pending'; }
        const descriptions = parseSeoDescriptions(await deps.generate(source, source.cards, AbortSignal.timeout(requestMs)));
        const current = await deps.load(id);
        if (!current || deckSeoFingerprint(current, current.cards) !== hash) { interrupted = true; return 'stale'; }
        await deps.save(id, hash, descriptions);
        return 'ready';
    } catch (error) {
        failure = error instanceof Error ? error.message : 'SEO generation failed.';
        return 'failed';
    } finally { await deps.finish(id, hash, lease.token, failure, interrupted); }
}
