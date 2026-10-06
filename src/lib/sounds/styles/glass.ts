import { makeBus, playImpact, playNoiseHit, playTone, playWhoosh } from "../engine";
import { degreeToFreq, evolvingCenter, evolvingUnit, SCALE_MAJOR } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 12, k: 13 };

// Style 4 - Glass / Crystal: bright inharmonic bell partials in a high
// register with long shimmering decays and a big reverb tail.
export const glass: SoundStyle = {
  id: "glass",
  name: "Glass / Crystal",
  description: "Bright crystalline bells with inharmonic shimmer and long tails.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.45, 1.2, 3).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const u = evolvingUnit(index, CURVE);
    const freq = degreeToFreq(deg, SCALE_MAJOR, 76);

    // Inharmonic partials (2.76 / 5.4) read as struck glass.
    playTone(ctx, dest, {
      freq,
      type: "sine",
      attack: 0.002,
      decay: 0.8 + 0.4 * u,
      peak: 0.24,
      harmonics: [
        { ratio: 2.76, level: 0.3 },
        { ratio: 5.4, level: 0.12 },
        { ratio: 2, level: 0.18 },
      ],
    });
    // Airy shimmer layer.
    playNoiseHit(ctx, dest, {
      filterType: "highpass",
      freqStart: 4000,
      freqEnd: 7000,
      attack: 0.01,
      decay: 0.35,
      peak: 0.05,
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.4, 0.9, 3).input;
    // Bright, delicate air sweep - a crystalline "away".
    playWhoosh(ctx, dest, {
      freqStart: 2800,
      freqEnd: 800,
      peak: 0.26,
      attack: 0.04,
      decay: 0.3,
      q: 1.0,
      airPeak: 0.14,
      airFreq: 6000,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.4, 0.9, 3).input;
    // Crisp glass impact: tight bright body + sparkling slap.
    playImpact(ctx, dest, {
      bodyFreq: 340,
      bodyEnd: 150,
      bodyDecay: 0.16,
      bodyPeak: 0.36,
      clickFreq: 5200,
      clickPeak: 0.2,
      clickDecay: 0.06,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.5, 1.8, 2.5).input;
    // Sparkling cascading glissando up a major scale, then a glass chord.
    const run = [0, 1, 2, 3, 4, 5, 6, 7];
    run.forEach((deg, i) => {
      playTone(ctx, dest, {
        freq: degreeToFreq(deg, SCALE_MAJOR, 76),
        type: "sine",
        attack: 0.002,
        decay: 0.6,
        peak: 0.18,
        when: i * 0.07,
        harmonics: [{ ratio: 2.76, level: 0.28 }],
      });
    });
    const t = run.length * 0.07;
    [0, 2, 4].forEach((deg) => {
      playTone(ctx, dest, {
        freq: degreeToFreq(deg, SCALE_MAJOR, 88),
        type: "sine",
        attack: 0.01,
        decay: 1.4,
        peak: 0.13,
        when: t,
        harmonics: [{ ratio: 2.76, level: 0.22 }],
      });
    });
  },
};
