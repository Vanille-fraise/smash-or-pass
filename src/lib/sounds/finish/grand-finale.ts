import { beatSeconds, playDrumPattern, playTomRoll } from "../drums";
import { makeStage, playImpact, playRiser, playTone } from "../engine";
import { chordFreqs, SCALE_MINOR } from "../scale";
import type { FinishVariant } from "../types";
import { playVoiceChord } from "../voice";
import { playFinalHit } from "./hit";

// Variant 8 - Grand Finale. The orchestral one and the only minor key in the
// bank: a timpani roll under a low-brass swell and a four-singer choir, resolving
// into an orchestral hit with a long sub drop.
const BPM = 140;
const ROOT_MIDI = 52; // E3
const CHOIR_ROOT_MIDI = ROOT_MIDI + 12;
const TRIAD = [0, 2, 4];
// Root and fifth only, so the brass swell stays a foundation rather than a chord.
const BRASS_CHORD = [0, 4];
const TIMPANI_BEATS = [0, 0.5];

const RISER = 0.2;
const GROOVE_BEATS = 2;
const ROLL_HITS = 9;
// Half a beat in, so the roll overlaps the timpani pattern instead of replacing it.
const ROLL_START_BEATS = 0.5;

const BRASS_ATTACK = 0.3;
const BRASS_DECAY = 0.2;
// The fifth sits under the root; equal levels would make the swell beat.
const BRASS_PEAKS = [0.12, 0.1];

const CHOIR_ATTACK = 0.25;
const CHOIR_DECAY = 0.25;

const TIMPANI = { freq: 110, freqEnd: 62, decay: 0.35, peak: 0.4 };
const ROLL_TIMPANI = { freq: 105, freqEnd: 58, decay: 0.3 };

const ACCENT_IMPACT = {
  bodyFreq: 140,
  bodyEnd: 45,
  bodyDecay: 0.35,
  bodyPeak: 0.5,
  clickFreq: 2200,
  clickPeak: 0.18,
  clickDecay: 0.05,
} as const;

export const grandFinale: FinishVariant = {
  id: "grand-finale",
  name: "Grand Finale",
  description:
    "The only minor key in the bank: a timpani roll under a low-brass swell and a four-singer choir, into an orchestral hit.",

  play(ctx) {
    const spb = beatSeconds(BPM);
    const stage = makeStage(ctx, {
      reverb: { wet: 0.55, duration: 1.1, decay: 2.0 },
    }).input;

    playRiser(ctx, stage, {
      duration: RISER,
      noiseStart: 250,
      noiseEnd: 4000,
      noisePeak: 0.2,
      glideFreq: 110,
      glideEnd: 440,
      glidePeak: 0.12,
      q: 0.9,
    });

    const groove = playDrumPattern(ctx, stage, {
      bpm: BPM,
      beats: GROOVE_BEATS,
      when: RISER,
      tom: TIMPANI_BEATS,
      kit: { tom: TIMPANI },
      accent: 1.2,
    });

    const hitAt = RISER + groove;
    const rollStart = RISER + ROLL_START_BEATS * spb;
    // The roll spans everything left in the groove, so its last hit resolves into
    // the downbeat rather than competing with it.
    playTomRoll(ctx, stage, {
      hits: ROLL_HITS,
      start: rollStart,
      span: hitAt - rollStart,
      voice: ROLL_TIMPANI,
    });

    // Marks the roll's entry: the "here it comes" accent an orchestra would play.
    playImpact(ctx, stage, { ...ACCENT_IMPACT, when: rollStart });

    const brassHold = groove - BRASS_ATTACK - BRASS_DECAY;
    chordFreqs(0, BRASS_CHORD, SCALE_MINOR, ROOT_MIDI).forEach((freq, i) => {
      playTone(ctx, stage, {
        freq,
        type: "sawtooth",
        cutoff: 600,
        attack: BRASS_ATTACK,
        hold: brassHold,
        decay: BRASS_DECAY,
        peak: BRASS_PEAKS[i],
        when: RISER,
      });
    });

    const choir = chordFreqs(0, TRIAD, SCALE_MINOR, CHOIR_ROOT_MIDI);
    playVoiceChord(ctx, stage, choir, {
      vowel: "aah",
      singers: 4,
      attack: CHOIR_ATTACK,
      hold: groove - CHOIR_ATTACK - CHOIR_DECAY,
      decay: CHOIR_DECAY,
      peak: 0.13,
      when: RISER,
    });

    playFinalHit(ctx, stage, {
      when: hitAt,
      chord: {
        freqs: chordFreqs(0, TRIAD, SCALE_MINOR, ROOT_MIDI),
        cutoff: 2200,
        attack: 0.03,
        decay: 0.62,
        peak: 0.14,
      },
      sub: { freq: 80, end: 30, decay: 0.65, peak: 0.55 },
      voice: {
        freqs: choir,
        vowel: "aah",
        singers: 4,
        attack: 0.1,
        hold: 0.18,
        decay: 0.4,
        peak: 0.15,
      },
      crash: { decay: 0.7, peak: 0.3 },
      impact: {
        bodyFreq: 130,
        bodyEnd: 38,
        bodyDecay: 0.45,
        bodyPeak: 0.8,
        clickFreq: 2200,
        clickPeak: 0.22,
        clickDecay: 0.06,
      },
    });
  },
};
