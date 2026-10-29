import { normalizeQuery, queryTopic } from '../research/report';
import type { ResearchReport } from '../research/types';

/** Preserve complete observed intent; the model must judge relevance, not infer it from volume. */
export function seoResearchQueries(report: Pick<ResearchReport, 'opportunities'>): string[] {
    const queries = new Map<string, string>();
    for (const opportunity of report.opportunities) {
        if (opportunity.intent !== 'deck') continue;
        for (const raw of [opportunity.primaryKeyword, ...opportunity.keywords]) {
            const query = raw.trim();
            if (queryTopic(query).intent !== 'deck') continue;
            const key = normalizeQuery(query);
            if (!queries.has(key)) queries.set(key, query);
        }
    }
    return [...queries.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, query]) => query);
}
