import { makeBus, playImpact, playNoiseHit, playTone, playWhoosh } from "../engine";
import { evolvingUnit } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 1, k: 12 };

// Style 13 - Taiko / Drums: purely percussive. Big skin-drum hits that gain a
// rim shot as intensity builds, a stick-swish pass, and a rolling finish.
export const taiko: SoundStyle = {
  id: "taiko",
  name: "Taiko / Drums",
  description: "Big percussive skin-drum hits with a rolling, booming finish.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.25, 0.6, 3).input;
    const u = evolvingUnit(index, CURVE);

    playImpact(ctx, dest, {
      bodyFreq: 130 + 40 * u,
      bodyEnd: 48,
      bodyDecay: 0.3,
      bodyPeak: 0.6,
      clickFreq: 1600,
      clickPeak: 0.2,
      clickDecay: 0.05,
    });
    // Deep tom resonance.
    playTone(ctx, dest, {
      freq: 90,
      freqEnd: 50,
      type: "sine",
      attack: 0.004,
      decay: 0.35,
      peak: 0.3,
    });
    // Rim shot creeps in as the session intensifies.
    if (u > 0.3) {
      playNoiseHit(ctx, dest, {
        filterType: "highpass",
        freqStart: 3000,
        attack: 0.001,
        decay: 0.04,
        peak: 0.12 * u,
      });
    }
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.2, 0.5, 3).input;
    // Stick swish through the air.
    playWhoosh(ctx, dest, {
      freqStart: 1800,
      freqEnd: 400,
      peak: 0.28,
      attack: 0.04,
      decay: 0.24,
      q: 1.3,
      airPeak: 0.12,
      airFreq: 4200,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.22, 0.5, 3).input;
    // Sharp slap: tight high body + crack.
    playImpact(ctx, dest, {
      bodyFreq: 300,
      bodyEnd: 130,
      bodyDecay: 0.12,
      bodyPeak: 0.4,
      clickFreq: 3400,
      clickPeak: 0.24,
      clickDecay: 0.04,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.3, 0.8, 2.6).input;
    // Accelerating roll, then a huge final boom.
    const hits = 8;
    for (let i = 0; i < hits; i++) {
      playImpact(ctx, dest, {
        bodyFreq: 150,
        bodyEnd: 60,
        bodyDecay: 0.14,
        bodyPeak: 0.34,
        clickFreq: 2200,
        clickPeak: 0.16,
        clickDecay: 0.04,
        when: i * 0.09,
      });
    }
    const t = hits * 0.09 + 0.02;
    playImpact(ctx, dest, {
      bodyFreq: 120,
      bodyEnd: 38,
      bodyDecay: 0.6,
      bodyPeak: 0.7,
      clickFreq: 1800,
      clickPeak: 0.24,
      clickDecay: 0.06,
      when: t,
    });
    playTone(ctx, dest, {
      freq: 80,
      freqEnd: 40,
      type: "sine",
      attack: 0.005,
      decay: 0.8,
      peak: 0.4,
      when: t,
    });
  },
};
