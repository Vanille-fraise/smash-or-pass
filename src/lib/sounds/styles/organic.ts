import { makeBus, playImpact, playNoiseHit, playTone, playWhoosh } from "../engine";
import { degreeToFreq, evolvingCenter, evolvingUnit, SCALE_MINOR } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 9, k: 11 };

// Style 3 - Organic / Tactile: physical impacts. FM-ish marimba bodies, air
// whooshes and woody knocks. Very little reverb so it feels close and dry.
export const organic: SoundStyle = {
  id: "organic",
  name: "Organic / Tactile",
  description: "Marimba-like physical impacts, air whooshes and woody knocks.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.12, 0.3, 3.5).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const u = evolvingUnit(index, CURVE);
    const freq = degreeToFreq(deg, SCALE_MINOR, 57);

    // Marimba body: fundamental + a struck 4th partial that decays fast.
    playTone(ctx, dest, {
      freq,
      type: "sine",
      attack: 0.002,
      decay: 0.32 + 0.1 * u,
      peak: 0.32,
      harmonics: [
        { ratio: 4, level: 0.35 },
        { ratio: 2, level: 0.12 },
      ],
    });
    // Soft mallet thump underneath.
    playNoiseHit(ctx, dest, {
      filterType: "lowpass",
      freqStart: 400,
      freqEnd: 120,
      attack: 0.002,
      decay: 0.1,
      peak: 0.14,
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.12, 0.35, 3).input;
    // Earthy air whoosh sweeping downward.
    playWhoosh(ctx, dest, {
      freqStart: 1000,
      freqEnd: 240,
      peak: 0.32,
      attack: 0.05,
      decay: 0.3,
      q: 1.2,
      airPeak: 0.08,
      airFreq: 2800,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.1, 0.25, 4).input;
    // Wood-block knock: tight triangle body + woody slap.
    playImpact(ctx, dest, {
      bodyFreq: 320,
      bodyEnd: 150,
      bodyDecay: 0.1,
      bodyPeak: 0.34,
      bodyType: "triangle",
      clickFreq: 2600,
      clickPeak: 0.18,
      clickDecay: 0.04,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.18, 0.5, 3).input;
    // Three rhythmic taps climbing, resolving into a low thud.
    const taps = [0, 3, 5];
    taps.forEach((deg, i) => {
      playTone(ctx, dest, {
        freq: degreeToFreq(deg, SCALE_MINOR, 57),
        type: "sine",
        attack: 0.002,
        decay: 0.25,
        peak: 0.3,
        when: i * 0.12,
        harmonics: [{ ratio: 4, level: 0.3 }],
      });
    });
    const t = taps.length * 0.12 + 0.05;
    playTone(ctx, dest, {
      freq: degreeToFreq(0, SCALE_MINOR, 45),
      type: "sine",
      attack: 0.004,
      decay: 0.6,
      peak: 0.34,
      when: t,
    });
    playNoiseHit(ctx, dest, {
      filterType: "lowpass",
      freqStart: 300,
      freqEnd: 80,
      attack: 0.004,
      decay: 0.35,
      peak: 0.2,
      when: t,
    });
  },
};
