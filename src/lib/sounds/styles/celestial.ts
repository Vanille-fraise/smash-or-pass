import { makeBus, playImpact, playTone, playWhoosh } from "../engine";
import {
  chordFreqs,
  degreeToFreq,
  evolvingCenter,
  evolvingUnit,
  SCALE_PENTATONIC,
} from "../scale";
import type { SoundStyle } from "../types";

// Slow, wide ascent so a long session keeps climbing but never shrills.
const CURVE = { start: 3, range: 16, k: 14 };

// Trim above unity on the finish only: it resolves a whole session, so it has to
// sit clearly above the like/pass sounds that precede it.
const FINISH_GAIN = 1.5;

// Style 1 - Celestial: warm sine bells on a pentatonic scale, soft shimmer and
// a gentle reverb tail. Positive, airy, "heavenly chime".
export const celestial: SoundStyle = {
  id: "celestial",
  name: "Celestial",
  description: "Warm pentatonic bells with shimmer and a soft reverb halo.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.35, 0.9, 3).input;
    const root = evolvingCenter(index, CURVE);
    const u = evolvingUnit(index, CURVE);
    const freqs = chordFreqs(root, [0, 2, 4], SCALE_PENTATONIC, 60);
    const decay = 0.55 + 0.35 * u;

    freqs.forEach((freq, i) => {
      playTone(ctx, dest, {
        freq,
        type: "sine",
        attack: 0.006,
        decay,
        peak: 0.28 - i * 0.04,
        when: i * 0.025,
        harmonics: [
          { ratio: 2, level: 0.3 },
          { ratio: 3, level: 0.12 },
        ],
      });
      // Sparkle octave above the top note for extra air as it evolves.
      if (i === freqs.length - 1) {
        playTone(ctx, dest, {
          freq: freq * 2,
          type: "triangle",
          attack: 0.01,
          decay: 0.3,
          peak: 0.06 + 0.05 * u,
          when: i * 0.025 + 0.02,
        });
      }
    });

    // Warm sub-root pad to ground the chord.
    playTone(ctx, dest, {
      freq: degreeToFreq(root - 5, SCALE_PENTATONIC, 60) / 2,
      type: "sine",
      attack: 0.02,
      decay: 0.7,
      peak: 0.16,
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.28, 0.6, 2.5).input;
    // Airy, gently bright whoosh - a soft "away" gesture, never melodic.
    playWhoosh(ctx, dest, {
      freqStart: 1700,
      freqEnd: 380,
      peak: 0.3,
      attack: 0.045,
      decay: 0.3,
      airPeak: 0.12,
      airFreq: 4200,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.25, 0.5, 3).input;
    // Warm, rounded mallet impact with a soft slap transient.
    playImpact(ctx, dest, {
      bodyFreq: 200,
      bodyEnd: 64,
      bodyDecay: 0.24,
      bodyPeak: 0.5,
      clickFreq: 1900,
      clickPeak: 0.16,
    });
  },

  playFinish(ctx) {
    const bus = makeBus(ctx, 0.4, 1.4, 3);
    const dest = ctx.createGain();
    dest.gain.value = FINISH_GAIN;
    dest.connect(bus.input);
    const arp = [0, 2, 4, 5, 7];
    arp.forEach((deg, i) => {
      playTone(ctx, dest, {
        freq: degreeToFreq(deg, SCALE_PENTATONIC, 60),
        type: "sine",
        attack: 0.006,
        decay: 0.5,
        peak: 0.26,
        when: i * 0.11,
        harmonics: [{ ratio: 2, level: 0.3 }],
      });
    });
    // Sustained resolved major chord on top of the arpeggio.
    const resolve = chordFreqs(0, [0, 2, 4], SCALE_PENTATONIC, 72);
    resolve.forEach((freq) => {
      playTone(ctx, dest, {
        freq,
        type: "sine",
        attack: 0.05,
        decay: 1.1,
        peak: 0.16,
        when: arp.length * 0.11,
        harmonics: [{ ratio: 2, level: 0.2 }],
      });
    });
  },
};
