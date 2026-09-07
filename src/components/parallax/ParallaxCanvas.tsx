"use client";

// Self-contained parallax image surface.
//
// This is the production render core extracted from the dev preview card. It
// owns everything about the animated image: the Three.js scene, the pointer
// driven depth shift, the idle auto-orbit, the ambient hologram float and the
// soft subject shadow. It deliberately knows NOTHING about swiping, dragging the
// card body, stamps, emoji or sound - the surrounding card (SwipeCard in
// production, ParallaxSwipeCard in the preview) keeps owning those.
//
// When `precomputed` is supplied (production: the scalars the Modal pipeline
// stored in card_images) the getImageData statistics passes are skipped entirely
// and the grading uniforms are derived straight from the stored numbers, which
// keeps card entry light on old phones. Without it (the dev preview, which loads
// loose local files) the stats are computed from the pixels as before.

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import styles from "./ParallaxCanvas.module.css";
import {
    DEFAULT_EDGE_JUMP_SMOOTH,
    DEFAULT_EDGE_SMOOTH_CELLS,
    FLOAT_BASE_CUTOUT,
    FLOAT_BASE_SCENE,
    STRENGTH_HOVER,
    STRENGTH_ORBIT,
    type ColorAlgorithm,
    type MotionParams,
    type ParallaxCardKind,
} from "../../lib/parallaxPreview";
import type { CardColorStats } from "../../types";
import {
    computeDepthStats,
    computeEdgeJump,
    computeImageStats,
    deriveGradingUniforms,
    disposeParallaxScene,
    edgeSmoothLod,
    imageStatsFromWire,
    initParallaxScene,
    loadImage,
    type GradingUniforms,
    type ThreeObjects,
} from "./parallaxCore";

export type ParallaxPrecomputed = {
    colorStats?: CardColorStats | null;
    depthMin: number;
    depthRange: number;
    edgeJump?: number | null;
};

export type ParallaxCanvasProps = {
    imageSrc: string;
    depthSrc?: string;
    kind: ParallaxCardKind;
    params: MotionParams;
    colorAlgorithm: ColorAlgorithm;
    invertDepth: boolean;
    precomputed?: ParallaxPrecomputed;
    showSubjectShadow?: boolean;
    edgeSmoothCells?: number;
    edgeJumpSmooth?: number;
    className?: string;
};

export default function ParallaxCanvas({
    imageSrc,
    depthSrc,
    kind,
    params,
    colorAlgorithm,
    invertDepth,
    precomputed,
    showSubjectShadow = false,
    edgeSmoothCells = DEFAULT_EDGE_SMOOTH_CELLS,
    edgeJumpSmooth = DEFAULT_EDGE_JUMP_SMOOTH,
    className,
}: ParallaxCanvasProps) {
    const rootRef = useRef<HTMLDivElement | null>(null);
    const floatLayerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const subjectShadowRef = useRef<HTMLDivElement | null>(null);
    const threeRef = useRef<ThreeObjects | null>(null);
    // Derived grading memoized per scene + algorithm (stats are per image).
    const gradingCache = useRef<{
        three: ThreeObjects | null;
        algorithm: ColorAlgorithm | null;
        uniforms: GradingUniforms | null;
    }>({ three: null, algorithm: null, uniforms: null });
    const [loadError, setLoadError] = useState<string | null>(null);

    // Every algorithm renders in linear light and re-encodes to sRGB on output,
    // except "linear" which writes straight to the canvas (the legacy dark look).
    const encodeOutput = colorAlgorithm !== "linear";

    // Live values read by the frame loop without re-registering it.
    const propsRef = useRef({ params, invertDepth, colorAlgorithm, kind, edgeSmoothCells, edgeJumpSmooth });
    useEffect(() => {
        propsRef.current = { params, invertDepth, colorAlgorithm, kind, edgeSmoothCells, edgeJumpSmooth };
    });

    // precomputed is stable per card; hold it in a ref so the scene effect can
    // depend only on the image/depth sources and the shader variant.
    const precomputedRef = useRef(precomputed);
    useEffect(() => {
        precomputedRef.current = precomputed;
    }, [precomputed]);

    // Pointer-driven tilt: hover over the surface steers the parallax, anywhere
    // else (and on leave/blur) the idle auto-orbit takes back over. Window-level
    // so it still tracks the pointer while the surrounding card drags it around.
    const motion = useRef({
        tilt: { x: 0, y: 0 },
        tiltTarget: { x: 0, y: 0 },
        hovering: false,
        strength: STRENGTH_ORBIT as number,
        orbitPhase: 0,
        floatPos: { x: 0, y: 0 },
    });

    useEffect(() => {
        const rootEl = rootRef.current;
        if (!rootEl) return;

        const onPointerMove = (event: PointerEvent) => {
            const rect = rootEl.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) return;
            const m = motion.current;
            const inside =
                event.clientX >= rect.left &&
                event.clientX <= rect.right &&
                event.clientY >= rect.top &&
                event.clientY <= rect.bottom;
            if (inside) {
                m.tiltTarget.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
                m.tiltTarget.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
                m.hovering = true;
            } else {
                m.tiltTarget.x = 0;
                m.tiltTarget.y = 0;
                m.hovering = false;
            }
        };
        const reset = () => {
            const m = motion.current;
            m.tiltTarget.x = 0;
            m.tiltTarget.y = 0;
            m.hovering = false;
        };

        window.addEventListener("pointermove", onPointerMove, { passive: true });
        window.addEventListener("pointerleave", reset);
        window.addEventListener("blur", reset);
        return () => {
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerleave", reset);
            window.removeEventListener("blur", reset);
        };
    }, []);

    // --- Three.js scene setup -------------------------------------------------
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        let cancelled = false;
        let three: ThreeObjects | null = null;

        (async () => {
            try {
                const [fgImg, depthImg] = await Promise.all([
                    loadImage(imageSrc),
                    depthSrc ? loadImage(depthSrc) : Promise.resolve(null),
                ]);
                if (cancelled) return;
                // Clear any stale error from a previous source once the new assets
                // start loading. Deferred (post-await) so it never fires a
                // synchronous cascading render inside the effect body.
                setLoadError(null);

                const pc = precomputedRef.current;
                // With precomputed scalars we never touch getImageData; without
                // them we measure the pixels exactly like the pipeline did.
                const depthStats = pc
                    ? { min: pc.depthMin, range: pc.depthRange }
                    : depthImg
                        ? computeDepthStats(depthImg)
                        : { min: 0, range: 1 };
                const imageStats = pc ? imageStatsFromWire(pc.colorStats) : computeImageStats(fgImg);
                // Per-image term of the artifact predictor: prefer the scalar the
                // pipeline stored; without it measure the pixels exactly like the
                // pipeline did (dev preview, or rows not yet backfilled).
                const edgeJump =
                    typeof pc?.edgeJump === "number"
                        ? pc.edgeJump
                        : depthImg
                            ? computeEdgeJump(depthImg, propsRef.current.kind !== "scene")
                            : 0;

                three = initParallaxScene({
                    canvas,
                    fgImg,
                    depthImg,
                    stats: imageStats,
                    depthMin: depthStats.min,
                    depthRange: depthStats.range,
                    edgeJump,
                    edgeSmoothCells: propsRef.current.edgeSmoothCells,
                    edgeJumpSmooth: propsRef.current.edgeJumpSmooth,
                    encodeOutput,
                });
                threeRef.current = three;
            } catch (error) {
                if (!cancelled) {
                    setLoadError(error instanceof Error ? error.message : "Failed to load card");
                }
            }
        })();

        return () => {
            cancelled = true;
            if (three) {
                disposeParallaxScene(three);
                threeRef.current = null;
            }
        };
    }, [imageSrc, depthSrc, encodeOutput]);

    // --- Frame loop: orbit + depth shift + ambient float + shadow -------------
    useEffect(() => {
        let rafId = 0;
        let last = performance.now();

        const frame = (now: number) => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const t = now / 1000;
            const m = motion.current;
            const { params, invertDepth, colorAlgorithm, kind, edgeSmoothCells, edgeJumpSmooth } = propsRef.current;
            const isCutout = kind !== "scene";

            // Auto-orbit whenever the pointer is not steering the surface.
            const orbiting = !m.hovering;
            m.orbitPhase += dt * params.speed;
            if (orbiting) {
                m.tiltTarget.x = params.orbitAmp * 0.7 * Math.cos(m.orbitPhase * 0.9);
                m.tiltTarget.y = params.orbitAmp * 0.5 * Math.sin(m.orbitPhase * 1.4);
            }

            // Parallax strength: stronger orbiting, gentle hovered, eased between.
            const strengthTarget = m.hovering ? STRENGTH_HOVER : STRENGTH_ORBIT;
            m.strength += (strengthTarget - m.strength) * (1 - Math.exp(-6 * dt));

            const eTilt = Math.exp(-8 * dt);
            m.tilt.x = m.tilt.x * eTilt + m.tiltTarget.x * (1 - eTilt);
            m.tilt.y = m.tilt.y * eTilt + m.tiltTarget.y * (1 - eTilt);

            // Depth parallax rendering.
            const three = threeRef.current;
            if (three) {
                const uniforms = three.material.uniforms;
                uniforms.uInvert.value = invertDepth ? 1 : 0;
                // Adaptive grading: derived from this image's statistics,
                // recomputed only when the scene or algorithm changes.
                const cache = gradingCache.current;
                if (cache.three !== three || cache.algorithm !== colorAlgorithm || !cache.uniforms) {
                    cache.three = three;
                    cache.algorithm = colorAlgorithm;
                    cache.uniforms = deriveGradingUniforms(three.stats, colorAlgorithm);
                }
                const g = cache.uniforms;
                uniforms.uAlgorithm.value = g.algorithm;
                uniforms.uGamma.value = g.gamma;
                uniforms.uExposure.value = g.exposure;
                (uniforms.uWbGains.value as THREE.Vector3).set(g.wbGains[0], g.wbGains[1], g.wbGains[2]);
                (uniforms.uBlackWhite.value as THREE.Vector2).set(g.black, g.white);
                uniforms.uLumWhite.value = g.lumWhite;
                uniforms.toneMappingExposure.value = g.toneMappingExposure;
                if (three.hasDepth) {
                    // Scene cards (full artwork): amplified depth term, reduced
                    // base slide to avoid exposing the card edges. Cutouts get
                    // the rigid float base plus a gentler depth differential.
                    uniforms.uFloatBase.value = isCutout ? FLOAT_BASE_CUTOUT : FLOAT_BASE_SCENE;
                    // Per-card safety clamp: the silhouette staircase/stretch amplitude
                    // is predicted by shiftMax * gain * edgeJump * scale, so scale the
                    // depth term down until the prediction fits params.maxEdgeStep.
                    // The rigid float base is untouched, so the float feel survives.
                    const gain = 2.6 * params.depthGain * (isCutout ? 0.2 : 1);
                    const scale = three.depthRange > params.maxDepth ? params.maxDepth / three.depthRange : 1;
                    const predicted = STRENGTH_HOVER * 0.4 * gain * three.edgeJump * scale;
                    const edgeClamp = Math.min(1, params.maxEdgeStep / Math.max(predicted, 1e-4));
                    uniforms.uDepthGain.value = gain * edgeClamp;
                    // Live edge-smoothing band: grid-relative footprint so the
                    // slider works without rebuilding the scene.
                    uniforms.uEdgeLod.value = edgeSmoothLod(edgeSmoothCells, three.width);
                    uniforms.uEdgeJump.value = edgeJumpSmooth;
                    // Max-depth compression only kicks in when the map's own
                    // near-far range exceeds the slider threshold.
                    if (three.depthRange > params.maxDepth) {
                        uniforms.uDepthMin.value = three.depthMin;
                        uniforms.uDepthScale.value = params.maxDepth / three.depthRange;
                    } else {
                        uniforms.uDepthMin.value = 0;
                        uniforms.uDepthScale.value = 1;
                    }
                    (uniforms.uShift.value as THREE.Vector2).set(
                        m.tilt.x * m.strength * 0.4,
                        -m.tilt.y * m.strength * 0.25
                    );
                    three.mesh.position.x = 0;
                    three.mesh.position.y = 0;
                } else {
                    three.mesh.position.x = m.tilt.x * m.strength * 0.6;
                    three.mesh.position.y = -m.tilt.y * m.strength * 0.35;
                }
                try {
                    three.renderer.render(three.scene, three.camera);
                } catch (err) {
                    // Defensive: if a tainted image ever reaches the GPU the texture
                    // upload throws SecurityError. Tear down WebGL and show the flat
                    // fallback instead of crashing the frame loop on every rAF tick.
                    disposeParallaxScene(three);
                    threeRef.current = null;
                    setLoadError(err instanceof Error ? err.message : "Render failed");
                    return;
                }
            }

            // Hologram-style desync: cutout subjects float on their own (damped
            // follow + ambient sway/scale), independent of the card body.
            const floatLayerEl = floatLayerRef.current;
            if (floatLayerEl) {
                if (isCutout) {
                    const eF = Math.exp(-50 * dt);
                    m.floatPos.x = eF * m.floatPos.x + (1 - eF) * m.tilt.x * 12 * params.floatAmt;
                    m.floatPos.y = eF * m.floatPos.y + (1 - eF) * m.tilt.y * 8 * params.floatAmt;
                    const floatRot = params.ambient * params.floatAmt * 2.2 * Math.sin(1.219 * t);
                    const floatScale = 1 + params.ambient * params.floatAmt * 0.02 * Math.sin(1.8 * t);
                    floatLayerEl.style.transform =
                        `translate(${m.floatPos.x.toFixed(2)}px, ${m.floatPos.y.toFixed(2)}px) ` +
                        `rotate(${floatRot.toFixed(2)}deg) scale(${floatScale.toFixed(4)})`;

                    // Balatro shadow on the card body under the floating subject:
                    // tracks the float with a lag and softens as the card lifts.
                    const shadowEl = subjectShadowRef.current;
                    if (shadowEl) {
                        const lift = m.hovering ? 0.4 : 0;
                        shadowEl.style.opacity = (0.32 - 0.1 * lift).toFixed(2);
                        shadowEl.style.filter = `blur(${(10 + 6 * lift).toFixed(1)}px)`;
                        shadowEl.style.transform =
                            `translate(${(m.floatPos.x * 0.55).toFixed(2)}px, ` +
                            `${(m.floatPos.y * 0.35 + 6 * lift).toFixed(2)}px) ` +
                            `scale(${(1 + 0.12 * lift).toFixed(3)})`;
                    }
                } else {
                    floatLayerEl.style.transform = "";
                }
            }

            rafId = requestAnimationFrame(frame);
        };

        rafId = requestAnimationFrame(frame);
        return () => cancelAnimationFrame(rafId);
    }, []);

    return (
        <div ref={rootRef} className={className ? `${styles.root} ${className}` : styles.root}>
            {showSubjectShadow && kind !== "scene" && (
                <div ref={subjectShadowRef} className={styles.subjectShadow} />
            )}
            <div ref={floatLayerRef} className={styles.floatLayer}>
                {loadError ? (
                    // WebGL unavailable or a broken asset: still show the artwork.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageSrc} alt="" className={styles.fallbackImage} draggable={false} crossOrigin="anonymous" />
                ) : (
                    <canvas ref={canvasRef} className={styles.canvas} />
                )}
            </div>
        </div>
    );
}
