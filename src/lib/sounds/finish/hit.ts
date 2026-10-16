// The shared downbeat that ends every finish variant: an impact, a crash, a sub
// drop, a sustained chord and a vocal bloom. Variants differ in which layers they
// enable and how they voice them, not in rewriting the same five calls.

import { playCrash } from "../drums";
import { playImpact, playTone, type ImpactOptions, type OscType } from "../engine";
import { playVoiceChord, type VoiceOptions } from "../voice";

// The sustaining layers (chord, crash, voice) all decay over this, which sets the
// hit's total length once the source tail and the chord stagger are added. Kept
// short on purpose: these sit next to the nine audition sets' finishes, which run
// 0.9-2.4 s, and a three-second stinger drags beside those.
const SUSTAIN_DECAY = 0.68;

// Notes of the chord are offset by this much so the downbeat blooms rather than
// machine-guns.
const CHORD_STAGGER = 0.02;

const SUB_ATTACK = 0.01;

export interface HitChordOptions {
  freqs: number[];
  type?: OscType;
  cutoff?: number;
  attack?: number;
  decay?: number;
  peak?: number;
}

export interface HitSubOptions {
  freq?: number;
  end?: number;
  decay?: number;
  peak?: number;
}

// Inherits the whole voice vocabulary (vowel morphs, singer count, detune spread)
// so a variant can ask for a crowd smear or a solo aah without a second helper.
// Everything but `freqs` is optional because DEFAULTS.voice already describes the
// standard aah bloom.
export interface HitVoiceOptions
  extends Partial<Omit<VoiceOptions, "freq" | "pan" | "when">> {
  freqs: number[];
}

export interface HitCrashOptions {
  decay?: number;
  peak?: number;
}

export interface FinalHitOptions {
  when: number;
  // Omit for no sustained chord; pass false on any layer to drop it entirely.
  chord?: HitChordOptions;
  sub?: false | HitSubOptions;
  voice?: HitVoiceOptions;
  crash?: false | HitCrashOptions;
  impact?: false | ImpactOptions;
}

const DEFAULTS = {
  chord: {
    type: "sawtooth",
    cutoff: 2600,
    attack: 0.02,
    decay: SUSTAIN_DECAY,
    peak: 0.13,
  },
  sub: { freq: 85, end: 36, decay: 0.5, peak: 0.4 },
  voice: { vowel: "aah", attack: 0.06, hold: 0.2, decay: 0.42, peak: 0.14 },
  crash: { decay: SUSTAIN_DECAY, peak: 0.3 },
  impact: {
    bodyFreq: 150,
    bodyEnd: 42,
    bodyDecay: 0.34,
    bodyPeak: 0.7,
    clickFreq: 2000,
    clickPeak: 0.2,
    clickDecay: 0.05,
  },
} as const;

// Fires the downbeat and returns the length of its longest layer in seconds.
export function playFinalHit(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: FinalHitOptions
): number {
  const { when, chord, sub = DEFAULTS.sub, voice, crash = DEFAULTS.crash, impact = DEFAULTS.impact } = opts;
  let tail = 0;

  if (impact !== false) {
    const spec = { ...DEFAULTS.impact, ...impact };
    playImpact(ctx, dest, { ...spec, when });
    tail = Math.max(tail, spec.bodyDecay);
  }

  if (crash !== false) {
    const spec = { ...DEFAULTS.crash, ...crash };
    playCrash(ctx, dest, { when, decay: spec.decay, peak: spec.peak });
    tail = Math.max(tail, spec.decay);
  }

  if (sub !== false) {
    const spec = { ...DEFAULTS.sub, ...sub };
    playTone(ctx, dest, {
      freq: spec.freq,
      freqEnd: spec.end,
      // The drop has to span the whole decay, not just it.
      glideTime: spec.decay,
      type: "sine",
      attack: SUB_ATTACK,
      decay: spec.decay,
      peak: spec.peak,
      when,
    });
    tail = Math.max(tail, SUB_ATTACK + spec.decay);
  }

  if (chord) {
    const spec = { ...DEFAULTS.chord, ...chord };
    const { freqs, ...tone } = spec;
    freqs.forEach((freq, i) =>
      playTone(ctx, dest, { ...tone, freq, when: when + i * CHORD_STAGGER })
    );
    tail = Math.max(
      tail,
      spec.attack + spec.decay + (freqs.length - 1) * CHORD_STAGGER
    );
  }

  if (voice) {
    const spec = { ...DEFAULTS.voice, ...voice };
    const { freqs, ...voiceOpts } = spec;
    playVoiceChord(ctx, dest, freqs, { ...voiceOpts, when });
    tail = Math.max(tail, spec.attack + spec.hold + spec.decay);
  }

  return tail;
}
