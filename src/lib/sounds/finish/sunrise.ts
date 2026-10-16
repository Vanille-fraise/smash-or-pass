import { beatSeconds, grid, playDrumPattern } from "../drums";
import { makeStage, playArp, playRiser, playTone } from "../engine";
import { chordFreqs, SCALE_MAJOR } from "../scale";
import type { FinishVariant } from "../types";
import { playVoiceChord } from "../voice";
import { playFinalHit } from "./hit";

// Variant 5 - Sunrise. The quiet one: a swung brushed kit under a warm analog
// major-7th pad and a rhodes arp, with a tape delay instead of a big hall. Warmth
// comes from detune and swing rather than from level.
const BPM = 120;
const ROOT_MIDI = 55; // G3
const VOICE_ROOT_MIDI = ROOT_MIDI + 12;
const MAJ7 = [0, 2, 4, 6];

const RISER = 0.2;
const GROOVE_BEATS = 2;
const SWING = 0.16;
// Sixteenths against a swung kit: the arp moves while the drums stay loose.
const ARP_SUBDIVISION = 4;

const PAD_ATTACK = 0.15;
const PAD_DECAY = 0.3;
// Roughly ten cents sharp: the second layer is what makes the pad read as analog
// rather than as a single sampled voice. Borrowed from the analog set.
const PAD_DETUNE = 1.006;

const PAD_LAYERS = [
  { type: "triangle", cutoff: 1300, detune: 1, peak: 0.13 },
  { type: "sawtooth", cutoff: 1100, detune: PAD_DETUNE, peak: 0.06 },
] as const;

// FM electric-piano partials, the same pair the rhodes set uses.
const RHODES_PARTIALS = [
  { ratio: 2, level: 0.24 },
  { ratio: 3.5, level: 0.1 },
];

const VOICE_ENVELOPE = { attack: 0.12, hold: 0.3, decay: 0.3, peak: 0.1 };

export const sunrise: FinishVariant = {
  id: "sunrise",
  name: "Sunrise",
  description:
    "A swung brushed kit under a warm analog major-7th pad and rhodes arp, with a tape delay instead of a big hall.",

  play(ctx) {
    const spb = beatSeconds(BPM);
    const stage = makeStage(ctx, {
      reverb: { wet: 0.3, duration: 1.0 },
      delay: { time: spb, feedback: 0.3, lowpass: 1800, wet: 0.25 },
    }).input;

    // Air only, no pitch glide: nothing here should feel hurried.
    playRiser(ctx, stage, {
      duration: RISER,
      noiseStart: 300,
      noiseEnd: 2200,
      noisePeak: 0.12,
      glidePeak: 0,
    });

    const groove = playDrumPattern(ctx, stage, {
      bpm: BPM,
      beats: GROOVE_BEATS,
      when: RISER,
      kick: [0, 1],
      snare: [1],
      hat: grid(GROOVE_BEATS, 2),
      swing: SWING,
      accent: 1.1,
      kit: {
        kick: { decay: 0.14, peak: 0.4 },
        // Rim-shot substitute: short, quiet and bright.
        snare: { decay: 0.1, peak: 0.2, brightness: 2600 },
        hat: { decay: 0.035, peak: 0.08 },
      },
    });

    const padHold = groove - PAD_ATTACK - PAD_DECAY;
    chordFreqs(0, MAJ7, SCALE_MAJOR, ROOT_MIDI).forEach((freq) => {
      PAD_LAYERS.forEach((layer) => {
        playTone(ctx, stage, {
          freq: freq * layer.detune,
          type: layer.type,
          cutoff: layer.cutoff,
          attack: PAD_ATTACK,
          hold: padHold,
          decay: PAD_DECAY,
          peak: layer.peak,
          when: RISER,
        });
      });
    });

    playArp(
      ctx,
      stage,
      chordFreqs(0, MAJ7, SCALE_MAJOR, VOICE_ROOT_MIDI),
      {
        type: "sine",
        attack: 0.01,
        decay: 0.4,
        peak: 0.14,
        harmonics: RHODES_PARTIALS,
      },
      spb / ARP_SUBDIVISION,
      RISER
    );

    playVoiceChord(ctx, stage, chordFreqs(0, MAJ7, SCALE_MAJOR, VOICE_ROOT_MIDI), {
      ...VOICE_ENVELOPE,
      vowel: "ooh",
      when: RISER,
    });

    playFinalHit(ctx, stage, {
      when: RISER + groove,
      chord: {
        freqs: chordFreqs(0, MAJ7, SCALE_MAJOR, ROOT_MIDI),
        type: "triangle",
        cutoff: 1500,
        attack: 0.05,
        decay: 0.55,
        peak: 0.14,
      },
      sub: { freq: 85, end: 50, decay: 0.45, peak: 0.3 },
      voice: {
        freqs: chordFreqs(0, MAJ7, SCALE_MAJOR, VOICE_ROOT_MIDI),
        vowel: "ooh",
        attack: 0.1,
        hold: 0.18,
        decay: 0.4,
        peak: 0.12,
      },
      crash: { decay: 0.6, peak: 0.18 },
      impact: {
        bodyFreq: 170,
        bodyEnd: 58,
        bodyDecay: 0.16,
        bodyPeak: 0.4,
        bodyType: "triangle",
        clickFreq: 1300,
        clickPeak: 0.1,
        clickDecay: 0.05,
      },
    });
  },
};
