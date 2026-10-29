import { timingSafeEqual } from 'node:crypto';

export function isCronAuthorized(request: Request): boolean {
    const secret = process.env.CRON_SECRET;
    const actual = Buffer.from(request.headers.get('authorization') ?? '');
    const expected = Buffer.from(`Bearer ${secret ?? ''}`);
    return Boolean(secret) && actual.length === expected.length && timingSafeEqual(actual, expected);
}
