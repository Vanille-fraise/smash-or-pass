import { createHash } from 'node:crypto';
import {
    acquireResearchLease,
    bucketFreshAt,
    completeEvidencePages,
    publishResearchReports,
    releaseResearchLease,
    saveEvidenceBucket,
    saveResearchState,
    loadEvidenceBucket,
    loadResearchEvidence,
} from '@/db/repositories/research';
import { collectResearchBatch } from './collector';
import {
    collectAutocomplete,
    collectSearchConsole,
    searchConsoleConfigured,
} from './sources';
import type { ResearchEvidence } from './types';
import { RESEARCH_SOURCES } from './types';
import { GoogleAdsClient, googleAdsConfiguration } from './googleAds';

export async function refreshResearch() {
    const lease = await acquireResearchLease();
    try {
        const before = Object.fromEntries(
            RESEARCH_SOURCES.map((source) => [
                source,
                lease.sources[source].lastSuccess,
            ]),
        );
        const configuration = googleAdsConfiguration();
        const client = configuration.config
            ? new GoogleAdsClient(configuration.config)
            : null;
        await collectResearchBatch(lease, {
            ads: {
                setupError: configuration.error,
                evidence: client ? await loadResearchEvidence() : [],
                ideas: (language, token) => client!.ideas(language, token),
                historical: (language, queries) =>
                    client!.historical(language, queries),
                loadRows: (language) => loadEvidenceBucket(`ads:${language}`),
                saveRows: (language, rows) =>
                    saveEvidenceBucket(`ads:${language}`, 'google-ads', rows),
            },
            configured: searchConsoleConfigured(),
            clock: Date.now,
            sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
            autocomplete: collectAutocomplete,
            searchConsole: collectSearchConsole,
            freshAt: bucketFreshAt,
            saveBucket: saveEvidenceBucket,
            completePages: completeEvidencePages,
            saveState: (state) =>
                saveResearchState(lease.token, state.checkpoint, state.sources),
        });
        if (
            RESEARCH_SOURCES.some(
                (source) =>
                    before[source] !== lease.sources[source].lastSuccess,
            )
        )
            await publishResearchReports(lease.sources);
    } finally {
        await releaseResearchLease(lease.token);
    }
}

export async function importResearch(rows: ResearchEvidence[]) {
    const lease = await acquireResearchLease();
    try {
        // Identical targeting and measurement periods replace prior imports, rather than adding their volumes.
        const first = rows[0];
        const scope = createHash('sha256')
            .update(
                JSON.stringify([
                    first.language,
                    first.geography.toLowerCase(),
                    first.startDate,
                    first.endDate,
                ]),
            )
            .digest('hex');
        await saveEvidenceBucket(`planner:${scope}`, 'keyword-planner', rows);
        lease.sources['keyword-planner'] = {
            state: 'ready',
            lastSuccess: new Date().toISOString(),
            message: `${rows.length} keywords imported for ${first.geography}, ${first.startDate} – ${first.endDate}. Values are Google estimates, including close variants.`,
        };
        await saveResearchState(lease.token, lease.checkpoint, lease.sources);
        await publishResearchReports(lease.sources);
    } finally {
        await releaseResearchLease(lease.token);
    }
}
