import { DiscoveryFailure } from './state';

const MAX_RETRY_AFTER_MS = 7 * 24 * 60 * 60_000;

export function retryAfterMs(headers: Headers, now = Date.now()): number {
    const raw = headers.get('retry-after');
    if (!raw) return 0;
    const delay = /^\d+$/.test(raw) ? Number(raw) * 1000 : Date.parse(raw) - now;
    return Number.isFinite(delay) ? Math.min(MAX_RETRY_AFTER_MS, Math.max(0, delay)) : 0;
}

export async function boundedBody(response: Response, limit: number): Promise<Buffer | null> {
    if (!response.body) return null;
    if (Number(response.headers.get('content-length')) > limit) {
        await response.body.cancel();
        return null;
    }
    const reader = response.body.getReader();
    try {
        const chunks: Uint8Array[] = [];
        let size = 0;
        while (true) {
            const next = await reader.read();
            if (next.done) return Buffer.concat(chunks, size);
            size += next.value.length;
            if (size > limit) {
                await reader.cancel();
                return null;
            }
            chunks.push(next.value);
        }
    } finally { reader.releaseLock(); }
}

export async function boundedJson(response: Response, limit: number, code: string): Promise<unknown> {
    if (!response.ok) {
        await response.body?.cancel();
        throw new DiscoveryFailure(code, retryAfterMs(response.headers));
    }
    const bytes = await boundedBody(response, limit);
    if (!bytes) throw new DiscoveryFailure(code);
    try { return JSON.parse(bytes.toString('utf8')); }
    catch { throw new DiscoveryFailure(code); }
}

export function record(value: unknown): Record<string, unknown> | undefined {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        ? value as Record<string, unknown>
        : undefined;
}

export function isPageId(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 0x7fffffff;
}
