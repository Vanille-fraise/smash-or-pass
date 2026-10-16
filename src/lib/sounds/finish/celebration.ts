import { beatSeconds, grid, playDrumPattern } from "../drums";
import { makeStage, playArp, playRiser, playTone } from "../engine";
import { chordFreqs, degreeToFreq, SCALE_PENTATONIC } from "../scale";
import type { FinishVariant } from "../types";
import { playVoiceChord } from "../voice";
import { playFinalHit } from "./hit";

// Variant 7 - Celebration. The bright one: shakers and claps instead of a backbeat,
// a glockenspiel-style bell run over a vocal eeh-into-aah lift. Pentatonic, so no
// stacked note can clash.
const BPM = 120;
const ROOT_MIDI = 67; // G4
const BELL_ROOT_MIDI = ROOT_MIDI + 12;
const SPARKLE_ROOT_MIDI = ROOT_MIDI + 24;
const TRIAD = [0, 2, 4];
// Up the pentatonic, then a dip and a second climb: a run, not a scale exercise.
const BELL_DEGREES = [0, 2, 4, 3, 5, 7];

const RISER = 0.2;
const GROOVE_BEATS = 2;
// Sixteenths: the run finishes inside the groove and leaves room for the sparkle.
const BELL_SUBDIVISION = 4;

const LIFT_ATTACK = 0.12;
const LIFT_DECAY = 0.3;

// One octave partial is enough for struck metal; more reads as an organ.
const BELL_PARTIALS = [{ ratio: 2, level: 0.2 }];

const SPARKLE = { attack: 0.01, decay: 0.4, peak: 0.1 };

export const celebration: FinishVariant = {
  id: "celebration",
  name: "Celebration",
  description:
    "Shakers and claps under a bell run and a vocal lift from eeh into aah, bright and pentatonic.",

  play(ctx) {
    const spb = beatSeconds(BPM);
    const stage = makeStage(ctx, {
      reverb: { wet: 0.4, duration: 1.0, decay: 2.6 },
    }).input;

    playRiser(ctx, stage, {
      duration: RISER,
      noiseStart: 800,
      noiseEnd: 7000,
      noisePeak: 0.16,
      glideFreq: 400,
      glideEnd: 1200,
      glidePeak: 0.07,
    });

    const groove = playDrumPattern(ctx, stage, {
      bpm: BPM,
      beats: GROOVE_BEATS,
      when: RISER,
      kick: [0, 1],
      clap: [0.5, 1.5],
      shaker: grid(GROOVE_BEATS, 2),
      hat: grid(GROOVE_BEATS, 4),
      accent: 1.15,
      kit: {
        kick: { decay: 0.15, peak: 0.45 },
        shaker: { peak: 0.09 },
        hat: { decay: 0.035, peak: 0.09 },
        clap: { peak: 0.22 },
      },
    });

    playArp(
      ctx,
      stage,
      BELL_DEGREES.map((d) => degreeToFreq(d, SCALE_PENTATONIC, BELL_ROOT_MIDI)),
      {
        type: "triangle",
        attack: SPARKLE.attack / 2,
        decay: SPARKLE.decay,
        peak: 0.16,
        harmonics: BELL_PARTIALS,
      },
      spb / BELL_SUBDIVISION,
      RISER
    );

    // The run's resolution note, landing exactly on the downbeat an octave up.
    playTone(ctx, stage, {
      freq: degreeToFreq(0, SCALE_PENTATONIC, SPARKLE_ROOT_MIDI),
      type: "triangle",
      ...SPARKLE,
      harmonics: BELL_PARTIALS,
      when: RISER + (BELL_DEGREES.length * spb) / BELL_SUBDIVISION,
    });

    const choir = chordFreqs(0, TRIAD, SCALE_PENTATONIC, ROOT_MIDI);
    playVoiceChord(ctx, stage, choir, {
      vowel: "eeh",
      vowelTo: "aah",
      morphTime: groove - LIFT_ATTACK,
      attack: LIFT_ATTACK,
      hold: groove - LIFT_ATTACK - LIFT_DECAY,
      decay: LIFT_DECAY,
      peak: 0.11,
      when: RISER,
    });

    playFinalHit(ctx, stage, {
      when: RISER + groove,
      chord: {
        freqs: choir,
        type: "triangle",
        cutoff: 3000,
        attack: 0.01,
        decay: 0.62,
        peak: 0.16,
      },
      sub: { freq: 95, end: 48, decay: 0.45, peak: 0.32 },
      voice: {
        freqs: choir,
        vowel: "aah",
        attack: 0.06,
        hold: 0.2,
        decay: 0.42,
        peak: 0.14,
      },
      crash: { decay: 0.65, peak: 0.26 },
      impact: {
        bodyFreq: 200,
        bodyEnd: 64,
        bodyDecay: 0.2,
        bodyPeak: 0.5,
        clickFreq: 1900,
        clickPeak: 0.16,
      },
    });
  },
};
