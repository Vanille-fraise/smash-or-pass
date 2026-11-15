import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { uploadBufferToR2 } from '../../r2';
import { BRANDING_LIMITS } from './config';
import { boundedJson, record } from './http';
import { DiscoveryFailure, requestSignal } from './state';
import type { CommonsFile } from './commons';
import type { ApprovedAsset } from './types';

const PNG_DATA_URL = 'data:image/png;base64,';
const PNG_SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');
const FONT_FORMATS = { '\x00\x01\x00\x00': 'truetype', OTTO: 'opentype' } as const;
const MIN_IMAGE_ASPECT = 1.1;
const PNG_MIME = 'image/png';

type PreparedFont = {
    format: 'truetype' | 'opentype';
    bytes: Buffer;
    name: string;
    weight: number;
    preview: string;
};

export type PreparedAsset =
    | { kind: 'wordmark'; file: CommonsFile; bytes: Buffer; width: number; height: number; preview: string }
    | ({ kind: 'font'; file: CommonsFile } & PreparedFont);

function boundedBase64(value: unknown, maxBytes: number) {
    if (typeof value !== 'string' || value.length > Math.ceil(maxBytes / 3) * 4 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
    const bytes = Buffer.from(value, 'base64');
    return bytes.length <= maxBytes && bytes.toString('base64') === value ? bytes : null;
}

function fontFormat(bytes: Buffer) {
    const magic = bytes.toString('latin1', 0, 4);
    return FONT_FORMATS[magic as keyof typeof FONT_FORMATS];
}

export async function prepareWordmark(file: CommonsFile, bytes: Buffer): Promise<PreparedAsset | null> {
    const rasterSignature = bytes.subarray(0, 8).equals(PNG_SIGNATURE) ||
        (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
        (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP');
    if (!rasterSignature) return null;
    try {
        const image = sharp(bytes, { limitInputPixels: BRANDING_LIMITS.imagePixels, failOn: 'warning' });
        const metadata = await image.metadata();
        const expectedFormat = file.mime.split('/')[1];
        if (metadata.format !== expectedFormat || (metadata.pages ?? 1) > 1 ||
            !metadata.width || !metadata.height || metadata.width / metadata.height < MIN_IMAGE_ASPECT) return null;
        const { data, info } = await image
            .resize({ width: BRANDING_LIMITS.previewWidth, height: BRANDING_LIMITS.previewWidth, fit: 'inside', withoutEnlargement: true })
            .png().toBuffer({ resolveWithObject: true });
        if (data.length > BRANDING_LIMITS.imageBytes) return null;
        return { kind: 'wordmark', file, bytes: data, width: info.width, height: info.height, preview: PNG_DATA_URL + data.toString('base64') };
    } catch { return null; }
}

export async function prepareFont(file: CommonsFile, bytes: Buffer, title: string, signal: AbortSignal): Promise<PreparedAsset | null> {
    if (!fontFormat(bytes) || createHash('sha1').update(bytes).digest('hex') !== file.source.fileSha1) return null;
    const base = process.env.CARD_IMAGE_MODAL_URL;
    const secret = process.env.CARD_IMAGE_MODAL_SECRET;
    if (!base || !secret) throw new DiscoveryFailure('font_worker_config');
    const url = new URL('sanitize-title-font', base.replace(/\/$/, '') + '/');
    if (url.protocol !== 'https:') throw new DiscoveryFailure('font_worker_config');
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
        body: JSON.stringify({ font: bytes.toString('base64'), title }),
        signal: requestSignal(signal, BRANDING_LIMITS.fontWorkerMs), redirect: 'error', cache: 'no-store',
    });
    if (response.status === 422) {
        await response.body?.cancel();
        return null;
    }
    const result = record(await boundedJson(response, BRANDING_LIMITS.fontBytes * 3, 'font_worker'));
    const sanitized = boundedBase64(result?.font, BRANDING_LIMITS.fontBytes);
    const image = boundedBase64(result?.preview, BRANDING_LIMITS.imageBytes);
    const format = sanitized ? fontFormat(sanitized) : undefined;
    const weight = result?.weight;
    const name = result?.name;
    if (!sanitized || !format || !image || !image.subarray(0, 8).equals(PNG_SIGNATURE) ||
        typeof weight !== 'number' || !Number.isInteger(weight) || weight < 1 || weight > 1000 ||
        typeof name !== 'string' || !name.trim() || name.length > BRANDING_LIMITS.topicChars) {
        throw new DiscoveryFailure('font_worker_response');
    }
    return { kind: 'font', file, bytes: sanitized, format, weight, name, preview: PNG_DATA_URL + image.toString('base64') };
}

export async function storePreparedAsset(asset: PreparedAsset, signal: AbortSignal): Promise<ApprovedAsset> {
    const outputSha256 = createHash('sha256').update(asset.bytes).digest('hex');
    const { pageId, revisionId, fileSha1 } = asset.file.source;
    const id = createHash('sha256').update(`${pageId}:${revisionId}:${fileSha1}:${outputSha256}`).digest('hex');
    return {
        id,
        provenance: { ...asset.file.source, outputSha256, verifiedAt: new Date().toISOString(), validation: 'accepted' },
        payload: asset.kind === 'font'
            ? { kind: 'font', format: asset.format, weight: asset.weight, bytesBase64: asset.bytes.toString('base64') }
            : {
                kind: 'wordmark',
                src: await uploadBufferToR2(`title-branding/${id}.png`, asset.bytes, PNG_MIME, undefined, undefined, signal),
                width: asset.width, height: asset.height,
            },
    };
}
