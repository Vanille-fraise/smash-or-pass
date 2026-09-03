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
    type ColorAlgorithm,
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
    colorAlgorithm: ColorAlgorithm;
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

// Builds the fragment shader for one color algorithm. Everything renders in
// linear light and is re-encoded to sRGB on output, except the legacy
// "linear" entry (encodeOutput=false), which reproduces the dark look by
// writing linear values straight to the canvas. The proven tone mappers
// (ACES / AgX / Khronos Neutral) come from three's own tonemapping chunk.
function buildFragmentShader(encodeOutput: boolean): string {
    return /* glsl */ `
  uniform sampler2D uFg;
  uniform sampler2D uDepth;
  uniform float uHasDepth;
  uniform int uAlgorithm;
  uniform float uGamma;
  uniform float uExposure;
  uniform vec3 uWbGains;
  uniform vec2 uBlackWhite;
  uniform float uLumWhite;
  varying vec2 vUv;

  #include <tonemapping_pars_fragment>

  float colorLuminance(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
  }

  vec3 hableCurve(vec3 x) {
    float a = 0.15, b = 0.50, k = 0.10, d = 0.20, e = 0.02, f = 0.30;
    return ((x * (a * x + k * b) + d * e) / (x * (a * x + b) + d * f)) - e / f;
  }

  vec3 applyColorAlgorithm(vec3 c) {
    if (uAlgorithm == 1) {
      // Auto Tone: histogram-derived gamma keying the median to middle gray.
      return pow(max(c, vec3(0.0)), vec3(uGamma));
    }
    if (uAlgorithm == 2) {
      // Auto Levels: percentile black/white stretch on luminance, hue kept.
      float lum = colorLuminance(c);
      float stretched = clamp((lum - uBlackWhite.x) / max(uBlackWhite.y - uBlackWhite.x, 1e-4), 0.0, 1.0);
      return c * (stretched / max(lum, 1e-4));
    }
    if (uAlgorithm == 3) {
      // Gray World white balance + median-key exposure.
      return c * uWbGains * uExposure;
    }
    if (uAlgorithm == 4) {
      // Reinhard (2002) extended operator, key from the log-average luminance.
      float lum = colorLuminance(c);
      float kL = uExposure * lum;
      float mapped = min((kL * (1.0 + kL / (uLumWhite * uLumWhite))) / (1.0 + kL), 1.0);
      return c * (mapped / max(lum, 1e-4));
    }
    if (uAlgorithm == 5) {
      // ACES filmic (three's implementation), normalized to reference white.
      vec3 white = ACESFilmicToneMapping(vec3(1.0));
      return ACESFilmicToneMapping(c) / max(white, vec3(1e-4));
    }
    if (uAlgorithm == 6) {
      // Uncharted 2 (Hable) with the classic 11.2 white point.
      return hableCurve(c * uExposure) / max(hableCurve(vec3(11.2)), vec3(1e-4));
    }
    if (uAlgorithm == 7) {
      // AgX (Blender's default mapper, three's implementation).
      return AgXToneMapping(c);
    }
    if (uAlgorithm == 8) {
      // Khronos PBR Neutral (three's implementation).
      return NeutralToneMapping(c);
    }
    return c;
  }

  void main() {
    vec4 fg = texture2D(uFg, vUv);
    vec3 c = applyColorAlgorithm(max(fg.rgb, vec3(0.0)));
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
    stats: ImageStats;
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

// --- Adaptive color algorithms -----------------------------------------------
// Every card derives its own grading parameters from its pixel statistics
// (histogram medians/percentiles, per-channel means, log-average luminance),
// so no algorithm is ever "one baked value". Shader ids match the uAlgorithm
// branches in buildFragmentShader.
const SRGB_TO_LINEAR_EXPONENT = 2.2;
const AUTO_TONE_MIDTONE_TARGET = 0.5;
const AUTO_TONE_GAMMA_MIN = 1 / SRGB_TO_LINEAR_EXPONENT;
const AUTO_TONE_GAMMA_MAX = SRGB_TO_LINEAR_EXPONENT;
const AUTO_LEVELS_BLACK_PERCENTILE = 0.005;
const AUTO_LEVELS_WHITE_PERCENTILE = 0.995;
const EXPOSURE_KEY_TARGET = 0.18;
const EXPOSURE_MIN = 0.5;
const EXPOSURE_MAX = 2;

const ALGORITHM_IDS: Record<ColorAlgorithm, number> = {
    original: 0,
    linear: 0,
    autoTone: 1,
    autoLevels: 2,
    grayWorld: 3,
    reinhard: 4,
    aces: 5,
    uncharted2: 6,
    agx: 7,
    pbrNeutral: 8,
};

type ImageStats = {
    hist: Uint32Array; // 256-bin sRGB-encoded luminance histogram
    total: number;
    chanSum: Float64Array; // per-channel sums in linear light (s^2.2)
    logLumSum: number; // sum of log(linear luminance), for Reinhard's key
};

// s^2.2 lookup so the per-pixel stats pass stays cheap.
const SRGB_TO_LINEAR_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) SRGB_TO_LINEAR_LUT[i] = Math.pow(i / 255, SRGB_TO_LINEAR_EXPONENT);

function computeImageStats(img: HTMLImageElement): ImageStats {
    const hist = new Uint32Array(256);
    const chanSum = new Float64Array(3);
    let total = 0;
    let logLumSum = 0;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
        return { hist, total, chanSum, logLumSum };
    }
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] <= 127) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lumEnc = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        hist[Math.min(255, (lumEnc * 256) | 0)]++;
        const lr = SRGB_TO_LINEAR_LUT[r];
        const lg = SRGB_TO_LINEAR_LUT[g];
        const lb = SRGB_TO_LINEAR_LUT[b];
        chanSum[0] += lr;
        chanSum[1] += lg;
        chanSum[2] += lb;
        logLumSum += Math.log(Math.max(0.2126 * lr + 0.7152 * lg + 0.0722 * lb, 1e-6));
        total++;
    }
    return { hist, total, chanSum, logLumSum };
}

// Encoded-luminance value at percentile p (0..1), as a 0..1 encoded level.
function histogramPercentile(hist: Uint32Array, total: number, p: number): number {
    const target = total * p;
    let acc = 0;
    for (let i = 0; i < 256; i++) {
        acc += hist[i];
        if (acc >= target) return Math.min(1, (i + 0.5) / 256);
    }
    return 1;
}

// Brightest populated bin, scanned from the top (Reinhard's white point).
function histogramMax(hist: Uint32Array): number {
    for (let i = 255; i >= 0; i--) {
        if (hist[i] > 0) return (i + 0.5) / 256;
    }
    return 1;
}

type GradingUniforms = {
    algorithm: number;
    gamma: number;
    exposure: number;
    toneMappingExposure: number;
    wbGains: [number, number, number];
    black: number;
    white: number;
    lumWhite: number;
};

const IDENTITY_GRADING: GradingUniforms = {
    algorithm: 0,
    gamma: 1,
    exposure: 1,
    toneMappingExposure: 1,
    wbGains: [1, 1, 1],
    black: 0,
    white: 1,
    lumWhite: 1,
};

function clampExposure(value: number): number {
    return Math.min(EXPOSURE_MAX, Math.max(EXPOSURE_MIN, value));
}

// Maps the image statistics onto the parameter set of one algorithm. Median,
// percentiles and the log-average all come off the histogram / pixel sums.
function deriveGradingUniforms(stats: ImageStats, algorithm: ColorAlgorithm): GradingUniforms {
    const base: GradingUniforms = { ...IDENTITY_GRADING, algorithm: ALGORITHM_IDS[algorithm] };
    if (stats.total === 0) return base;

    const medianEnc = histogramPercentile(stats.hist, stats.total, 0.5);
    const medianLinear = Math.pow(medianEnc, SRGB_TO_LINEAR_EXPONENT);
    const keyExposure = clampExposure(EXPOSURE_KEY_TARGET / Math.max(medianLinear, 1e-4));

    switch (algorithm) {
        case "autoTone": {
            // Photoshop-style auto gamma: key the median luminance to middle
            // gray, clamped so it never blows out or over-darkens.
            if (medianEnc <= 0) return { ...base, gamma: AUTO_TONE_GAMMA_MIN };
            const gamma = Math.log(AUTO_TONE_MIDTONE_TARGET) / Math.log(medianEnc);
            return { ...base, gamma: Math.min(AUTO_TONE_GAMMA_MAX, Math.max(AUTO_TONE_GAMMA_MIN, gamma)) };
        }
        case "autoLevels": {
            // Auto Contrast style: remap black/white to the measured
            // percentiles (in linear light), luminance-scaled so hue is kept.
            const black = Math.pow(
                histogramPercentile(stats.hist, stats.total, AUTO_LEVELS_BLACK_PERCENTILE),
                SRGB_TO_LINEAR_EXPONENT
            );
            let white = Math.pow(
                histogramPercentile(stats.hist, stats.total, AUTO_LEVELS_WHITE_PERCENTILE),
                SRGB_TO_LINEAR_EXPONENT
            );
            white = Math.max(white, black + 1e-3);
            return { ...base, black, white };
        }
        case "grayWorld": {
            // Buchsbaum (1980): channel gains equalize the linear means,
            // killing color casts, plus a median-key exposure.
            const meanGray = (stats.chanSum[0] + stats.chanSum[1] + stats.chanSum[2]) / (3 * stats.total);
            const gains: [number, number, number] = [1, 1, 1];
            for (let c = 0; c < 3; c++) {
                gains[c] = Math.min(2, Math.max(0.5, meanGray / Math.max(stats.chanSum[c] / stats.total, 1e-6)));
            }
            return { ...base, wbGains: gains, exposure: keyExposure };
        }
        case "reinhard": {
            // Reinhard (2002) photographic: key scale from the log-average
            // luminance, extended operator with the measured white point.
            const logAvg = Math.exp(stats.logLumSum / stats.total);
            const lumWhite = Math.max(Math.pow(histogramMax(stats.hist), SRGB_TO_LINEAR_EXPONENT), 1e-3);
            return { ...base, exposure: clampExposure(EXPOSURE_KEY_TARGET / Math.max(logAvg, 1e-6)), lumWhite };
        }
        case "aces":
        case "uncharted2":
        case "agx": {
            // Filmic curves normalized by a median-luminance auto exposure.
            // three's built-in mappers apply toneMappingExposure themselves.
            return { ...base, exposure: keyExposure, toneMappingExposure: keyExposure };
        }
        default:
            // original / linear (identity) and pbrNeutral (per-pixel by design).
            return base;
    }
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
            colorAlgorithm,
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
        // Derived grading memoized per scene + algorithm (stats are per image).
        const gradingCache = useRef<{
            three: ThreeObjects | null;
            algorithm: ColorAlgorithm | null;
            uniforms: GradingUniforms | null;
        }>({ three: null, algorithm: null, uniforms: null });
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
        const propsRef = useRef({ params, invertDepth, colorAlgorithm, kind, onSwipe, onDrag, onSwipeProgress });
        useEffect(() => {
            propsRef.current = { params, invertDepth, colorAlgorithm, kind, onSwipe, onDrag, onSwipeProgress };
        });

        // Every algorithm renders in linear light and re-encodes to sRGB on
        // output, except "linear" which writes straight to the canvas (the
        // legacy dark look). Decides which fragment shader variant to build.
        const encodeOutput = colorAlgorithm !== "linear";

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

                    const depthStats = depthImg ? computeDepthStats(depthImg) : { min: 0, range: 1 };
                    const imageStats = computeImageStats(fgImg);

                    const uniforms = {
                        uFg: { value: makeTexture(fgImg, true) },
                        uDepth: { value: depthImg ? makeTexture(depthImg, false) : null },
                        uShift: { value: new THREE.Vector2(0, 0) },
                        uFloatBase: { value: FLOAT_BASE_CUTOUT },
                        uDepthGain: { value: 1 },
                        uDepthMin: { value: 0 },
                        uDepthScale: { value: 1 },
                        uAlgorithm: { value: 0 },
                        uGamma: { value: 1 },
                        uExposure: { value: 1 },
                        uWbGains: { value: new THREE.Vector3(1, 1, 1) },
                        uBlackWhite: { value: new THREE.Vector2(0, 1) },
                        uLumWhite: { value: 1 },
                        toneMappingExposure: { value: 1 },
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
                        stats: imageStats,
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
        }, [imageSrc, depthSrc, encodeOutput]);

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
                const { params, invertDepth, colorAlgorithm, kind, onSwipe, onDrag, onSwipeProgress } = propsRef.current;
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
