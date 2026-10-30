import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { after, test } from "node:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { withModuleStubs } from "./helpers/moduleStubs";
import { BAR_KICK_MS, makeReturnMotion } from "../src/lib/card/returnMotion";
import { describeSwipeMotion } from "../src/lib/card/swipeMotion";
import type { VoteResult } from "../src/components/preview/vote-results/voteResultData";

const loadModule = createRequire(__filename);
const { JSDOM } = loadModule("jsdom");
const dom = new JSDOM("<!DOCTYPE html><html><body></body></html>");
const frames = new Map<number, FrameRequestCallback>();
let frameId = 0;
let reduced = false;
let kicks = 0;
let landings = 0;
let stops = 0;
const values: Array<{ get: () => number; set: (next: number) => void }> = [];
const MINI_RECT = { left: 604, top: 92, width: 72, height: 96 };
dom.window.HTMLElement.prototype.getBoundingClientRect = () => ({ ...MINI_RECT, right: 676, bottom: 188, x: 604, y: 92, toJSON() {} });
Object.assign(globalThis, {
    window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true,
    requestAnimationFrame: (callback: FrameRequestCallback) => { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame: (id: number) => frames.delete(id),
    ResizeObserver: class { observe() {} disconnect() {} },
});
(Module as unknown as { _extensions: Record<string, (module: { exports: unknown }) => void> })._extensions[".css"] = module => {
    module.exports = { __esModule: true, default: new Proxy({}, { get: (_, key) => key }) };
};
const { default: RollingVoteResult } = withModuleStubs(request => {
    if (request === "next/image") return { __esModule: true, default: (props: React.ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean }) => {
        const imageProps = { ...props }; delete imageProps.unoptimized;
        return React.createElement("img", imageProps);
    } };
    if (request === "framer-motion") return {
        useReducedMotion: () => reduced,
        useTransform: <T,>(input: { get: () => T } | Array<{ get: () => T }>, mapper: (value: T | T[]) => string) => ({
            get: () => mapper(Array.isArray(input) ? input.map(value => value.get()) : input.get()),
        }),
        useMotionValue(initial: number) {
            const [value] = React.useState(() => { let current = initial; const value = { get: () => current, set: (next: number) => { current = next; } }; values.push(value); return value; });
            return value;
        },
        motion: { span: (props: Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> & { children?: React.ReactNode | { get: () => string } }) => {
            const { children, ...spanProps } = props; delete spanProps.style;
            const content = children && typeof children === "object" && "get" in children ? children.get() : children;
            return React.createElement("span", spanProps, content);
        } },
    };
    if (request === "./VoteBarAnimator") return { VoteBarAnimator: class {
        constructor(private bars: { pass: typeof values[number]; smash: typeof values[number]; total: typeof values[number] }) {}
        kick() { kicks++; }
        land(target: { pass: number; smash: number; total: number }) { landings++; this.settle(target); }
        settle(target: { pass: number; smash: number; total: number }) {
            this.bars.pass.set(target.pass); this.bars.smash.set(target.smash); this.bars.total.set(target.total);
        }
        stop() { stops++; }
    } };
}, () => loadModule("../src/components/preview/vote-results/RollingVoteResult") as typeof import("../src/components/preview/vote-results/RollingVoteResult"));

const seed: VoteResult = { sequence: 0, choice: "pass", passes: 3, smashes: 7, card: { id: "seed", name: "Seed card", imageSrc: "/seed.png" } };
function vote(sequence: number): VoteResult {
    return { ...seed, sequence, passes: sequence, smashes: 0, card: { id: String(sequence), name: `Card ${sequence}`, imageSrc: `/${sequence}.png` }, motion: describeSwipeMotion({
        direction: "left", source: "programmatic", rect: { left: 490, top: 250, width: 300, height: 400 }, releaseVelocity: { x: 0, y: 0 },
        delta: { x: -850, y: 0 }, resolvedSpeed: 4, durationMs: 200, startedAtMs: 100, viewportWidth: 1280,
    }) };
}
async function tick(now: number) {
    const callbacks = [...frames.values()]; frames.clear();
    await act(async () => { for (const callback of callbacks) callback(now); });
}

test("the result view keeps the old identity in flight, cancels on resize, and cleans up on leave", async () => {
    const container = document.createElement("div"); document.body.append(container);
    const root = createRoot(container);
    await act(async () => root.render(React.createElement(RollingVoteResult, { result: seed })));
    const next = vote(1);
    const motion = makeReturnMotion(next.motion!, { x: 640, y: 140 }, MINI_RECT);
    await act(async () => root.render(React.createElement(RollingVoteResult, { result: next })));
    await tick(motion.startedAtMs + motion.durationMs / 2);
    assert.equal(container.querySelectorAll("[data-flight-sequence]").length, 1);
    assert.ok(container.querySelector("[role=status]")!.textContent!.includes(seed.card.name));
    await tick(motion.startedAtMs + motion.durationMs - BAR_KICK_MS);
    assert.equal(kicks, 1);
    assert.equal(landings, 0);
    assert.ok(container.querySelector("[role=status]")!.textContent!.includes(seed.card.name));
    await tick(motion.startedAtMs + motion.durationMs);
    assert.ok(container.querySelector("[role=status]")!.textContent!.includes(next.card.name));
    assert.equal(landings, 1);
    assert.equal(container.querySelector("[data-shaking]")!.getAttribute("data-shaking"), "true");
    await tick(motion.startedAtMs + motion.durationMs + 140);
    assert.ok((container.querySelector("[data-shaking]") as HTMLElement).style.transform.includes("scale("));
    assert.equal(container.querySelectorAll("[data-flight-sequence]").length, 0);
    await tick(motion.startedAtMs + motion.durationMs + 500);
    assert.equal(container.querySelector("[data-shaking]")!.getAttribute("data-shaking"), "false");
    assert.equal(frames.size, 0);
    await act(async () => root.render(React.createElement(RollingVoteResult, { result: vote(2) })));
    await tick(motion.startedAtMs + 1);
    await act(async () => window.dispatchEvent(new dom.window.Event("resize")));
    assert.equal(container.querySelectorAll("[data-flight-sequence]").length, 0);
    assert.ok(container.querySelector("[role=status]")!.textContent!.includes("Card 2"));
    assert.equal(frames.size, 0);
    assert.deepEqual(values.slice(-3).map(value => value.get()), [1, 0, 2]);
    assert.equal(container.querySelector('[data-verdict="pass"]')!.textContent, "2");
    assert.equal(container.querySelector('[data-verdict="smash"]')!.textContent, "0");
    await act(async () => root.render(React.createElement(RollingVoteResult, { result: vote(3) })));
    assert.ok(frames.size > 0);
    await act(async () => root.unmount());
    assert.equal(frames.size, 0);
    assert.equal(stops, 1);
    container.remove();
});

test("reduced motion commits identity and real shares directly with no flight or bar pulse", async () => {
    reduced = true;
    const before = { kicks, landings };
    const container = document.createElement("div"); document.body.append(container);
    const root = createRoot(container);
    await act(async () => root.render(React.createElement(RollingVoteResult, { result: seed })));
    await act(async () => root.render(React.createElement(RollingVoteResult, { result: vote(1) })));
    assert.equal(frames.size, 0);
    assert.equal(container.querySelectorAll("[data-flight-sequence]").length, 0);
    assert.ok(container.querySelector("[role=status]")!.textContent!.includes("Card 1"));
    assert.deepEqual(values.slice(-3).map(value => value.get()), [1, 0, 1]);
    assert.equal(container.querySelector('[data-verdict="pass"]')!.textContent, "1");
    assert.equal(container.querySelector('[data-verdict="smash"]')!.textContent, "0");
    assert.deepEqual({ kicks, landings }, before);
    await act(async () => root.unmount());
    container.remove();
});

after(() => {
    dom.window.close();
    for (const key of ["window", "document", "requestAnimationFrame", "cancelAnimationFrame", "ResizeObserver", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, key);
});
