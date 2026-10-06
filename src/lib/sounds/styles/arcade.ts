import { makeBus, playImpact, playNoiseHit, playTone, playWhoosh } from "../engine";
import { degreeToFreq, evolvingCenter, SCALE_MAJOR } from "../scale";
import type { SoundStyle } from "../types";

// Faster climb with an early plateau: chiptune rewards quick, snappy steps.
const CURVE = { start: 0, range: 12, k: 9 };

// Style 2 - Arcade: chiptune square/pulse blips quantized to a major scale.
// Dry, punchy, 8-bit; minimal reverb to keep the transients tight.
export const arcade: SoundStyle = {
  id: "arcade",
  name: "Arcade",
  description: "Chiptune square blips that step up a major scale, 8-bit finish jingle.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.08, 0.25, 4).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const freq = degreeToFreq(deg, SCALE_MAJOR, 60);

    // Two-note rising blip, classic coin/power-up shape.
    playTone(ctx, dest, {
      freq,
      type: "square",
      attack: 0.002,
      decay: 0.08,
      peak: 0.18,
    });
    playTone(ctx, dest, {
      freq: freq * 1.5,
      type: "square",
      attack: 0.002,
      decay: 0.12,
      peak: 0.16,
      when: 0.06,
    });
    // Tiny noise click on the transient for bite.
    playNoiseHit(ctx, dest, {
      filterType: "highpass",
      freqStart: 3000,
      attack: 0.001,
      decay: 0.03,
      peak: 0.05,
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.05, 0.18, 4).input;
    // Short, tight, dry whoosh - a snappy 8-bit "nope".
    playWhoosh(ctx, dest, {
      freqStart: 2000,
      freqEnd: 500,
      peak: 0.32,
      attack: 0.02,
      decay: 0.18,
      q: 1.4,
      airPeak: 0.14,
      airFreq: 5000,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.06, 0.2, 4).input;
    // Punchy chiptune impact: square body thud + sharp click.
    playImpact(ctx, dest, {
      bodyFreq: 260,
      bodyEnd: 90,
      bodyDecay: 0.14,
      bodyPeak: 0.4,
      bodyType: "square",
      clickFreq: 3800,
      clickPeak: 0.2,
      clickDecay: 0.035,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.1, 0.3, 3).input;
    // Ascending victory jingle, then a held triad.
    const jingle = [0, 2, 4, 7];
    jingle.forEach((deg, i) => {
      playTone(ctx, dest, {
        freq: degreeToFreq(deg, SCALE_MAJOR, 60),
        type: "square",
        attack: 0.002,
        decay: 0.12,
        peak: 0.18,
        when: i * 0.09,
      });
    });
    const t = jingle.length * 0.09;
    [0, 2, 4].forEach((deg) => {
      playTone(ctx, dest, {
        freq: degreeToFreq(deg, SCALE_MAJOR, 72),
        type: "square",
        attack: 0.004,
        decay: 0.5,
        peak: 0.12,
        when: t,
      });
    });
  },
};
