import assert from "node:assert/strict";
import { test } from "node:test";
import { ensureAudioContext, unlockAudioContext } from "../src/lib/audioContext";

// Run with: npx tsx --test tests/audioContext.test.ts
//
// Node ships no Web Audio, so this mocks `window` and the AudioContext constructor
// to capture the one behavior that is invisible until you listen for it: whether a
// context is ever built outside a user gesture. Safari suspends such a context,
// its currentTime never advances, and every envelope scheduled against it lands in
// the past - silence with no error and no log. Firefox and Chromium build contexts
// "running" regardless, so the bug only ever showed up in Safari.
//
// `src/lib/audioContext.ts` holds module-level singletons and node:test runs a
// file's tests sequentially, so the tests below are deliberately ordered: they walk
// one session from cold mount to first gesture to a context that refuses to start.

const RUNNING_CURRENT_TIME = 1.5;

// LoadingCards renders 8 <Card> elements and Deck renders 3, each mounting
// useSoundEffects, so a real page load calls unlockAudioContext() ~11 times.
const CONCURRENT_CARD_MOUNTS = 11;

// Load-bearing: capture phase runs before Card.tsx's own pointerdown handler, and
// `once` is what makes the listeners safe to leave registered with no cleanup.
const UNLOCK_LISTENER_OPTIONS = { capture: true, once: true, passive: true };

type GestureListener = () => void;

const liveListeners = new Map<string, Set<GestureListener>>();
const registrations: { event: string; options: AddEventListenerOptions }[] = [];
const removals: string[] = [];
let constructions = 0;

class MockAudioContext {
  // The module under test builds at most one context per session, so the last one
  // built is the only one.
  static last: MockAudioContext | null = null;

  state: AudioContext["state"] = "suspended";
  currentTime = 0;
  // Flipped off to model a browser that refuses to start the context.
  resumeStarts = true;

  constructor() {
    constructions += 1;
    MockAudioContext.last = this;
  }

  resume(): Promise<void> {
    if (this.resumeStarts) {
      this.state = "running";
      this.currentTime = RUNNING_CURRENT_TIME;
    }
    return Promise.resolve();
  }
}

const fakeWindow = {
  AudioContext: MockAudioContext,
  addEventListener(event: string, listener: GestureListener, options: AddEventListenerOptions) {
    registrations.push({ event, options });
    let listeners = liveListeners.get(event);
    if (!listeners) liveListeners.set(event, (listeners = new Set()));
    listeners.add(listener);
  },
  removeEventListener(event: string, listener: GestureListener) {
    removals.push(event);
    liveListeners.get(event)?.delete(listener);
  },
};

function dispatch(event: string) {
  [...(liveListeners.get(event) ?? [])].forEach((listener) => listener());
}

globalThis.window = fakeWindow as unknown as Window & typeof globalThis;

test("no context exists before the user has gestured", async () => {
  assert.equal(constructions, 0);
  assert.equal(await ensureAudioContext(), null);
});

test("every concurrent Card mount shares one set of unlock listeners", () => {
  for (let i = 0; i < CONCURRENT_CARD_MOUNTS; i++) unlockAudioContext();

  assert.deepEqual(
    registrations.map((r) => r.event).sort(),
    ["keydown", "pointerdown"]
  );
  for (const { options } of registrations) {
    assert.deepEqual(options, UNLOCK_LISTENER_OPTIONS);
  }
  // The regression guard: registering listeners must not build a context. That is
  // exactly what the old mount-time getAudioContext() did, 8-11 times per page load.
  assert.equal(constructions, 0);
});

test("the first gesture builds the context and detaches both listeners", async () => {
  const unlocked = unlockAudioContext();
  dispatch("pointerdown");

  assert.equal(constructions, 1);
  assert.deepEqual(removals.sort(), ["keydown", "pointerdown"]);
  assert.equal(liveListeners.get("pointerdown")?.size ?? 0, 0);
  assert.equal(liveListeners.get("keydown")?.size ?? 0, 0);

  const context = await unlocked;
  assert.equal(context.state, "running");
});

test("a second gesture builds no further context", () => {
  dispatch("keydown");
  assert.equal(constructions, 1);
});

test("players get a running clock to schedule against", async () => {
  const context = await ensureAudioContext();
  assert.ok(context);
  assert.equal(context.state, "running");
  assert.equal(context.currentTime, RUNNING_CURRENT_TIME);
});

test("a context that refuses to start is never handed back", async () => {
  // Models Safari re-suspending a backgrounded tab and declining to resume it: the
  // currentTime stays frozen, so returning this context would schedule every
  // envelope into the past.
  const context = MockAudioContext.last;
  assert.ok(context);
  assert.equal(await ensureAudioContext(), context);

  context.state = "suspended";
  context.resumeStarts = false;

  assert.equal(await ensureAudioContext(), null);
});
