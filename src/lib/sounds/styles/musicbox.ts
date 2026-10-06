import { makeBus, playArp, playImpact, playTone, playWhoosh } from "../engine";
import { degreeToFreq, evolvingCenter, evolvingUnit, SCALE_MAJOR } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 12, k: 14 };

// Style 8 - Music Box: delicate high-register tine plinks with strong odd
// harmonics and a gentle decay. Innocent, precise, softly resonant.
export const musicbox: SoundStyle = {
  id: "musicbox",
  name: "Music Box",
  description: "Delicate high tine plinks with a gentle, precise decay.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.32, 0.8, 3).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const u = evolvingUnit(index, CURVE);
    const freq = degreeToFreq(deg, SCALE_MAJOR, 79);

    playTone(ctx, dest, {
      freq,
      type: "sine",
      attack: 0.002,
      decay: 0.5 + 0.25 * u,
      peak: 0.26,
      harmonics: [
        { ratio: 3, level: 0.3 },
        { ratio: 5, level: 0.1 },
      ],
    });
    // A soft second tine a beat later for a wind-up feel.
    playTone(ctx, dest, {
      freq: degreeToFreq(deg + 2, SCALE_MAJOR, 79),
      type: "sine",
      attack: 0.002,
      decay: 0.4,
      peak: 0.14,
      when: 0.09,
      harmonics: [{ ratio: 3, level: 0.25 }],
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.3, 0.7, 3).input;
    playWhoosh(ctx, dest, {
      freqStart: 2400,
      freqEnd: 700,
      peak: 0.2,
      attack: 0.05,
      decay: 0.28,
      q: 1.0,
      airPeak: 0.1,
      airFreq: 5600,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.3, 0.7, 3).input;
    // Tiny hammer tap: small bright body + light click.
    playImpact(ctx, dest, {
      bodyFreq: 300,
      bodyEnd: 170,
      bodyDecay: 0.12,
      bodyPeak: 0.28,
      clickFreq: 4200,
      clickPeak: 0.14,
      clickDecay: 0.04,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.38, 1.2, 2.8).input;
    const run = [0, 2, 4, 5, 7, 9, 11, 12];
    playArp(
      ctx,
      dest,
      run.map((d) => degreeToFreq(d, SCALE_MAJOR, 76)),
      {
        type: "sine",
        attack: 0.002,
        decay: 0.6,
        peak: 0.2,
        harmonics: [{ ratio: 3, level: 0.28 }],
      },
      0.09
    );
  },
};
