import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mock, test } from "node:test";
import { DRAG_VELOCITY_MAX_PX_PER_MS } from "../src/lib/constants";
import { describeSwipeMotion, type SwipeMotion } from "../src/lib/card/swipeMotion";
import { FULL_TURN_DEG, rollPoseFromCenter, rollTransformOrigin, settleRollPose } from "../src/lib/card/rollMotion";
import {
    BAR_KICK_MS, BAR_PEAK_SHARE, BAR_SETTLE_MS, MAX_RETURN_ROTATIONS,
    MIN_RETURN_ROTATIONS, PROGRAMMATIC_RETURN_ROTATIONS, RETURN_SPEED_MULTIPLIER,
    barPeakShares, makeReturnMotion, returnRotations, type ReturnMotion,
} from "../src/lib/card/returnMotion";
import { LOADER_MOTION_SPEED, MILLISECONDS_PER_SECOND, SHAKE_EVENT_MS, loaderReleaseDuration, loaderRollGeometry, sampleLoaderShake } from "../src/lib/card/loaderMotion";
import { ReturnCoordinator } from "../src/components/preview/vote-results/ReturnCoordinator";
import { formatAnimatedVotes } from "../src/components/preview/vote-results/voteResultData";
import { withModuleStubs } from "./helpers/moduleStubs";

const TARGET = { x: 640, y: 140 };
const MINI_SIZE = { width: 72, height: 96 };
const RECT = { left: 490, top: 250, width: 300, height: 400 };
const TOLERANCE = 1e-9;
const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < TOLERANCE, `${actual} ≠ ${expected}`);
function swipe(direction: "left" | "right" = "right", overrides: Partial<SwipeMotion> = {}): SwipeMotion {
    const sign = direction === "right" ? 1 : -1;
    return { ...describeSwipeMotion({ direction, source: "drag", rect: RECT, releaseVelocity: { x: sign, y: 0.2 },
        delta: { x: sign * 800, y: 40 }, resolvedSpeed: 4, durationMs: 200, startedAtMs: 100, viewportWidth: 1280 }), ...overrides };
}

test("exit metadata retains rendered geometry and resolves a finite continuation velocity", () => {
    const motion = swipe();
    assert.deepEqual(motion.rect, RECT);
    assert.deepEqual(motion.exitCenter, { x: 1440, y: 490 });
    assert.deepEqual(motion.exitVelocity, { x: 4, y: 0.2 });
    for (const direction of ["left", "right"] as const) {
        const zero = describeSwipeMotion({ direction, source: "drag", rect: RECT, releaseVelocity: { x: 0, y: 0 },
            delta: { x: 0, y: 0 }, resolvedSpeed: 4, durationMs: 0, startedAtMs: 100, viewportWidth: 1280 });
        assert.equal(zero.exitVelocity.x, direction === "right" ? 4 : -4);
        assert.equal(zero.exitVelocity.y, 0);
        assert.ok(Number.isFinite(makeReturnMotion(zero, TARGET, MINI_SIZE).startedAtMs));
    }
});

test("hidden travel starts at the exact one-card-width boundary with continued vertical trajectory", () => {
    for (const direction of ["left", "right"] as const) {
        const motion = swipe(direction);
        const path = makeReturnMotion(motion, TARGET, MINI_SIZE);
        const edge = direction === "right" ? motion.viewportWidth : 0;
        const sign = direction === "right" ? 1 : -1;
        near(path.source.x - sign * RECT.width / 2, edge + sign * RECT.width);
        const travelMs = Math.abs(path.source.x - motion.exitCenter.x) / Math.abs(motion.exitVelocity.x);
        near(path.startedAtMs, motion.startedAtMs + motion.durationMs + travelMs);
        near(path.source.y, motion.exitCenter.y + motion.exitVelocity.y * travelMs);
    }
    const beyond = makeReturnMotion(swipe("right", { exitCenter: { x: 3000, y: 70 } }), TARGET, MINI_SIZE);
    assert.equal(beyond.startedAtMs, 300);
    assert.equal(beyond.source.y, 70);
});

test("release speed maps continuously from half to ten turns and programmatic votes use three", () => {
    assert.equal(RETURN_SPEED_MULTIPLIER, 2);
    for (const fraction of [0, 0.001, 0.25, 0.5, 1, 2]) {
        const motion = swipe("right", { releaseVelocity: { x: fraction * DRAG_VELOCITY_MAX_PX_PER_MS, y: 0 } });
        near(returnRotations(motion), MIN_RETURN_ROTATIONS + Math.min(1, fraction) * (MAX_RETURN_ROTATIONS - MIN_RETURN_ROTATIONS));
        const path = makeReturnMotion(motion, TARGET, MINI_SIZE);
        near(path.durationMs, loaderReleaseDuration(Math.abs(path.from.rotationDeg), Math.hypot(path.from.x, path.from.y), loaderRollGeometry(MINI_SIZE.width)) / (LOADER_MOTION_SPEED * RETURN_SPEED_MULTIPLIER));
    }
    assert.equal(returnRotations(swipe("left", { source: "programmatic" })), PROGRAMMATIC_RETURN_ROTATIONS);
    assert.equal(returnRotations(swipe("right", { releaseVelocity: { x: NaN, y: 0 } })), MIN_RETURN_ROTATIONS);
    near(returnRotations(swipe("left", { releaseVelocity: { x: 0, y: -DRAG_VELOCITY_MAX_PX_PER_MS } })), MAX_RETURN_ROTATIONS);
});

test("center-origin release starts at the source and unwinds the accumulated turns exactly at the anchor", () => {
    for (const side of ["left", "right"] as const) {
        for (const fraction of [0, 0.13, 0.5, 1]) {
            const path = makeReturnMotion(swipe(side, { releaseVelocity: { x: fraction * DRAG_VELOCITY_MAX_PX_PER_MS, y: 0 } }), TARGET, MINI_SIZE);
            near(TARGET.x + path.from.x, path.source.x);
            near(TARGET.y + path.from.y, path.source.y);
            const halfway = settleRollPose(path.from, 0.5);
            assert.equal(Math.sign(halfway.rotationDeg - path.from.rotationDeg), side === "right" ? -1 : 1);
            near(Math.abs(path.from.rotationDeg), path.rotations * FULL_TURN_DEG);
            assert.equal(rollTransformOrigin(side), side === "right" ? "100% 100%" : "0% 100%");
            const landed = settleRollPose(path.from, 1);
            near(landed.x, 0); near(landed.y, 0); near(landed.rotationDeg, 0);
        }
    }
});

test("shared settling preserves the loader's original cubic position and angle calculations", () => {
    for (const progress of [0, 0.1, 0.25, 0.6, 0.99, 1]) {
        const keep = Math.pow(1 - progress, 3);
        const theta = -1.7;
        const from = { x: -47, y: 93, rotationDeg: theta * 180 / Math.PI };
        const pose = settleRollPose(from, progress);
        near(pose.x, from.x * keep); near(pose.y, from.y * keep);
        near(pose.rotationDeg, theta * keep * 180 / Math.PI);
    }
});

test("shared pivot compensation preserves the loader's corner-origin conversion", () => {
    const size = MINI_SIZE;
    const center = { x: size.width / 2, y: size.height / 2 };
    const rendered = { x: -47, y: 93 };
    for (const side of ["left", "right"] as const) {
        for (const theta of [-Math.PI, -0.7, 0, 0.4, Math.PI]) {
            const corner = { x: side === "left" ? 0 : size.width, y: size.height };
            const rvx = center.x - corner.x, rvy = center.y - corner.y;
            const pose = rollPoseFromCenter(rendered, center, theta * 180 / Math.PI, size, side);
            near(pose.x, rendered.x - corner.x - (Math.cos(theta) * rvx - Math.sin(theta) * rvy));
            near(pose.y, rendered.y - corner.y - (Math.sin(theta) * rvx + Math.cos(theta) * rvy));
        }
    }
});

function flight(startedAtMs: number, durationMs: number): ReturnMotion {
    return { side: "right", source: { x: 1730, y: 450 }, startedAtMs, durationMs, rotations: 3, from: { x: 1090, y: 310, rotationDeg: 1080 } };
}

test("bar kick precedes landing by its lead time and emits its settle on the landing frame", () => {
    for (const side of ["left", "right"] as const) {
        const coordinator = new ReturnCoordinator({ sequence: 0 });
        const motion = { ...flight(100, 500), side };
        const landingAt = motion.startedAtMs + motion.durationMs;
        coordinator.schedule({ sequence: 1 }, motion);
        assert.equal(coordinator.advance(landingAt - BAR_KICK_MS - 1).barFeedback, null);
        assert.deepEqual(coordinator.advance(landingAt - BAR_KICK_MS).barFeedback, { phase: "kick", value: { sequence: 1 }, side, durationMs: BAR_KICK_MS });
        assert.equal(coordinator.getSnapshot().resting.sequence, 0);
        assert.equal(coordinator.advance(landingAt - 1).barFeedback, null);
        assert.deepEqual(coordinator.advance(landingAt).barFeedback, { phase: "settle", value: { sequence: 1 }, side });
        assert.equal(coordinator.getSnapshot().resting.sequence, 1);
    }
});

test("late frames shorten the kick while skipped arrivals and resets leave no deferred kick", () => {
    const coordinator = new ReturnCoordinator({ sequence: 0 });
    coordinator.schedule({ sequence: 1 }, flight(100, 500));
    assert.deepEqual(coordinator.advance(550).barFeedback, { phase: "kick", value: { sequence: 1 }, side: "right", durationMs: 50 });
    coordinator.reset({ sequence: 1 });
    assert.equal(coordinator.advance(600).barFeedback, null);
    coordinator.schedule({ sequence: 2 }, flight(700, 500));
    assert.deepEqual(coordinator.advance(1400).barFeedback, { phase: "settle", value: { sequence: 2 }, side: "right" });
    assert.equal(coordinator.advance(1500).barFeedback, null);
});

test("a newer approaching flight owns the bars across older and overtaken landings", () => {
    const coordinator = new ReturnCoordinator({ sequence: 0 });
    coordinator.schedule({ sequence: 1 }, flight(0, 600));
    coordinator.schedule({ sequence: 2 }, { ...flight(200, 500), side: "left" });
    assert.equal(coordinator.advance(440).barFeedback?.value.sequence, 1);
    assert.equal(coordinator.advance(540).barFeedback?.value.sequence, 2);
    const older = coordinator.advance(600);
    assert.equal(older.landed?.sequence, 1);
    assert.equal(older.barFeedback, null);
    assert.equal(coordinator.advance(700).barFeedback?.value.sequence, 2);
    coordinator.schedule({ sequence: 3 }, flight(800, 1000));
    coordinator.schedule({ sequence: 4 }, flight(900, 500));
    assert.equal(coordinator.advance(1240).barFeedback?.value.sequence, 4);
    assert.equal(coordinator.advance(1400).barFeedback?.phase, "settle");
    assert.equal(coordinator.advance(1640).barFeedback, null);
    assert.equal(coordinator.advance(1800).barFeedback, null);
    assert.equal(coordinator.getSnapshot().resting.sequence, 4);
});

test("the coordinator hides fictional travel, overlaps flights, and publishes only structural changes", () => {
    const coordinator = new ReturnCoordinator({ sequence: 0, name: "seed" });
    let publications = 0;
    coordinator.subscribe(() => publications++);
    coordinator.schedule({ sequence: 1, name: "first" }, flight(100, 1000));
    coordinator.schedule({ sequence: 2, name: "second" }, flight(200, 1000));
    coordinator.advance(99);
    assert.equal(publications, 0);
    assert.equal(coordinator.getSnapshot().flights.length, 0);
    coordinator.advance(100);
    coordinator.advance(200);
    assert.equal(coordinator.getSnapshot().flights.length, 2);
    const snapshot = coordinator.getSnapshot();
    const sampled = coordinator.advance(600);
    assert.equal(sampled.frames.length, 2);
    assert.equal(coordinator.getSnapshot(), snapshot);
    assert.equal(publications, 2);
    assert.equal(coordinator.advance(1100).landed?.name, "first");
    assert.equal(coordinator.advance(1200).landed?.name, "second");
    assert.equal(coordinator.pendingCount, 0);
    coordinator.advance(1200 + SHAKE_EVENT_MS / LOADER_MOTION_SPEED);
    assert.equal(coordinator.hasWork, false);
    assert.equal(coordinator.getSnapshot().flights.length, 0);
});

test("overtaken flights finish without replacing or bouncing a newer resting result", () => {
    const coordinator = new ReturnCoordinator({ sequence: 0 });
    coordinator.schedule({ sequence: 1 }, flight(100, 1600));
    coordinator.schedule({ sequence: 2 }, flight(200, 500));
    coordinator.advance(300);
    assert.equal(coordinator.advance(700).landed?.sequence, 2);
    assert.deepEqual(coordinator.getSnapshot().flights.map(f => f.value.sequence), [1]);
    assert.equal(coordinator.advance(1700).landed, null);
    assert.equal(coordinator.getSnapshot().resting.sequence, 2);
    assert.equal(coordinator.pendingCount, 0);
    coordinator.schedule({ sequence: 2 }, flight(1800, 500));
    assert.equal(coordinator.pendingCount, 0);
});

test("delayed frames choose the newest arrival and reset retires every pending flight", () => {
    const coordinator = new ReturnCoordinator({ sequence: 0 });
    for (let sequence = 1; sequence <= 100; sequence++) coordinator.schedule({ sequence }, flight(sequence, 500));
    assert.equal(coordinator.advance(2000).landed?.sequence, 100);
    assert.equal(coordinator.pendingCount, 0);
    coordinator.schedule({ sequence: 101 }, flight(3000, 500));
    coordinator.reset({ sequence: 101 });
    assert.equal(coordinator.advance(4000).landed, null);
    assert.deepEqual(coordinator.getSnapshot(), { resting: { sequence: 101 }, flights: [] });
    coordinator.schedule({ sequence: 102 }, flight(5000, 500));
    coordinator.clear();
    assert.equal(coordinator.hasWork, false);
});

test("newer landings replace the shake burst while stale arrivals cannot restart it", () => {
    const random = mock.method(Math, "random", () => 1);
    try {
        const coordinator = new ReturnCoordinator({ sequence: 0 });
        coordinator.schedule({ sequence: 1 }, flight(0, 1000));
        coordinator.schedule({ sequence: 2 }, flight(250, 50));
        assert.equal(coordinator.advance(300).landed?.sequence, 2);
        assert.equal(coordinator.isShaking, true);
        const first = coordinator.advance(400).shakePose;
        const expected = sampleLoaderShake(100 * LOADER_MOTION_SPEED / MILLISECONDS_PER_SECOND, 1);
        near(first.rot, expected.rot); near(first.scale, expected.scale);
        coordinator.schedule({ sequence: 3 }, flight(550, 50));
        assert.deepEqual(coordinator.advance(600).shakePose, { rot: 0, scale: 1 });
        const staleLanding = coordinator.advance(1000);
        assert.equal(staleLanding.landed, null);
        assert.equal(coordinator.getSnapshot().resting.sequence, 3);
        const tail = sampleLoaderShake(400 * LOADER_MOTION_SPEED / MILLISECONDS_PER_SECOND, 1);
        near(staleLanding.shakePose.rot, tail.rot); near(staleLanding.shakePose.scale, tail.scale);
        assert.deepEqual(coordinator.advance(1100).shakePose, { rot: 0, scale: 1 });
        assert.equal(coordinator.hasWork, false);
        coordinator.schedule({ sequence: 4 }, flight(1200, 50));
        coordinator.advance(1250);
        coordinator.reset({ sequence: 4 });
        assert.equal(coordinator.isShaking, false);
        assert.equal(coordinator.hasWork, false);
    } finally {
        random.mock.restore();
    }
});

test("bar kicks retarget from current widths and landing commits the peak before cubic settling", () => {
    type Value = { get: () => number; set: (value: number) => void };
    type Animation = { value: Value; keyframes: number[]; options: { duration: number; ease: (progress: number) => number }; stopped: boolean; stop: () => void };
    const animations: Animation[] = [];
    const loadModule = createRequire(__filename);
    const { VoteBarAnimator } = withModuleStubs(request => request === "framer-motion" ? {
        animate(value: Value, keyframes: number[], options: Animation["options"]) {
            const control: Animation = { value, keyframes, options, stopped: false, stop() { this.stopped = true; } };
            animations.push(control);
            return control;
        },
    } : undefined, () => loadModule("../src/components/preview/vote-results/VoteBarAnimator") as typeof import("../src/components/preview/vote-results/VoteBarAnimator"));
    const value = (initial: number) => { let current = initial; return { get: () => current, set: (next: number) => { current = next; } }; };
    const pass = value(0.25), smash = value(0.75), total = value(100);
    const bars = new VoteBarAnimator({ pass, smash, total } as ConstructorParameters<typeof VoteBarAnimator>[0]);
    const latest = (value: Value) => animations.findLast(animation => animation.value === value)!;
    const counts = () => [pass, smash].map(value => formatAnimatedVotes([value.get(), total.get()]));
    const allPreviousStopped = () => animations.filter(animation => ![latest(pass), latest(smash), latest(total)].includes(animation)).every(animation => animation.stopped);
    assert.deepEqual(barPeakShares("right"), { pass: BAR_PEAK_SHARE, smash: 0 });
    assert.deepEqual(barPeakShares("left"), { pass: 0, smash: BAR_PEAK_SHARE });
    bars.kick("right", 200);
    assert.deepEqual(latest(pass).keyframes, [0.25, BAR_PEAK_SHARE]);
    assert.deepEqual(latest(smash).keyframes, [0.75, 0]);
    assert.deepEqual(latest(total).keyframes, [100, 200]);
    near(latest(pass).options.duration * MILLISECONDS_PER_SECOND, BAR_KICK_MS);
    pass.set(0.9); smash.set(0.3); total.set(150);
    assert.deepEqual(counts(), ["135", "45"]);
    bars.kick("left", 400, BAR_KICK_MS / 2);
    assert.ok(allPreviousStopped());
    assert.deepEqual(latest(pass).keyframes, [0.9, 0]);
    assert.deepEqual(latest(smash).keyframes, [0.3, BAR_PEAK_SHARE]);
    assert.deepEqual(latest(total).keyframes, [150, 400]);
    near(latest(total).options.duration * MILLISECONDS_PER_SECOND, BAR_KICK_MS / 2);
    assert.deepEqual(counts(), ["135", "45"]);
    bars.land({ pass: 0.7, smash: 0.3, total: 400 }, "left");
    assert.deepEqual(counts(), ["0", "480"]);
    assert.deepEqual(latest(pass).keyframes, [0, 0.7]);
    assert.deepEqual(latest(smash).keyframes, [BAR_PEAK_SHARE, 0.3]);
    assert.deepEqual(latest(total).keyframes, [400, 400]);
    near(latest(smash).options.duration * MILLISECONDS_PER_SECOND, BAR_SETTLE_MS);
    for (const [progress, expected] of [[0, 0], [0.25, 0.0625], [0.5, 0.5], [0.75, 0.9375], [1, 1]]) {
        near(latest(smash).options.ease(progress), expected);
    }
    pass.set(0.25); smash.set(0.8);
    bars.kick("right", 800);
    assert.deepEqual(latest(pass).keyframes, [0.25, BAR_PEAK_SHARE]);
    assert.deepEqual(latest(smash).keyframes, [0.8, 0]);
    assert.deepEqual(latest(total).keyframes, [400, 800]);
    assert.ok(allPreviousStopped());
    bars.land({ pass: 0.4, smash: 0.6, total: 800 }, "right");
    assert.deepEqual(counts(), ["960", "0"]);
    assert.deepEqual(latest(pass).keyframes, [BAR_PEAK_SHARE, 0.4]);
    bars.settle({ pass: 0, smash: 1, total: 30 });
    assert.deepEqual(counts(), ["0", "30"]);
    assert.ok(animations.every(animation => animation.stopped));
});
