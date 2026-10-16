import { beatSeconds, grid, playDrumPattern } from "../drums";
import { makeStage, playArp, playRiser } from "../engine";
import { chordFreqs, SCALE_MAJOR } from "../scale";
import type { FinishVariant } from "../types";
import { playVoiceChord } from "../voice";
import { playFinalHit } from "./hit";

// Variant 1 - Anthem. The loudest, most unambiguously major cue in the bank:
// four-on-the-floor under a bright aah choir, with brass stabs into the downbeat.
const BPM = 160;
const ROOT_MIDI = 62; // D4
// The choir sits an octave above the brass so it cuts through the kit.
const CHOIR_ROOT_MIDI = ROOT_MIDI + 12;
const TRIAD = [0, 2, 4];
// Root plus fifth only; a third in a fast saw stab turns to mud.
const POWER_CHORD = [0, 4];
// Downbeat plus a syncopated push into the hit, rather than two squared-off stabs.
const STAB_BEATS = [0, 0.75];
const HAT_SUBDIVISION = 4;

const RISER = 0.2;
const GROOVE_BEATS = 2;
const CHOIR_ATTACK = 0.1;
const CHOIR_DECAY = 0.3;

export const anthem: FinishVariant = {
  id: "anthem",
  name: "Anthem",
  description:
    "Stadium four-on-the-floor under a bright aah choir, brass stabs into a crash-and-sub downbeat.",

  play(ctx) {
    const spb = beatSeconds(BPM);
    const stage = makeStage(ctx, {
      reverb: { wet: 0.35, duration: 1.05 },
    }).input;

    playRiser(ctx, stage, { duration: RISER });

    const groove = playDrumPattern(ctx, stage, {
      bpm: BPM,
      beats: GROOVE_BEATS,
      when: RISER,
      kick: [0, 1],
      snare: [1],
      hat: grid(GROOVE_BEATS, HAT_SUBDIVISION),
      accent: 1.15,
    });

    const choir = chordFreqs(0, TRIAD, SCALE_MAJOR, CHOIR_ROOT_MIDI);
    // Spans the groove exactly, then hands over to the downbeat bloom.
    playVoiceChord(ctx, stage, choir, {
      vowel: "aah",
      attack: CHOIR_ATTACK,
      hold: groove - CHOIR_ATTACK - CHOIR_DECAY,
      decay: CHOIR_DECAY,
      peak: 0.13,
      when: RISER,
    });

    const brass = chordFreqs(0, POWER_CHORD, SCALE_MAJOR, ROOT_MIDI);
    STAB_BEATS.forEach((beat) => {
      playArp(
        ctx,
        stage,
        brass,
        { type: "sawtooth", cutoff: 2500, attack: 0.01, decay: 0.2, peak: 0.12 },
        0,
        RISER + beat * spb
      );
    });

    playFinalHit(ctx, stage, {
      when: RISER + groove,
      chord: {
        freqs: chordFreqs(0, TRIAD, SCALE_MAJOR, ROOT_MIDI),
        cutoff: 2800,
        peak: 0.14,
      },
      sub: { freq: 90, end: 35, peak: 0.45 },
      voice: { freqs: choir },
      crash: { peak: 0.32 },
    });
  },
};
