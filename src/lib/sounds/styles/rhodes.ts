import { makeBus, playArp, playImpact, playTone, playWhoosh } from "../engine";
import { chordFreqs, evolvingCenter, evolvingUnit, SCALE_MAJOR } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 9, k: 15 };

// Style 11 - Electric Piano: warm FM electric-piano voicings (major-7th chords)
// with a bell-like strike and a soft, sustaining body. Smooth and jazzy.
export const rhodes: SoundStyle = {
  id: "rhodes",
  name: "Electric Piano",
  description: "Warm FM electric-piano major-7th chords with a bell-like strike.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.28, 0.7, 3).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const u = evolvingUnit(index, CURVE);
    const freqs = chordFreqs(deg, [0, 2, 4, 6], SCALE_MAJOR, 60);
    const decay = 0.6 + 0.3 * u;

    freqs.forEach((freq, i) => {
      playTone(ctx, dest, {
        freq,
        type: "sine",
        attack: 0.008,
        decay,
        peak: 0.16 - i * 0.02,
        when: i * 0.02,
        harmonics: [
          { ratio: 2, level: 0.28 },
          { ratio: 3.5, level: 0.12 },
        ],
      });
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.24, 0.6, 3).input;
    playWhoosh(ctx, dest, {
      freqStart: 1100,
      freqEnd: 280,
      peak: 0.24,
      attack: 0.05,
      decay: 0.3,
      q: 1.0,
      airPeak: 0.07,
      airFreq: 3000,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.24, 0.55, 3).input;
    // Soft rounded key-bed thump.
    playImpact(ctx, dest, {
      bodyFreq: 200,
      bodyEnd: 80,
      bodyDecay: 0.18,
      bodyPeak: 0.38,
      bodyType: "triangle",
      clickFreq: 1800,
      clickPeak: 0.13,
      clickDecay: 0.05,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.32, 1.0, 2.8).input;
    // Lush rolling major-7th that settles and sustains.
    const voicing = chordFreqs(0, [0, 2, 4, 6], SCALE_MAJOR, 60);
    playArp(
      ctx,
      dest,
      voicing,
      {
        type: "sine",
        attack: 0.01,
        decay: 1.1,
        peak: 0.15,
        harmonics: [
          { ratio: 2, level: 0.24 },
          { ratio: 3.5, level: 0.1 },
        ],
      },
      0.09
    );
  },
};
