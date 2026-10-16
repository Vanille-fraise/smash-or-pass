import { beatSeconds, playDrumPattern, playTomRoll } from "../drums";
import { makeStage, playRiser, playTone } from "../engine";
import { chordFreqs, degreeToFreq, SCALE_MINOR } from "../scale";
import type { FinishVariant } from "../types";
import { playVoice } from "../voice";
import { playFinalHit } from "./hit";

// Variant 4 - War Drums. Percussion-forward: an accelerating tom roll under a
// low ohh chant, resolving into the biggest impact in the bank. Reuses the old
// taiko set's roll idea inside a full arrangement.
const BPM = 150;
const ROOT_MIDI = 57; // A3
const CHOIR_ROOT_MIDI = ROOT_MIDI + 12;
const CHANT_ROOT_MIDI = 52; // E3, below the formant-safe vocal register
const TRIAD = [0, 2, 4];
const CHANT_BEATS = [0, 1];

const RISER = 0.15;
const GROOVE_BEATS = 2;
const ROLL_HITS = 14;
// The roll starts behind the groove so the first kicks land clean.
const ROLL_START = 0.25;

// A saw has no energy between its harmonics, so a chant this low needs its own
// sine sub underneath or the vowel goes thin.
const SUB_OCTAVE = 2;

const ROLL_TOM = { freq: 150, freqEnd: 70, decay: 0.24 };

const CHANT_ENVELOPE = { attack: 0.04, hold: 0.08, decay: 0.25, peak: 0.16 };
const SUB_DECAY = 0.35;

export const warDrums: FinishVariant = {
  id: "war-drums",
  name: "War Drums",
  description:
    "An accelerating tom roll under a low ohh chant, resolving into the heaviest impact in the bank.",

  play(ctx) {
    const spb = beatSeconds(BPM);
    const stage = makeStage(ctx, {
      reverb: { wet: 0.35, duration: 1.0 },
    }).input;

    // Low and rumbly; nothing bright until the downbeat.
    playRiser(ctx, stage, {
      duration: RISER,
      noiseStart: 200,
      noiseEnd: 1400,
      noisePeak: 0.2,
      glideFreq: 90,
      glideEnd: 260,
      glidePeak: 0.14,
      q: 0.8,
    });

    const groove = playDrumPattern(ctx, stage, {
      bpm: BPM,
      beats: GROOVE_BEATS,
      when: RISER,
      kick: [0, 1],
      kit: { kick: { decay: 0.2 } },
      accent: 1.2,
    });

    const hitAt = RISER + groove;
    playTomRoll(ctx, stage, {
      hits: ROLL_HITS,
      start: ROLL_START,
      span: hitAt - ROLL_START,
      voice: ROLL_TOM,
    });

    const chantFreq = degreeToFreq(0, SCALE_MINOR, CHANT_ROOT_MIDI);
    CHANT_BEATS.forEach((beat) => {
      const when = RISER + beat * spb;
      playVoice(ctx, stage, {
        ...CHANT_ENVELOPE,
        freq: chantFreq,
        vowel: "ohh",
        singers: 4,
        when,
      });
      playTone(ctx, stage, {
        freq: chantFreq / SUB_OCTAVE,
        type: "sine",
        attack: 0.02,
        decay: SUB_DECAY,
        peak: 0.28,
        when,
      });
    });

    playFinalHit(ctx, stage, {
      when: hitAt,
      chord: {
        freqs: chordFreqs(0, TRIAD, SCALE_MINOR, ROOT_MIDI),
        cutoff: 1400,
        attack: 0.02,
        decay: 0.6,
        peak: 0.13,
      },
      sub: { freq: 70, end: 32, decay: 0.55, peak: 0.5 },
      voice: {
        freqs: chordFreqs(0, TRIAD, SCALE_MINOR, CHOIR_ROOT_MIDI),
        vowel: "ohh",
        attack: 0.05,
        hold: 0.18,
        decay: 0.4,
        peak: 0.15,
      },
      crash: { decay: 0.6, peak: 0.26 },
      impact: {
        bodyFreq: 130,
        bodyEnd: 38,
        bodyDecay: 0.45,
        bodyPeak: 0.9,
        clickFreq: 1800,
        clickPeak: 0.24,
        clickDecay: 0.06,
      },
    });
  },
};
