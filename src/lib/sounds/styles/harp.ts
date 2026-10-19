import { makeBus, playArp, playImpact, playWhoosh } from "../engine";
import { chordFreqs, degreeToFreq, evolvingCenter, evolvingUnit, SCALE_MAJOR } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 12, k: 13 };

// Style 10 - Harp / Pluck: plucked strings with a bright attack that darkens as
// it decays (saw through a lowpass). Rolled chords and a glissando finish.
export const harp: SoundStyle = {
  id: "harp",
  name: "Harp / Pluck",
  description: "Plucked string rolls with a bright attack that mellows on decay.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.3, 0.8, 2.8).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const u = evolvingUnit(index, CURVE);
    const cutoff = 1600 + 2000 * u;
    const freqs = chordFreqs(deg, [0, 2, 4], SCALE_MAJOR, 60);

    // Rolled pluck, lowest to highest.
    playArp(
      ctx,
      dest,
      freqs,
      {
        type: "sawtooth",
        attack: 0.004,
        decay: 0.5 + 0.2 * u,
        peak: 0.18,
        cutoff,
        harmonics: [{ ratio: 2, level: 0.15 }],
      },
      0.035
    );
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.26, 0.7, 2.8).input;
    playWhoosh(ctx, dest, {
      freqStart: 1500,
      freqEnd: 340,
      peak: 0.26,
      attack: 0.05,
      decay: 0.3,
      q: 1.0,
      airPeak: 0.09,
      airFreq: 3800,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.26, 0.6, 2.8).input;
    // Damped low string thud with a soft pluck transient.
    playImpact(ctx, dest, {
      bodyFreq: 180,
      bodyEnd: 70,
      bodyDecay: 0.22,
      bodyPeak: 0.42,
      bodyType: "triangle",
      clickFreq: 1700,
      clickPeak: 0.14,
      clickDecay: 0.05,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.34, 1.1, 2.6).input;
    const run = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    playArp(
      ctx,
      dest,
      run.map((d) => degreeToFreq(d, SCALE_MAJOR, 60)),
      {
        type: "sawtooth",
        attack: 0.004,
        decay: 0.6,
        peak: 0.16,
        cutoff: 3200,
        harmonics: [{ ratio: 2, level: 0.12 }],
      },
      0.06
    );
  },
};
