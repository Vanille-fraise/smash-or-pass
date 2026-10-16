import { playDrumPattern } from "../drums";
import { makeStage, playRiser, playTone } from "../engine";
import { chordFreqs, degreeToFreq, SCALE_MAJOR } from "../scale";
import type { FinishVariant } from "../types";
import { playVoiceChord } from "../voice";
import { playFinalHit } from "./hit";

// Variant 2 - Cathedral. The slowest and sparsest cue in the bank: two timpani
// strokes, one struck bell, and a choir blooming ooh into aah in a very large
// hall. Deliberately not a dense choir wall - the space is the point.
const BPM = 60;
const ROOT_MIDI = 60; // C4
const CHOIR_ROOT_MIDI = ROOT_MIDI + 12;
const BELL_ROOT_MIDI = ROOT_MIDI + 24;
const TRIAD = [0, 2, 4];
// Beat 0 and the "and" of beat 0, then the downbeat is the final hit.
const TIMPANI_BEATS = [0, 0.75];
const GROOVE_BEATS = 1.5;
// Low and slow enough to read as timpani rather than as a rack tom.
const TIMPANI = { freq: 90, freqEnd: 55, decay: 0.55, peak: 0.34 };

const RISER = 0.45;
const VOICE_ATTACK = 0.6;
const VOICE_DECAY = 0.8;
const MORPH_TIME = 1.4;

// Inharmonic upper partials are what make this read as cast bronze rather than as
// a pitched note.
const BELL_PARTIALS = [
  { ratio: 2, level: 0.4 },
  { ratio: 3, level: 0.2 },
  { ratio: 4.2, level: 0.12 },
];

export const cathedral: FinishVariant = {
  id: "cathedral",
  name: "Cathedral",
  description:
    "Two timpani strokes and a struck bell under a choir blooming ooh into aah, in a very large hall.",

  play(ctx) {
    const stage = makeStage(ctx, {
      reverb: { wet: 0.6, duration: 1.2, decay: 1.8 },
    }).input;

    // A slow air swell with no pitch glide at all; nothing here should feel hurried.
    playRiser(ctx, stage, {
      duration: RISER,
      noiseStart: 300,
      noiseEnd: 1500,
      noisePeak: 0.14,
      glidePeak: 0,
      q: 0.8,
    });

    const groove = playDrumPattern(ctx, stage, {
      bpm: BPM,
      beats: GROOVE_BEATS,
      when: RISER,
      tom: TIMPANI_BEATS,
      kit: { tom: TIMPANI },
    });

    playTone(ctx, stage, {
      freq: degreeToFreq(0, SCALE_MAJOR, BELL_ROOT_MIDI),
      type: "sine",
      attack: 0.004,
      decay: 1.4,
      peak: 0.16,
      when: RISER,
      harmonics: BELL_PARTIALS,
    });

    const choir = chordFreqs(0, TRIAD, SCALE_MAJOR, CHOIR_ROOT_MIDI);
    playVoiceChord(ctx, stage, choir, {
      vowel: "ooh",
      vowelTo: "aah",
      morphTime: MORPH_TIME,
      attack: VOICE_ATTACK,
      hold: groove - VOICE_ATTACK - VOICE_DECAY,
      decay: VOICE_DECAY,
      peak: 0.12,
      singers: 4,
      when: RISER,
    });

    playFinalHit(ctx, stage, {
      when: RISER + groove,
      chord: {
        freqs: chordFreqs(0, TRIAD, SCALE_MAJOR, CHOIR_ROOT_MIDI),
        type: "sine",
        attack: 0.05,
        decay: 0.9,
        peak: 0.15,
      },
      sub: { freq: 70, end: 40, decay: 0.75, peak: 0.32 },
      voice: { freqs: choir, attack: 0.2, hold: 0.2, decay: 0.6, peak: 0.13 },
      crash: { decay: 0.85, peak: 0.2 },
      impact: {
        bodyFreq: 90,
        bodyEnd: 45,
        bodyDecay: 0.7,
        bodyPeak: 0.45,
        clickFreq: 900,
        clickPeak: 0.08,
        clickDecay: 0.06,
      },
    });
  },
};
