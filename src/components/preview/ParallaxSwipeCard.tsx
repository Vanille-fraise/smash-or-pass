"use client";

import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import styles from "./ParallaxSwipeCard.module.css";
import { useEmoji } from "../EmojiContext";
import { useSoundEffects } from "../../hooks/useSoundEffects";
import {
    ANIMATION_DURATION_MS,
    DRAG_INTENSITY_REFERENCE_DISTANCE_PX,
    PHONE_SWIPE_MAX_WIDTH_PX,
    ROTATION_MAX_DEG,
    ROTATION_REFERENCE_DISTANCE_PX,
    STAMP_DURATION_MS,
    STAMP_OFFSET_PX,
    SWIPE_ANIMATION_DISTANCE,
    SWIPE_ANIMATION_MAX_DURATION_MS,
    SWIPE_ANIMATION_MIN_SPEED_PX_PER_MS,
    SWIPE_EXIT_PADDING_RATIO,
    SWIPE_PROGRESS_MAX,
    SWIPE_THRESHOLD_CARD_WIDTH_RATIO,
    SWIPE_THRESHOLD_PX,
} from "../../lib/constants";
import {
    DEAL_IN_OFFSET_Y_PX,
    DEAL_IN_SCALE,
    FLOAT_BASE_CUTOUT,
    FLOAT_BASE_SCENE,
    type ColorGrading,
    type MotionParams,
    type ParallaxCardKind,
    PLANE_SEGMENTS,
    STRENGTH_HOVER,
    STRENGTH_ORBIT,
} from "../../lib/parallaxPreview";

export type SwipeDirection = "left" | "right";

export type ParallaxSwipeCardProps = {
    id: string;
    name: string;
    imageSrc: string;
    depthSrc?: string;
    kind: ParallaxCardKind;
    params: MotionParams;
    invertDepth: boolean;
    brightnessMode: BrightnessMode;
    grading: ColorGrading;
    dealIn: boolean;
    stageRef: React.RefObject<HTMLDivElement | null>;
    onSwipe: (direction: SwipeDirection, id: string) => void;
    onDrag?: (intensity: number) => void;
    onSwipeProgress?: (progress: number) => void;
};

export type ParallaxSwipeCardHandle = {
    triggerSwipe: (direction: SwipeDirection) => void;
};

const CAMERA_Z = 100;
const MAX_ROT_Z_DEG = 14;
const FRAME_EPSILON = 0.05;

// Depth-parallax shaders, identical to local-work/parallax/index.html.
const VERTEX_SHADER = /* glsl */ `
  uniform sampler2D uDepth;
  uniform vec2 uShift;
  uniform float uFloatBase;
  uniform float uDepthGain;
  uniform float uDepthMin;
  uniform float uDepthScale;
  uniform float uInvert;
  uniform float uHasDepth;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 pos = position;
    if (uHasDepth > 0.5) {
      vec4 dm = texture2D(uDepth, uv);
      // Max-depth compression: strong depth maps get their near-far range
      // linearly shrunk to the threshold (offset + scale, 1 = untouched).
      float raw = clamp(dm.r * dm.a - uDepthMin, 0.0, 1.0) * uDepthScale;
      // Combined parallax: a rigid float base makes the whole layer drift
      // over the card body (floating feel) while the depth term adds the
      // internal differential motion (near parts slide more than far parts).
      // The inverted map is the default look (far parts of the subject move
      // more, near parts stay put); the toggle swaps back to the raw map.
      float d = 1.0 - raw;
      d = mix(d, 1.0 - d, uInvert);
      pos.x += uShift.x * (uFloatBase + d * uDepthGain);
      pos.y += uShift.y * (uFloatBase + d * uDepthGain);
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

// Brightness test modes: sRGB-tagged textures are decoded to linear on the
// GPU; without an output re-encode the card renders darker than the source.
export type BrightnessMode = "current" | "noTag" | "encode" | "both";

function buildFragmentShader(encodeOutput: boolean): string {
    return /* glsl */ `
  uniform sampler2D uFg;
  uniform sampler2D uDepth;
  uniform float uHasDepth;
  uniform float uGamma;
  uniform float uFilmic;
  varying vec2 vUv;
  vec3 acesFilm(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }
  void main() {
    vec4 fg = texture2D(uFg, vUv);
    // Per-image auto grading: uGamma is derived from the histogram on the CPU
    // (1 = untouched dark look); the optional ACES curve runs after it.
    vec3 c = pow(max(fg.rgb, vec3(0.0)), vec3(uGamma));
    if (uFilmic > 0.5) {
      c = acesFilm(c);
    }
    if (uHasDepth > 0.5) {
      vec4 dm = texture2D(uDepth, vUv);
      gl_FragColor = vec4(c, dm.a);
    } else {
      gl_FragColor = vec4(c, fg.a);
    }${encodeOutput ? "\n    #include <colorspace_fragment>" : ""}
  }
`;
}

type ThreeObjects = {
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.OrthographicCamera;
    material: THREE.ShaderMaterial;
    mesh: THREE.Mesh;
    hasDepth: boolean;
    depthMin: number;
    depthRange: number;
    hist: Uint32Array;
    histTotal: number;
};

function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Failed to load ${src}`));
        img.src = src;
    });
}

function makeTexture(img: HTMLImageElement, srgb: boolean): THREE.Texture {
    const tex = new THREE.Texture(img);
    tex.needsUpdate = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// CPU-side depth extremes over the masked foreground (alpha > 0.5), used to
// linearly compress maps whose near-far range exceeds the max-depth slider.
function computeDepthStats(img: HTMLImageElement): { min: number; range: number } {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
        return { min: 0, range: 1 };
    }
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, w, h);
    let min = 1;
    let max = 0;
    let found = false;
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] <= 127) continue;
        const v = data[i] / 255;
        if (v < min) min = v;
        if (v > max) max = v;
        found = true;
    }
    if (!found) {
        return { min: 0, range: 1 };
    }
    return { min, range: Math.max(max - min, 1e-4) };
}

// --- Per-image auto color grading -------------------------------------------
// In the "current" brightness mode the display shows sRGB-encoded values
// raised to ~2.2 (linear light written straight to the canvas). Each enabled
// algorithm derives a correction exponent g so the display becomes
// s^(2.2·g): g=1 keeps the dark look, g=1/2.2 restores the original
// brightness. When several are enabled the strongest correction wins (min g).
const DARK_DISPLAY_EXPONENT = 2.2;
const GRADING_GAMMA_MIN = 1 / DARK_DISPLAY_EXPONENT;
const GRADING_GAMMA_STEPS = 64;
const GRADING_MIDTONE_TARGET = 0.5;
const GRADING_CRUSH_THRESHOLD = 0.05;
const GRADING_CRUSH_BUDGET = 0.02;

function computeFgHistogram(img: HTMLImageElement): { hist: Uint32Array; total: number } {
    const hist = new Uint32Array(256);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
        return { hist, total: 0 };
    }
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, w, h);
    let total = 0;
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] <= 127) continue;
        const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
        hist[Math.min(255, (lum * 256) | 0)]++;
        total++;
    }
    return { hist, total };
}

// Cumulative pixel count with luminance below the given 0..1 value.
function cumulativeBelow(hist: Uint32Array, value: number): number {
    const bin = Math.max(0, Math.min(256, Math.ceil(value * 256)));
    let sum = 0;
    for (let i = 0; i < bin; i++) sum += hist[i];
    return sum;
}

function gradingGammaAt(step: number): number {
    return 1 - (1 - GRADING_GAMMA_MIN) * (step / GRADING_GAMMA_STEPS);
}

// Auto gamma: lift until the median displayed luminance reaches middle gray.
function midtoneGamma(hist: Uint32Array, total: number): number {
    let acc = 0;
    let median = 0;
    for (let i = 0; i < 256; i++) {
        acc += hist[i];
        if (acc >= total / 2) {
            median = (i + 0.5) / 256;
            break;
        }
    }
    if (median <= 0) return GRADING_GAMMA_MIN;
    const g = Math.log(GRADING_MIDTONE_TARGET) / (DARK_DISPLAY_EXPONENT * Math.log(median));
    return Math.min(1, Math.max(GRADING_GAMMA_MIN, g));
}

// Shadow guard: smallest lift that keeps the crushed-dark fraction of the
// displayed image within the budget (darkest g searched from the dark end).
function shadowGuardGamma(hist: Uint32Array, total: number): number {
    for (let step = 0; step <= GRADING_GAMMA_STEPS; step++) {
        const g = gradingGammaAt(step);
        const cut = Math.pow(GRADING_CRUSH_THRESHOLD, 1 / (DARK_DISPLAY_EXPONENT * g));
        if (cumulativeBelow(hist, cut) / total <= GRADING_CRUSH_BUDGET) return g;
    }
    return GRADING_GAMMA_MIN;
}

// Max entropy: lift that spreads the displayed histogram the most (maximum
// Shannon entropy = maximum visible tone information).
function maxEntropyGamma(hist: Uint32Array, total: number): number {
    let bestG = 1;
    let bestH = -1;
    const out = new Float64Array(256);
    for (let step = 0; step <= GRADING_GAMMA_STEPS; step++) {
        const g = gradingGammaAt(step);
        out.fill(0);
        for (let i = 0; i < 256; i++) {
            if (hist[i] === 0) continue;
            const v = Math.pow((i + 0.5) / 256, DARK_DISPLAY_EXPONENT * g);
            out[Math.min(255, (v * 256) | 0)] += hist[i];
        }
        let entropy = 0;
        for (let i = 0; i < 256; i++) {
            if (out[i] === 0) continue;
            const p = out[i] / total;
            entropy -= p * Math.log(p);
        }
        if (entropy > bestH) {
            bestH = entropy;
            bestG = g;
        }
    }
    return bestG;
}

function deriveGradingGamma(hist: Uint32Array, total: number, grading: ColorGrading): number {
    if (total === 0) return 1;
    let g = 1;
    if (grading.autoGamma) g = Math.min(g, midtoneGamma(hist, total));
    if (grading.shadowGuard) g = Math.min(g, shadowGuardGamma(hist, total));
    if (grading.maxEntropy) g = Math.min(g, maxEntropyGamma(hist, total));
    return g;
}

const ParallaxSwipeCard = forwardRef<ParallaxSwipeCardHandle, ParallaxSwipeCardProps>(
    (
        {
            id,
            name,
            imageSrc,
            depthSrc,
            kind,
            params,
            invertDepth,
            brightnessMode,
            grading,
            dealIn,
            stageRef,
            onSwipe,
            onDrag,
            onSwipeProgress,
        },
        ref
    ) => {
        const cardRef = useRef<HTMLDivElement | null>(null);
        const wrapRef = useRef<HTMLDivElement | null>(null);
        const floatLayerRef = useRef<HTMLDivElement | null>(null);
        const canvasRef = useRef<HTMLCanvasElement | null>(null);
        const subjectShadowRef = useRef<HTMLDivElement | null>(null);
        const likeStampRef = useRef<HTMLDivElement | null>(null);
        const nopeStampRef = useRef<HTMLDivElement | null>(null);
        const threeRef = useRef<ThreeObjects | null>(null);
        const [loadError, setLoadError] = useState<string | null>(null);
        const [isStamping, setIsStamping] = useState(false);
        const [isPhoneViewport, setIsPhoneViewport] = useState(false);

        // isStamping lives in a ref too so the frame loop reads the latest value.
        const isStampingRef = useRef(isStamping);
        useEffect(() => {
            isStampingRef.current = isStamping;
        }, [isStamping]);
        const mountedRef = useRef(true);

        const { triggerEmojis } = useEmoji();
        const { playLikeSound, playNopeSound, playStampSound } = useSoundEffects();

        // Live values read by the frame loop without re-registering it.
        const propsRef = useRef({ params, invertDepth, brightnessMode, grading, kind, onSwipe, onDrag, onSwipeProgress });
        useEffect(() => {
            propsRef.current = { params, invertDepth, brightnessMode, grading, kind, onSwipe, onDrag, onSwipeProgress };
        });

        // --- Mutable motion state (ported from the visualizer) -------------------
        const motion = useRef({
            tilt: { x: 0, y: 0 },
            tiltTarget: { x: 0, y: 0 },
            hovering: false,
            strength: STRENGTH_ORBIT as number,
            orbitPhase: 0,
            pos: { x: 0, y: 0 },
            vel: { x: 0, y: 0 },
            posTarget: { x: 0, y: 0 },
            scale: 1,
            rotZ: 0,
            held: false,
            grabOffset: { x: 0, y: 0 },
            swiping: null as null | {
                dir: 1 | -1;
                fromX: number;
                fromY: number;
                rot: number;
                distance: number;
                duration: number;
                start: number;
            },
            busy: false,
            floatPos: { x: 0, y: 0 },
            lastDragReported: -1,
            lastProgressReported: -1,
        });

        useEffect(() => {
            const viewportQuery = window.matchMedia(`(max-width: ${PHONE_SWIPE_MAX_WIDTH_PX}px)`);
            const updateViewportMode = (event?: MediaQueryListEvent) => {
                setIsPhoneViewport(event?.matches ?? viewportQuery.matches);
            };
            updateViewportMode();
            viewportQuery.addEventListener("change", updateViewportMode);
            return () => viewportQuery.removeEventListener("change", updateViewportMode);
        }, []);

        const getSwipeThreshold = useCallback(() => {
            const cardWidth = cardRef.current?.offsetWidth ?? 0;
            return isPhoneViewport && cardWidth > 0
                ? Math.min(SWIPE_THRESHOLD_PX, cardWidth * SWIPE_THRESHOLD_CARD_WIDTH_RATIO)
                : SWIPE_THRESHOLD_PX;
        }, [isPhoneViewport]);

        // Ref mirror so the frame loop never re-registers on threshold changes.
        const getSwipeThresholdRef = useRef(getSwipeThreshold);
        useEffect(() => {
            getSwipeThresholdRef.current = getSwipeThreshold;
        }, [getSwipeThreshold]);

        const stageRelative = useCallback((clientX: number, clientY: number) => {
            const stageEl = stageRef.current ?? cardRef.current?.parentElement ?? null;
            const rect = (stageEl ?? document.body).getBoundingClientRect();
            return {
                x: clientX - (rect.left + rect.width / 2),
                y: clientY - (rect.top + rect.height / 2),
                nx: ((clientX - rect.left) / rect.width) * 2 - 1,
                ny: ((clientY - rect.top) / rect.height) * 2 - 1,
            };
        }, [stageRef]);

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

                    const W = fgImg.naturalWidth;
                    const H = fgImg.naturalHeight;
                    canvas.width = W;
                    canvas.height = H;

                    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
                    renderer.setClearColor(0x000000, 0);
                    renderer.setSize(W, H, false);

                    const scene = new THREE.Scene();
                    const camera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0.1, 500);
                    camera.position.z = CAMERA_Z;

                    // sRGB tag decodes the texture to linear on the GPU; only
                    // "noTag"/"both" keep the raw sRGB values untouched.
                    const srgbTag = brightnessMode === "current" || brightnessMode === "encode";
                    const encodeOutput = brightnessMode === "encode" || brightnessMode === "both";
                    const depthStats = depthImg ? computeDepthStats(depthImg) : { min: 0, range: 1 };
                    const fgHist = computeFgHistogram(fgImg);

                    const uniforms = {
                        uFg: { value: makeTexture(fgImg, srgbTag) },
                        uDepth: { value: depthImg ? makeTexture(depthImg, false) : null },
                        uShift: { value: new THREE.Vector2(0, 0) },
                        uFloatBase: { value: FLOAT_BASE_CUTOUT },
                        uDepthGain: { value: 1 },
                        uDepthMin: { value: 0 },
                        uDepthScale: { value: 1 },
                        uGamma: { value: 1 },
                        uFilmic: { value: 0 },
                        uInvert: { value: 0 },
                        uHasDepth: { value: depthImg ? 1 : 0 },
                    };
                    const material = new THREE.ShaderMaterial({
                        uniforms,
                        vertexShader: VERTEX_SHADER,
                        fragmentShader: buildFragmentShader(encodeOutput),
                        transparent: true,
                        depthTest: false,
                        depthWrite: false,
                        side: THREE.DoubleSide,
                    });

                    const segments = depthImg ? PLANE_SEGMENTS : 1;
                    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H, segments, segments), material);
                    scene.add(mesh);

                    three = {
                        renderer,
                        scene,
                        camera,
                        material,
                        mesh,
                        hasDepth: Boolean(depthImg),
                        depthMin: depthStats.min,
                        depthRange: depthStats.range,
                        hist: fgHist.hist,
                        histTotal: fgHist.total,
                    };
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
                    three.mesh.geometry.dispose();
                    (three.material.uniforms.uFg.value as THREE.Texture | null)?.dispose();
                    (three.material.uniforms.uDepth.value as THREE.Texture | null)?.dispose();
                    three.material.dispose();
                    three.renderer.dispose();
                    threeRef.current = null;
                }
            };
        }, [imageSrc, depthSrc, brightnessMode]);

        // --- Swipe ---------------------------------------------------------------
        const swipeRotation = useCallback((dx: number) => {
            const sign = dx >= 0 ? 1 : -1;
            return (
                sign *
                Math.min(ROTATION_MAX_DEG, (Math.abs(dx) / ROTATION_REFERENCE_DISTANCE_PX) * ROTATION_MAX_DEG)
            );
        }, []);

        const startSwipe = useCallback(
            (dir: 1 | -1, releaseSpeedPxPerS: number) => {
                const m = motion.current;
                if (m.busy) return;
                m.busy = true;

                const stageWidth = stageRef.current?.clientWidth ?? window.innerWidth;
                const speedPxPerMs = Math.max(releaseSpeedPxPerS / 1000, 0.0001);
                const distance = SWIPE_ANIMATION_DISTANCE + stageWidth * SWIPE_EXIT_PADDING_RATIO;
                const duration = Math.min(
                    SWIPE_ANIMATION_MAX_DURATION_MS,
                    Math.max(
                        ANIMATION_DURATION_MS,
                        distance / Math.max(speedPxPerMs, SWIPE_ANIMATION_MIN_SPEED_PX_PER_MS)
                    )
                );

                m.swiping = {
                    dir,
                    fromX: m.pos.x,
                    fromY: m.pos.y,
                    rot: swipeRotation(m.pos.x || dir * SWIPE_THRESHOLD_PX),
                    distance,
                    duration,
                    start: performance.now(),
                };
            },
            [stageRef, swipeRotation]
        );

        const beginSwipe = useCallback(
            (direction: SwipeDirection, releaseSpeedPxPerS: number) => {
                const dir = direction === "right" ? 1 : -1;

                if (direction === "right") {
                    setIsStamping(true);
                    window.setTimeout(() => {
                        if (!mountedRef.current) return;
                        playStampSound();
                        playLikeSound();
                        triggerEmojis("like");
                        setIsStamping(false);
                        startSwipe(dir, releaseSpeedPxPerS);
                    }, STAMP_DURATION_MS);
                    return;
                }

                playNopeSound();
                triggerEmojis("dislike");
                startSwipe(dir, releaseSpeedPxPerS);
            },
            [playLikeSound, playNopeSound, playStampSound, startSwipe, triggerEmojis]
        );

        useImperativeHandle(
            ref,
            () => ({
                triggerSwipe: (direction: SwipeDirection) => {
                    const m = motion.current;
                    if (m.busy || m.held) return;

                    if (direction === "right") {
                        // Slide toward the stamp position before stamping, like the production card.
                        m.posTarget = { x: getSwipeThreshold() + STAMP_OFFSET_PX, y: 0 };
                    }
                    beginSwipe(direction, 0);
                },
            }),
            [beginSwipe, getSwipeThreshold]
        );

        // --- Pointer interaction ---------------------------------------------------
        useEffect(() => {
            const stageEl = stageRef.current ?? cardRef.current?.parentElement;
            const wrapEl = wrapRef.current;
            if (!stageEl || !wrapEl) return;

            // Hover tilt only activates while the cursor is over the card itself;
            // tilt is normalized against the card rect so its edges reach the
            // full ±1 range. Returns null when outside the card.
            const cardRelative = (clientX: number, clientY: number) => {
                const rect = cardRef.current?.getBoundingClientRect();
                if (!rect || rect.width === 0 || rect.height === 0) return null;
                if (
                    clientX < rect.left || clientX > rect.right ||
                    clientY < rect.top || clientY > rect.bottom
                ) {
                    return null;
                }
                return {
                    nx: ((clientX - rect.left) / rect.width) * 2 - 1,
                    ny: ((clientY - rect.top) / rect.height) * 2 - 1,
                };
            };

            const onStagePointerMove = (e: PointerEvent) => {
                const m = motion.current;
                const over = cardRelative(e.clientX, e.clientY);
                if (over) {
                    m.tiltTarget.x = over.nx;
                    m.tiltTarget.y = over.ny;
                    m.hovering = true;
                } else if (!m.held) {
                    // Outside the card: let the auto-orbit take back over. While
                    // dragging, keep the last tilt so the motion stays smooth.
                    m.tiltTarget.x = 0;
                    m.tiltTarget.y = 0;
                    m.hovering = false;
                }
                if (m.held) {
                    const p = stageRelative(e.clientX, e.clientY);
                    m.posTarget = { x: p.x - m.grabOffset.x, y: p.y - m.grabOffset.y };
                }
            };

            const onStagePointerLeave = () => {
                const m = motion.current;
                m.tiltTarget.x = 0;
                m.tiltTarget.y = 0;
                m.hovering = false;
            };

            const onWrapPointerDown = (e: PointerEvent) => {
                const m = motion.current;
                if (m.busy) return;
                m.held = true;
                cardRef.current?.classList.add(styles.grabbed);
                wrapEl.setPointerCapture(e.pointerId);
                const p = stageRelative(e.clientX, e.clientY);
                m.grabOffset = { x: p.x - m.pos.x, y: p.y - m.pos.y };
                m.posTarget = { x: m.pos.x, y: m.pos.y };
            };

            const onWrapPointerUp = () => {
                const m = motion.current;
                if (!m.held) return;
                m.held = false;
                cardRef.current?.classList.remove(styles.grabbed);
                if (m.busy) return;
                if (Math.abs(m.pos.x) >= getSwipeThreshold()) {
                    // vel is px/frame; convert to px/s for the swipe duration.
                    beginSwipe(m.pos.x > 0 ? "right" : "left", Math.abs(m.vel.x) * 60);
                } else {
                    m.posTarget = { x: 0, y: 0 };
                }
            };

            stageEl.addEventListener("pointermove", onStagePointerMove);
            stageEl.addEventListener("pointerleave", onStagePointerLeave);
            wrapEl.addEventListener("pointerdown", onWrapPointerDown);
            wrapEl.addEventListener("pointerup", onWrapPointerUp);
            wrapEl.addEventListener("pointercancel", onWrapPointerUp);

            return () => {
                stageEl.removeEventListener("pointermove", onStagePointerMove);
                stageEl.removeEventListener("pointerleave", onStagePointerLeave);
                wrapEl.removeEventListener("pointerdown", onWrapPointerDown);
                wrapEl.removeEventListener("pointerup", onWrapPointerUp);
                wrapEl.removeEventListener("pointercancel", onWrapPointerUp);
            };
        }, [beginSwipe, getSwipeThreshold, stageRef, stageRelative]);

        // --- Main loop ---------------------------------------------------------------
        useEffect(() => {
            const m = motion.current;
            if (dealIn) {
                m.pos = { x: 0, y: DEAL_IN_OFFSET_Y_PX };
                m.vel = { x: 0, y: 0 };
                m.scale = DEAL_IN_SCALE;
                m.posTarget = { x: 0, y: 0 };
            }

            let rafId = 0;
            let last = performance.now();
            mountedRef.current = true;

            const frame = (now: number) => {
                const dt = Math.min(0.05, (now - last) / 1000);
                last = now;
                const t = now / 1000;
                const { params, invertDepth, brightnessMode, grading, kind, onSwipe, onDrag, onSwipeProgress } = propsRef.current;
                const isCutout = kind !== "scene";

                // Auto-orbit whenever the pointer is not interacting with the card.
                const orbiting = !m.hovering && !m.held && !m.swiping;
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

                // Card body: Balatro spring-damper toward posTarget.
                const e = Math.exp(-50 * dt);
                m.vel.x = e * m.vel.x + (1 - e) * (m.posTarget.x - m.pos.x) * 35 * dt;
                m.vel.y = e * m.vel.y + (1 - e) * (m.posTarget.y - m.pos.y) * 35 * dt;
                const maxVel = 70 * dt * 60;
                const vmag = Math.hypot(m.vel.x, m.vel.y);
                if (vmag > maxVel) {
                    m.vel.x *= maxVel / vmag;
                    m.vel.y *= maxVel / vmag;
                }
                if (!m.swiping) {
                    m.pos.x += m.vel.x;
                    m.pos.y += m.vel.y;
                    if (Math.abs(m.pos.x - m.posTarget.x) < FRAME_EPSILON && Math.abs(m.vel.x) < FRAME_EPSILON) {
                        m.pos.x = m.posTarget.x;
                        m.vel.x = 0;
                    }
                    if (Math.abs(m.pos.y - m.posTarget.y) < FRAME_EPSILON && Math.abs(m.vel.y) < FRAME_EPSILON) {
                        m.pos.y = m.posTarget.y;
                        m.vel.y = 0;
                    }
                }

                const desRotZ = Math.max(-MAX_ROT_Z_DEG, Math.min(MAX_ROT_Z_DEG, m.vel.x * 0.09));
                const eRot = Math.exp(-190 * dt);
                m.rotZ = m.rotZ * eRot + desRotZ * (1 - eRot);

                const desScale = m.held ? 1.1 : 1;
                m.scale = m.scale * Math.exp(-60 * dt) + desScale * (1 - Math.exp(-60 * dt));
                const hoverScale = m.hovering && !m.held ? 1.05 : 1;

                // Idle sway + breathe (Balatro ambient motion), runs hovered or not.
                const swayRot = params.ambient * 1.2 * Math.sin(t * 1.2);
                const breathe = 1 + params.ambient * 0.01 * Math.sin(t * 1.8);

                let drawX = m.pos.x;
                let drawY = m.pos.y;
                let drawRot = m.rotZ + swayRot;
                const drawScale = m.scale * hoverScale * breathe;
                if (m.swiping) {
                    const p = Math.min(1, (now - m.swiping.start) / m.swiping.duration);
                    const ease = 1 - Math.pow(1 - p, 2);
                    drawX = m.swiping.fromX + m.swiping.dir * m.swiping.distance * ease;
                    drawY = m.swiping.fromY - 40 * ease;
                    drawRot = m.swiping.rot;
                    if (p >= 1) {
                        const swipeDir = m.swiping.dir;
                        m.swiping = null;
                        onSwipe(swipeDir > 0 ? "right" : "left", id);
                    }
                }

                const rotY = m.tilt.x * params.maxTilt + swayRot;
                const rotX = -m.tilt.y * params.maxTilt * 0.79;
                const wrapEl = wrapRef.current;
                if (wrapEl) {
                    wrapEl.style.transform =
                        `translate(${drawX.toFixed(2)}px, ${drawY.toFixed(2)}px) ` +
                        `rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) ` +
                        `rotate(${drawRot.toFixed(2)}deg) scale(${drawScale.toFixed(4)})`;
                }

                // Stamps: driven by the drawn position so they track the swipe-out.
                const threshold = getSwipeThresholdRef.current();
                const likeVisible = m.swiping ? m.swiping.dir > 0 : drawX > 0;
                const likeOpacity = isStampingRef.current
                    ? 1
                    : likeVisible
                        ? Math.min(1, Math.abs(drawX) / threshold)
                        : 0;
                if (likeStampRef.current) likeStampRef.current.style.opacity = String(likeOpacity);
                if (nopeStampRef.current) {
                    nopeStampRef.current.style.opacity = String(
                        isStampingRef.current ? 0 : likeVisible ? 0 : Math.min(1, Math.abs(drawX) / threshold)
                    );
                }

                // Feedback callbacks (change-thresholded to avoid render storms).
                if (onDrag) {
                    const intensity = m.swiping
                        ? SWIPE_PROGRESS_MAX
                        : Math.min(Math.hypot(m.pos.x, m.pos.y) / DRAG_INTENSITY_REFERENCE_DISTANCE_PX, 1);
                    if (Math.abs(intensity - m.lastDragReported) > 0.02) {
                        m.lastDragReported = intensity;
                        onDrag(intensity);
                    }
                }
                if (onSwipeProgress) {
                    const progress = m.swiping
                        ? SWIPE_PROGRESS_MAX
                        : Math.min(Math.abs(m.pos.x) / threshold, SWIPE_PROGRESS_MAX);
                    if (Math.abs(progress - m.lastProgressReported) > 0.02) {
                        m.lastProgressReported = progress;
                        onSwipeProgress(progress);
                    }
                }

                // Depth parallax rendering.
                const three = threeRef.current;
                if (three) {
                    const uniforms = three.material.uniforms;
                    uniforms.uInvert.value = invertDepth ? 1 : 0;
                    // Auto grading only applies on top of the dark "current" mode;
                    // the other brightness modes are already at original light.
                    if (brightnessMode === "current" && three.histTotal > 0) {
                        uniforms.uGamma.value = deriveGradingGamma(three.hist, three.histTotal, grading);
                        uniforms.uFilmic.value = grading.filmic ? 1 : 0;
                    } else {
                        uniforms.uGamma.value = 1;
                        uniforms.uFilmic.value = 0;
                    }
                    if (three.hasDepth) {
                        // Scene cards (full artwork): amplified depth term, reduced
                        // base slide to avoid exposing the card edges. Cutouts get
                        // the rigid float base plus a gentler depth differential.
                        uniforms.uFloatBase.value = isCutout ? FLOAT_BASE_CUTOUT : FLOAT_BASE_SCENE;
                        uniforms.uDepthGain.value = 2.6 * params.depthGain * (isCutout ? 0.2 : 1);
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
                    three.renderer.render(three.scene, three.camera);
                }

                // Hologram-style desync: cutout subjects float on their own
                // (damped follow + ambient sway/scale), independent of the card body.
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
                            const lift = m.held ? 1 : m.hovering ? 0.4 : 0;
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
            return () => {
                mountedRef.current = false;
                cancelAnimationFrame(rafId);
            };
        }, [dealIn, id]);

        return (
            <div ref={cardRef} className={styles.card} aria-label={name}>
                <div ref={wrapRef} className={styles.wrap}>
                    <div className={styles.cardBody} />
                    {kind !== "scene" && <div ref={subjectShadowRef} className={styles.subjectShadow} />}
                    <div ref={floatLayerRef} className={styles.floatLayer}>
                        <canvas ref={canvasRef} className={styles.canvas} />
                    </div>
                    {loadError && <div className={styles.errorText}>{loadError}</div>}

                    <div
                        ref={likeStampRef}
                        className={`${styles.stamp} ${styles.likeStamp} ${isStamping ? styles.stamping : ""}`}
                        style={{ "--stamp-duration": `${STAMP_DURATION_MS}ms` } as React.CSSProperties}
                    >
                        LIKE
                    </div>
                    <div ref={nopeStampRef} className={`${styles.stamp} ${styles.nopeStamp}`}>
                        NOPE
                    </div>
                </div>
            </div>
        );
    }
);

ParallaxSwipeCard.displayName = "ParallaxSwipeCard";

export default ParallaxSwipeCard;
