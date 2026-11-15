import { config } from 'dotenv';

async function main() {
    const [id, envFile] = process.argv.slice(2);
    if (!id || !/^[1-9]\d*$/.test(id) || Number(id) > 0x7fffffff || !envFile || process.argv.length !== 4) {
        throw new Error('Usage: node --import tsx scripts/revoke-deck-title-source.ts <Commons page ID> <env file>');
    }
    const loaded = config({ path: envFile, override: true, quiet: true });
    if (!loaded.parsed?.DATABASE_URL) throw new Error('The selected environment file must contain DATABASE_URL.');
    const { revokeBrandingSource } = await import('../src/db/repositories/deckTitleBranding');
    await revokeBrandingSource(Number(id));
    console.log(`Revoked Commons page ${id} for deck title branding.`);
}

main().catch(error => {
    console.error(error instanceof Error && error.message.startsWith('Usage:') ? error.message : 'Could not revoke the supplied Commons source in the selected environment.');
    process.exitCode = 1;
});
