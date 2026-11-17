import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setImmediate } from 'node:timers/promises';
import { test } from 'node:test';
import { withModuleStubs } from './helpers/moduleStubs';

const POLL_INTERVAL_MS = 4_000;
const PREVIOUS_CUTOFF_MS = 180_000;
let effect: () => (() => void) | undefined;
let settled: { status: string } | null = null;
let fetchStatus: () => Promise<Response>;
const { useEnhancementStatus } = withModuleStubs(request => {
    if (request === 'react') return {
        useMemo: (create: () => unknown) => create(),
        useState: () => [null, (value: { status: string }) => { settled = value; }],
        useEffect: (setup: typeof effect) => { effect = setup; },
    };
    if (request.endsWith('/lib/authFetch')) return { authFetch: () => fetchStatus() };
}, () => createRequire(__filename)('../src/hooks/useEnhancementStatus') as typeof import('../src/hooks/useEnhancementStatus'));

test('polling continues past three minutes and settles only on the server result', async context => {
    context.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 0 });
    settled = null;
    let current = 'being_enhanced';
    let calls = 0;
    fetchStatus = async () => { calls++; return Response.json({ status: current }); };
    useEnhancementStatus('deck', 'being_enhanced');
    const cleanup = effect()!;
    context.after(cleanup);
    context.mock.timers.tick(POLL_INTERVAL_MS);
    await setImmediate();
    context.mock.timers.tick(PREVIOUS_CUTOFF_MS);
    await setImmediate();
    assert.equal(settled, null);
    current = 'verified';
    context.mock.timers.tick(POLL_INTERVAL_MS);
    await setImmediate();
    assert.equal((settled as { status: string } | null)?.status, 'verified');
    const finishedCalls = calls;
    context.mock.timers.tick(POLL_INTERVAL_MS);
    await setImmediate();
    assert.equal(calls, finishedCalls);
});

test('unmounting during a pending poll prevents state updates and further polls', async context => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    settled = null;
    let finish!: (response: Response) => void;
    let calls = 0;
    fetchStatus = () => { calls++; return new Promise(resolve => { finish = resolve; }); };
    useEnhancementStatus('deck', 'being_enhanced');
    const cleanup = effect()!;
    context.mock.timers.tick(POLL_INTERVAL_MS);
    cleanup();
    finish(Response.json({ status: 'verified' }));
    await setImmediate();
    context.mock.timers.tick(POLL_INTERVAL_MS);
    assert.equal(settled, null);
    assert.equal(calls, 1);
});
