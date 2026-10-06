// Shared Web Audio primitives for the preview sound sets. Every helper takes an
// AudioContext (and usually a destination node) so the style modules can stay
// declarative and compose sounds without touching browser globals directly.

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

export interface ToneOptions {
  freq: number;
  // Optional glide target; ramps exponentially from freq -> freqEnd.
  freqEnd?: number;
  type?: OscType;
  // Envelope timings in seconds, relative to `when`.
  attack?: number;
  decay?: number;
  peak?: number;
  when?: number;
  // Extra sine partials layered on top, expressed as { ratio, level } pairs.
  harmonics?: { ratio: number; level: number }[];
  // Lowpass cutoff applied to the whole voice (undefined = no filter).
  cutoff?: number;
}

export interface NoiseOptions {
  filterType?: BiquadFilterType;
  freqStart: number;
  freqEnd?: number;
  attack?: number;
  decay?: number;
  peak?: number;
  when?: number;
  q?: number;
}

// Short stereo noise impulse used as a convolution reverb tail.
export function makeReverb(
  ctx: AudioContext,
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
export function makeNoise(ctx: AudioContext): AudioBuffer {
  const bufferSize = Math.floor(ctx.sampleRate * 2);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

// A master bus with a dry/wet reverb split. Returns the input node to connect
// voices into, plus the output node already wired to the destination.
export interface Bus {
  input: GainNode;
  wet: number;
}

export function makeBus(ctx: AudioContext, wet = 0.15, reverbDuration = 0.4, decay = 2.5): Bus {
  const input = ctx.createGain();
  input.gain.value = 1;

  const dryGain = ctx.createGain();
  dryGain.gain.value = 1 - wet;
  input.connect(dryGain);
  dryGain.connect(ctx.destination);

  const convolver = ctx.createConvolver();
  convolver.buffer = makeReverb(ctx, reverbDuration, decay);
  const wetGain = ctx.createGain();
  wetGain.gain.value = wet;
  input.connect(convolver);
  convolver.connect(wetGain);
  wetGain.connect(ctx.destination);

  return { input, wet };
}

// One oscillator voice with an AD envelope and optional harmonics/filter.
export function playTone(
  ctx: AudioContext,
  dest: AudioNode,
  opts: ToneOptions
): void {
  const {
    freq,
    freqEnd,
    type = "sine",
    attack = 0.01,
    decay = 0.3,
    peak = 0.3,
    when = 0,
    harmonics,
    cutoff,
  } = opts;
  const t = ctx.currentTime + when;
  const stopAt = t + attack + decay + 0.05;

  // Optional shared lowpass for the whole voice.
  let voiceDest: AudioNode = dest;
  let filter: BiquadFilterNode | undefined;
  if (cutoff !== undefined) {
    filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, t);
    filter.connect(dest);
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
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, spec.end), t + decay);
    }
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.linearRampToValueAtTime(spec.level, t + attack);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    osc.connect(gn);
    gn.connect(voiceDest);
    osc.start(t);
    osc.stop(stopAt);
  }
}

// Filtered-noise voice with a sweeping cutoff and an AD envelope.
export function playNoiseHit(
  ctx: AudioContext,
  dest: AudioNode,
  opts: NoiseOptions
): void {
  const {
    filterType = "lowpass",
    freqStart,
    freqEnd,
    attack = 0.02,
    decay = 0.3,
    peak = 0.4,
    when = 0,
    q = 1,
  } = opts;
  const t = ctx.currentTime + when;

  const source = ctx.createBufferSource();
  source.buffer = makeNoise(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freqStart, t);
  if (freqEnd !== undefined) {
    filter.frequency.linearRampToValueAtTime(freqEnd, t + attack + decay);
  }

  const gn = ctx.createGain();
  gn.gain.setValueAtTime(0.0001, t);
  gn.gain.linearRampToValueAtTime(peak, t + attack);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);

  source.connect(filter);
  filter.connect(gn);
  gn.connect(dest);
  source.start(t);
  source.stop(t + attack + decay + 0.05);
}

// Play one voice setting across a list of frequencies with an optional per-note
// stagger. Handy for chords (stepTime 0) and arpeggios (stepTime > 0).
export function playArp(
  ctx: AudioContext,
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
}

// A percussive impact: a fast-dropping body plus a sharp noise slap. This is the
// foundation for every style's stamp, colored only by register/brightness.
export function playImpact(
  ctx: AudioContext,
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
  } = opts;
  playTone(ctx, dest, {
    freq: bodyFreq,
    freqEnd: bodyEnd,
    type: bodyType,
    attack: 0.003,
    decay: bodyDecay,
    peak: bodyPeak,
    when,
  });
  playNoiseHit(ctx, dest, {
    filterType: "highpass",
    freqStart: clickFreq,
    attack: 0.001,
    decay: clickDecay,
    peak: clickPeak,
    when,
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
}

// A filtered-noise sweep with an airy top layer: the "card flies away" pass.
// Purely non-melodic so it reads as a dismissive gesture, colored per style.
export function playWhoosh(
  ctx: AudioContext,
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
  });
  playNoiseHit(ctx, dest, {
    filterType: "highpass",
    freqStart: airFreq,
    freqEnd: airFreq * 0.4,
    attack: attack * 0.8,
    decay: decay * 0.8,
    peak: airPeak,
    when,
  });
}
