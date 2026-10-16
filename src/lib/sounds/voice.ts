// Formant vowel synthesis for the finish variants. Unlike a plain detuned pad, a
// vowel is defined by three resonances at absolute frequencies that do not move
// with pitch, so the same "aah" reads as an "aah" whether it is sung on C3 or C5.

import { scheduleEnvelope, SOURCE_TAIL, type OscType } from "./engine";
import { clamp } from "./scale";

export type Vowel = "aah" | "eeh" | "ooh" | "ohh" | "uh";

export interface FormantSpec {
  freq: number;
  // Relative amplitude; F1 dominates and the tilt falls off roughly -6 dB/octave.
  gain: number;
}

// Resonance bandwidths grow with frequency, as in the human vocal tract. Q is
// derived from these at runtime so the authored value stays the physical one.
const FORMANT_BANDWIDTH_HZ = [60, 90, 150] as const;

// F1/F2/F3 centre frequencies, Peterson & Barney (1952) male averages.
export const VOWEL_FORMANTS: Record<Vowel, readonly [FormantSpec, FormantSpec, FormantSpec]> = {
  // /ɑ/ as in "father"
  aah: [{ freq: 730, gain: 1 }, { freq: 1090, gain: 0.6 }, { freq: 2440, gain: 0.3 }],
  // /i/ as in "beat"
  eeh: [{ freq: 270, gain: 1 }, { freq: 2290, gain: 0.65 }, { freq: 3010, gain: 0.35 }],
  // /u/ as in "boot"
  ooh: [{ freq: 300, gain: 1 }, { freq: 870, gain: 0.5 }, { freq: 2240, gain: 0.25 }],
  // /ɔ/ as in "bought"
  ohh: [{ freq: 570, gain: 1 }, { freq: 840, gain: 0.5 }, { freq: 2410, gain: 0.25 }],
  // /ʌ/ as in "but"
  uh: [{ freq: 640, gain: 1 }, { freq: 1190, gain: 0.55 }, { freq: 2390, gain: 0.28 }],
};

const CENTS_PER_OCTAVE = 1200;

export function centsToRatio(cents: number): number {
  return Math.pow(2, cents / CENTS_PER_OCTAVE);
}

const VOICE_DEFAULTS = {
  singers: 3,
  attack: 0.2,
  hold: 0.3,
  decay: 0.6,
  peak: 0.2,
  vibratoRate: 5.2,
  vibratoDepthCents: 40,
  detuneSpreadCents: 18,
} as const;

// Above this a "section" stops sounding like a few singers and starts costing nodes
// without adding character.
const MAX_SINGERS = 4;

// OscillatorNode exposes no initial phase, so per-singer phase drift is faked by
// nudging each vibrato rate: the singers slowly pull apart and back together.
const VIBRATO_RATE_SPREAD_HZ = 0.3;

export interface VoiceOptions {
  freq: number;
  vowel: Vowel;
  // Optional morph target; the formant centres ramp vowel -> vowelTo.
  vowelTo?: Vowel;
  // Seconds the morph takes. Defaults to the whole note.
  morphTime?: number;
  singers?: number;
  attack?: number;
  hold?: number;
  decay?: number;
  peak?: number;
  when?: number;
  vibratoRate?: number;
  vibratoDepthCents?: number;
  detuneSpreadCents?: number;
  // "square" reads more vocoder-ish; "sawtooth" is the choral default.
  sourceType?: OscType;
  pan?: number;
}

// One pitched vowel: N detuned singers with independent vibrato summed into a
// shared three-bandpass formant bank, then an AHDSR envelope and an optional pan.
// Returns the note length in seconds.
//
// Keep pitched material in the C4-C5 register (rootMidi 60-72). A saw only has
// energy at its harmonics, so down low a formant can land between two of them and
// the vowel goes thin; give low chants a separate sine sub instead of pitching down.
export function playVoice(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: VoiceOptions
): number {
  const {
    freq,
    vowel,
    vowelTo,
    morphTime,
    singers: requestedSingers = VOICE_DEFAULTS.singers,
    attack = VOICE_DEFAULTS.attack,
    hold = VOICE_DEFAULTS.hold,
    decay = VOICE_DEFAULTS.decay,
    peak = VOICE_DEFAULTS.peak,
    when = 0,
    vibratoRate = VOICE_DEFAULTS.vibratoRate,
    vibratoDepthCents = VOICE_DEFAULTS.vibratoDepthCents,
    detuneSpreadCents = VOICE_DEFAULTS.detuneSpreadCents,
    sourceType = "sawtooth",
    pan,
  } = opts;

  const t = ctx.currentTime + when;
  const singers = clamp(Math.round(requestedSingers), 1, MAX_SINGERS);
  const noteLength = attack + hold + decay;
  const morphEnd = t + (morphTime ?? noteLength);
  const stopAt = t + noteLength + SOURCE_TAIL;

  const bankIn = ctx.createGain();
  bankIn.gain.value = 1;

  const envGain = ctx.createGain();
  scheduleEnvelope(envGain.gain, { attack, hold, decay, peak }, t);

  let tail: AudioNode = envGain;
  if (pan !== undefined) {
    const panner = ctx.createStereoPanner();
    panner.pan.value = clamp(pan, -1, 1);
    envGain.connect(panner);
    tail = panner;
  }
  tail.connect(dest);

  const formants = VOWEL_FORMANTS[vowel];
  const morphTargets = vowelTo !== undefined ? VOWEL_FORMANTS[vowelTo] : undefined;

  formants.forEach((formant, i) => {
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = formant.freq / FORMANT_BANDWIDTH_HZ[i];
    band.frequency.setValueAtTime(formant.freq, t);

    const level = ctx.createGain();
    level.gain.setValueAtTime(formant.gain, t);

    if (morphTargets) {
      band.frequency.linearRampToValueAtTime(morphTargets[i].freq, morphEnd);
      level.gain.linearRampToValueAtTime(morphTargets[i].gain, morphEnd);
    }

    bankIn.connect(band);
    band.connect(level);
    level.connect(envGain);
  });

  // Vibrato is additive Hz modulation on top of the base frequency, so the depth
  // has to be converted from the authored cents value.
  const vibratoDepthHz = freq * (centsToRatio(vibratoDepthCents) - 1);

  for (let i = 0; i < singers; i++) {
    // Even spread across ±detuneSpreadCents/2; a lone singer stays dead on pitch.
    const detune =
      singers > 1 ? (i / (singers - 1) - 0.5) * detuneSpreadCents : 0;

    const osc = ctx.createOscillator();
    osc.type = sourceType;
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.setValueAtTime(detune, t);

    const singerGain = ctx.createGain();
    singerGain.gain.value = 1 / singers;
    osc.connect(singerGain);
    singerGain.connect(bankIn);

    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(vibratoRate + i * VIBRATO_RATE_SPREAD_HZ, t);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = vibratoDepthHz;
    lfo.connect(lfoDepth);
    lfoDepth.connect(osc.frequency);

    osc.start(t);
    osc.stop(stopAt);
    lfo.start(t);
    lfo.stop(stopAt);
  }

  return noteLength;
}

// Half-width of the stereo field a chord is fanned across.
const CHORD_PAN_SPREAD = 0.7;

// Sings a whole voicing, spreading the notes across the stereo field so a wide
// chord does not collapse into the centre. Returns the note length in seconds.
export function playVoiceChord(
  ctx: BaseAudioContext,
  dest: AudioNode,
  freqs: number[],
  opts: Omit<VoiceOptions, "freq" | "pan">
): number {
  let noteLength = 0;
  freqs.forEach((freq, i) => {
    const pan =
      freqs.length > 1
        ? (i / (freqs.length - 1) - 0.5) * 2 * CHORD_PAN_SPREAD
        : 0;
    noteLength = playVoice(ctx, dest, { ...opts, freq, pan });
  });
  return noteLength;
}
