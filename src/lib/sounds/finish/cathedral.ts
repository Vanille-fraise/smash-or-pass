import { playDrumPattern } from "../drums";
import { makeStage, playRiser, playTone } from "../engine";
import { chordFreqs, degreeToFreq, SCALE_MAJOR } from "../scale";
import type { FinishVariant } from "../types";
import { playVoiceChord } from "../voice";
import { playFinalHit } from "./hit";

// Variant 2 - Cathedral. Three timpani strokes, one struck bell and a choir
// blooming ooh into aah in a very large hall. The pace is up with the rest of the
// bank, so the space has to carry the grandeur rather than the tempo.
const BPM = 120;
const ROOT_MIDI = 60; // C4
const CHOIR_ROOT_MIDI = ROOT_MIDI + 12;
const BELL_ROOT_MIDI = ROOT_MIDI + 24;
const TRIAD = [0, 2, 4];
const TIMPANI_BEATS = [0, 0.5, 1];
const GROOVE_BEATS = 2;
// Low and slow-sounding enough to read as timpani rather than as a rack tom.
const TIMPANI = { freq: 90, freqEnd: 55, decay: 0.4, peak: 0.34 };

const RISER = 0.15;
const VOICE_ATTACK = 0.25;
const VOICE_DECAY = 0.35;
const MORPH_TIME = 0.8;
const BELL_DECAY = 0.7;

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
    "Three timpani strokes and a struck bell under a choir blooming ooh into aah, in a very large hall.",

  play(ctx) {
    const stage = makeStage(ctx, {
      reverb: { wet: 0.55, duration: 1.0, decay: 1.8 },
    }).input;

    // A short air swell with no pitch glide at all.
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
      accent: 1.15,
    });

    playTone(ctx, stage, {
      freq: degreeToFreq(0, SCALE_MAJOR, BELL_ROOT_MIDI),
      type: "sine",
      attack: 0.004,
      decay: BELL_DECAY,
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
        freqs: choir,
        type: "sine",
        attack: 0.04,
        decay: 0.6,
        peak: 0.15,
      },
      sub: { freq: 70, end: 40, decay: 0.5, peak: 0.32 },
      voice: { freqs: choir, attack: 0.15, hold: 0.15, decay: 0.4, peak: 0.13 },
      crash: { decay: 0.6, peak: 0.2 },
      impact: {
        bodyFreq: 90,
        bodyEnd: 45,
        bodyDecay: 0.45,
        bodyPeak: 0.45,
        clickFreq: 900,
        clickPeak: 0.08,
        clickDecay: 0.06,
      },
    });
  },
};
