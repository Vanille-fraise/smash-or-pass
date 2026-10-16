import assert from "node:assert/strict";
import { test } from "node:test";
import { FINISH_VARIANTS, SOUND_STYLES, type SoundEvent, type SoundStyle } from "../src/lib/sounds";

// Run with: npx tsx --test tests/sounds.test.ts
//
// The sound library is pure Web Audio scheduling, so the failure modes are all
// scheduling bugs that make no noise until you listen: a NaN time, a node left
// running forever, an exponential ramp aimed at zero (which throws), two
// automation events fighting on the same instant. Node ships no Web Audio, so
// instead of rendering audio this captures the graph a mock context is asked to
// build and asserts on that. Everything here is deterministic - no variant uses
// Math.random() for scheduling - so the graph is identical on every run.

const CURRENT_TIME = 12.5;
// Low on purpose: makeNoise/makeReverb allocate sampleRate * seconds per call and
// every assertion is in seconds, not samples.
const SAMPLE_RATE = 8000;

// Variants are specified as compact stingers in the same ballpark as the nine
// audition sets' finishes (0.9-2.4 s). The bounds are tight enough that losing a
// layer or a beat of the groove fails, and the upper one catches an arrangement
// drifting back into a full track.
const VARIANT_MIN_SECONDS = 1.55;
const VARIANT_MAX_SECONDS = 2.0;

const STYLE_EVENTS: SoundEvent[] = ["like", "pass", "stamp", "finish"];
// Two points on the evolution curve: the start, and the plateau the asymptote
// approaches. Every style is exercised at both.
const STYLE_INDICES = [0, 40];

// Part A locked: the audition list is these nine sets, in this display order.
const EXPECTED_STYLE_IDS = [
  "celestial",
  "arcade",
  "organic",
  "analog",
  "cinematic",
  "synthwave",
  "kalimba",
  "rhodes",
  "choir",
];

type ParamEventKind = "setValueAtTime" | "linearRamp" | "expRamp";

interface ParamEvent {
  kind: ParamEventKind;
  time: number;
  value: number;
}

// Which AudioParams each node type exposes. Anything not listed is a plain
// property (osc.type, filter.type, source.buffer) and is recorded on the node.
const NODE_PARAMS: Record<string, string[]> = {
  destination: [],
  gain: ["gain"],
  oscillator: ["frequency", "detune"],
  bufferSource: ["playbackRate", "detune"],
  biquad: ["frequency", "Q", "gain", "detune"],
  convolver: [],
  delay: ["delayTime"],
  compressor: ["threshold", "knee", "ratio", "attack", "release"],
  stereoPanner: ["pan"],
  channelMerger: [],
};

const SOURCE_KINDS = new Set(["oscillator", "bufferSource"]);

class MockParam {
  readonly events: ParamEvent[] = [];
  private stored = 0;

  constructor(
    readonly label: string,
    private readonly rec: Recorder
  ) {
    rec.params.push(this);
  }

  get value(): number {
    return this.stored;
  }

  set value(next: number) {
    this.stored = next;
    this.rec.note(next);
  }

  setValueAtTime(value: number, time: number): this {
    return this.record("setValueAtTime", value, time);
  }

  linearRampToValueAtTime(value: number, time: number): this {
    return this.record("linearRamp", value, time);
  }

  exponentialRampToValueAtTime(value: number, time: number): this {
    return this.record("expRamp", value, time);
  }

  cancelScheduledValues(time: number): this {
    this.rec.note(time);
    return this;
  }

  private record(kind: ParamEventKind, value: number, time: number): this {
    this.rec.note(value, time);
    this.events.push({ kind, value, time });
    return this;
  }
}

class MockNode {
  readonly connections: (MockNode | MockParam)[] = [];
  // Plain assigned properties: `type` on oscillators and filters, `buffer` on
  // sources and convolvers.
  type?: string;
  buffer?: MockBuffer;
  startedAt?: number;
  stoppedAt?: number;

  constructor(
    readonly id: number,
    readonly kind: string,
    private readonly rec: Recorder
  ) {
    rec.nodes.push(this);
    // Real nodes expose their AudioParams as properties (gainNode.gain), so the
    // mock has to as well. The recorder keeps the flat list for assertions.
    const params = this as unknown as Record<string, MockParam>;
    for (const name of NODE_PARAMS[kind] ?? []) {
      params[name] = new MockParam(`${kind}#${id}.${name}`, rec);
    }
  }

  get label(): string {
    return `${this.kind}#${this.id}`;
  }

  connect(target: MockNode | MockParam): MockNode | MockParam {
    this.connections.push(target);
    return target;
  }

  disconnect(): void {
    this.connections.length = 0;
  }

  start(when = 0): void {
    this.rec.note(when);
    this.startedAt = when;
  }

  stop(when = 0): void {
    this.rec.note(when);
    this.stoppedAt = when;
  }
}

interface MockBuffer {
  numberOfChannels: number;
  length: number;
  sampleRate: number;
  duration: number;
  getChannelData(channel: number): Float32Array;
}

class Recorder {
  readonly nodes: MockNode[] = [];
  readonly params: MockParam[] = [];
  readonly buffers: MockBuffer[] = [];
  // Every number handed to the audio graph, for one blanket finite check.
  readonly numbers: number[] = [];
  private nextId = 0;

  note(...values: number[]): void {
    this.numbers.push(...values);
  }

  create(kind: string): MockNode {
    return new MockNode(this.nextId++, kind, this);
  }

  createBuffer(channels: number, length: number, sampleRate: number): MockBuffer {
    this.note(channels, length, sampleRate);
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    const buffer: MockBuffer = {
      numberOfChannels: channels,
      length,
      sampleRate,
      duration: length / sampleRate,
      getChannelData: (channel) => data[channel],
    };
    this.buffers.push(buffer);
    return buffer;
  }

  count(kind: string, type?: string): number {
    return this.nodes.filter(
      (node) => node.kind === kind && (type === undefined || node.type === type)
    ).length;
  }

  get sources(): MockNode[] {
    return this.nodes.filter((node) => SOURCE_KINDS.has(node.kind));
  }
}

class MockContext {
  readonly destination: MockNode;
  readonly sampleRate = SAMPLE_RATE;

  constructor(
    readonly currentTime: number,
    private readonly rec: Recorder
  ) {
    this.destination = rec.create("destination");
  }

  createGain(): MockNode {
    return this.rec.create("gain");
  }

  createOscillator(): MockNode {
    return this.rec.create("oscillator");
  }

  createBufferSource(): MockNode {
    return this.rec.create("bufferSource");
  }

  createBiquadFilter(): MockNode {
    return this.rec.create("biquad");
  }

  createConvolver(): MockNode {
    return this.rec.create("convolver");
  }

  createDelay(maxDelayTime = 1): MockNode {
    this.rec.note(maxDelayTime);
    return this.rec.create("delay");
  }

  createDynamicsCompressor(): MockNode {
    return this.rec.create("compressor");
  }

  createStereoPanner(): MockNode {
    return this.rec.create("stereoPanner");
  }

  createChannelMerger(channels = 2): MockNode {
    this.rec.note(channels);
    return this.rec.create("channelMerger");
  }

  createBuffer(
    channels: number,
    length: number,
    sampleRate: number
  ): MockBuffer {
    return this.rec.createBuffer(channels, length, sampleRate);
  }
}

interface Capture {
  rec: Recorder;
  destination: MockNode;
  currentTime: number;
  // Seconds from currentTime to the last scheduled source stop.
  span: number;
}

function capture(play: (ctx: BaseAudioContext) => void): Capture {
  const rec = new Recorder();
  const ctx = new MockContext(CURRENT_TIME, rec);
  play(ctx as unknown as BaseAudioContext);

  const stops = rec.sources.map((node) => node.stoppedAt ?? CURRENT_TIME);
  return {
    rec,
    destination: ctx.destination,
    currentTime: ctx.currentTime,
    span: stops.length > 0 ? Math.max(...stops) - ctx.currentTime : 0,
  };
}

// Walks the graph backwards from `seeds` and returns every node that can reach
// one of them. Used to catch the failure the rest of these checks cannot: an
// arrangement scheduled perfectly into a node nothing ever connected.
function reachingNodes(rec: Recorder, seeds: MockNode[]): Set<MockNode> {
  const incoming = new Map<MockNode, MockNode[]>();
  for (const node of rec.nodes) {
    for (const target of node.connections) {
      if (target instanceof MockNode) {
        const parents = incoming.get(target);
        if (parents) parents.push(node);
        else incoming.set(target, [node]);
      }
    }
  }

  const seen = new Set<MockNode>();
  const queue = [...seeds];
  while (queue.length > 0) {
    const node = queue.pop() as MockNode;
    if (seen.has(node)) continue;
    seen.add(node);
    queue.push(...(incoming.get(node) ?? []));
  }
  return seen;
}

// Checks that apply to every graph the library builds, styles and variants alike.
function assertSaneGraph({ rec, destination, currentTime }: Capture, label: string): void {
  for (const value of rec.numbers) {
    assert.ok(
      Number.isFinite(value),
      `${label}: scheduled a non-finite value (${value})`
    );
  }

  assert.ok(rec.sources.length > 0, `${label}: scheduled no sources at all`);

  const audible = reachingNodes(rec, [destination]);
  // A vibrato LFO ends at an AudioParam instead of at the mix, so it is correctly
  // inaudible. Everything else has to reach the destination.
  const modulating = reachingNodes(
    rec,
    rec.nodes.filter((node) =>
      node.connections.some((target) => target instanceof MockParam)
    )
  );

  for (const node of rec.sources) {
    assert.notEqual(
      node.startedAt,
      undefined,
      `${label}: ${node.label} was never started`
    );
    assert.notEqual(
      node.stoppedAt,
      undefined,
      `${label}: ${node.label} was never stopped, so it would leak`
    );
    assert.ok(
      (node.startedAt as number) >= currentTime,
      `${label}: ${node.label} starts in the past (${node.startedAt} < ${currentTime})`
    );
    assert.ok(
      (node.stoppedAt as number) > (node.startedAt as number),
      `${label}: ${node.label} stops at or before it starts`
    );
    assert.ok(
      audible.has(node) || modulating.has(node),
      `${label}: ${node.label} is connected to nothing that reaches the destination`
    );
  }

  for (const param of rec.params) {
    const seen = new Set<string>();
    for (const event of param.events) {
      assert.ok(
        event.time >= currentTime,
        `${label}: ${param.label} has an event in the past at ${event.time}`
      );
      if (event.kind === "expRamp") {
        assert.ok(
          event.value > 0,
          `${label}: ${param.label} ramps exponentially to ${event.value}, which throws`
        );
      }
      // Two events on one param at one instant is always a bug: either a
      // zero-duration ramp or an envelope anchor colliding with its own attack.
      const instant = event.time.toFixed(9);
      assert.ok(
        !seen.has(instant),
        `${label}: ${param.label} has two automation events at t=${instant}`
      );
      seen.add(instant);
    }
  }

  for (const buffer of rec.buffers) {
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const data = buffer.getChannelData(channel);
      assert.ok(
        data.some((sample) => sample !== 0),
        `${label}: generated a silent buffer`
      );
    }
  }
}

function playStyleEvent(
  style: SoundStyle,
  event: SoundEvent,
  ctx: BaseAudioContext,
  index: number
): void {
  switch (event) {
    case "like":
      style.playLike(ctx, index);
      return;
    case "pass":
      style.playPass(ctx, index);
      return;
    case "stamp":
      style.playStamp(ctx, index);
      return;
    case "finish":
      style.playFinish(ctx);
      return;
  }
}

test("audition list is the nine kept sets, in display order", () => {
  assert.deepEqual(
    SOUND_STYLES.map((style) => style.id),
    EXPECTED_STYLE_IDS
  );
});

test("finish variant registry is well formed", () => {
  assert.equal(FINISH_VARIANTS.length, 8);
  const ids = FINISH_VARIANTS.map((variant) => variant.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate variant id");
  for (const variant of FINISH_VARIANTS) {
    assert.ok(variant.name.length > 0, `${variant.id}: empty name`);
    assert.ok(
      variant.description.length > 0,
      `${variant.id}: empty description`
    );
  }
});

for (const variant of FINISH_VARIANTS) {
  test(`finish variant ${variant.id} schedules a complete stinger`, () => {
    const graph = capture((ctx) => variant.play(ctx));
    assertSaneGraph(graph, variant.id);

    assert.ok(
      graph.span >= VARIANT_MIN_SECONDS,
      `${variant.id}: only ${graph.span.toFixed(2)} s long`
    );
    assert.ok(
      graph.span <= VARIANT_MAX_SECONDS,
      `${variant.id}: ${graph.span.toFixed(2)} s is too long for a stinger`
    );

    // Every variant is built on makeStage, so a missing reverb or limiter means
    // the master chain was bypassed rather than retuned.
    assert.ok(
      graph.rec.count("convolver") >= 1,
      `${variant.id}: no reverb`
    );
    assert.ok(
      graph.rec.count("compressor") >= 1,
      `${variant.id}: no limiter, so a dense arrangement will clip`
    );
    // Three parallel bandpasses per pitched vowel: the formant bank.
    assert.ok(
      graph.rec.count("biquad", "bandpass") >= 3,
      `${variant.id}: no formant vocal bank`
    );
  });
}

for (const style of SOUND_STYLES) {
  test(`sound set ${style.id} keeps a sane graph at every evolution index`, () => {
    for (const event of STYLE_EVENTS) {
      for (const index of STYLE_INDICES) {
        const label = `${style.id}/${event}@${index}`;
        const graph = capture((ctx) => playStyleEvent(style, event, ctx, index));
        assertSaneGraph(graph, label);
        // makeBus always wires a dry/wet split.
        assert.ok(graph.rec.count("convolver") >= 1, `${label}: no reverb bus`);
      }
    }
  });
}
