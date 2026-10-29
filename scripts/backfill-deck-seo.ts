import { config } from 'dotenv';

const args = process.argv.slice(2);
const envIndex = args.indexOf('--env');
if (envIndex >= 0 && (!args[envIndex + 1] || args[envIndex + 1].startsWith('--')))
    throw new Error('--env requires an environment-file path.');
config({ path: envIndex >= 0 ? args[envIndex + 1] : '.env.local' });

async function main() {
    const { seoCandidateIds } = await import('../src/db/repositories/deckSeo');
    const { seoWorkerDependencies, runDeckSeoBatch } = await import('../src/lib/deckSeo/service');
    const { hasCurrentDescriptions } = await import('../src/lib/deckSeo/worker');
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
    console.log(JSON.stringify(await runDeckSeoBatch({ ids, retry: args.includes('--retry') }), null, 2));
    console.log('Run again to resume another bounded batch. --retry resets failed attempts.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
