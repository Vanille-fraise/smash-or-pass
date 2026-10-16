"use client";

import { useEffect, useRef, useState } from "react";
import { mixPalette, normalizePalette } from "../lib/ambientPalette";
import { AMBIENT_COLOR_TRANSITION_MS } from "../lib/constants";
import { easeInOutCubic } from "../lib/easing";

interface DynamicBackgroundProps {
  colors: string[];
  velocity: number;
}

// Hand-tuned values for optimal visual effect (2024-12-20)
const OPACITY = 0.12;
const BLUR = 15;
const GRADIENT_SIZE = 160;
const FADE_STOP = 35;
const ELLIPSE_SIZE = 120;
const DEFAULT_PLAYBACK_RATE = 1;
const MAX_PLAYBACK_RATE = 3;

const getPlaybackRate = (velocity: number): number => {
  if (!Number.isFinite(velocity)) {
    return DEFAULT_PLAYBACK_RATE;
  }

  const normalizedVelocity = Math.min(Math.max(velocity, 0), 1);
  return Math.min(
    DEFAULT_PLAYBACK_RATE + normalizedVelocity * 2,
    MAX_PLAYBACK_RATE,
  );
};

// The seven spots, their positions and their two opacity tiers. Only the colors
// are parameters, so repainting this every frame cannot move or resize anything.
const buildMeshGradient = (c: string[]): string => {
  if (c.length === 0) return "";

  const opHex = Math.round(OPACITY * 255)
    .toString(16)
    .padStart(2, "0");
  const opHex2 = Math.round(OPACITY * 0.8 * 255)
    .toString(16)
    .padStart(2, "0");

  return `
        radial-gradient(ellipse ${ELLIPSE_SIZE}% ${ELLIPSE_SIZE * 0.6}% at 20% 30%, ${c[0]}${opHex} 0%, transparent ${FADE_STOP}%),
        radial-gradient(ellipse ${ELLIPSE_SIZE * 0.75}% ${ELLIPSE_SIZE}% at 80% 20%, ${c[1]}${opHex} 0%, transparent ${FADE_STOP}%),
        radial-gradient(ellipse ${ELLIPSE_SIZE * 0.9}% ${ELLIPSE_SIZE * 0.75}% at 70% 80%, ${c[2]}${opHex} 0%, transparent ${FADE_STOP}%),
        radial-gradient(ellipse ${ELLIPSE_SIZE * 0.6}% ${ELLIPSE_SIZE * 0.9}% at 30% 70%, ${c[1]}${opHex2} 0%, transparent ${FADE_STOP}%),
        radial-gradient(ellipse ${ELLIPSE_SIZE * 1.1}% ${ELLIPSE_SIZE * 0.5}% at 50% 50%, ${c[0]}${opHex2} 0%, transparent ${FADE_STOP + 10}%),
        radial-gradient(ellipse ${ELLIPSE_SIZE * 0.5}% ${ELLIPSE_SIZE * 1.1}% at 10% 90%, ${c[2]}${opHex2} 0%, transparent ${FADE_STOP}%),
        radial-gradient(ellipse ${ELLIPSE_SIZE * 0.75}% ${ELLIPSE_SIZE * 0.6}% at 90% 60%, ${c[0]}${opHex2} 0%, transparent ${FADE_STOP}%)
    `;
};

export default function DynamicBackground({
  colors,
  velocity,
}: DynamicBackgroundProps) {
  const meshRef = useRef<HTMLDivElement>(null);
  // What is on screen right now, which is where the next blend starts from, so
  // retargeting mid-transition continues from the visible color instead of
  // snapping back to the previous palette.
  const shownRef = useRef<string[]>([]);
  const frameRef = useRef<number | null>(null);
  // React paints the very first frame and then leaves the property alone: this
  // string never changes, so its style diff never overwrites the frames the
  // blending effect below writes.
  const [initialGradient] = useState(() =>
    buildMeshGradient(normalizePalette(colors)),
  );

  useEffect(() => {
    const rate = getPlaybackRate(velocity);
    meshRef.current?.getAnimations().forEach((anim) => {
      anim.playbackRate = rate;
    });
    // `colors` is a dependency because an empty palette renders no mesh at
    // all, so the ref is null and the rate has to be reapplied once colors
    // arrive - a velocity that never changes would not re-run this.
  }, [velocity, colors]);

  useEffect(() => {
    const mesh = meshRef.current;
    const target = normalizePalette(colors);
    if (!mesh || target.length === 0) return;

    const paint = (palette: string[]) => {
      shownRef.current = palette;
      mesh.style.background = buildMeshGradient(palette);
    };

    const from = shownRef.current.length > 0 ? shownRef.current : target;
    if (from.join() === target.join()) {
      paint(target);
      return;
    }

    const start = performance.now();
    const step = (now: number) => {
      // Clamped at both ends: the first callback can carry a timestamp older
      // than `start` when the effect lands inside an already-scheduled frame.
      const t = Math.min(Math.max((now - start) / AMBIENT_COLOR_TRANSITION_MS, 0), 1);
      paint(mixPalette(from, target, easeInOutCubic(t)));
      frameRef.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    frameRef.current = requestAnimationFrame(step);

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    };
  }, [colors]);

  if (!colors || colors.length === 0) return null;

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-[-100]">
      <div
        ref={meshRef}
        className="absolute animate-mesh-drift"
        style={{
          background: initialGradient,
          inset: `-${(GRADIENT_SIZE - 100) / 2}%`,
          width: `${GRADIENT_SIZE}%`,
          height: `${GRADIENT_SIZE}%`,
          filter: BLUR > 0 ? `blur(${BLUR}px)` : undefined,
        }}
      />
    </div>
  );
}

/*
 * DEBUG PANEL - Uncomment to tune values interactively
 *
 * import { useState } from "react";
 *
 * // Add inside component, replace constants with state:
 * const [opacity, setOpacity] = useState(0.10);
 * const [blur, setBlur] = useState(15);
 * const [gradientSize, setGradientSize] = useState(160);
 * const [fadeStop, setFadeStop] = useState(35);
 * const [ellipseSize, setEllipseSize] = useState(120);
 *
 * // Add inside return, after mesh div:
 * <div
 *     className="fixed right-0 top-1/2 -translate-y-1/2 bg-black/80 text-white p-3 rounded-l-lg pointer-events-auto z-50 text-xs w-48"
 *     style={{ fontSize: '11px' }}
 * >
 *     <div className="font-bold mb-2">Background Tuner</div>
 *     <label className="block mb-2">
 *         Opacity: {opacity.toFixed(2)}
 *         <input type="range" min="0.05" max="0.5" step="0.01" value={opacity}
 *             onChange={e => setOpacity(parseFloat(e.target.value))} className="w-full" />
 *     </label>
 *     <label className="block mb-2">
 *         Blur: {blur}px
 *         <input type="range" min="0" max="100" step="5" value={blur}
 *             onChange={e => setBlur(parseInt(e.target.value))} className="w-full" />
 *     </label>
 *     <label className="block mb-2">
 *         Layer Size: {gradientSize}%
 *         <input type="range" min="100" max="400" step="10" value={gradientSize}
 *             onChange={e => setGradientSize(parseInt(e.target.value))} className="w-full" />
 *     </label>
 *     <label className="block mb-2">
 *         Fade Stop: {fadeStop}%
 *         <input type="range" min="20" max="80" step="5" value={fadeStop}
 *             onChange={e => setFadeStop(parseInt(e.target.value))} className="w-full" />
 *     </label>
 *     <label className="block mb-2">
 *         Ellipse Size: {ellipseSize}%
 *         <input type="range" min="30" max="150" step="5" value={ellipseSize}
 *             onChange={e => setEllipseSize(parseInt(e.target.value))} className="w-full" />
 *     </label>
 *     <div className="mt-2 p-1 bg-white/10 rounded text-xs font-mono">
 *         opacity: {opacity}<br/>blur: {blur}<br/>size: {gradientSize}<br/>fade: {fadeStop}<br/>ellipse: {ellipseSize}
 *     </div>
 * </div>
 */
