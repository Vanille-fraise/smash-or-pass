/**
 * Server-side wrapper for the local parallax image-processing pipeline.
 *
 * The pipeline (scripts/image-pipeline/pipeline.py) produces, per list image:
 *  - a transparent-background foreground PNG (floating "hologram" layer)
 *  - a grayscale depth map PNG used as the parallax displacement source
 *
 * FUTURE INTEGRATION POINT (not wired yet):
 * Call processListImages() right after a list passes moderation verification
 * (`/api/moderation/check-list`, client flow in src/app/[lang]/edit/page.tsx,
 * handleVerifyChanges). At that moment the client status message should switch
 * to an "Image processing" string with no user action required.
 */

import { spawn } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import path from 'path';

export interface ImagePipelineItem {
    name: string;
    classification: 'transparent' | 'solid-black-bg' | 'solid-white-bg' | 'opaque';
    detail?: string;
    decision: 'copy-as-is' | 'matting+depth' | 'depth-only' | 'skipped-existing';
    models: string[];
    duration_s?: number;
    status: 'ok' | 'error';
    error?: string;
}

export interface ImagePipelineResult {
    list: string;
    generatedAt: string;
    imageCount: number;
    models: { matting: string | null; depth: string | null; device: string };
    items: ImagePipelineItem[];
    summary: Record<string, number>;
    errors: string[];
}

const PIPELINE_DIR = path.join(process.cwd(), 'scripts', 'image-pipeline');
const VENV_PYTHON = path.join(PIPELINE_DIR, '.venv', 'bin', 'python');
const PIPELINE_SCRIPT = path.join(PIPELINE_DIR, 'pipeline.py');

/**
 * Runs the Python image pipeline for one or more list slugs and returns the
 * parsed reports. Throws a descriptive error when the local venv is missing —
 * run `bash scripts/image-pipeline/setup.sh` first.
 */
export async function processListImages(listSlugs: string[], force = false): Promise<ImagePipelineResult[]> {
    if (!existsSync(VENV_PYTHON)) {
        throw new Error(
            'Image pipeline venv not found. Run "bash scripts/image-pipeline/setup.sh" first.'
        );
    }
    if (!existsSync(PIPELINE_SCRIPT)) {
        throw new Error(`Image pipeline script not found at ${PIPELINE_SCRIPT}`);
    }

    const args = [PIPELINE_SCRIPT, ...listSlugs];
    if (force) args.push('--force');

    const output = await new Promise<string>((resolve, reject) => {
        const child = spawn(VENV_PYTHON, args, { cwd: process.cwd() });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString(); });
        child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString(); });
        child.on('error', reject);
        child.on('close', (code) => {
            if (code === 0) resolve(stdout);
            else reject(new Error(`Image pipeline exited with code ${code}:\n${stderr || stdout}`));
        });
    });

    return listSlugs.map((slug) => {
        const reportPath = path.join(process.cwd(), 'local-work', 'parallax', slug, 'report.json');
        if (!existsSync(reportPath)) {
            throw new Error(`Pipeline report missing for list "${slug}" (expected ${reportPath}).\n${output}`);
        }
        return JSON.parse(readFileSync(reportPath, 'utf-8')) as ImagePipelineResult;
    });
}
