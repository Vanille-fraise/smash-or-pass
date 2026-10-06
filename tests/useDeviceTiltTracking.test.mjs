import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const { Euler, Quaternion, Vector3, MathUtils } = require("three");
const hookPath = fileURLToPath(new URL("../src/hooks/useDeviceTiltTracking.ts", import.meta.url));
const constantsPath = resolve(dirname(hookPath), "../lib/constants.ts");
const compiled = new Map();

// Compile the actual sources once, but isolate module state for every mount.
function loadModule(filename, context, react, cache = new Map()) {
    if (cache.has(filename)) return cache.get(filename).exports;
    if (!compiled.has(filename)) {
        compiled.set(filename, ts.transpileModule(readFileSync(filename, "utf8"), {
            fileName: filename,
            compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
        }).outputText);
    }
    const record = { exports: {} };
    cache.set(filename, record);
    const localRequire = (name) => {
        if (name === "react") return react;
        if (name.startsWith(".")) {
            const path = resolve(dirname(filename), name);
            return loadModule(path.endsWith(".ts") ? path : `${path}.ts`, context, react, cache);
        }
        return createRequire(filename)(name); // In particular, use real Three, not a math mock.
    };
    const execute = vm.runInContext(
        `(function(require, module, exports) {\n${compiled.get(filename)}\n})`,
        context, { filename },
    );
    execute(localRequire, record, record.exports);
    return record.exports;
}

class FakeEventTarget {
    listeners = new Map();
    additions = 0;
    removals = 0;
    addEventListener(type, listener) {
        if (!this.listeners.has(type)) this.listeners.set(type, new Set());
        this.listeners.get(type).add(listener);
        this.additions++;
    }
    removeEventListener(type, listener) {
        assert.ok(this.listeners.get(type)?.delete(listener), `unmatched removal: ${type}`);
        this.removals++;
    }
    dispatchEvent(event) {
        for (const listener of [...(this.listeners.get(event.type) ?? [])]) listener(event);
    }
    count(type) {
        return this.listeners.get(type)?.size ?? 0;
    }
}

function mount(t, { enabled = true, saturation = 10, angle = 0, legacy = false } = {}) {
    let now = 1000; // Zero is the hook's unset-time sentinel, not a valid initial clock.
    const window = new FakeEventTarget();
    const orientation = new FakeEventTarget();
    orientation.angle = angle;
    window.orientation = angle;
    window.screen = legacy ? {} : { orientation };
    const slots = [];
    let cursor = 0;
    let pending = [];
    let mounted = true;
    let motion;
    const react = {
        useRef(initial) {
            const index = cursor++;
            slots[index] ??= { kind: "ref", value: { current: initial } };
            assert.equal(slots[index].kind, "ref");
            return slots[index].value;
        },
        useEffect(setup, dependencies) {
            const index = cursor++;
            const previous = slots[index];
            if (previous) assert.equal(previous.kind, "effect");
            const unchanged = dependencies && previous?.dependencies &&
                dependencies.length === previous.dependencies.length &&
                dependencies.every((value, i) => Object.is(value, previous.dependencies[i]));
            if (!unchanged) pending.push({ index, setup, dependencies: dependencies?.slice() });
        },
    };
    const context = vm.createContext({ window, screen: window.screen, performance: { now: () => now } });
    const invokeHook = loadModule(hookPath, context, react).useDeviceTiltTracking;
    function render(nextEnabled = enabled, nextSaturation = saturation) {
        assert.ok(mounted, "cannot rerender an unmounted hook");
        enabled = nextEnabled;
        saturation = nextSaturation;
        cursor = 0;
        pending = [];
        motion = invokeHook(enabled, saturation);
        // Commit changed effects only; unchanged dependencies preserve listener closures.
        for (const { index } of pending) slots[index]?.cleanup?.();
        for (const { index, setup, dependencies } of pending) {
            slots[index] = { kind: "effect", dependencies, cleanup: setup() };
        }
        return motion;
    }
    function unmount() {
        if (!mounted) return;
        for (const slot of slots) slot.cleanup?.();
        mounted = false;
    }
    function raw(event, dt = 100) {
        now += dt;
        window.dispatchEvent({ ...event, type: "deviceorientation" });
    }
    function sample(q, dt = 100) { raw(serialize(q), dt); }
    render();
    t.after(unmount);
    return {
        window, orientation, render, unmount, raw, sample,
        get ref() { return motion; },
        get tilt() { return { ...motion.current.tilt }; },
        get time() { return now; },
        at(q, time) { now = time; raw(serialize(q), 0); },
        capture(q) {
            sample(q);
            expectTilt(this, 0, 0, "capture");
            sample(q); // Capture clears timing: establish a baseline before testing velocity.
        },
        rotateScreen(nextAngle) {
            orientation.angle = window.orientation = nextAngle;
            (legacy ? window : orientation).dispatchEvent({ type: legacy ? "orientationchange" : "change" });
        },
    };
}

function pose(alpha = 0, beta = 0, gamma = 0) {
    return new Quaternion().setFromEuler(new Euler(
        MathUtils.degToRad(beta), MathUtils.degToRad(gamma), MathUtils.degToRad(alpha), "ZXY",
    ));
}
function serialize(q) {
    const e = new Euler().setFromQuaternion(q, "ZXY");
    return {
        alpha: (MathUtils.radToDeg(e.z) + 360) % 360,
        beta: MathUtils.radToDeg(e.x),
        gamma: MathUtils.radToDeg(e.y),
    };
}
function local(neutral, axis, degrees) {
    return neutral.clone().multiply(new Quaternion().setFromAxisAngle(
        new Vector3(...axis).normalize(), MathUtils.degToRad(degrees),
    ));
}
function expectTilt(h, x, y, label = "tilt") {
    const actual = h.tilt;
    for (const [key, expected] of Object.entries({ x, y })) {
        assert.ok(Number.isFinite(actual[key]), `${label}.${key} must be finite`);
        assert.ok(Math.abs(actual[key] - expected) < 1e-6,
            `${label}.${key}: expected ${expected}, received ${actual[key]}`);
    }
}
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
const poses = [
    ["face up", pose(23)],
    ["vertical +90", pose(37, 90)],
    ["vertical -90", pose(137, -90)],
    ["near +90", pose(47, 89.9)],
    ["near -90", pose(157, -89.9)],
    ["past +90", pose(47, 90.1)],
    ["past -90", pose(157, -90.1)],
    ["face down 180", pose(61, 180)],
    ["face down -180", pose(61, -180)],
    ["arbitrary rolled", pose(123, 37, 68)],
];

test("loads the actual timing, saturation, and deadzone constants", () => {
    const c = loadModule(constantsPath, vm.createContext({}), {});
    assert.equal(c.DEVICE_TILT_SATURATION_DEG, 10);
    assert.equal(c.DEVICE_TILT_STILL_RECAL_MS, 3000);
    assert.equal(c.DEVICE_TILT_STILL_EPS_DEG, 1);
    assert.equal(c.DEVICE_TILT_STILL_DEADZONE, 0.05);
    assert.equal(c.DEVICE_TILT_SHAKE_MIN_SPEED_DEG_S, 150);
    assert.equal(c.DEVICE_TILT_SHAKE_WINDOW_MS, 500);
    assert.equal(c.DEVICE_TILT_SHAKE_COOLDOWN_MS, 1500);
});

test("upright local yaw fixtures change alpha and round-trip through ZXY", () => {
    for (const beta of [90, -90]) {
        const neutral = pose(37, beta);
        const rotated = local(neutral, Y, 5);
        const event = serialize(rotated);
        assert.ok(Math.abs(event.alpha - serialize(neutral).alpha) > 4.9);
        assert.ok(Math.abs(pose(event.alpha, event.beta, event.gamma).dot(rotated)) > 1 - 1e-12);
    }
});

for (const [name, neutral] of poses) {
    for (const [axisName, axis, x, y] of [["pitch", X, 0, 0.5], ["yaw", Y, 0.5, 0]]) {
        for (const sign of [-1, 1]) test(`${name}: ${sign * 5}deg ${axisName}, no cross talk`, (t) => {
            const h = mount(t);
            h.capture(neutral);
            h.sample(local(neutral, axis, sign * 5), 1000);
            expectTilt(h, sign * x, sign * y);
        });
    }
    for (const degrees of [-35, 35]) test(`${name}: pure local Z ${degrees}deg has no display`, (t) => {
        const h = mount(t);
        h.capture(neutral);
        h.sample(local(neutral, Z, degrees), 1000);
        expectTilt(h, 0, 0);
    });
    test(`${name}: combined XY uses rotation-vector direction and radial saturation`, (t) => {
        const h = mount(t);
        h.capture(neutral);
        h.sample(local(neutral, [3, 4, 0], 5), 1000);
        expectTilt(h, 0.4, 0.3);
        h.sample(local(neutral, [3, 4, 0], 20), 1000);
        expectTilt(h, 0.8, 0.6);
        assert.ok(Math.abs(Math.hypot(h.tilt.x, h.tilt.y) - 1) < 1e-6);
    });
    for (const [angle, x, y] of [[0, 0.4, 0.3], [90, -0.3, 0.4], [180, -0.4, -0.3], [270, 0.3, -0.4]]) {
        test(`${name}: screen mapping ${angle}`, (t) => {
            const h = mount(t, { angle });
            h.capture(neutral);
            h.sample(local(neutral, [3, 4, 0], 5), 1000);
            expectTilt(h, x, y);
        });
    }
    test(`${name}: stillness requires >3000ms and recaptures the FULL neutral`, (t) => {
        const h = mount(t);
        h.capture(neutral);
        const held = local(neutral, [3, 4, 12], 13);
        h.sample(held, 1000);
        h.sample(held, 3000);
        expectTilt(h, 0.4, 0.3, "exactly 3000ms");
        h.sample(held, 1);
        expectTilt(h, 0, 0, "after 3000ms");
        h.sample(local(held, X, 5), 1);
        expectTilt(h, 0, 0.5, "pitch after recapture");
        h.sample(local(held, Y, 5), 1000);
        expectTilt(h, 0.5, 0, "yaw after recapture");
    });
    for (const [degrees, expected] of [[0.49, 0.049], [0.51, 0]]) {
        test(`${name}: stillness deadzone 0.05 at ${degrees}deg`, (t) => {
            const h = mount(t);
            h.capture(neutral);
            const held = local(neutral, X, degrees);
            h.sample(held, 1000);
            h.sample(held, 3001);
            expectTilt(h, 0, expected);
        });
    }
    for (const axisName of ["yaw", "roll"]) {
        test(`${name}: moving ${axisName} >3s never recenters (sub-1deg steps)`, (t) => {
            const h = mount(t);
            h.capture(neutral);
            h.sample(local(neutral, X, 5), 1000);
            for (let i = 1; i <= 9; i++) {
                const drift = i * 0.6;
                const axis = axisName === "yaw" ? [5, drift, 0] : [5, 0, drift];
                h.sample(local(neutral, axis, Math.hypot(5, drift)), 500);
                expectTilt(h, axisName === "yaw" ? i * 0.06 : 0, 0.5, `moving step ${i}`);
            }
        });
    }
    for (const [axisName, axis] of [["X", X], ["Y", Y], ["Z", Z]]) {
        test(`${name}: ${axisName} shake, 1500ms cooldown, full-pose recapture`, (t) => {
            const h = mount(t);
            h.capture(neutral);
            h.sample(local(neutral, axis, 20), 100);
            if (axisName === "Z") expectTilt(h, 0, 0, "roll is invisible");
            h.sample(local(neutral, axis, -5), 100);
            expectTilt(h, 0, 0, "fast reversal");
            const nextNeutral = local(neutral, [1, 2, 3], 30);
            h.sample(nextNeutral, 1499);
            expectTilt(h, 0, 0, "cooldown still active");
            h.sample(nextNeutral, 1);
            expectTilt(h, 0, 0, "cooldown boundary recaptures");
            h.sample(local(nextNeutral, Y, 5), 1);
            expectTilt(h, 0.5, 0, "first post-capture sample is not a shake");
            h.sample(local(nextNeutral, Y, -5), 100);
            expectTilt(h, -0.5, 0, "new neutral retained");
        });
    }
    test(`${name}: a constant world-heading offset cancels from relative motion`, (t) => {
        for (const heading of [0, 120, 271]) {
            const h = mount(t);
            const shifted = neutral.clone().premultiply(pose(heading));
            h.capture(shifted);
            h.sample(local(shifted, Y, 5), 1000);
            expectTilt(h, 0.5, 0, `heading ${heading}`);
        }
    });
    test(`${name}: antipodal quaternion Euler encodings preserve tilt and do not shake`, (t) => {
        const h = mount(t);
        h.capture(neutral);
        const event = serialize(local(neutral, Y, 5));
        const antipode = { ...event, alpha: event.alpha + 360 };
        assert.ok(pose(event.alpha, event.beta, event.gamma).dot(
            pose(antipode.alpha, antipode.beta, antipode.gamma),
        ) < -1 + 1e-12, "fixture really produces opposite quaternion signs");
        h.raw(event, 1000);
        for (const encoding of [antipode, event, antipode]) {
            h.raw(encoding, 1);
            expectTilt(h, 0.5, 0);
        }
        h.sample(local(neutral, Y, 6), 100);
        expectTilt(h, 0.6, 0, "no false cooldown");
    });
}

test("raw beta -180 captures face-down and tolerates +180 encodings", (t) => {
    const h = mount(t);
    const neutral = pose(61, -180);
    // serialize() chooses another Euler branch, so send the literal boundary too.
    for (const beta of [-180, 180, -180, 180]) {
        h.raw({ alpha: 61, beta, gamma: 0 });
        expectTilt(h, 0, 0);
    }
    h.sample(local(neutral, X, 5));
    expectTilt(h, 0, 0.5);
    h.sample(local(neutral, Y, 5));
    expectTilt(h, 0.5, 0, "no false cooldown from equivalent face-down encodings");
});

for (const field of ["alpha", "beta", "gamma"]) {
    for (const [name, value] of [
        ["null", null], ["NaN", NaN], ["Infinity", Infinity], ["-Infinity", -Infinity],
        ["undefined", undefined], ['"40"', "40"], ['"invalid"', "invalid"], ["missing", undefined],
    ]) {
        const label = `${field}=${name}`;
        const invalid = { ...serialize(local(pose(), X, 40)), [field]: value };
        if (name === "missing") delete invalid[field];
        test(`${label}: invalid before capture cannot become neutral`, (t) => {
            const h = mount(t);
            h.raw(invalid);
            expectTilt(h, 0, 0);
            h.capture(pose());
            h.sample(local(pose(), X, 5), 1000);
            expectTilt(h, 0, 0.5);
        });
        test(`${label}: midstream preserves output/neutral but clears pending shake`, (t) => {
            const h = mount(t);
            h.capture(pose());
            h.sample(local(pose(), X, 5), 20);
            const previous = h.tilt;
            h.raw(invalid, 10);
            assert.deepEqual(h.tilt, previous, "invalid sample preserves published output");
            h.sample(local(pose(), X, -5), 10);
            expectTilt(h, 0, -0.5, "valid recovery outputs against original neutral without shaking");
            h.sample(local(pose(), X, -25), 100);
            expectTilt(h, 0, -1, "old fast movement was discarded");
        });
        test(`${label}: invalid input resets the stillness window`, (t) => {
            const h = mount(t);
            h.capture(pose());
            const held = local(pose(), X, 5);
            h.sample(held, 1000);
            h.sample(held, 2900);
            h.raw(invalid, 1);
            h.sample(held, 100);
            h.sample(held, 100);
            expectTilt(h, 0, 0.5, "old stillness window must not recapture");
            h.sample(held, 3001);
            expectTilt(h, 0, 0, "fresh stillness window can recapture");
        });
    }
}

for (const [name, delta] of [["duplicate time", 0], ["backward time", -1], ["NaN time", NaN], ["infinite time", Infinity], ["negative infinite time", -Infinity]]) {
    test(`${name}: invalid timing clears pending shake`, (t) => {
        const h = mount(t);
        h.capture(pose());
        h.sample(local(pose(), X, 20), 100);
        const validTime = h.time;
        h.sample(local(pose(), X, 15), delta);
        h.at(local(pose(), X, -5), validTime + 20);
        expectTilt(h, 0, -0.5, "recovery must not inherit fast positive movement");
        h.sample(local(pose(), X, -25), 100);
        expectTilt(h, 0, -1, "pending shake remains cleared");
    });
}

test("alpha 359->4->359 wraps continuously at an upright neutral", (t) => {
    const h = mount(t);
    const neutral = pose(359, 90);
    h.capture(neutral);
    const turned = serialize(local(neutral, Y, 5));
    assert.ok(Math.abs(turned.alpha - 4) < 1e-6);
    h.raw(turned, 1000);
    expectTilt(h, 0.5, 0);
    h.sample(neutral, 1000);
    expectTilt(h, 0, 0);
});

test("equivalent ZXY Euler branches neither move the card nor trigger shake", (t) => {
    const h = mount(t);
    const neutral = pose(31, 89.9, 42);
    h.capture(neutral);
    const event = serialize(local(neutral, X, 5));
    const equivalent = { alpha: event.alpha + 180, beta: 180 - event.beta, gamma: event.gamma + 180 };
    assert.ok(Math.abs(pose(event.alpha, event.beta, event.gamma).dot(
        pose(equivalent.alpha, equivalent.beta, equivalent.gamma),
    )) > 1 - 1e-12);
    h.raw(event, 1000);
    for (const encoding of [equivalent, event, equivalent]) {
        h.raw(encoding, 1);
        expectTilt(h, 0, 0.5);
    }
});

for (const [axisName, axis] of [["X", X], ["Y", Y], ["Z", Z]]) {
    for (const degrees of [179.999, 180, 180.001]) {
        test(`${axisName} ${degrees}deg: shortest branch is finite and bounded`, (t) => {
            const h = mount(t);
            const neutral = pose(81, 37, 24);
            h.capture(neutral);
            h.sample(local(neutral, axis, degrees), 2000);
            if (axisName === "Z") expectTilt(h, 0, 0);
            else {
                const component = axisName === "Y" ? h.tilt.x : h.tilt.y;
                assert.ok(Number.isFinite(component));
                assert.ok(Math.abs(Math.abs(component) - 1) < 1e-6);
                if (degrees !== 180) assert.equal(Math.sign(component), degrees < 180 ? 1 : -1);
                assert.ok(Math.abs(axisName === "Y" ? h.tilt.y : h.tilt.x) < 1e-6);
            }
        });
    }
}

test("stillness anchor uses total quaternion angle, not separate XY thresholds", (t) => {
    const h = mount(t);
    h.capture(pose());
    const held = local(pose(), X, 5);
    const moved = local(pose(), [5.8, 0.8, 0], Math.hypot(5.8, 0.8));
    assert.ok(MathUtils.radToDeg(held.angleTo(moved)) > 1);
    h.sample(held, 1000);
    h.sample(moved, 2000);
    h.sample(moved, 1500);
    expectTilt(h, 0.08, 0.58, "diagonal drift restarted the anchor");
});

test("sub-1deg roll jitter still permits recalibration", (t) => {
    const h = mount(t);
    h.capture(pose());
    const held = local(pose(), X, 5);
    const jittered = local(pose(), [5, 0, 0.8], Math.hypot(5, 0.8));
    assert.ok(MathUtils.radToDeg(held.angleTo(jittered)) < 1);
    h.sample(held, 1000);
    h.sample(jittered, 2000);
    h.sample(jittered, 1001);
    expectTilt(h, 0, 0);
});

for (const [speed, expected] of [[149, 1], [151, 0]]) {
    test(`shake speed ${speed}deg/s is ${speed < 150 ? "below" : "above"} threshold`, (t) => {
        const h = mount(t);
        h.capture(pose());
        h.sample(local(pose(), X, 20), 20000 / speed);
        h.sample(local(pose(), X, -20), 40000 / speed);
        expectTilt(h, 0, -expected);
    });
}

test("shake includes exactly 150deg/s and a reversal exactly 500ms later", (t) => {
    const h = mount(t);
    h.capture(pose());
    h.sample(local(pose(), X, 45), 300);
    h.sample(local(pose(), X, -30), 500);
    expectTilt(h, 0, 0);
    h.sample(local(pose(), X, 5), 1);
    expectTilt(h, 0, 0, "cooldown was actually entered");
});

for (const gap of [500, 501]) {
    test(`fast reversal ${gap}ms after first swing`, (t) => {
        const h = mount(t);
        h.capture(pose());
        h.sample(local(pose(), X, 20), 100);
        h.sample(local(pose(), X, 20), gap - 100);
        h.sample(local(pose(), X, -5), 100);
        expectTilt(h, 0, gap === 500 ? 0 : -0.5);
    });
}

for (const [heading, resets] of [[105, true], [-75, false]]) {
    test(`noncommuting swings at ${heading}deg: fixed-frame ${resets ? "reset" : "no reset"}, body frame disagrees`, (t) => {
        const h = mount(t);
        const neutral = pose(123, 37, 68);
        const radians = MathUtils.degToRad(heading);
        const axis = new Vector3(Math.cos(radians), Math.sin(radians), 0);
        // Adjacent increments have the same dot in either frame: their shared
        // rotation preserves the first axis. A slow bridge separates retained fast
        // swings without replacing the first: 200, 100, 200deg/s; fast gap 400ms.
        const q1 = local(pose(), X, 20);
        const q2 = q1.clone().premultiply(local(pose(), Z, 30));
        const q3 = q2.clone().premultiply(local(pose(), axis.toArray(), 20));
        // Prescribed axes, not the hook's quaternion-delta/log calculation.
        // The first body axis is X; express the last in its starting body frame.
        const fixedDot = axis.x;
        const bodyDot = axis.clone().applyQuaternion(q2.clone().conjugate()).x;
        assert.ok(resets ? fixedDot < -0.25 : fixedDot > 0.25, "fixed-frame sign has margin");
        assert.ok(resets ? bodyDot > 0.25 : bodyDot < -0.25, "body-frame sign is opposite with margin");

        h.capture(neutral);
        let previous = pose();
        for (const [q, dt, speed] of [[q1, 100, 200], [q2, 300, 100], [q3, 100, 200]]) {
            assert.ok(Math.abs(MathUtils.radToDeg(previous.angleTo(q)) * 1000 / dt - speed) < 1e-6,
                "physical step has the prescribed speed");
            h.sample(neutral.clone().multiply(q), dt);
            if (q !== q3) assert.ok(Math.hypot(h.tilt.x, h.tilt.y) > 0.99, "no early reset");
            previous = q;
        }
        // Equal first/last swing angles give a saturated XY axis at heading / 2.
        expectTilt(h, resets ? 0 : Math.sin(radians / 2), resets ? 0 : Math.cos(radians / 2));
        h.sample(local(neutral, Y, 5), 1000);
        expectTilt(h, resets ? 0 : 0.5, 0, "cooldown versus original neutral retained");
    });
}

test("same-direction fast swings and a slow reversal do not shake", (t) => {
    const h = mount(t);
    h.capture(pose());
    for (const degrees of [20, 40, 35]) h.sample(local(pose(), X, degrees), 100);
    expectTilt(h, 0, 1);
});

test("first valid sample after capture outputs tilt without seeding shake", (t) => {
    const h = mount(t);
    h.sample(pose()); // Deliberately do not establish a time baseline here.
    h.sample(local(pose(), X, 20), 1);
    expectTilt(h, 0, 1);
    h.sample(local(pose(), X, -5), 100);
    expectTilt(h, 0, -0.5);
});

test("live saturation rerenders preserve ref, listeners, and neutral", (t) => {
    const h = mount(t);
    h.capture(pose());
    h.sample(local(pose(), X, 5), 1000);
    const ref = h.ref;
    for (const [saturation, expected] of [[20, 0.25], [5, 1], [10, 0.5]]) {
        assert.equal(h.render(true, saturation), ref);
        h.sample(local(pose(), X, 5), 100);
        expectTilt(h, 0, expected);
        assert.equal(h.window.additions, 1);
        assert.equal(h.window.removals, 0);
        assert.equal(h.orientation.additions, 1);
    }
});

for (const legacy of [false, true]) {
    test(`${legacy ? "legacy" : "modern"}: disable, re-enable, and unmount clean up listeners`, (t) => {
        const h = mount(t, { enabled: false, legacy });
        const target = legacy ? h.window : h.orientation;
        const event = legacy ? "orientationchange" : "change";
        const ref = h.ref;
        assert.equal(h.window.count("deviceorientation"), 0);
        h.sample(local(pose(), X, 40));
        expectTilt(h, 0, 0);
        assert.equal(h.render(true), ref);
        h.capture(pose());
        h.sample(local(pose(), X, 5), 1000);
        h.render(true); // Same dependencies must not attach duplicate listeners.
        assert.equal(h.window.count("deviceorientation"), 1);
        assert.equal(target.count(event), 1);
        h.render(false);
        expectTilt(h, 0, 0);
        assert.equal(h.window.count("deviceorientation"), 0);
        assert.equal(target.count(event), 0);
        h.sample(local(pose(), X, 40));
        assert.equal(h.render(true), ref);
        const nextNeutral = local(pose(), X, 20);
        h.capture(nextNeutral);
        h.sample(local(nextNeutral, X, 5), 1000);
        expectTilt(h, 0, 0.5);
        h.unmount();
        expectTilt(h, 0, 0);
        assert.equal(h.window.count("deviceorientation"), 0);
        assert.equal(target.count(event), 0);
        assert.equal(h.window.additions, h.window.removals);
        assert.equal(target.additions, target.removals);
        h.sample(local(nextNeutral, X, 40));
        h.rotateScreen(90);
        expectTilt(h, 0, 0);
    });
    for (const state of ["pending shake", "cooldown", "stillness"]) {
        test(`${legacy ? "legacy" : "modern"}: screen change clears ${state} and recaptures`, (t) => {
            const h = mount(t, { legacy });
            h.capture(pose());
            h.sample(local(pose(), X, 20), state === "stillness" ? 1000 : 100);
            if (state === "cooldown") h.sample(local(pose(), X, -5), 100);
            if (state === "stillness") h.sample(local(pose(), X, 20), 2900);
            h.rotateScreen(90);
            expectTilt(h, 0, 0);
            const nextNeutral = pose(120, 20);
            h.capture(nextNeutral);
            h.sample(local(nextNeutral, X, -5), 100);
            expectTilt(h, 0.5, 0, "new screen mapping and neutral");
            assert.equal(h.window.count("deviceorientation"), 1);
        });
    }
}
