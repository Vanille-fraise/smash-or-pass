import { config } from 'dotenv';

const args = process.argv.slice(2);
const envIndex = args.indexOf('--env');
if (envIndex >= 0 && (!args[envIndex + 1] || args[envIndex + 1].startsWith('--')))
    throw new Error('--env requires an environment-file path.');
config({ path: envIndex >= 0 ? args[envIndex + 1] : '.env.local' });

async function main() {
    const { seoCandidateIds } = await import('../src/db/repositories/deckSeo');
    const { seoWorkerDependencies, runDeckSeoBatch } = await import('../src/lib/deckSeo/service');
    const { hasCurrentDescriptions, processSeoJob } = await import('../src/lib/deckSeo/worker');
    const { DECK_SEO_LIMITS } = await import('../src/lib/deckSeo/config');
    const { mapLimit } = await import('../src/lib/concurrency');
    const ids = await seoCandidateIds();
    if (args.includes('--dry-run')) {
        let pending = 0;
        for (const id of ids) {
            const source = await seoWorkerDependencies.load(id);
            if (source && !hasCurrentDescriptions(source)) pending++;
        }
        console.log(JSON.stringify({ publicDecks: ids.length, pending, dryRun: true }));
        return;
    }
    const retry = args.includes('--retry');
    if (args.includes('--all')) {
        const outcomes = await mapLimit(ids, DECK_SEO_LIMITS.backfillConcurrency, async id => {
            try {
                const status = await processSeoJob(id, seoWorkerDependencies, Date.now() + DECK_SEO_LIMITS.batchMs,
                    { retry, captions: false });
                return { id, status };
            } catch (error) {
                console.error('[deck-seo] Backfill could not process deck', id, error);
                return { id, status: 'error' };
            }
        });
        const unresolved = outcomes.filter(({ status }) => !['ready', 'cached', 'skipped'].includes(status));
        console.log(JSON.stringify({ catalogSize: ids.length, unresolved, outcomes }, null, 2));
        if (unresolved.length) process.exitCode = 1;
        return;
    }
    console.log(JSON.stringify(await runDeckSeoBatch({ ids, retry }), null, 2));
    console.log('Run again to resume another bounded batch. --retry resets failed attempts.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
