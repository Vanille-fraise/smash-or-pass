import { makeBus, playImpact, playTone, playWhoosh } from "../engine";
import { degreeToFreq, evolvingCenter, SCALE_MAJOR } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 7, k: 16 };

// Style 15 - Minimal UI: clean, dry, understated. A soft sine "pop" that rises
// very slightly across a session, a subtle tick pass, and a two-note confirm.
export const minimal: SoundStyle = {
  id: "minimal",
  name: "Minimal UI",
  description: "Clean, dry UI pops and ticks with a subtle two-note confirm.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.06, 0.25, 4).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const freq = degreeToFreq(deg, SCALE_MAJOR, 72);

    playTone(ctx, dest, {
      freq,
      type: "sine",
      attack: 0.001,
      decay: 0.12,
      peak: 0.26,
      harmonics: [{ ratio: 2, level: 0.12 }],
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.05, 0.2, 4).input;
    // Very short, subtle tick-swish.
    playWhoosh(ctx, dest, {
      freqStart: 1800,
      freqEnd: 700,
      peak: 0.18,
      attack: 0.015,
      decay: 0.14,
      q: 1.4,
      airPeak: 0.08,
      airFreq: 4600,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.05, 0.2, 4).input;
    // Crisp, click-forward micro impact.
    playImpact(ctx, dest, {
      bodyFreq: 240,
      bodyEnd: 140,
      bodyDecay: 0.08,
      bodyPeak: 0.26,
      clickFreq: 3600,
      clickPeak: 0.18,
      clickDecay: 0.03,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.12, 0.4, 3).input;
    // Two-note upward confirm, clean and short.
    playTone(ctx, dest, {
      freq: degreeToFreq(0, SCALE_MAJOR, 72),
      type: "sine",
      attack: 0.002,
      decay: 0.18,
      peak: 0.24,
      harmonics: [{ ratio: 2, level: 0.12 }],
    });
    playTone(ctx, dest, {
      freq: degreeToFreq(4, SCALE_MAJOR, 72),
      type: "sine",
      attack: 0.002,
      decay: 0.35,
      peak: 0.24,
      when: 0.13,
      harmonics: [{ ratio: 2, level: 0.12 }],
    });
  },
};
