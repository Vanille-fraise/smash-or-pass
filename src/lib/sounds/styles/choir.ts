import { makeBus, playArp, playImpact, playTone, playWhoosh } from "../engine";
import { chordFreqs, degreeToFreq, evolvingCenter, evolvingUnit, SCALE_MAJOR } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 10, k: 15 };

// Style 14 - Choir: airy vocal-pad swells. Slow-attacked, detuned voices
// through a lowpass in a large hall. Ethereal, warm, enveloping.
export const choir: SoundStyle = {
  id: "choir",
  name: "Choir / Vocal Pad",
  description: "Airy detuned vocal-pad swells in a large reverberant hall.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.5, 2.0, 2).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const u = evolvingUnit(index, CURVE);
    const freqs = chordFreqs(deg, [0, 2, 4], SCALE_MAJOR, 64);
    const attack = 0.15 + 0.12 * u;

    freqs.forEach((freq, i) => {
      playTone(ctx, dest, {
        freq,
        type: "sawtooth",
        attack,
        decay: 0.9,
        peak: 0.1,
        when: i * 0.04,
        cutoff: 1100 + 700 * u,
      });
      playTone(ctx, dest, {
        freq: freq * 1.005,
        type: "triangle",
        attack: attack + 0.03,
        decay: 0.85,
        peak: 0.07,
        when: i * 0.04,
        cutoff: 1000,
      });
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.45, 1.2, 2.5).input;
    // Breathy exhale.
    playWhoosh(ctx, dest, {
      freqStart: 900,
      freqEnd: 260,
      peak: 0.22,
      attack: 0.12,
      decay: 0.4,
      q: 0.7,
      airPeak: 0.12,
      airFreq: 2600,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.4, 1.0, 2.5).input;
    // Muffled, distant thud.
    playImpact(ctx, dest, {
      bodyFreq: 150,
      bodyEnd: 55,
      bodyDecay: 0.28,
      bodyPeak: 0.4,
      clickFreq: 1100,
      clickPeak: 0.1,
      clickDecay: 0.06,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.55, 2.2, 2).input;
    // A rising "aah" that blooms into a full sustained chord.
    const swell = chordFreqs(0, [0, 2, 4], SCALE_MAJOR, 67);
    playArp(
      ctx,
      dest,
      swell,
      { type: "sawtooth", attack: 0.35, decay: 1.6, peak: 0.11, cutoff: 1600 },
      0.12
    );
    playTone(ctx, dest, {
      freq: degreeToFreq(0, SCALE_MAJOR, 52) / 2,
      type: "sine",
      attack: 0.4,
      decay: 1.6,
      peak: 0.16,
      when: 0.1,
    });
  },
};
