import assert from 'node:assert/strict';
import { test } from 'node:test';
import robots from '../src/app/robots';
import { withNoIndex } from '../src/lib/apiResponses';

// Interpret Google's wildcard/end-anchor rules against real resource URLs,
// including queries, rather than testing only the emitted strings.
function matchingLength(rule: string, path: string): number {
    const anchored = rule.endsWith('$');
    const pattern = (anchored ? rule.slice(0, -1) : rule)
        .split('*')
        .map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('.*');
    return new RegExp(`^${pattern}${anchored ? '$' : ''}`).test(path) ? rule.length : 0;
}

for (const rule of robots().rules as Array<{ userAgent: string | string[]; allow: string[]; disallow: string[] }>) {
    const group = Array.isArray(rule.userAgent) ? rule.userAgent.join(', ') : rule.userAgent;
    for (const path of [
        '/api/smash-lists',
        '/api/smash-lists?scope=random-public&seed=example&offset=0',
        '/api/smash-lists?scope=public&query=characters',
        '/api/smash-lists/example-deck',
        '/_next/static/chunks/example.js',
        '/en/smash-list/example-deck',
    ]) {
        test(`${group}: rendering resource ${path} is crawlable`, () => {
            const allowed = Math.max(...rule.allow.map(value => matchingLength(value, path)));
            const disallowed = Math.max(...rule.disallow.map(value => matchingLength(value, path)));
            assert.ok(allowed > 0 && allowed >= disallowed);
        });
    }
    for (const path of ['/api/users/example', '/api/events', '/api/moderation/check-list', '/api/preview/example', '/api/smash-lists-other', '/en/preview/example', '/fr/edit']) {
        test(`${group}: unrelated path ${path} stays blocked`, () => {
            const allowed = Math.max(...rule.allow.map(value => matchingLength(value, path)));
            const disallowed = Math.max(...rule.disallow.map(value => matchingLength(value, path)));
            assert.ok(disallowed > allowed);
        });
    }
}

for (const status of [200, 401, 403, 404, 500]) {
    test(`rendering response ${status} keeps its body/status and cannot be cached or indexed`, async () => {
        const payload = { value: 'resource', status };
        const handler = withNoIndex(async (value: typeof payload) => Response.json(value, { status }));
        const response = await handler(payload);
        assert.equal(response.status, status);
        assert.deepEqual(await response.json(), payload);
        assert.equal(response.headers.get('x-robots-tag'), 'noindex');
        assert.equal(response.headers.get('cache-control'), 'private, no-store');
    });
}
