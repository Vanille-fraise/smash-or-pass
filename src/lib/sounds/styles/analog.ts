import { makeBus, playImpact, playTone, playWhoosh } from "../engine";
import { chordFreqs, evolvingCenter, evolvingUnit, SCALE_MAJOR } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 10, k: 15 };

// Style 5 - Warm Analog / Lo-fi: detuned triangle/saw voices through a lowpass
// for a mellow, tape-warm evolving chord. Rounded transients, cozy finish swell.
export const analog: SoundStyle = {
  id: "analog",
  name: "Warm Analog / Lo-fi",
  description: "Detuned lowpassed chords with mellow warmth and a soft pad finish.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.25, 0.6, 3).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const u = evolvingUnit(index, CURVE);
    const cutoff = 700 + 1600 * u; // opens up as it evolves
    const freqs = chordFreqs(deg, [0, 2, 4], SCALE_MAJOR, 55);

    freqs.forEach((freq, i) => {
      // Two slightly detuned voices per note = analog chorus.
      playTone(ctx, dest, {
        freq,
        type: "triangle",
        attack: 0.02,
        decay: 0.5 + 0.2 * u,
        peak: 0.16 - i * 0.02,
        when: i * 0.015,
        cutoff,
      });
      playTone(ctx, dest, {
        freq: freq * 1.006,
        type: "sawtooth",
        attack: 0.03,
        decay: 0.45 + 0.2 * u,
        peak: 0.07,
        when: i * 0.015,
        cutoff,
      });
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.22, 0.55, 3).input;
    // Muted, low, tape-warm whoosh.
    playWhoosh(ctx, dest, {
      freqStart: 800,
      freqEnd: 200,
      peak: 0.28,
      attack: 0.05,
      decay: 0.32,
      q: 0.9,
      airPeak: 0.05,
      airFreq: 2200,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.2, 0.4, 3.5).input;
    // Soft muted thump: rounded triangle body + damped slap.
    playImpact(ctx, dest, {
      bodyFreq: 170,
      bodyEnd: 58,
      bodyDecay: 0.2,
      bodyPeak: 0.42,
      bodyType: "triangle",
      clickFreq: 1300,
      clickPeak: 0.12,
      clickDecay: 0.05,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.3, 1.0, 2.5).input;
    // Slow warm pad swell resolving on a major triad.
    const chord = chordFreqs(0, [0, 2, 4], SCALE_MAJOR, 55);
    chord.forEach((freq, i) => {
      playTone(ctx, dest, {
        freq,
        type: "triangle",
        attack: 0.25,
        decay: 1.2,
        peak: 0.15,
        when: i * 0.04,
        cutoff: 1400,
      });
      playTone(ctx, dest, {
        freq: freq * 1.006,
        type: "sawtooth",
        attack: 0.3,
        decay: 1.1,
        peak: 0.07,
        when: i * 0.04,
        cutoff: 1200,
      });
    });
  },
};
