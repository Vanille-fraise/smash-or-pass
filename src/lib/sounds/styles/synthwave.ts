import { makeBus, playArp, playImpact, playTone, playWhoosh } from "../engine";
import { chordFreqs, degreeToFreq, evolvingCenter, evolvingUnit, SCALE_MINOR } from "../scale";
import type { SoundStyle } from "../types";

const CURVE = { start: 0, range: 12, k: 12 };

// Style 7 - Synthwave: retro-80s detuned saw/square plucks through a sweeping
// lowpass, punchy and bright with a moderate gated-style space.
export const synthwave: SoundStyle = {
  id: "synthwave",
  name: "Synthwave",
  description: "Retro-80s detuned saw plucks with a bright sweeping filter.",

  playLike(ctx, index) {
    const dest = makeBus(ctx, 0.3, 0.7, 2.5).input;
    const deg = Math.round(evolvingCenter(index, CURVE));
    const u = evolvingUnit(index, CURVE);
    const cutoff = 900 + 2600 * u;
    const freqs = chordFreqs(deg, [0, 2, 4], SCALE_MINOR, 57);

    freqs.forEach((freq, i) => {
      playTone(ctx, dest, {
        freq,
        type: "sawtooth",
        attack: 0.005,
        decay: 0.35 + 0.2 * u,
        peak: 0.14 - i * 0.02,
        when: i * 0.012,
        cutoff,
      });
      playTone(ctx, dest, {
        freq: freq * 1.008,
        type: "square",
        attack: 0.006,
        decay: 0.3 + 0.2 * u,
        peak: 0.06,
        when: i * 0.012,
        cutoff,
      });
    });
    playTone(ctx, dest, {
      freq: degreeToFreq(deg - 4, SCALE_MINOR, 45) / 2,
      type: "sine",
      attack: 0.01,
      decay: 0.5,
      peak: 0.2,
    });
  },

  playPass(ctx) {
    const dest = makeBus(ctx, 0.2, 0.5, 2.5).input;
    playWhoosh(ctx, dest, {
      freqStart: 2200,
      freqEnd: 420,
      peak: 0.3,
      attack: 0.03,
      decay: 0.26,
      q: 1.3,
      airPeak: 0.12,
      airFreq: 5200,
    });
  },

  playStamp(ctx) {
    const dest = makeBus(ctx, 0.2, 0.45, 2.5).input;
    // Gated-snare style impact: square body + bright slap.
    playImpact(ctx, dest, {
      bodyFreq: 240,
      bodyEnd: 80,
      bodyDecay: 0.16,
      bodyPeak: 0.42,
      bodyType: "square",
      clickFreq: 4200,
      clickPeak: 0.22,
      clickDecay: 0.05,
    });
  },

  playFinish(ctx) {
    const dest = makeBus(ctx, 0.35, 1.0, 2.2).input;
    const run = [0, 2, 4, 7];
    playArp(
      ctx,
      dest,
      run.map((d) => degreeToFreq(d, SCALE_MINOR, 60)),
      { type: "sawtooth", attack: 0.01, decay: 0.4, peak: 0.14, cutoff: 2600 },
      0.1
    );
    const t = run.length * 0.1;
    playArp(
      ctx,
      dest,
      chordFreqs(0, [0, 2, 4], SCALE_MINOR, 60),
      { type: "sawtooth", attack: 0.08, decay: 1.0, peak: 0.12, cutoff: 3000 },
      0,
      t
    );
    playTone(ctx, dest, {
      freq: degreeToFreq(0, SCALE_MINOR, 45) / 2,
      type: "sine",
      attack: 0.02,
      decay: 1.0,
      peak: 0.24,
      when: t,
    });
  },
};
