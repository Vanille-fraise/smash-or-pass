import { beatSeconds, grid, playDrumPattern } from "../drums";
import { makeStage, playArp, playRiser } from "../engine";
import { chordFreqs, degreeToFreq, SCALE_MINOR } from "../scale";
import type { FinishVariant } from "../types";
import { playVoiceChord } from "../voice";
import { playFinalHit } from "./hit";

// Variant 3 - Neon Triumph. The synthwave cue: gated snares, a saw pluck arp and
// square-wave vocal stabs thrown into a ping-pong delay. Bright and driven rather
// than orchestral.
const BPM = 140;
const ROOT_MIDI = 57; // A3
const CHOIR_ROOT_MIDI = ROOT_MIDI + 12;
const TRIAD = [0, 2, 4];
// Root and fifth only; a third inside a fast stab turns to mud.
const STAB_DEGREES = [0, 4];
// Eight notes at a sixteenth fill the two-beat groove exactly, so the arp is the
// groove's spine rather than something laid over it.
const ARP_DEGREES = [0, 2, 4, 7, 9, 7, 4, 2];
const ARP_SUBDIVISION = 4;
const STAB_BEATS = [0, 1];

const RISER = 0.15;
const GROOVE_BEATS = 2;
// A dotted eighth is the classic synthwave throw time.
const DOTTED_EIGHTH_BEATS = 0.75;

// Deliberately clipped, so the stabs read as vocoder hits and not as a choir.
const STAB_ENVELOPE = { attack: 0.015, hold: 0.05, decay: 0.18, peak: 0.1 };

export const neonTriumph: FinishVariant = {
  id: "neon-triumph",
  name: "Neon Triumph",
  description:
    "Gated snares and a sixteenth-note saw pluck arp under square-wave vocal stabs, thrown into a ping-pong delay.",

  play(ctx) {
    const spb = beatSeconds(BPM);
    const stage = makeStage(ctx, {
      reverb: { wet: 0.3, duration: 0.9 },
      delay: {
        time: spb * DOTTED_EIGHTH_BEATS,
        feedback: 0.4,
        lowpass: 2600,
        wet: 0.35,
        pingPong: true,
      },
    }).input;

    playRiser(ctx, stage, {
      duration: RISER,
      noiseStart: 600,
      noiseEnd: 7000,
      noisePeak: 0.24,
      glideFreq: 220,
      glideEnd: 1400,
      glidePeak: 0.1,
    });

    const groove = playDrumPattern(ctx, stage, {
      bpm: BPM,
      beats: GROOVE_BEATS,
      when: RISER,
      kick: [0, 1.5],
      snare: [1],
      hat: grid(GROOVE_BEATS, ARP_SUBDIVISION),
      // Short decay and a raised centre: the 80s gated snare.
      kit: { snare: { decay: 0.08, peak: 0.42, brightness: 2600 } },
      accent: 1.1,
    });

    const arp = ARP_DEGREES.map((d) =>
      degreeToFreq(d, SCALE_MINOR, CHOIR_ROOT_MIDI)
    );
    playArp(
      ctx,
      stage,
      arp,
      { type: "sawtooth", cutoff: 3000, attack: 0.008, decay: 0.22, peak: 0.12 },
      spb / ARP_SUBDIVISION,
      RISER
    );

    const stab = chordFreqs(0, STAB_DEGREES, SCALE_MINOR, CHOIR_ROOT_MIDI);
    STAB_BEATS.forEach((beat) => {
      playVoiceChord(ctx, stage, stab, {
        ...STAB_ENVELOPE,
        vowel: "eeh",
        sourceType: "square",
        vibratoDepthCents: 12,
        when: RISER + beat * spb,
      });
    });

    playFinalHit(ctx, stage, {
      when: RISER + groove,
      chord: {
        freqs: chordFreqs(0, TRIAD, SCALE_MINOR, ROOT_MIDI),
        cutoff: 3200,
        attack: 0.01,
        decay: 0.6,
        peak: 0.14,
      },
      sub: { freq: 80, end: 38, peak: 0.4 },
      voice: {
        freqs: chordFreqs(0, TRIAD, SCALE_MINOR, CHOIR_ROOT_MIDI),
        vowel: "eeh",
        attack: 0.04,
        hold: 0.18,
        decay: 0.4,
        peak: 0.13,
      },
      crash: { decay: 0.6, peak: 0.28 },
      impact: {
        bodyFreq: 200,
        bodyEnd: 60,
        bodyDecay: 0.2,
        bodyPeak: 0.6,
        clickFreq: 4200,
        clickPeak: 0.22,
        clickDecay: 0.05,
      },
    });
  },
};
