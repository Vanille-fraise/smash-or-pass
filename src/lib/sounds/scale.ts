// Musical + evolution math shared by every preview sound style. Keeping the
// "function scaling" here means all six styles evolve along the same family of
// curves, differing only by scale, range and rate constants.

export const SCALE_MAJOR = [0, 2, 4, 5, 7, 9, 11];
export const SCALE_MINOR = [0, 2, 3, 5, 7, 8, 10];
// Major pentatonic: no semitone clashes, so stacked notes always sound pleasant.
export const SCALE_PENTATONIC = [0, 2, 4, 7, 9];

const A4 = 440;

// Convert a scale degree (can be negative or beyond one octave) to a frequency.
// `degree` 0 == the root at `rootMidi`'s octave. Fractional degrees are rounded
// to the nearest scale step, so callers can feed an evolving (asymptotic) value
// directly and always land on an in-scale note.
export function degreeToFreq(
  degree: number,
  intervals: number[] = SCALE_MAJOR,
  rootMidi = 60
): number {
  const perOctave = intervals.length;
  const step = Math.round(degree);
  const normDegree = ((step % perOctave) + perOctave) % perOctave;
  const octave = Math.floor(step / perOctave);
  const semitones = intervals[normDegree] + octave * 12;
  const midi = rootMidi + semitones;
  return A4 * Math.pow(2, (midi - 69) / 12);
}

// Build an N-note chord stacked in scale steps from a root degree.
// `steps` are scale-degree offsets, e.g. [0, 2, 4] == triad.
export function chordFreqs(
  rootDegree: number,
  steps: number[],
  intervals: number[] = SCALE_MAJOR,
  rootMidi = 60
): number[] {
  return steps.map((s) => degreeToFreq(rootDegree + s, intervals, rootMidi));
}

export interface EvolutionCurve {
  // Value at index 0.
  start: number;
  // Total range the curve asymptotically approaches.
  range: number;
  // Rate constant; larger k == slower, later plateau.
  k: number;
}

// Asymptotic rise: climbs quickly at first then plateaus, so consecutive plays
// evolve smoothly and never run off the top of the register.
export function evolvingCenter(index: number, curve: EvolutionCurve): number {
  const i = Math.max(0, index);
  return curve.start + (curve.range * i) / (i + curve.k);
}

// Normalized 0..1 progress along the same asymptotic curve, handy for driving
// timbre (brightness, reverb, layer count) alongside pitch.
export function evolvingUnit(index: number, curve: EvolutionCurve): number {
  const i = Math.max(0, index);
  return i / (i + curve.k);
}

// Clamp a number into [min, max].
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
