import { makeBus, playArp, playImpact, playTone, playWhoosh } from "../engine";
import { degreeToFreq, evolvingCenter, evolvingUnit, SCALE_PENTATONIC } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 10, k: 13 };

// Style 9 - Kalimba: warm plucked metal tines over a wooden body. Rounded
// attack, gentle buzz harmonic, intimate and hand-made.
export const kalimba: SoundStyle = {
  id: "kalimba",
  name: "Kalimba",
  description: "Warm plucked tines over a soft wooden body, intimate and round.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.28, 0.7, 3).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const u = evolvingUnit(index, CURVE);
    const freq = degreeToFreq(deg, SCALE_PENTATONIC, 67);

    playTone(ctx, dest, {
      freq,
      type: "triangle",
      attack: 0.004,
      decay: 0.45 + 0.2 * u,
      peak: 0.3,
      harmonics: [
        { ratio: 2, level: 0.22 },
        { ratio: 3, level: 0.1 },
      ],
    });
    // Faint wooden body resonance underneath.
    playTone(ctx, dest, {
      freq: freq / 2,
      type: "sine",
      attack: 0.006,
      decay: 0.3,
      peak: 0.12,
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.24, 0.6, 3).input;
    playWhoosh(ctx, dest, {
      freqStart: 1300,
      freqEnd: 320,
      peak: 0.26,
      attack: 0.05,
      decay: 0.3,
      q: 1.1,
      airPeak: 0.08,
      airFreq: 3200,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.24, 0.55, 3).input;
    // Woody thumb-press: soft rounded body + light tap.
    playImpact(ctx, dest, {
      bodyFreq: 220,
      bodyEnd: 110,
      bodyDecay: 0.14,
      bodyPeak: 0.34,
      bodyType: "triangle",
      clickFreq: 2200,
      clickPeak: 0.14,
      clickDecay: 0.045,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.32, 1.0, 2.8).input;
    const run = [0, 2, 4, 3, 5, 7];
    playArp(
      ctx,
      dest,
      run.map((d) => degreeToFreq(d, SCALE_PENTATONIC, 67)),
      {
        type: "triangle",
        attack: 0.004,
        decay: 0.55,
        peak: 0.26,
        harmonics: [{ ratio: 2, level: 0.2 }],
      },
      0.11
    );
  },
};
