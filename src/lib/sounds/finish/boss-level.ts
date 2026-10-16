import { beatSeconds, grid, playDrumPattern } from "../drums";
import { makeStage, playArp, playRiser } from "../engine";
import { chordFreqs, degreeToFreq, SCALE_MAJOR } from "../scale";
import type { FinishVariant } from "../types";
import { playVoiceChord } from "../voice";
import { playFinalHit } from "./hit";

// Variant 6 - Boss Level. The arcade cue: fastest tempo, square-wave jingle, a
// detuned "crowd" and an almost dry stage, so it stays tight and bitty rather
// than washing out into a hall.
const BPM = 170;
const ROOT_MIDI = 60; // C4
const CROWD_ROOT_MIDI = ROOT_MIDI + 12;
const TRIAD = [0, 2, 4];
// Root and fifth only, voiced as a power chord: a square wave triad at this tempo
// is all intermodulation.
const POWER_CHORD = [0, 4];
// Rising major-scale run; degree 12 wraps to the root an octave up. Six notes fit
// inside the three-beat groove, so the jingle lands before the downbeat.
const JINGLE_DEGREES = [0, 2, 4, 7, 9, 12];

const RISER = 0.15;
const GROOVE_BEATS = 3;
const JINGLE_SUBDIVISION = 2;

const CROWD_ATTACK = 0.15;
const CROWD_DECAY = 0.3;
// Wide detune and heavy vibrato: the smear is what turns three singers into a
// crowd rather than a chord.
const CROWD_SPREAD_CENTS = 40;
const CROWD_VIBRATO_CENTS = 70;

export const bossLevel: FinishVariant = {
  id: "boss-level",
  name: "Boss Level",
  description:
    "Fastest cue in the bank: a square-wave jingle and a detuned fake crowd over a driving kit, kept almost dry.",

  play(ctx) {
    const spb = beatSeconds(BPM);
    // Arcade means dry; a big hall here would blur the 16th notes into noise.
    const stage = makeStage(ctx, {
      reverb: { wet: 0.12, duration: 0.5 },
    }).input;

    playRiser(ctx, stage, {
      duration: RISER,
      noiseStart: 900,
      noiseEnd: 8000,
      noisePeak: 0.2,
      glideFreq: 300,
      glideEnd: 1600,
      glidePeak: 0.1,
    });

    const groove = playDrumPattern(ctx, stage, {
      bpm: BPM,
      beats: GROOVE_BEATS,
      when: RISER,
      kick: [0, 1, 2],
      snare: [0.5, 1.5, 2.5],
      hat: grid(GROOVE_BEATS, 4),
      accent: 1.2,
      kit: {
        kick: { decay: 0.12, peak: 0.7 },
        snare: { decay: 0.07, peak: 0.36, brightness: 3400 },
        hat: { decay: 0.03, peak: 0.11 },
      },
    });

    playArp(
      ctx,
      stage,
      JINGLE_DEGREES.map((d) => degreeToFreq(d, SCALE_MAJOR, ROOT_MIDI)),
      { type: "square", attack: 0.002, decay: 0.1, peak: 0.14 },
      spb / JINGLE_SUBDIVISION,
      RISER
    );

    const crowd = chordFreqs(0, TRIAD, SCALE_MAJOR, CROWD_ROOT_MIDI);
    playVoiceChord(ctx, stage, crowd, {
      vowel: "aah",
      singers: 4,
      detuneSpreadCents: CROWD_SPREAD_CENTS,
      vibratoDepthCents: CROWD_VIBRATO_CENTS,
      attack: CROWD_ATTACK,
      hold: groove - CROWD_ATTACK - CROWD_DECAY,
      decay: CROWD_DECAY,
      peak: 0.1,
      when: RISER,
    });

    playFinalHit(ctx, stage, {
      when: RISER + groove,
      chord: {
        freqs: chordFreqs(0, POWER_CHORD, SCALE_MAJOR, CROWD_ROOT_MIDI),
        type: "square",
        cutoff: 3000,
        attack: 0.004,
        decay: 0.45,
        peak: 0.13,
      },
      sub: { freq: 100, end: 45, decay: 0.4, peak: 0.4 },
      voice: {
        freqs: crowd,
        vowel: "aah",
        singers: 4,
        detuneSpreadCents: CROWD_SPREAD_CENTS,
        attack: 0.04,
        hold: 0.2,
        decay: 0.35,
        peak: 0.12,
      },
      crash: { decay: 0.55, peak: 0.24 },
      impact: {
        bodyFreq: 260,
        bodyEnd: 90,
        bodyDecay: 0.12,
        bodyPeak: 0.5,
        bodyType: "square",
        clickFreq: 3800,
        clickPeak: 0.2,
        clickDecay: 0.035,
      },
    });
  },
};
