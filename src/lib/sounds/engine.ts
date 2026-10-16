// Shared Web Audio primitives for the preview sound sets. Every helper takes an
// audio context (and usually a destination node) so the style modules can stay
// declarative and compose sounds without touching browser globals directly.
//
// Contexts are typed BaseAudioContext, not AudioContext: OfflineAudioContext is a
// sibling of AudioContext rather than a subclass, and the finish variants are
// covered by a graph-capture test that runs against a mock offline context.

import { clamp } from "./scale";

let globalAudioContext: AudioContext | null = null;

// Lazy singleton AudioContext that resumes itself if the browser suspended it
// (mirrors the behavior of the existing useSoundEffects hook).
export function getAudioContext(): AudioContext {
  if (!globalAudioContext) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as Window & { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    globalAudioContext = new AudioContextClass();
  }
  if (globalAudioContext.state === "suspended") {
    globalAudioContext
      .resume()
      .catch((err) => console.error("Failed to resume AudioContext:", err));
  }
  return globalAudioContext;
}

export type OscType = OscillatorType;

// exponentialRampToValueAtTime cannot target zero, so every gain envelope starts
// and ends here instead.
export const GAIN_FLOOR = 0.0001;

// Sources outlive their envelope by this much so the tail is never clipped.
export const SOURCE_TAIL = 0.05;

export interface EnvelopeSpec {
  // Seconds from the envelope start.
  attack: number;
  // Seconds held at peak before decaying. Omitted/0 gives a plain AD envelope.
  hold?: number;
  decay: number;
  peak: number;
}

// Schedules an AHDSR curve on any AudioParam and returns its total duration.
// The hold anchor is only emitted when hold > 0: an exponential ramp interpolates
// from the previous event, so without the anchor the decay would start immediately
// at the end of the attack and there would be no plateau. With hold === 0 the
// anchor is skipped so the linearRamp and the setValueAtTime never collide on the
// same param at the same instant.
export function scheduleEnvelope(
  param: AudioParam,
  env: EnvelopeSpec,
  t: number
): number {
  const { attack, hold = 0, decay, peak } = env;
  param.setValueAtTime(GAIN_FLOOR, t);
  param.linearRampToValueAtTime(peak, t + attack);
  if (hold > 0) {
    param.setValueAtTime(peak, t + attack + hold);
  }
  param.exponentialRampToValueAtTime(GAIN_FLOOR, t + attack + hold + decay);
  return attack + hold + decay;
}

export interface ToneOptions {
  freq: number;
  // Optional glide target; ramps exponentially from freq -> freqEnd.
  freqEnd?: number;
  // End of the frequency ramp, in seconds from `when`. Defaults to `decay`, which
  // is what every existing caller expects; risers need the glide to span a long
  // attack and so set this explicitly.
  glideTime?: number;
  type?: OscType;
  // Envelope timings in seconds, relative to `when`.
  attack?: number;
  hold?: number;
  decay?: number;
  peak?: number;
  when?: number;
  // Extra sine partials layered on top, expressed as { ratio, level } pairs.
  harmonics?: { ratio: number; level: number }[];
  // Lowpass cutoff applied to the whole voice (undefined = no filter).
  cutoff?: number;
  // StereoPanner position in [-1, 1] (undefined = no panner node).
  pan?: number;
}

export interface NoiseOptions {
  filterType?: BiquadFilterType;
  freqStart: number;
  freqEnd?: number;
  attack?: number;
  hold?: number;
  decay?: number;
  peak?: number;
  when?: number;
  q?: number;
  pan?: number;
}

// Short stereo noise impulse used as a convolution reverb tail.
export function makeReverb(
  ctx: BaseAudioContext,
  duration: number,
  decay: number
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * duration));
  const impulse = ctx.createBuffer(2, length, sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    const stereoOffset = channel === 0 ? 1 : 0.97;
    for (let i = 0; i < length; i++) {
      data[i] =
        (Math.random() * 2 - 1) *
        Math.pow(1 - i / length, decay) *
        stereoOffset;
    }
  }
  return impulse;
}

// Two seconds of white noise, reused by every filtered-noise voice.
export function makeNoise(ctx: BaseAudioContext): AudioBuffer {
  const bufferSize = Math.floor(ctx.sampleRate * 2);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export interface ReverbOptions {
  wet?: number;
  duration?: number;
  decay?: number;
}

type ReverbSpec = Required<ReverbOptions>;

// A dry/wet convolution split from `source` into `sink`. Shared by makeBus (which
// sinks straight to the destination) and makeStage (which sinks into a master gain
// so a limiter can sit after it).
function wireReverb(
  ctx: BaseAudioContext,
  source: AudioNode,
  sink: AudioNode,
  spec: ReverbSpec
): void {
  const dryGain = ctx.createGain();
  dryGain.gain.value = 1 - spec.wet;
  source.connect(dryGain);
  dryGain.connect(sink);

  const convolver = ctx.createConvolver();
  convolver.buffer = makeReverb(ctx, spec.duration, spec.decay);
  const wetGain = ctx.createGain();
  wetGain.gain.value = spec.wet;
  source.connect(convolver);
  convolver.connect(wetGain);
  wetGain.connect(sink);
}

// A master bus with a dry/wet reverb split. Returns the input node to connect
// voices into, plus the output node already wired to the destination.
export interface Bus {
  input: GainNode;
  wet: number;
}

const BUS_DEFAULTS: ReverbSpec = { wet: 0.15, duration: 0.4, decay: 2.5 };

export function makeBus(
  ctx: BaseAudioContext,
  wet = BUS_DEFAULTS.wet,
  reverbDuration = BUS_DEFAULTS.duration,
  decay = BUS_DEFAULTS.decay
): Bus {
  const input = ctx.createGain();
  input.gain.value = 1;
  wireReverb(ctx, input, ctx.destination, {
    wet,
    duration: reverbDuration,
    decay,
  });
  return { input, wet };
}

// Optional stereo pan inserted in front of a voice's own output chain.
function makeVoiceTail(
  ctx: BaseAudioContext,
  dest: AudioNode,
  pan?: number
): AudioNode {
  if (pan === undefined) return dest;
  const panner = ctx.createStereoPanner();
  panner.pan.value = clamp(pan, -1, 1);
  panner.connect(dest);
  return panner;
}

// One oscillator voice with an AD envelope and optional harmonics/filter.
export function playTone(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: ToneOptions
): void {
  const {
    freq,
    freqEnd,
    glideTime,
    type = "sine",
    attack = 0.01,
    hold = 0,
    decay = 0.3,
    peak = 0.3,
    when = 0,
    harmonics,
    cutoff,
    pan,
  } = opts;
  const t = ctx.currentTime + when;
  const stopAt = t + attack + hold + decay + SOURCE_TAIL;

  const tail = makeVoiceTail(ctx, dest, pan);

  // Optional shared lowpass for the whole voice.
  let voiceDest: AudioNode = tail;
  if (cutoff !== undefined) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, t);
    filter.connect(tail);
    voiceDest = filter;
  }

  // Each partial keeps its own start/end so the glide stays in tune: the
  // fundamental goes freq -> freqEnd, harmonics scale by their ratio.
  const partialSpecs: { type: OscType; start: number; end?: number; level: number }[] = [
    { type, start: freq, end: freqEnd, level: peak },
  ];
  if (harmonics) {
    for (const h of harmonics) {
      partialSpecs.push({
        type: "sine",
        start: freq * h.ratio,
        end: freqEnd !== undefined ? freqEnd * h.ratio : undefined,
        level: peak * h.level,
      });
    }
  }

  for (const spec of partialSpecs) {
    const osc = ctx.createOscillator();
    const gn = ctx.createGain();
    osc.type = spec.type;
    osc.frequency.setValueAtTime(spec.start, t);
    if (spec.end !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(1, spec.end),
        t + (glideTime ?? decay)
      );
    }
    scheduleEnvelope(gn.gain, { attack, hold, decay, peak: spec.level }, t);
    osc.connect(gn);
    gn.connect(voiceDest);
    osc.start(t);
    osc.stop(stopAt);
  }
}

// Filtered-noise voice with a sweeping cutoff and an AD envelope.
export function playNoiseHit(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: NoiseOptions
): void {
  const {
    filterType = "lowpass",
    freqStart,
    freqEnd,
    attack = 0.02,
    hold = 0,
    decay = 0.3,
    peak = 0.4,
    when = 0,
    q = 1,
    pan,
  } = opts;
  const t = ctx.currentTime + when;

  const source = ctx.createBufferSource();
  source.buffer = makeNoise(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freqStart, t);
  if (freqEnd !== undefined) {
    filter.frequency.linearRampToValueAtTime(freqEnd, t + attack + hold + decay);
  }

  const gn = ctx.createGain();
  scheduleEnvelope(gn.gain, { attack, hold, decay, peak }, t);

  source.connect(filter);
  filter.connect(gn);
  gn.connect(makeVoiceTail(ctx, dest, pan));
  source.start(t);
  source.stop(t + attack + hold + decay + SOURCE_TAIL);
}

// Play one voice setting across a list of frequencies with an optional per-note
// stagger. Handy for chords (stepTime 0) and arpeggios (stepTime > 0).
export function playArp(
  ctx: BaseAudioContext,
  dest: AudioNode,
  freqs: number[],
  opts: Omit<ToneOptions, "freq" | "when">,
  stepTime = 0,
  startWhen = 0
): void {
  freqs.forEach((freq, i) =>
    playTone(ctx, dest, { ...opts, freq, when: startWhen + i * stepTime })
  );
}

export interface ImpactOptions {
  // Pitched "thud" body that drops from bodyFreq -> bodyEnd.
  bodyFreq?: number;
  bodyEnd?: number;
  bodyDecay?: number;
  bodyPeak?: number;
  bodyType?: OscType;
  // Short highpassed noise "slap" that gives the transient its bite.
  clickFreq?: number;
  clickPeak?: number;
  clickDecay?: number;
  when?: number;
  pan?: number;
}

// A percussive impact: a fast-dropping body plus a sharp noise slap. This is the
// foundation for every style's stamp, colored only by register/brightness.
export function playImpact(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: ImpactOptions = {}
): void {
  const {
    bodyFreq = 190,
    bodyEnd = 60,
    bodyDecay = 0.22,
    bodyPeak = 0.5,
    bodyType = "sine",
    clickFreq = 2400,
    clickPeak = 0.2,
    clickDecay = 0.045,
    when = 0,
    pan,
  } = opts;
  playTone(ctx, dest, {
    freq: bodyFreq,
    freqEnd: bodyEnd,
    type: bodyType,
    attack: 0.003,
    decay: bodyDecay,
    peak: bodyPeak,
    when,
    pan,
  });
  playNoiseHit(ctx, dest, {
    filterType: "highpass",
    freqStart: clickFreq,
    attack: 0.001,
    decay: clickDecay,
    peak: clickPeak,
    when,
    pan,
  });
}

export interface WhooshOptions {
  freqStart?: number;
  freqEnd?: number;
  peak?: number;
  attack?: number;
  decay?: number;
  q?: number;
  // Bright "air" layer riding on top of the body sweep.
  airPeak?: number;
  airFreq?: number;
  when?: number;
  pan?: number;
}

// A filtered-noise sweep with an airy top layer: the "card flies away" pass.
// Purely non-melodic so it reads as a dismissive gesture, colored per style.
export function playWhoosh(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: WhooshOptions = {}
): void {
  const {
    freqStart = 1400,
    freqEnd = 320,
    peak = 0.3,
    attack = 0.04,
    decay = 0.26,
    q = 1.1,
    airPeak = 0.1,
    airFreq = 3600,
    when = 0,
    pan,
  } = opts;
  playNoiseHit(ctx, dest, {
    filterType: "bandpass",
    freqStart,
    freqEnd,
    attack,
    decay,
    peak,
    q,
    when,
    pan,
  });
  playNoiseHit(ctx, dest, {
    filterType: "highpass",
    freqStart: airFreq,
    freqEnd: airFreq * 0.4,
    attack: attack * 0.8,
    decay: decay * 0.8,
    peak: airPeak,
    when,
    pan,
  });
}

export interface RiserOptions {
  // Total swell length; both layers peak at the end of it.
  duration?: number;
  noiseStart?: number;
  noiseEnd?: number;
  noisePeak?: number;
  // Rising pitched glide underneath the noise. Set glidePeak to 0 to omit it.
  glideFreq?: number;
  glideEnd?: number;
  glidePeak?: number;
  q?: number;
  when?: number;
  pan?: number;
}

const RISER_DEFAULTS = {
  duration: 0.5,
  noiseStart: 420,
  noiseEnd: 6000,
  noisePeak: 0.22,
  glideFreq: 180,
  glideEnd: 900,
  glidePeak: 0.12,
  q: 1.2,
} as const;

// How quickly the swell is cut off once it reaches its peak, so it hands over to
// the downbeat instead of blurring into it.
const RISER_RELEASE = 0.04;

// The classic pre-drop swell: an upward bandpass noise sweep plus a rising pitch
// glide. Returns the duration so callers know where the groove starts.
export function playRiser(
  ctx: BaseAudioContext,
  dest: AudioNode,
  opts: RiserOptions = {}
): number {
  const {
    duration = RISER_DEFAULTS.duration,
    noiseStart = RISER_DEFAULTS.noiseStart,
    noiseEnd = RISER_DEFAULTS.noiseEnd,
    noisePeak = RISER_DEFAULTS.noisePeak,
    glideFreq = RISER_DEFAULTS.glideFreq,
    glideEnd = RISER_DEFAULTS.glideEnd,
    glidePeak = RISER_DEFAULTS.glidePeak,
    q = RISER_DEFAULTS.q,
    when = 0,
    pan,
  } = opts;

  playNoiseHit(ctx, dest, {
    filterType: "bandpass",
    freqStart: noiseStart,
    freqEnd: noiseEnd,
    attack: duration,
    decay: RISER_RELEASE,
    peak: noisePeak,
    q,
    when,
    pan,
  });

  if (glidePeak > 0) {
    playTone(ctx, dest, {
      freq: glideFreq,
      freqEnd: glideEnd,
      glideTime: duration,
      type: "sawtooth",
      attack: duration,
      decay: RISER_RELEASE,
      peak: glidePeak,
      cutoff: glideEnd * 2,
      when,
      pan,
    });
  }

  return duration;
}

export interface DelayOptions {
  time?: number;
  feedback?: number;
  // Lowpass inside the feedback loop so each repeat darkens instead of getting harsh.
  lowpass?: number;
  wet?: number;
  // Alternating left/right echoes rather than a single mono delay line.
  pingPong?: boolean;
}

export interface LimiterOptions {
  threshold?: number;
  knee?: number;
  ratio?: number;
  attack?: number;
  release?: number;
}

export interface StageOptions {
  master?: number;
  reverb?: false | ReverbOptions;
  delay?: DelayOptions;
  limiter?: false | LimiterOptions;
}

export interface Stage {
  // Connect every voice and drum into this node.
  input: GainNode;
}

const STAGE_DEFAULTS = {
  master: 0.9,
  reverb: { wet: 0.35, duration: 1.1, decay: 2.2 },
  limiter: { threshold: -6, knee: 0, ratio: 12, attack: 0.003, release: 0.15 },
} as const;

const DELAY_DEFAULTS = {
  time: 0.3,
  feedback: 0.35,
  lowpass: 2600,
  wet: 0.3,
  pingPong: false,
} as const;

// DelayNode needs its maximum delay time fixed at creation.
const MAX_DELAY_TIME = 1.5;

// A master chain for dense one-shot arrangements: dry/reverb split, an optional
// parallel feedback delay, a master gain and a limiter. The limiter is what lets a
// finish variant stack a drum kit plus a whole choir without clipping.
export function makeStage(
  ctx: BaseAudioContext,
  opts: StageOptions = {}
): Stage {
  const {
    master: masterLevel = STAGE_DEFAULTS.master,
    reverb = STAGE_DEFAULTS.reverb,
    delay,
    limiter = STAGE_DEFAULTS.limiter,
  } = opts;

  const input = ctx.createGain();
  input.gain.value = 1;

  const master = ctx.createGain();
  master.gain.value = masterLevel;

  if (reverb === false) {
    input.connect(master);
  } else {
    wireReverb(ctx, input, master, {
      wet: reverb.wet ?? STAGE_DEFAULTS.reverb.wet,
      duration: reverb.duration ?? STAGE_DEFAULTS.reverb.duration,
      decay: reverb.decay ?? STAGE_DEFAULTS.reverb.decay,
    });
  }

  if (delay) {
    wireDelay(ctx, input, master, {
      time: delay.time ?? DELAY_DEFAULTS.time,
      feedback: delay.feedback ?? DELAY_DEFAULTS.feedback,
      lowpass: delay.lowpass ?? DELAY_DEFAULTS.lowpass,
      wet: delay.wet ?? DELAY_DEFAULTS.wet,
      pingPong: delay.pingPong ?? DELAY_DEFAULTS.pingPong,
    });
  }

  if (limiter === false) {
    master.connect(ctx.destination);
  } else {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = limiter.threshold ?? STAGE_DEFAULTS.limiter.threshold;
    comp.knee.value = limiter.knee ?? STAGE_DEFAULTS.limiter.knee;
    comp.ratio.value = limiter.ratio ?? STAGE_DEFAULTS.limiter.ratio;
    comp.attack.value = limiter.attack ?? STAGE_DEFAULTS.limiter.attack;
    comp.release.value = limiter.release ?? STAGE_DEFAULTS.limiter.release;
    master.connect(comp);
    comp.connect(ctx.destination);
  }

  return { input };
}

// Feedback delay from `source` into `sink`. In ping-pong mode only the left line
// receives the dry send and each line's echo feeds the opposite line, so repeats
// alternate sides instead of staying centered.
function wireDelay(
  ctx: BaseAudioContext,
  source: AudioNode,
  sink: AudioNode,
  spec: Required<DelayOptions>
): void {
  const send = ctx.createGain();
  send.gain.value = spec.wet;
  source.connect(send);

  const makeLine = () => {
    const line = ctx.createDelay(MAX_DELAY_TIME);
    line.delayTime.value = spec.time;
    const damp = ctx.createBiquadFilter();
    damp.type = "lowpass";
    damp.frequency.value = spec.lowpass;
    const feedback = ctx.createGain();
    feedback.gain.value = spec.feedback;
    return { line, damp, feedback };
  };

  if (!spec.pingPong) {
    const { line, damp, feedback } = makeLine();
    send.connect(line);
    line.connect(damp);
    damp.connect(feedback);
    feedback.connect(line);
    line.connect(sink);
    return;
  }

  const left = makeLine();
  const right = makeLine();
  const merger = ctx.createChannelMerger(2);

  send.connect(left.line);
  // Left echo -> right line, right echo -> left line.
  left.line.connect(right.damp);
  right.damp.connect(right.feedback);
  right.feedback.connect(right.line);
  right.line.connect(left.damp);
  left.damp.connect(left.feedback);
  left.feedback.connect(left.line);

  left.line.connect(merger, 0, 0);
  right.line.connect(merger, 0, 1);
  merger.connect(sink);
}
