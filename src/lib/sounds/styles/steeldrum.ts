import { makeBus, playArp, playImpact, playTone, playWhoosh } from "../engine";
import { degreeToFreq, evolvingCenter, evolvingUnit, SCALE_MAJOR } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 12, k: 13 };

// Style 16 - Steel Drum: bright metallic pitched percussion with inharmonic
// partials and a sunny, resonant ring. Tropical and lively.
export const steeldrum: SoundStyle = {
  id: "steeldrum",
  name: "Steel Drum",
  description: "Bright metallic pitched percussion with a sunny resonant ring.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.3, 0.8, 3).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const u = evolvingUnit(index, CURVE);
    const partials = [
      { ratio: 2, level: 0.3 },
      { ratio: 3.1, level: 0.15 },
      { ratio: 4.2, level: 0.06 },
    ];

    playTone(ctx, dest, {
      freq: degreeToFreq(deg, SCALE_MAJOR, 72),
      type: "sine",
      attack: 0.002,
      decay: 0.5 + 0.2 * u,
      peak: 0.28,
      harmonics: partials,
    });
    // Bright fifth above for a shimmering strike.
    playTone(ctx, dest, {
      freq: degreeToFreq(deg + 4, SCALE_MAJOR, 72),
      type: "sine",
      attack: 0.002,
      decay: 0.4,
      peak: 0.14,
      when: 0.04,
      harmonics: [{ ratio: 2, level: 0.25 }],
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.26, 0.65, 3).input;
    playWhoosh(ctx, dest, {
      freqStart: 2200,
      freqEnd: 520,
      peak: 0.26,
      attack: 0.04,
      decay: 0.28,
      q: 1.1,
      airPeak: 0.12,
      airFreq: 5000,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.26, 0.6, 3).input;
    // Metallic pan hit: bright medium body + ringing slap.
    playImpact(ctx, dest, {
      bodyFreq: 280,
      bodyEnd: 120,
      bodyDecay: 0.18,
      bodyPeak: 0.36,
      bodyType: "triangle",
      clickFreq: 4000,
      clickPeak: 0.2,
      clickDecay: 0.05,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.34, 1.1, 2.8).input;
    const run = [0, 2, 4, 2, 5, 4, 7];
    playArp(
      ctx,
      dest,
      run.map((d) => degreeToFreq(d, SCALE_MAJOR, 72)),
      {
        type: "sine",
        attack: 0.002,
        decay: 0.6,
        peak: 0.24,
        harmonics: [
          { ratio: 2, level: 0.28 },
          { ratio: 3.1, level: 0.12 },
        ],
      },
      0.1
    );
  },
};
