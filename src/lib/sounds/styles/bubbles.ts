import { makeBus, playImpact, playTone, playWhoosh } from "../engine";
import { degreeToFreq, evolvingCenter, SCALE_PENTATONIC } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 14, k: 10 };

// Style 12 - Bubbles: playful water pops. Each Like is a quick sine "blip" that
// glides upward, rising in pitch across a session. Light, bouncy, wet.
export const bubbles: SoundStyle = {
  id: "bubbles",
  name: "Bubbles",
  description: "Playful upward-gliding water pops, light and bouncy.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.2, 0.45, 3).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const freq = degreeToFreq(deg, SCALE_PENTATONIC, 72);

    // Main pop gliding up an octave-ish.
    playTone(ctx, dest, {
      freq,
      freqEnd: freq * 1.8,
      type: "sine",
      attack: 0.002,
      decay: 0.13,
      peak: 0.3,
    });
    // Tiny trailing bubble.
    playTone(ctx, dest, {
      freq: freq * 1.5,
      freqEnd: freq * 2.6,
      type: "sine",
      attack: 0.002,
      decay: 0.1,
      peak: 0.14,
      when: 0.07,
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.2, 0.5, 3).input;
    // Deflating splash: bright, short whoosh.
    playWhoosh(ctx, dest, {
      freqStart: 2600,
      freqEnd: 600,
      peak: 0.24,
      attack: 0.03,
      decay: 0.24,
      q: 1.2,
      airPeak: 0.12,
      airFreq: 5200,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.2, 0.45, 3).input;
    // Deep "bloop": quick low body + pop.
    playImpact(ctx, dest, {
      bodyFreq: 260,
      bodyEnd: 90,
      bodyDecay: 0.16,
      bodyPeak: 0.4,
      clickFreq: 2600,
      clickPeak: 0.14,
      clickDecay: 0.04,
    });
    playTone(ctx, dest, {
      freq: 160,
      freqEnd: 420,
      type: "sine",
      attack: 0.002,
      decay: 0.14,
      peak: 0.2,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.26, 0.7, 2.8).input;
    // A cascade of rising bubbles that gets faster and higher.
    const count = 9;
    for (let i = 0; i < count; i++) {
      const freq = degreeToFreq(i, SCALE_PENTATONIC, 72);
      playTone(ctx, dest, {
        freq,
        freqEnd: freq * 1.9,
        type: "sine",
        attack: 0.002,
        decay: 0.14,
        peak: 0.26,
        when: i * (0.11 - i * 0.006),
      });
    }
  },
};
