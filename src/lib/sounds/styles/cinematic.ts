import { makeBus, playImpact, playTone, playWhoosh } from "../engine";
import { chordFreqs, degreeToFreq, evolvingCenter, evolvingUnit, SCALE_MINOR } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 11, k: 12 };

// Style 6 - Cinematic / Epic: swelling saw pads, deep sub impacts and a large
// reverb space. Dramatic and weighty, resolving in a triumphant finish swell.
export const cinematic: SoundStyle = {
  id: "cinematic",
  name: "Cinematic / Epic",
  description: "Swelling pads with deep sub impacts and a large cinematic space.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.45, 1.5, 2.2).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const u = evolvingUnit(index, CURVE);
    const freqs = chordFreqs(deg, [0, 2, 4], SCALE_MINOR, 52);
    const attack = 0.06 + 0.08 * u;

    freqs.forEach((freq, i) => {
      playTone(ctx, dest, {
        freq,
        type: "sawtooth",
        attack,
        decay: 0.7 + 0.3 * u,
        peak: 0.12 - i * 0.02,
        when: i * 0.02,
        cutoff: 1200 + 900 * u,
      });
    });
    // Deep sub root for weight.
    playTone(ctx, dest, {
      freq: degreeToFreq(deg - 4, SCALE_MINOR, 40) / 2,
      type: "sine",
      attack: 0.02,
      decay: 0.9,
      peak: 0.26,
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.42, 1.1, 2.5).input;
    // Big low whoosh with a sub drop - a heavy dismissive sweep.
    playWhoosh(ctx, dest, {
      freqStart: 1200,
      freqEnd: 180,
      peak: 0.3,
      attack: 0.06,
      decay: 0.42,
      q: 0.8,
      airPeak: 0.08,
      airFreq: 3000,
    });
    playTone(ctx, dest, {
      freq: 70,
      freqEnd: 34,
      type: "sine",
      attack: 0.02,
      decay: 0.5,
      peak: 0.26,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.45, 1.3, 2.2).input;
    // Orchestral hit: brass-ish stab over a huge impact boom.
    const stab = chordFreqs(0, [0, 2, 4], SCALE_MINOR, 60);
    stab.forEach((freq) => {
      playTone(ctx, dest, {
        freq,
        type: "sawtooth",
        attack: 0.004,
        decay: 0.35,
        peak: 0.12,
        cutoff: 2500,
      });
    });
    playImpact(ctx, dest, {
      bodyFreq: 130,
      bodyEnd: 38,
      bodyDecay: 0.5,
      bodyPeak: 0.55,
      clickFreq: 2200,
      clickPeak: 0.22,
      clickDecay: 0.06,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.5, 2.2, 2).input;
    // Rising arpeggio, then a triumphant chord swell with a sub drop.
    const rise = [0, 2, 4, 7];
    rise.forEach((deg, i) => {
      playTone(ctx, dest, {
        freq: degreeToFreq(deg, SCALE_MINOR, 60),
        type: "sawtooth",
        attack: 0.02,
        decay: 0.5,
        peak: 0.13,
        when: i * 0.13,
        cutoff: 2000,
      });
    });
    const t = rise.length * 0.13;
    const chord = chordFreqs(0, [0, 2, 4], SCALE_MINOR, 60);
    chord.forEach((freq, i) => {
      playTone(ctx, dest, {
        freq,
        type: "sawtooth",
        attack: 0.2,
        decay: 1.6,
        peak: 0.13,
        when: t + i * 0.03,
        cutoff: 2600,
      });
    });
    playTone(ctx, dest, {
      freq: degreeToFreq(0, SCALE_MINOR, 40) / 2,
      freqEnd: degreeToFreq(0, SCALE_MINOR, 40) / 4,
      type: "sine",
      attack: 0.02,
      decay: 1.4,
      peak: 0.3,
      when: t,
    });
  },
};
