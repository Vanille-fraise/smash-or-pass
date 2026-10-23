/**
 * Throwaway driver for the card-image pipeline benchmark.
 *
 * Owns the two things only this side can do -- picking real cards out of the DB
 * and presigning R2 PUT URLs -- then runs the Modal bench app and prints what the
 * three candidate levers actually save:
 *
 *   (a) compress_level=1 on the PNG saves
 *   (b) DA3 direct input (no temp-PNG write/re-read)
 *   (c) I/O overlap (prefetch the GET, offload the PUTs)
 *
 * This script makes ZERO database writes and never touches a production R2 key.
 * It deliberately does NOT call processCards(): that presigns `card-images/<id>/`,
 * claims card_images rows as `processing` before the transport runs, and
 * overwrites foreground_url/depth_url on success, with no dry-run option. Only
 * getPresignedUploadUrl is reused, against a scratch `bench/<runId>/` prefix that
 * is deleted again on exit.
 *
 * Usage:
 *   npm run bench:card-images -- --dry-run
 *   npm run bench:card-images -- --sizes 3 --variants baseline,all     # ~$0.02 smoke
 *   npm run bench:card-images -- --sizes 3,20,100                      # ~$0.50 full
 *   npm run bench:card-images -- --sample-dir /tmp/bench-src           # free local gate
 *
 * Flags:
 *   --sizes 3,20,100        batch sizes to measure (default 3,20,100)
 *   --variants a,b,c        default: all five
 *   --reps N                reps per variant, run in alternating order (default 2)
 *   --no-upload             skip the R2 PUTs (measures compute only)
 *   --no-verify             skip the pixel-hash identity gate
 *   --keep-objects          do not delete the bench/ scratch objects on exit
 *   --sample-dir <dir>      download the selected sources there and exit, so
 *                           bench_app.py --local can gate correctness for $0
 *   --dry-run               select and report, no presign / no GPU spend
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

import { config } from 'dotenv';

// Load env BEFORE any module that reads it at import time. TypeScript hoists
// every static import above this call, so anything touching process.env at module
// scope (src/db, src/lib/r2) MUST be imported dynamically inside main() instead.
config({ path: '.env.local' });

import { and, asc, eq, inArray, ne } from 'drizzle-orm';

import { cardImages, cards } from '../src/db/schema';
// Type-only (erased at runtime): reuse the transport item shape without pulling
// the pipeline's env reads in before dotenv has run above.
import type { PipelineItem } from '../src/lib/cardImagePipeline';

const LOG_PREFIX = 'bench-card-images';
const ALL_VARIANTS = ['baseline', 'compress1', 'da3_direct', 'overlap', 'all'];

// The bench session can run for an hour (cold-start gaps included), so the
// presigned PUTs need production's long expiry rather than r2.ts's 60s default.
const PRESIGNED_EXPIRES_SECONDS = 2 * 60 * 60;

const CLEANUP_ATTEMPTS = 3;

const REPO_ROOT = process.cwd();
const MODAL_BIN = path.resolve(REPO_ROOT, 'scripts/image-pipeline/.venv/bin/modal');
const BENCH_APP = path.resolve(REPO_ROOT, 'scripts/image-pipeline/modal/bench_app.py');

type ParsedArgs = {
    sizes: number[];
    variants: string[];
    reps: number;
    upload: boolean;
    verify: boolean;
    keepObjects: boolean;
    sampleDir?: string;
    dryRun: boolean;
};

function parseList(flag: string, raw: string): string[] {
    const parts = raw.split(',').map((part) => part.trim()).filter(Boolean);
    if (parts.length === 0) throw new Error(`${flag} is empty`);
    return parts;
}

function parseArgs(argv: string[]): ParsedArgs {
    const args: ParsedArgs = {
        sizes: [3, 20, 100],
        variants: ALL_VARIANTS,
        reps: 2,
        upload: true,
        verify: true,
        keepObjects: false,
        dryRun: false,
    };

    const readValue = (flag: string, inline: string | undefined, next: string | undefined): string => {
        if (inline !== undefined) return inline;
        if (next === undefined) throw new Error(`Missing value for ${flag}`);
        return next;
    };

    for (let i = 0; i < argv.length; i += 1) {
        const token = argv[i];
        const eqAt = token.indexOf('=');
        const [flag, inline] = eqAt >= 0 ? [token.slice(0, eqAt), token.slice(eqAt + 1)] : [token, undefined];

        switch (flag) {
            case '--sizes': {
                const raw = readValue(flag, inline, argv[i + 1]);
                if (inline === undefined) i += 1;
                args.sizes = parseList(flag, raw).map((part) => {
                    const n = parseInt(part, 10);
                    if (Number.isNaN(n) || n < 1) throw new Error(`Invalid ${flag} entry: ${part}`);
                    return n;
                });
                break;
            }
            case '--variants': {
                const raw = readValue(flag, inline, argv[i + 1]);
                if (inline === undefined) i += 1;
                args.variants = parseList(flag, raw);
                const unknown = args.variants.filter((variant) => !ALL_VARIANTS.includes(variant));
                if (unknown.length > 0) {
                    throw new Error(`Unknown variant(s) ${unknown.join(', ')}; known: ${ALL_VARIANTS.join(', ')}`);
                }
                break;
            }
            case '--reps': {
                const raw = readValue(flag, inline, argv[i + 1]);
                if (inline === undefined) i += 1;
                args.reps = parseInt(raw, 10);
                if (Number.isNaN(args.reps) || args.reps < 1) throw new Error(`Invalid --reps: ${raw}`);
                break;
            }
            case '--sample-dir': {
                const raw = readValue(flag, inline, argv[i + 1]);
                if (inline === undefined) i += 1;
                args.sampleDir = raw;
                break;
            }
            case '--no-upload':
                args.upload = false;
                break;
            case '--no-verify':
                args.verify = false;
                break;
            case '--keep-objects':
                args.keepObjects = true;
                break;
            case '--dry-run':
                args.dryRun = true;
                break;
            default:
                throw new Error(`Unknown argument: ${token}`);
        }
    }

    return args;
}

function formatEta(ms: number): string {
    if (!Number.isFinite(ms) || ms <= 0) return '0s';
    const seconds = Math.round(ms / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    return `${minutes}m${seconds % 60}s`;
}

function runId(): string {
    return new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
}

/**
 * Snapshots the rows this script must leave untouched, so the post-condition
 * check can prove the bench wrote nothing.
 */
async function snapshotDb(db: any, ids: string[]): Promise<string> {
    if (ids.length === 0) return '[]';
    const rows = await db
        .select({
            cardId: cards.id,
            cardImageId: cards.cardImageId,
            status: cardImages.status,
            foregroundUrl: cardImages.foregroundUrl,
            depthUrl: cardImages.depthUrl,
            imageUpdatedAt: cardImages.updatedAt,
        })
        .from(cards)
        .leftJoin(cardImages, eq(cards.cardImageId, cardImages.id))
        .where(inArray(cards.id, ids));
    return JSON.stringify(rows, (_key, value) =>
        value instanceof Date ? value.toISOString() : value
    );
}

async function selectCards(db: any, limit: number) {
    // Same ordering as backfill-card-images.ts so the slices are the cards a real
    // backfill would hit first, plus the empty-imageURL guard the production query
    // omits (it drops empties later, in JS).
    return db
        .select({ id: cards.id, imageURL: cards.imageURL, listId: cards.listId })
        .from(cards)
        .where(and(eq(cards.verified, 'verified'), ne(cards.imageURL, '')))
        .orderBy(asc(cards.createdAt), asc(cards.position))
        .limit(limit);
}

async function downloadSamples(selected: { id: string; imageURL: string }[], dir: string): Promise<void> {
    await fs.mkdir(dir, { recursive: true });
    for (const card of selected) {
        const response = await fetch(card.imageURL);
        if (!response.ok) {
            console.warn(`[${LOG_PREFIX}] skip ${card.id}: HTTP ${response.status} on ${card.imageURL}`);
            continue;
        }
        const ext = (card.imageURL.split('?')[0].match(/\.(png|jpe?g|webp)$/i)?.[0] ?? '.png').toLowerCase();
        const target = path.join(dir, `${card.id}${ext}`);
        await fs.writeFile(target, Buffer.from(await response.arrayBuffer()));
        console.log(`[${LOG_PREFIX}] wrote ${target}`);
    }
}

function runModal(env: Record<string, string>): Promise<number> {
    return new Promise((resolve, reject) => {
        const child = spawn(MODAL_BIN, ['run', `${BENCH_APP}::main`], {
            cwd: REPO_ROOT,
            env: { ...process.env, ...env },
            stdio: 'inherit',
        });
        child.on('error', (err: Error) => reject(new Error(`failed to spawn ${MODAL_BIN}: ${err.message}`)));
        child.on('close', (code: number | null) => resolve(code ?? 1));
    });
}

type ReportRow = {
    n: number;
    variant: string;
    perImageSNet: number;
    saveSPerImage: number;
    savePct: number;
    batchS: number;
    saveBatchS: number;
    coldWallS: number | null;
    warmWallS: number | null;
    startupS: number;
    bytesPerImage: number;
    identity: { pixels: { exact: { identical: boolean } }; scalars: { identical: boolean } } | null;
};

type Report = {
    sizes: number[];
    variants: string[];
    reps: number;
    imagesProcessed: number;
    sessionBilledS: number;
    sessionCostUsd: number;
    l4UsdPerS: number;
    capped: boolean;
    table: ReportRow[];
    projections: { projectedN: number; variant: string; billedS: number; costUsd: number; costPerImageUsd: number }[];
    runs: { n: number; variant: string; cold: boolean; localWallS: number; billedS: number }[];
    warmups?: { n: number; wasCold: boolean; startupS: number; batchS: number; localWallS: number }[];
    partial?: boolean;
};

function pad(value: string | number | null, width: number, left = false): string {
    const text = value === null || value === undefined ? '-' : String(value);
    return left ? text.padEnd(width) : text.padStart(width);
}

function printReport(report: Report): void {
    const rows = report.table;
    if (rows.length === 0) {
        console.log(`[${LOG_PREFIX}] report has no rows (no baseline measured?).`);
        return;
    }

    console.log(`\n[${LOG_PREFIX}] === what the levers save (per image, warm container) ===`);
    console.log(
        `${pad('n', 4)} ${pad('variant', 12, true)} ${pad('s/img', 8)} ${pad('save', 8)} ` +
        `${pad('save%', 7)} ${pad('batch s', 9)} ${pad('bytes/img', 11)}  identical`
    );
    for (const row of rows) {
        const ident = row.identity
            ? (row.identity.pixels.exact.identical && row.identity.scalars.identical ? 'yes' : 'NO')
            : '--';
        console.log(
            `${pad(row.n, 4)} ${pad(row.variant, 12, true)} ${pad(row.perImageSNet.toFixed(3), 8)} ` +
            `${pad(row.saveSPerImage.toFixed(3), 8)} ${pad(row.savePct.toFixed(1), 7)} ` +
            `${pad(row.batchS.toFixed(1), 9)} ${pad(row.bytesPerImage, 11)}  ${ident}`
        );
    }

    console.log(`\n[${LOG_PREFIX}] === wall clock the user waits (queue + model load included) ===`);
    console.log(`${pad('n', 4)} ${pad('variant', 12, true)} ${pad('cold s', 8)} ${pad('warm s', 8)}`);
    for (const row of rows) {
        console.log(
            `${pad(row.n, 4)} ${pad(row.variant, 12, true)} ${pad(row.coldWallS, 8)} ${pad(row.warmWallS, 8)}`
        );
    }

    console.log(`\n[${LOG_PREFIX}] === projected cost on the L4 ===`);
    for (const proj of report.projections) {
        console.log(
            `  n=${pad(proj.projectedN, 4)} ${pad(proj.variant, 12, true)} ` +
            `${pad(proj.billedS.toFixed(1), 8)}s  $${proj.costUsd.toFixed(4)}  ` +
            `($${proj.costPerImageUsd.toFixed(6)}/img)`
        );
    }

    // The line the whole exercise exists to answer: how much of the wait a lever
    // can touch, and how much is queue + model load that none of them can.
    const measured = new Set(report.sizes);
    for (const n of [20, 50, 100]) {
        const base = rows.find((row) => row.n === n && row.variant === 'baseline')
            ?? rows.find((row) => row.n === Math.max(...measured) && row.variant === 'baseline');
        const best = rows.find((row) => row.n === (base?.n ?? n) && row.variant === 'all');
        if (!base || !best) continue;
        const projN = measured.has(base.n) ? base.n : n;
        // Model load is per container, not per image, so the session's one cold
        // observation is the fixed overhead for every N. The warm-up call is the only
        // cold one -- it absorbs the cold start so the measured calls stay warm.
        const cold = (report.warmups ?? []).find((w) => w.wasCold);
        const fixed = cold ? Math.max(0, cold.localWallS - cold.batchS) : 0;
        const baseTotal = fixed + projN * base.perImageSNet;
        const bestTotal = fixed + projN * best.perImageSNet;
        const fixedClause = cold
            ? `, of which ${formatEta(fixed * 1000)} is Modal's scheduling queue + model ` +
              `load and cannot be removed by any of these levers`
            : ` (no cold container observed this run, so queue + model load is excluded)`;
        console.log(
            `\n[${LOG_PREFIX}] a ${projN}-card list would take ${formatEta(bestTotal * 1000)} instead of ` +
            `${formatEta(baseTotal * 1000)}${fixedClause}.`
        );
        break;
    }

    console.log(
        `\n[${LOG_PREFIX}] session: ${report.imagesProcessed} image-processings, ` +
        `${report.sessionBilledS}s billed, $${report.sessionCostUsd.toFixed(4)} on the L4` +
        `${report.capped ? ' (TOTAL_IMAGE_CAP reached)' : ''}`
    );
}

async function main(): Promise<void> {
    const args = parseArgs(process.argv.slice(2));
    const wanted = Math.max(...args.sizes);
    const id = runId();
    const workDir = path.resolve(REPO_ROOT, 'local-work/bench', id);
    const itemsPath = path.join(workDir, 'items.json');
    const reportPath = path.join(workDir, 'report.json');

    const { db } = await import('../src/db/index');
    const { getPresignedUploadUrl, deleteFilesFromR2 } = await import('../src/lib/r2');

    const selected = await selectCards(db, wanted);
    console.log(
        `[${LOG_PREFIX}] runId=${id} selected ${selected.length} verified card(s) ` +
        `(sizes ${args.sizes.join(',')}, variants ${args.variants.join(',')}, reps ${args.reps}, ` +
        `upload=${args.upload})`
    );
    if (selected.length < wanted) {
        console.warn(`[${LOG_PREFIX}] only ${selected.length} cards available; n=${wanted} will reuse them.`);
    }
    if (selected.length === 0) throw new Error('no verified cards with an imageURL to benchmark');

    if (args.sampleDir !== undefined) {
        // Free correctness gate: hand bench_app.py --local the same real sources.
        // Sample evenly across the selection so the 8 images span several lists and
        // therefore several classification kinds, not one list's uniform art style.
        const step = Math.max(1, Math.ceil(selected.length / 8));
        const sample = selected.filter((_card, index) => index % step === 0).slice(0, 8);
        await downloadSamples(sample, args.sampleDir);
        console.log(
            `[${LOG_PREFIX}] ${sample.length} sample sources in ${args.sampleDir}. Run:\n` +
            `  BENCH_SIZES=${sample.length} BENCH_LIMIT=${sample.length} ` +
            `scripts/image-pipeline/.venv/bin/python ` +
            `scripts/image-pipeline/modal/bench_app.py --local ${args.sampleDir}`
        );
        return;
    }

    if (args.dryRun) {
        for (const card of selected.slice(0, 10)) {
            console.log(`[${LOG_PREFIX}]   ${card.id} list=${card.listId}`);
        }
        if (selected.length > 10) console.log(`[${LOG_PREFIX}]   ... and ${selected.length - 10} more`);
        console.log(`[${LOG_PREFIX}] dry run: nothing presigned, nothing spawned.`);
        return;
    }

    const before = await snapshotDb(db, selected.map((card: { id: string }) => card.id));

    await fs.mkdir(workDir, { recursive: true });

    // One presigned pair per card, reused by every variant and every rep: the
    // identity gate compares pre-encode pixels inside the container, so per-variant
    // objects would only multiply the presign calls without adding signal.
    const items: PipelineItem[] = [];
    const scratchUrls: string[] = [];
    console.log(`[${LOG_PREFIX}] presigning ${selected.length * 2} scratch PUT URLs under bench/${id}/ ...`);
    for (const card of selected) {
        const fgKey = `bench/${id}/${card.id}-fg.png`;
        const depthKey = `bench/${id}/${card.id}-depth.png`;
        const [fg, depth] = await Promise.all([
            getPresignedUploadUrl(fgKey, 'image/png', PRESIGNED_EXPIRES_SECONDS),
            getPresignedUploadUrl(depthKey, 'image/png', PRESIGNED_EXPIRES_SECONDS),
        ]);
        scratchUrls.push(fg.publicUrl, depth.publicUrl);
        items.push({
            id: card.id,
            sourceUrl: card.imageURL,
            foregroundPutUrl: fg.uploadUrl,
            foregroundPublicUrl: fg.publicUrl,
            depthPutUrl: depth.uploadUrl,
            depthPublicUrl: depth.publicUrl,
        });
    }
    await fs.writeFile(itemsPath, JSON.stringify({ runId: id, items }, null, 2));
    console.log(`[${LOG_PREFIX}] wrote ${itemsPath} (${items.length} items)`);

    const startedAt = Date.now();
    let exitCode = 1;
    try {
        exitCode = await runModal({
            BENCH_ITEMS: itemsPath,
            BENCH_SIZES: args.sizes.join(','),
            BENCH_VARIANTS: args.variants.join(','),
            BENCH_REPS: String(args.reps),
            BENCH_UPLOAD: args.upload ? '1' : '0',
            BENCH_VERIFY: args.verify ? '1' : '0',
            BENCH_OUT: reportPath,
        });
        console.log(`[${LOG_PREFIX}] modal run exited ${exitCode} after ${formatEta(Date.now() - startedAt)}`);
    } finally {
        if (args.keepObjects) {
            console.log(`[${LOG_PREFIX}] --keep-objects: leaving ${scratchUrls.length} objects under bench/${id}/`);
        } else {
            // The R2 endpoint intermittently refuses connections from this machine
            // (UND_ERR_CONNECT_TIMEOUT once a long run has saturated it). Both bench
            // sessions needed a manual retry, so retry here instead.
            for (let attempt = 1; ; attempt++) {
                try {
                    await deleteFilesFromR2(scratchUrls);
                    console.log(`[${LOG_PREFIX}] deleted ${scratchUrls.length} scratch objects under bench/${id}/`);
                    break;
                } catch (error) {
                    if (attempt >= CLEANUP_ATTEMPTS) {
                        console.error(
                            `[${LOG_PREFIX}] R2 cleanup FAILED after ${attempt} attempts; ` +
                            `delete bench/${id}/ by hand:`, error
                        );
                        break;
                    }
                    console.warn(
                        `[${LOG_PREFIX}] R2 cleanup attempt ${attempt}/${CLEANUP_ATTEMPTS} failed ` +
                        `(${(error as Error).message}); retrying`
                    );
                }
            }
        }
    }

    const after = await snapshotDb(db, selected.map((card: { id: string }) => card.id));
    if (before !== after) {
        console.error(`[${LOG_PREFIX}] POST-CONDITION FAILED: card/card_images rows changed during the bench.`);
        process.exitCode = 1;
    } else {
        console.log(`[${LOG_PREFIX}] post-condition ok: ${selected.length} card(s) and their card_images rows unchanged.`);
    }

    const raw = await fs.readFile(reportPath, 'utf8').catch(() => null);
    if (raw === null) {
        throw new Error(`no report at ${reportPath} (modal run exited ${exitCode})`);
    }
    const report = JSON.parse(raw) as Report;
    if (report.partial) {
        console.warn(
            `[${LOG_PREFIX}] PARTIAL report: the session did not finish (modal run exited ${exitCode}); ` +
            `only the calls that completed are summarized below.`
        );
    }
    printReport(report);
    console.log(`[${LOG_PREFIX}] full report: ${reportPath}`);
    if (exitCode !== 0) process.exitCode = exitCode;
}

main()
    .then(() => {
        console.log(`[${LOG_PREFIX}] Exiting.`);
        process.exit(process.exitCode || 0);
    })
    .catch((error) => {
        console.error(`[${LOG_PREFIX}] Failed:`, error);
        process.exit(1);
    });
