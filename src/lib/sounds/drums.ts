// A small drum kit plus a beat-grid sequencer for the finish variants. The kit
// pieces add no new synthesis: they are named presets over the engine primitives,
// which is what keeps their tuned values out of the arrangement code.

import { playImpact, playNoiseHit, playTone } from "./engine";

export interface DrumHitOptions {
  when?: number;
  // Absolute peak; overrides the kit piece's own default.
  peak?: number;
  // Multiplier on that default. The sequencer uses this for accents because it has
  // no opinion about absolute levels.
  level?: number;
  pan?: number;
}

function resolvePeak(
  level: number | undefined,
  peak: number | undefined,
  defaultPeak: number
): number {
  return (peak ?? defaultPeak) * (level ?? 1);
}

const KICK = {
  bodyFreq: 120,
  bodyEnd: 45,
  bodyDecay: 0.18,
  bodyPeak: 0.85,
  clickFreq: 1800,
  clickPeak: 0.14,
  clickDecay: 0.02,
} as const;

export interface KickOptions extends DrumHitOptions {
  decay?: number;
}

export function playKick(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: KickOptions = {}
): void {
  const { when = 0, level, peak, pan, decay = KICK.bodyDecay } = opts;
  const resolved = resolvePeak(level, peak, KICK.bodyPeak);
  playImpact(ctx, dest, {
    bodyFreq: KICK.bodyFreq,
    bodyEnd: KICK.bodyEnd,
    bodyDecay: decay,
    bodyPeak: resolved,
    clickFreq: KICK.clickFreq,
    clickPeak: KICK.clickPeak * (resolved / KICK.bodyPeak),
    clickDecay: KICK.clickDecay,
    when,
    pan,
  });
}

const SNARE = {
  freq: 2200,
  freqFallRatio: 0.55,
  q: 0.9,
  attack: 0.002,
  decay: 0.16,
  peak: 0.4,
  bodyFreq: 200,
  bodyEnd: 150,
  bodyDecay: 0.08,
  bodyLevelRatio: 0.35,
} as const;

export interface SnareOptions extends DrumHitOptions {
  decay?: number;
  // Filter centre; raise it for a brighter kit.
  brightness?: number;
}

export function playSnare(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: SnareOptions = {}
): void {
  const {
    when = 0,
    level,
    peak,
    pan,
    decay = SNARE.decay,
    brightness = SNARE.freq,
  } = opts;
  const resolved = resolvePeak(level, peak, SNARE.peak);
  playNoiseHit(ctx, dest, {
    filterType: "bandpass",
    freqStart: brightness,
    freqEnd: brightness * SNARE.freqFallRatio,
    attack: SNARE.attack,
    decay,
    peak: resolved,
    q: SNARE.q,
    when,
    pan,
  });
  // A little pitched body stops the snare reading as pure hiss.
  playTone(ctx, dest, {
    freq: SNARE.bodyFreq,
    freqEnd: SNARE.bodyEnd,
    type: "triangle",
    attack: SNARE.attack,
    decay: SNARE.bodyDecay,
    peak: resolved * SNARE.bodyLevelRatio,
    when,
    pan,
  });
}

const HAT = {
  freq: 8000,
  q: 0.9,
  attack: 0.001,
  closedDecay: 0.045,
  openDecay: 0.25,
  peak: 0.16,
} as const;

export interface HatOptions extends DrumHitOptions {
  open?: boolean;
  decay?: number;
  freq?: number;
}

export function playHat(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: HatOptions = {}
): void {
  const { when = 0, level, peak, pan, open = false, freq = HAT.freq } = opts;
  const decay = opts.decay ?? (open ? HAT.openDecay : HAT.closedDecay);
  playNoiseHit(ctx, dest, {
    filterType: "highpass",
    freqStart: freq,
    attack: HAT.attack,
    decay,
    peak: resolvePeak(level, peak, HAT.peak),
    q: HAT.q,
    when,
    pan,
  });
}

const CRASH = {
  freq: 6500,
  q: 0.7,
  bodyFreq: 3800,
  bodyFallRatio: 0.6,
  bodyDecayRatio: 0.7,
  bodyQ: 0.5,
  bodyLevelRatio: 0.55,
  attack: 0.012,
  decay: 1.2,
  peak: 0.3,
} as const;

export interface CrashOptions extends DrumHitOptions {
  decay?: number;
  freq?: number;
}

export function playCrash(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: CrashOptions = {}
): void {
  const {
    when = 0,
    level,
    peak,
    pan,
    decay = CRASH.decay,
    freq = CRASH.freq,
  } = opts;
  const resolved = resolvePeak(level, peak, CRASH.peak);
  playNoiseHit(ctx, dest, {
    filterType: "highpass",
    freqStart: freq,
    attack: CRASH.attack,
    decay,
    peak: resolved,
    q: CRASH.q,
    when,
    pan,
  });
  // Lower wash, without which a crash is indistinguishable from a long hiss.
  playNoiseHit(ctx, dest, {
    filterType: "bandpass",
    freqStart: CRASH.bodyFreq,
    freqEnd: CRASH.bodyFreq * CRASH.bodyFallRatio,
    attack: CRASH.attack,
    decay: decay * CRASH.bodyDecayRatio,
    peak: resolved * CRASH.bodyLevelRatio,
    q: CRASH.bodyQ,
    when,
    pan,
  });
}

const TOM = {
  bodyFreq: 200,
  bodyEnd: 90,
  bodyDecay: 0.3,
  bodyPeak: 0.5,
  bodyType: "sine",
  clickFreq: 1400,
  clickPeak: 0.1,
  clickDecay: 0.03,
} as const;

export interface TomOptions extends DrumHitOptions {
  freq?: number;
  freqEnd?: number;
  decay?: number;
}

export function playTom(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: TomOptions = {}
): void {
  const {
    when = 0,
    level,
    peak,
    pan,
    freq = TOM.bodyFreq,
    freqEnd = TOM.bodyEnd,
    decay = TOM.bodyDecay,
  } = opts;
  const resolved = resolvePeak(level, peak, TOM.bodyPeak);
  playImpact(ctx, dest, {
    bodyFreq: freq,
    bodyEnd: freqEnd,
    bodyDecay: decay,
    bodyPeak: resolved,
    bodyType: TOM.bodyType,
    clickFreq: TOM.clickFreq,
    clickPeak: TOM.clickPeak * (resolved / TOM.bodyPeak),
    clickDecay: TOM.clickDecay,
    when,
    pan,
  });
}

const SHAKER = {
  freq: 4200,
  freqFallRatio: 0.6,
  q: 1.1,
  attack: 0.008,
  decay: 0.07,
  peak: 0.1,
} as const;

export function playShaker(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: DrumHitOptions = {}
): void {
  const { when = 0, level, peak, pan } = opts;
  playNoiseHit(ctx, dest, {
    filterType: "bandpass",
    freqStart: SHAKER.freq,
    freqEnd: SHAKER.freq * SHAKER.freqFallRatio,
    attack: SHAKER.attack,
    decay: SHAKER.decay,
    peak: resolvePeak(level, peak, SHAKER.peak),
    q: SHAKER.q,
    when,
    pan,
  });
}

const CLAP = {
  freq: 1500,
  freqFallRatio: 0.7,
  q: 1.2,
  attack: 0.002,
  decay: 0.055,
  tailDecayRatio: 2.6,
  bursts: 3,
  burstSpread: 0.012,
  burstLevelRatio: 0.7,
  peak: 0.24,
} as const;

export function playClap(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: DrumHitOptions = {}
): void {
  const { when = 0, level, peak, pan } = opts;
  const resolved = resolvePeak(level, peak, CLAP.peak);
  // Several near-simultaneous bursts then a longer body: that smear is what
  // distinguishes a hand clap from a single noise hit.
  for (let i = 0; i < CLAP.bursts; i++) {
    const isTail = i === CLAP.bursts - 1;
    playNoiseHit(ctx, dest, {
      filterType: "bandpass",
      freqStart: CLAP.freq,
      freqEnd: CLAP.freq * CLAP.freqFallRatio,
      attack: CLAP.attack,
      decay: isTail ? CLAP.decay * CLAP.tailDecayRatio : CLAP.decay,
      peak: isTail ? resolved : resolved * CLAP.burstLevelRatio,
      q: CLAP.q,
      when: when + i * CLAP.burstSpread,
      pan,
    });
  }
}

// Per-lane retuning of the kit, e.g. a gated snare or a low timpani instead of a
// rack tom. `when` and `level` are owned by the sequencer and cannot be overridden.
export interface DrumKit {
  kick?: Omit<KickOptions, "when" | "level">;
  snare?: Omit<SnareOptions, "when" | "level">;
  hat?: Omit<HatOptions, "when" | "level">;
  openHat?: Omit<HatOptions, "when" | "level">;
  crash?: Omit<CrashOptions, "when" | "level">;
  tom?: Omit<TomOptions, "when" | "level">;
  shaker?: Omit<DrumHitOptions, "when" | "level">;
  clap?: Omit<DrumHitOptions, "when" | "level">;
}

export interface DrumPattern {
  bpm: number;
  // Grid length in beats; every position must be below this. The returned duration
  // is beats * (60 / bpm), i.e. the exact time of the next downbeat.
  beats: number;
  when?: number;
  // Positions in beats. Fractions are note values: 0.5 is an eighth, 0.25 a 16th.
  kick?: number[];
  snare?: number[];
  hat?: number[];
  openHat?: number[];
  crash?: number[];
  tom?: number[];
  shaker?: number[];
  clap?: number[];
  kit?: DrumKit;
  // 0..0.5, pushes off-beat eighths back by this fraction of a beat.
  swing?: number;
  // Peak multiplier for hits landing on integer beats.
  accent?: number;
}

const SECONDS_PER_MINUTE = 60;

// Seconds per beat, for arranging non-drum events against the same grid.
export function beatSeconds(bpm: number): number {
  return SECONDS_PER_MINUTE / bpm;
}

// Evenly spaced grid positions covering `beats` at `perBeat` notes per beat, e.g.
// grid(4, 2) is eight notes across four beats. Keeps 16th-note lanes readable.
export function grid(beats: number, perBeat: number): number[] {
  return Array.from({ length: Math.floor(beats * perBeat) }, (_, i) => i / perBeat);
}

export interface RollOptions {
  hits: number;
  start: number;
  // Seconds the roll spans. The last hit lands one gap before start + span, so the
  // roll resolves into whatever is scheduled at that downbeat.
  span: number;
  // Last gap as a fraction of the first; smaller means a harder acceleration.
  acceleration?: number;
}

const DEFAULT_ROLL_ACCELERATION = 0.4;

// Hit times for an evenly accelerating roll. Derived from `span` rather than from
// hand-picked gaps so the roll always lands on the downbeat at any tempo.
export function rollTimes(opts: RollOptions): number[] {
  const { hits, start, span, acceleration = DEFAULT_ROLL_ACCELERATION } = opts;
  // Arithmetic series sum: hits * (first + last) / 2 == span, with last == first * acceleration.
  const firstGap = (2 * span) / (hits * (1 + acceleration));
  const times: number[] = [];
  let at = start;
  for (let i = 0; i < hits; i++) {
    times.push(at);
    const progress = hits > 1 ? i / (hits - 1) : 0;
    at += firstGap * (1 - (1 - acceleration) * progress);
  }
  return times;
}

// First hit of a roll, as a fraction of the last one's level.
const ROLL_LEVEL_FROM = 0.45;

// Crescendo across a roll, so the following downbeat reads as a release rather
// than as one more hit.
export function rollLevels(hits: number): number[] {
  return Array.from({ length: hits }, (_, i) =>
    hits > 1 ? ROLL_LEVEL_FROM + (1 - ROLL_LEVEL_FROM) * (i / (hits - 1)) : 1
  );
}

export interface RollSpec extends RollOptions {
  // Tom retuning; omit for the rack tom default.
  voice?: Omit<TomOptions, "when" | "level">;
}

// An accelerating, crescendoing tom roll. Times and levels always come as a pair,
// so they are zipped here instead of at each call site. Returns the hit times.
export function playTomRoll(
  ctx: BaseAudioContext,
  dest: AudioNode,
  spec: RollSpec
): number[] {
  const { voice, ...roll } = spec;
  const times = rollTimes(roll);
  const levels = rollLevels(times.length);
  times.forEach((when, i) =>
    playTom(ctx, dest, { ...voice, when, level: levels[i] })
  );
  return times;
}

// Swing operates on eighth notes, so it only shifts positions that are odd
// multiples of a half beat. Deliberately deterministic: random humanize would make
// every variant unreproducible and defeat the graph-capture test.
const SWING_SUBDIVISION = 2;

function swungTime(pos: number, spb: number, swing: number): number {
  const eighths = pos * SWING_SUBDIVISION;
  const isOffEighth = Number.isInteger(eighths) && eighths % 2 === 1;
  return (pos + (isOffEighth ? swing : 0)) * spb;
}

// Schedules a whole groove and returns its length in seconds, so the caller can
// place the final hit exactly on the following downbeat. Non-drum events keep
// using absolute seconds; the two compose because this returns seconds.
export function playDrumPattern(
  ctx: BaseAudioContext,
  dest: AudioNode,
  pattern: DrumPattern
): number {
  const { bpm, beats, when = 0, swing = 0, accent = 1, kit } = pattern;
  const spb = beatSeconds(bpm);

  const lane = <T extends DrumHitOptions>(
    positions: number[] | undefined,
    play: (opts: T) => void,
    voice?: Omit<T, "when" | "level">
  ) => {
    positions?.forEach((pos) => {
      play({
        ...voice,
        when: when + swungTime(pos, spb, swing),
        level: Number.isInteger(pos) ? accent : 1,
      } as T);
    });
  };

  lane<KickOptions>(pattern.kick, (o) => playKick(ctx, dest, o), kit?.kick);
  lane<SnareOptions>(pattern.snare, (o) => playSnare(ctx, dest, o), kit?.snare);
  lane<HatOptions>(pattern.hat, (o) => playHat(ctx, dest, o), kit?.hat);
  lane<HatOptions>(
    pattern.openHat,
    (o) => playHat(ctx, dest, { ...o, open: true }),
    kit?.openHat
  );
  lane<CrashOptions>(pattern.crash, (o) => playCrash(ctx, dest, o), kit?.crash);
  lane<TomOptions>(pattern.tom, (o) => playTom(ctx, dest, o), kit?.tom);
  lane<DrumHitOptions>(pattern.shaker, (o) => playShaker(ctx, dest, o), kit?.shaker);
  lane<DrumHitOptions>(pattern.clap, (o) => playClap(ctx, dest, o), kit?.clap);

  return beats * spb;
}
