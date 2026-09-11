"use client";

// Self-contained parallax image surface.
//
// This is the production render core extracted from the dev preview card. It
// owns everything about the animated image: the Three.js scene, the pointer
// driven depth shift, the idle auto-orbit, the ambient hologram float and the
// soft subject shadow. It deliberately knows NOTHING about swiping, dragging the
// card body, stamps, emoji or sound - the surrounding card (SwipeCard, shared
// by production and the dev preview) keeps owning those.
//
// When `precomputed` is supplied (production: the scalars the Modal pipeline
// stored in card_images) the getImageData statistics passes are skipped entirely
// and the grading uniforms are derived straight from the stored numbers, which
// keeps card entry light on old phones. Without it (the dev preview, which loads
// loose local files) the stats are computed from the pixels as before.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import styles from "./ParallaxCanvas.module.css";
import {
    CARD_ASPECT,
    COVER_CROP_EPSILON,
    DEFAULT_EDGE_JUMP_SMOOTH,
    DEFAULT_EDGE_SMOOTH_CELLS,
    DEFAULT_CIRCLE_HOLO_PARAMS,
    DEFAULT_EDITION,
    DEFAULT_FIREWORK_HOLO_PARAMS,
    DEFAULT_HOLO_PARAMS,
    DEFAULT_HOLO_TEXTURE,
    DEFAULT_HOLO_TEXTURE_FORMULAS,
    EDITION_SHADER_IDS,
    HOLO_TEXTURE_SHADER_IDS,
    FLOAT_BASE_CUTOUT,
    FLOAT_BASE_SCENE,
    STRENGTH_HOVER,
    type ColorAlgorithm,
    type CircleHoloParams,
    type EditionId,
    type FireworkHoloParams,
    type HoloParams,
    type HoloTextureFormulaParams,
    type HoloTextureId,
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

// The card-body tilt published by SwipeCard's single tilt loop each frame. The
// parallax reads THIS instead of tracking the pointer itself, so its depth
// shift is always exactly the angle the card body is rotated to (pointer hover
// + idle orbit + ambient sway) - one source of truth that can never drift out
// of phase with the visible tilt.
export type CardTiltMotion = {
    hovering: boolean;
    // Normalized applied body tilt in -1..1: x is the yaw (rotateY / maxTilt,
    // sway included), y is the pitch (rotateX / -maxTilt*0.79).
    tilt: { x: number; y: number };
};

// --- Promotion handoff -------------------------------------------------------
// The stacked card and the top card are separate component instances, so on
// promotion the stacked instance's built, graded scene used to be disposed and
// rebuilt from scratch - and until the rebuild drew its first graded frame the
// flat raw underlay flashed for ~200ms (the white-ish blink). A frozen surface
// therefore deposits its live scene here on unmount instead of disposing it,
// and the instance mounting for the same source adopts it (a canvas element
// can be reparented without losing its WebGL context), so promotion carries the
// graded frame across with zero rebuild. Bounded: evicted scenes are disposed.
type HandedOffScene = {
    three: ThreeObjects;
    canvas: HTMLCanvasElement;
    signature: string;
};
const HANDED_OFF_MAX = 2;
const handedOffScenes = new Map<string, HandedOffScene>();

function handoffSignature(
    imageSrc: string,
    depthSrc: string | undefined,
    encodeOutput: boolean,
    // Only the fields that identify the built scene; typed as a subset so it can
    // be called with the partial propsRef snapshot (which excludes cardTilt).
    props: Pick<
        ParallaxCanvasProps,
        "kind" | "colorAlgorithm" | "invertDepth" | "edgeSmoothCells" | "edgeJumpSmooth" | "params"
    >
): string {
    return [
        imageSrc,
        depthSrc ?? "",
        props.kind,
        props.colorAlgorithm,
        props.invertDepth ? 1 : 0,
        props.edgeSmoothCells,
        props.edgeJumpSmooth,
        encodeOutput ? 1 : 0,
        JSON.stringify(props.params),
    ].join("|");
}

function depositHandedOffScene(key: string, entry: HandedOffScene) {
    const stale = handedOffScenes.get(key);
    if (stale && stale !== entry) disposeParallaxScene(stale.three);
    handedOffScenes.set(key, entry);
    while (handedOffScenes.size > HANDED_OFF_MAX) {
        const oldestKey = handedOffScenes.keys().next().value;
        if (oldestKey === undefined) break;
        const oldest = handedOffScenes.get(oldestKey);
        handedOffScenes.delete(oldestKey);
        if (oldest && oldest !== entry) disposeParallaxScene(oldest.three);
    }
}

export type ParallaxCanvasProps = {
    imageSrc: string;
    depthSrc?: string;
    kind: ParallaxCardKind;
    params: MotionParams;
    colorAlgorithm: ColorAlgorithm;
    invertDepth: boolean;
    // Card-body tilt published by the surrounding card's single tilt loop. The
    // parallax is driven by the actual tilt angle, so it can never disagree
    // with (or drift out of phase from) the visible card rotation. Required -
    // there is no self-tracked fallback.
    cardTilt: RefObject<CardTiltMotion>;
    precomputed?: ParallaxPrecomputed;
    // Render the graded surface once at rest with no pointer tracking, orbit or
    // rAF loop. The stacked card below the top one uses it to show the already
    // processed image, so promotion only "activates" motion - invisibly.
    frozen?: boolean;
    showSubjectShadow?: boolean;
    edgeSmoothCells?: number;
    edgeJumpSmooth?: number;
    // Edition (holo foil) finish and its look parameters. "none" (the default)
    // renders bit-identically to the plain graded surface. Live-switchable: the
    // values are uniform writes, never a scene rebuild - and deliberately NOT
    // part of the handoff signature, so a promoted card still adopts the frozen
    // stacked scene and starts applying the foil from the very next frame.
    edition?: EditionId;
    holoParams?: HoloParams;
    holoTexture?: HoloTextureId;
    // Formula parameters of each foil and of the selected heightfield: uniform
    // writes only, like the look params above.
    circleHoloParams?: CircleHoloParams;
    fireworkHoloParams?: FireworkHoloParams;
    textureFormulaParams?: HoloTextureFormulaParams;
    className?: string;
};

export default function ParallaxCanvas({
    imageSrc,
    depthSrc,
    kind,
    params,
    colorAlgorithm,
    invertDepth,
    cardTilt,
    precomputed,
    frozen = false,
    showSubjectShadow = false,
    edgeSmoothCells = DEFAULT_EDGE_SMOOTH_CELLS,
    edgeJumpSmooth = DEFAULT_EDGE_JUMP_SMOOTH,
    edition = DEFAULT_EDITION,
    holoParams = DEFAULT_HOLO_PARAMS,
    holoTexture = DEFAULT_HOLO_TEXTURE,
    circleHoloParams = DEFAULT_CIRCLE_HOLO_PARAMS,
    fireworkHoloParams = DEFAULT_FIREWORK_HOLO_PARAMS,
    textureFormulaParams = DEFAULT_HOLO_TEXTURE_FORMULAS[DEFAULT_HOLO_TEXTURE],
    className,
}: ParallaxCanvasProps) {
    const rootRef = useRef<HTMLDivElement | null>(null);
    const floatLayerRef = useRef<HTMLDivElement | null>(null);
    const canvasHostRef = useRef<HTMLDivElement | null>(null);
    const subjectShadowRef = useRef<HTMLDivElement | null>(null);
    const threeRef = useRef<ThreeObjects | null>(null);
    // Derived grading memoized per scene + algorithm (stats are per image).
    const gradingCache = useRef<{
        three: ThreeObjects | null;
        algorithm: ColorAlgorithm | null;
        uniforms: GradingUniforms | null;
    }>({ three: null, algorithm: null, uniforms: null });
    const [loadError, setLoadError] = useState<string | null>(null);
    // Flat underlay shown until the scene has rendered its first graded frame,
    // so the async build never flashes the white card background on promotion.
    // Tracked as the source that has drawn (not a toggled flag), so sceneReady is
    // derived and a rebuild for a new card re-reveals the underlay on its own -
    // no setState inside the scene effect.
    const [readySrc, setReadySrc] = useState<string | null>(null);
    const readySrcRef = useRef<string | null>(null);
    // Message of a fatal render blow-up, carried out of the state-free
    // renderFrame so the adoption path can draw synchronously pre-paint.
    const renderErrorRef = useRef<string | null>(null);
    // Frozen surfaces draw one rest frame and never animate; held in a ref so
    // the async scene build and the effects below always read the latest value.
    const frozenRef = useRef(frozen);
    useEffect(() => {
        frozenRef.current = frozen;
    }, [frozen]);

    // Every algorithm renders in linear light and re-encodes to sRGB on output,
    // except "linear" which writes straight to the canvas (the legacy dark look).
    const encodeOutput = colorAlgorithm !== "linear";

    // Live values read by the frame loop without re-registering it.
    const propsRef = useRef({ imageSrc, params, invertDepth, colorAlgorithm, kind, edgeSmoothCells, edgeJumpSmooth, edition, holoParams, holoTexture, circleHoloParams, fireworkHoloParams, textureFormulaParams });
    useEffect(() => {
        propsRef.current = { imageSrc, params, invertDepth, colorAlgorithm, kind, edgeSmoothCells, edgeJumpSmooth, edition, holoParams, holoTexture, circleHoloParams, fireworkHoloParams, textureFormulaParams };
    });

    // precomputed is stable per card; hold it in a ref so the scene effect can
    // depend only on the image/depth sources and the shader variant.
    const precomputedRef = useRef(precomputed);
    useEffect(() => {
        precomputedRef.current = precomputed;
    }, [precomputed]);

    // Parallax motion state. The tilt is NOT eased here: it is copied straight
    // from the card body's published `cardTilt` each frame, so the depth slide
    // is always exactly the angle the card is rotated to. Only the cutout float
    // keeps a local damped-follow value.
    const motion = useRef({
        tilt: { x: 0, y: 0 },
        floatPos: { x: 0, y: 0 },
    });

    // Draws one frame of the WebGL surface: adaptive grading, the depth/no-depth
    // displacement, the overscan that keeps a tilt from uncovering the canvas
    // edge, and the render itself. Pure render step with NO React state, so the
    // promotion adoption below can draw synchronously inside the layout effect
    // (pre-paint). Status: "ok" drawn, "empty" no scene yet, "error" fatal (the
    // message lands in renderErrorRef for drawScene to surface).
    const renderFrame = useCallback((): "ok" | "empty" | "error" => {
        const three = threeRef.current;
        if (!three) return "empty"; // scene not built yet; nothing to draw
        const { params, invertDepth, colorAlgorithm, kind, edgeSmoothCells, edgeJumpSmooth, edition, holoParams, holoTexture, circleHoloParams, fireworkHoloParams, textureFormulaParams } = propsRef.current;
        const isCutout = kind !== "scene";
        const uniforms = three.material.uniforms;
        const m = motion.current;
        uniforms.uInvert.value = invertDepth ? 1 : 0;
        // Edition foil: branch id plus the live tilt (the same eased pointer/
        // orbit signal that steers the depth shift and the card-body rotation)
        // and the wall clock for the glint twinkle. Uniform writes only.
        uniforms.uEdition.value = EDITION_SHADER_IDS[edition];
        (uniforms.uTilt.value as THREE.Vector2).set(m.tilt.x, m.tilt.y);
        uniforms.uTime.value = performance.now() / 1000;
        uniforms.uHoloIntensity.value = holoParams.intensity;
        uniforms.uHoloSheen.value = holoParams.sheen;
        uniforms.uTexture.value = HOLO_TEXTURE_SHADER_IDS[holoTexture];
        uniforms.uHoloTexture.value = holoParams.texture;
        uniforms.uHoloScale.value = holoParams.patternScale;
        uniforms.uHoloDepth.value = holoParams.depthCoupling;
        // Per-option formula parameters: shape constants of the selected foil
        // and heightfield, uniform writes like everything else above.
        uniforms.uCircleRings.value = circleHoloParams.rings;
        uniforms.uCircleRadiusBase.value = circleHoloParams.radiusBase;
        uniforms.uCircleRadiusVar.value = circleHoloParams.radiusVar;
        uniforms.uCircleWobbleAmp.value = circleHoloParams.wobbleAmp;
        uniforms.uCircleWobbleFreq.value = circleHoloParams.wobbleFreq;
        uniforms.uCircleEdge.value = circleHoloParams.edge;
        uniforms.uFwBursts.value = fireworkHoloParams.bursts;
        uniforms.uFwSpokeBase.value = fireworkHoloParams.spokeBase;
        uniforms.uFwSpokeVar.value = fireworkHoloParams.spokeVar;
        uniforms.uFwRadialFreq.value = fireworkHoloParams.radialFreq;
        uniforms.uFwShardSharp.value = fireworkHoloParams.shardSharp;
        uniforms.uFwBurstRadius.value = fireworkHoloParams.burstRadius;
        uniforms.uFwBurstCore.value = fireworkHoloParams.burstCore;
        uniforms.uFwSilverMix.value = fireworkHoloParams.silverMix;
        uniforms.uTfScale.value = textureFormulaParams.scale;
        uniforms.uTfOctaves.value = textureFormulaParams.octaves;
        uniforms.uTfLacunarity.value = textureFormulaParams.lacunarity;
        uniforms.uTfGain.value = textureFormulaParams.gain;
        uniforms.uTfSharpness.value = textureFormulaParams.sharpness;
        uniforms.uTfJitter.value = textureFormulaParams.jitter;
        // Adaptive grading: derived from this image's statistics, recomputed only
        // when the scene or algorithm changes.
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
            // Scene cards (full artwork): amplified depth term, reduced base slide
            // to avoid exposing the card edges. Cutouts get the rigid float base
            // plus a gentler depth differential.
            const floatBase = isCutout ? FLOAT_BASE_CUTOUT : FLOAT_BASE_SCENE;
            uniforms.uFloatBase.value = floatBase;
            // Per-card safety clamp: the silhouette staircase/stretch amplitude is
            // predicted by shiftMax * gain * edgeJump * scale, so scale the depth
            // term down until the prediction fits params.maxEdgeStep. The rigid
            // float base is untouched, so the float feel survives.
            const gain = 2.6 * params.depthGain * (isCutout ? 0.2 : 1);
            const scale = three.depthRange > params.maxDepth ? params.maxDepth / three.depthRange : 1;
            const predicted = STRENGTH_HOVER * 0.4 * gain * three.edgeJump * scale;
            const edgeClamp = Math.min(1, params.maxEdgeStep / Math.max(predicted, 1e-4));
            const depthGain = gain * edgeClamp;
            uniforms.uDepthGain.value = depthGain;
            // Live edge-smoothing band: grid-relative footprint so the slider works
            // without rebuilding the scene.
            uniforms.uEdgeLod.value = edgeSmoothLod(edgeSmoothCells, three.width);
            uniforms.uEdgeJump.value = edgeJumpSmooth;
            // Max-depth compression only kicks in when the map's own near-far range
            // exceeds the slider threshold.
            if (three.depthRange > params.maxDepth) {
                uniforms.uDepthMin.value = three.depthMin;
                uniforms.uDepthScale.value = params.maxDepth / three.depthRange;
            } else {
                uniforms.uDepthMin.value = 0;
                uniforms.uDepthScale.value = 1;
            }
            // Reveal-on-tilt instead of a crop line (Bug 2). The canvas is
            // cover-fit into the fixed CARD_ASPECT card box, so an image whose
            // natural aspect differs is already cropped on one axis - and that
            // crop margin is REAL artwork sitting just outside the box. A tilt
            // slides the surface within that margin, so the box reveals more of
            // the cropped image instead of uncovering transparent canvas. Zoom is
            // therefore only needed for the shortfall where the steady-hover
            // displacement exceeds the crop margin, and only on the cropped axis:
            // cutouts (transparent background) and the non-cropped axis get none,
            // because there is no hidden data there and transparency is the
            // intended look. uInvPlaneScale cancels the scale's amplification of
            // the displacement so the parallax stays pixel-exact, and the shift is
            // clamped to the steady-hover maximum so the brief orbit->hover entry
            // transient can never push past the coverage.
            const dispMax = floatBase + depthGain;
            const shiftMaxX = STRENGTH_HOVER * 0.4;
            const shiftMaxY = STRENGTH_HOVER * 0.25;
            // Steady-hover maximum displacement per axis, in plane (pixel) units.
            const reqX = shiftMaxX * dispMax;
            const reqY = shiftMaxY * dispMax;
            // Cover-fit crop margin per axis: the half-span of artwork the card box
            // hides on each side. Zero on the axis that is not cropped, and forced
            // to zero for cutouts (their subject floats on transparency anyway).
            const coverX = isCutout ? 0 : Math.max(0, (three.width - three.height * CARD_ASPECT) / 2);
            const coverY = isCutout ? 0 : Math.max(0, (three.height - three.width / CARD_ASPECT) / 2);
            // Zoom back in only the displacement the crop margin cannot hide - and
            // only when the margin is a real crop: sub-pixel margins from aspect
            // rounding (COVER_CROP_EPSILON) mean the axis is effectively uncropped,
            // so a near-3:4 image keeps its vanilla framing with no rest zoom.
            const extraX = coverX >= COVER_CROP_EPSILON ? Math.max(0, reqX - coverX) : 0;
            const extraY = coverY >= COVER_CROP_EPSILON ? Math.max(0, reqY - coverY) : 0;
            const sx = 1 + (2 * extraX) / three.width;
            const sy = 1 + (2 * extraY) / three.height;
            three.mesh.scale.set(sx, sy, 1);
            (uniforms.uInvPlaneScale.value as THREE.Vector2).set(1 / sx, 1 / sy);
            const shiftX = Math.min(shiftMaxX, Math.max(-shiftMaxX, m.tilt.x * STRENGTH_HOVER * 0.4));
            const shiftY = Math.min(shiftMaxY, Math.max(-shiftMaxY, -m.tilt.y * STRENGTH_HOVER * 0.25));
            (uniforms.uShift.value as THREE.Vector2).set(shiftX, shiftY);
            three.mesh.position.x = 0;
            three.mesh.position.y = 0;
        } else {
            // No depth map (ParallaxCanvas only mounts with a depthSrc, so this is
            // a safety fallback): translate the whole plane, exactly as before.
            three.mesh.position.x = m.tilt.x * STRENGTH_HOVER * 0.6;
            three.mesh.position.y = -m.tilt.y * STRENGTH_HOVER * 0.35;
        }
        try {
            three.renderer.render(three.scene, three.camera);
        } catch (err) {
            // Defensive: if a tainted image ever reaches the GPU the texture upload
            // throws SecurityError. Tear down WebGL and let drawScene surface the
            // flat fallback instead of crashing the frame loop on every rAF tick.
            disposeParallaxScene(three);
            threeRef.current = null;
            renderErrorRef.current = err instanceof Error ? err.message : "Render failed";
            return "error";
        }
        renderErrorRef.current = null;
        return "ok";
    }, []);

    // Stateful wrapper shared by the animated frame loop, the frozen rest frame
    // and the promotion adoption: renders one frame, then on the first graded
    // frame for this source drops the flat underlay (guarded by the ref so the
    // rAF loop fires the state change once per source, not every frame). Returns
    // false on a fatal render error so the caller can stop looping.
    const drawScene = useCallback((): boolean => {
        const status = renderFrame();
        if (status === "error") {
            setLoadError(renderErrorRef.current ?? "Render failed");
            return false;
        }
        if (status === "ok") {
            const src = propsRef.current.imageSrc;
            if (readySrcRef.current !== src) {
                readySrcRef.current = src;
                setReadySrc(src);
            }
        }
        return true;
    }, [renderFrame]);

    // --- Three.js scene setup -------------------------------------------------
    // Layout effect (pre-paint) so the promotion adoption below draws its first
    // graded frame before the browser paints: the promoted card never shows the
    // raw underlay, not even for one frame. The canvas node is effect-owned (a
    // built or adopted element inside the host div), so React never reconciles
    // it and reparenting on promotion cannot break its unmount bookkeeping.
    useLayoutEffect(() => {
        const host = canvasHostRef.current;
        if (!host) return;

        let cancelled = false;
        let three: ThreeObjects | null = null;
        const signature = handoffSignature(imageSrc, depthSrc, encodeOutput, propsRef.current);

        // Promotion handoff: reuse the graded scene the frozen stacked instance
        // deposited when it unmounted for this exact source. Reparent its canvas
        // (the GL context survives) and draw one state-free frame so the underlay
        // never shows - the promoted card starts from the very pixels it had
        // below. The ready-mark state flip is deferred a microtask: paint #1
        // already shows the graded canvas because the positioned host stacks
        // above the absolute underlay.
        const handedOff = handedOffScenes.get(imageSrc);
        if (handedOff && handedOff.signature === signature) {
            handedOffScenes.delete(imageSrc);
            if (handedOff.canvas.parentNode !== host) host.appendChild(handedOff.canvas);
            three = handedOff.three;
            threeRef.current = three;
            renderFrame();
            queueMicrotask(() => {
                if (!cancelled) drawScene();
            });
        } else {
            if (handedOff) {
                // Stale deposit for this key (props changed): reclaim it.
                handedOffScenes.delete(imageSrc);
                disposeParallaxScene(handedOff.three);
            }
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

                    const built = document.createElement("canvas");
                    built.className = `${styles.canvas}${propsRef.current.kind !== "scene" ? ` ${styles.contain}` : ""}`;
                    host.appendChild(built);
                    three = initParallaxScene({
                        canvas: built,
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
                    // A frozen surface runs no frame loop, so draw its single rest
                    // frame here (tilt 0) - the pose the promoted top card starts from.
                    if (frozenRef.current) drawScene();
                } catch (error) {
                    if (!cancelled) {
                        setLoadError(error instanceof Error ? error.message : "Failed to load card");
                    }
                }
            })();
        }

        return () => {
            cancelled = true;
            // Deposit (don't dispose) whenever this instance still owns the live
            // scene, frozen or not: the stacked card leaving the deck window
            // (usually: promotion) hands it to whoever mounts this source next,
            // and StrictMode's remount re-adopts its own deposit. The registry
            // cap bounds the held GL contexts; evicted scenes are disposed.
            if (three && threeRef.current === three) {
                depositHandedOffScene(imageSrc, {
                    three,
                    canvas: three.renderer.domElement,
                    signature,
                });
                threeRef.current = null;
            }
        };
    }, [imageSrc, depthSrc, encodeOutput, drawScene, renderFrame]);

    // --- Frame loop: card-tilt-driven depth shift + ambient float + shadow -----
    useEffect(() => {
        // Frozen surfaces (the stacked preview) drew their single rest frame in
        // the scene-setup effect and never animate, so they run no rAF loop.
        if (frozenRef.current) return;
        let rafId = 0;
        let last = performance.now();

        const frame = (now: number) => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const t = now / 1000;
            const m = motion.current;
            const { params, kind } = propsRef.current;
            const isCutout = kind !== "scene";

            // The parallax is driven by the card body's ACTUAL tilt. SwipeCard
            // owns the single tilt loop (pointer hover + idle orbit + ambient
            // sway) and publishes the normalized angle it rotated the body to;
            // copying it here means the depth shift is always in phase with the
            // visible rotation - no independent easing, orbit or entry ramp that
            // could drift and leave the parallax flat while the card is tilted.
            const card = cardTilt.current;
            m.tilt.x = card.tilt.x;
            m.tilt.y = card.tilt.y;
            const hovering = card.hovering;

            // Depth parallax rendering (grading, overscan, shift, render). A
            // fatal render error tears down WebGL and stops the loop.
            if (!drawScene()) return;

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
                        const lift = hovering ? 0.4 : 0;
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
    }, [drawScene, cardTilt]);

    // The underlay stays until THIS source has drawn its first graded frame; a
    // newly promoted card's source mismatches, so it re-reveals automatically.
    const sceneReady = readySrc === imageSrc;

    // Cutout/transparent artwork floats on emptiness: the fit must never crop
    // the subject, so the surface letterboxes inside the card box instead of
    // covering it. The leftover bands stay transparent, which is the intended
    // look, and a tilt can then never expose a slice through the subject.
    const fitClass = kind !== "scene" ? ` ${styles.contain}` : "";

    return (
        <div ref={rootRef} className={className ? `${styles.root} ${className}` : styles.root}>
            {showSubjectShadow && kind !== "scene" && (
                <div ref={subjectShadowRef} className={styles.subjectShadow} />
            )}
            <div ref={floatLayerRef} className={styles.floatLayer}>
                {loadError ? (
                    // WebGL unavailable or a broken asset: still show the artwork.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageSrc} alt="" className={`${styles.fallbackImage}${fitClass}`} draggable={false} crossOrigin="anonymous" />
                ) : (
                    <>
                        {/* Flat underlay until the first graded frame lands, so the
                            async build (and card promotion) never flashes white. */}
                        {!sceneReady && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={imageSrc} alt="" className={`${styles.underlayImage}${fitClass}`} draggable={false} crossOrigin="anonymous" />
                        )}
                        {/* Canvas host: the canvas node itself is effect-owned
                            (built or adopted on promotion), so React never
                            reconciles it. Positioned, so the adopted canvas
                            paints above the absolute underlay from frame one. */}
                        <div ref={canvasHostRef} className={styles.canvasHost} />
                    </>
                )}
            </div>
        </div>
    );
}
