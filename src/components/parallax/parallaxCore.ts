// Shared parallax render core.
//
// Everything here is pure (no React, no DOM ownership): the depth-displacement
// vertex shader, the per-algorithm fragment shader, the CPU pixel-statistics
// passes, the adaptive grading derivation, and the Three.js scene factory. It is
// consumed by both the self-contained <ParallaxCanvas> (production top card) and
// the dev preview card, so the shaders and the scalar math stay in ONE place and
// can never drift from the values the Modal pipeline precomputes.
//
// The statistic formulas (computeImageStats / computeDepthStats) mirror the
// Modal pipeline (scripts/image-pipeline/modal/modal_app.py) exactly. When the
// pipeline already produced those scalars they are fed in via imageStatsFromWire
// and the getImageData passes are skipped entirely (the mobile-light path).

import * as THREE from "three";
import {
    FLOAT_BASE_CUTOUT,
    PLANE_SEGMENTS,
    type ColorAlgorithm,
} from "../../lib/parallaxPreview";
import type { CardColorStats } from "../../types";

export const CAMERA_Z = 100;

// Alpha floor for the coverage-renormalized edge smoothing. Kept tiny on
// purpose: every vertex straddling the mask edge then renormalizes to the full
// local depth (its mip alpha stays above the floor), so the displaced edge
// offset is constant along the silhouette whatever the sub-cell position - any
// larger floor re-introduces a floor-proportional fraction of the staircase.
// Below the floor the smoothed depth ramps linearly to 0, outside drawn pixels.
export const EDGE_COVERAGE = 0.05;

// Depth-parallax shaders. The standalone visualizer
// (local-work/parallax/index.html) predates the edge-smoothing term below.
export const VERTEX_SHADER = /* glsl */ `
  uniform sampler2D uDepth;
  uniform vec2 uShift;
  uniform float uFloatBase;
  uniform float uDepthGain;
  uniform float uDepthMin;
  uniform float uDepthScale;
  uniform float uInvert;
  uniform float uHasDepth;
  uniform float uEdgeLod;
  uniform float uEdgeCov;
  uniform float uEdgeJump;
  uniform vec2 uInvPlaneScale;
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec3 pos = position;
    if (uHasDepth > 0.5) {
      // Sharp field: the depth the silhouette would quantize to per vertex.
      vec4 m0 = texture2D(uDepth, uv);
      float d0 = m0.r * m0.a;
      // Smoothed field: the stored map is RGB = depth, A = mask, so the mip
      // average renormalized by its alpha is coverage-independent depth, and
      // the alpha floor turns the outside jump into a linear ramp. (three
      // compiles to GLSL ES 3.00 on WebGL2, hence textureLod.)
      vec4 mL = textureLod(uDepth, uv, uEdgeLod);
      float dL = mL.r / max(mL.a, uEdgeCov);
      // Ring weight: interior keeps mip-0 detail, only the bands around depth
      // discontinuities use the smoothed field. The mask-edge band keys on the
      // mip alpha (cutout outlines); scene cards carry their silhouette as a
      // depth step inside an opaque mask (alpha = 1, so that band is dead),
      // hence a second weight keyed on the mip-0 vs mip-L divergence, which
      // peaks exactly at a jump whatever the alpha.
      float w = max(
        1.0 - smoothstep(0.75, 0.95, mL.a),
        smoothstep(uEdgeJump, uEdgeJump * 2.0, abs(d0 - dL))
      );
      float dRaw = mix(d0, dL, w);
      // Max-depth compression: strong depth maps get their near-far range
      // linearly shrunk to the threshold (offset + scale, 1 = untouched).
      float raw = clamp(dRaw - uDepthMin, 0.0, 1.0) * uDepthScale;
      // Combined parallax: a rigid float base makes the whole layer drift
      // over the card body (floating feel) while the depth term adds the
      // internal differential motion (near parts slide more than far parts).
      // The inverted map is the default look (far parts of the subject move
      // more, near parts stay put); the toggle swaps back to the raw map.
      float d = 1.0 - raw;
      d = mix(d, 1.0 - d, uInvert);
      // Carried to the fragment stage so the foil iridescence can key on the
      // same displaced depth (near vs far artwork catch different hues).
      vDepth = d;
      // The plane is overscanned by mesh.scale (see ParallaxCanvas) so a tilt
      // never uncovers the canvas edge; dividing the displacement by that same
      // scale keeps the world-space motion pixel-exact (the scale would
      // otherwise amplify it), so the overscan reads as a static zoom only.
      pos.x += uShift.x * (uFloatBase + d * uDepthGain) * uInvPlaneScale.x;
      pos.y += uShift.y * (uFloatBase + d * uDepthGain) * uInvPlaneScale.y;
    } else {
      vDepth = 0.5;
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

// Builds the fragment shader for one color algorithm. Everything renders in
// linear light and is re-encoded to sRGB on output, except the legacy
// "linear" entry (encodeOutput=false), which reproduces the dark look by
// writing linear values straight to the canvas. The proven tone mappers
// (ACES / AgX / Khronos Neutral) come from three's own tonemapping chunk.
export function buildFragmentShader(encodeOutput: boolean): string {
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
  varying float vDepth;

  // --- Card editions (holo foil) ---------------------------------------------
  // uEdition: 0 none, 1 circle holo, 2 firework holo. The foil is evaluated at
  // vUv, which is glued to the depth-displaced vertices, so it wraps the card's
  // 3D bend, rides the parallax for free and is alpha-masked to the silhouette.
  // uTilt is the live body tilt.
  uniform int uEdition;
  uniform vec2 uTilt;
  uniform float uHoloIntensity;
  uniform float uHoloSheen;
  uniform int uTexture;
  uniform float uHoloTexture;
  // Per-option formula parameters (see parallaxPreview): the shape constants of
  // each edition and heightfield, tunable from the dev panel. Counts break out
  // of constant-bound loops, so the GLSL ES 1.00 loop rules still hold.
  uniform int uCircleRings;
  uniform float uCircleRadiusBase;
  uniform float uCircleRadiusVar;
  uniform float uCircleWobbleAmp;
  uniform float uCircleWobbleFreq;
  uniform float uCircleEdge;
  uniform int uFwBursts;
  uniform float uFwSpokeBase;
  uniform float uFwSpokeVar;
  uniform float uFwRadialFreq;
  uniform float uFwShardSharp;
  uniform float uFwBurstRadius;
  uniform float uFwBurstCore;
  uniform float uFwSilverMix;
  uniform float uTfScale;
  uniform int uTfOctaves;
  uniform float uTfLacunarity;
  uniform float uTfGain;
  uniform float uTfSharpness;
  uniform float uTfJitter;
  uniform float uHoloScale;
  uniform float uHoloDepth;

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

  // --- Card editions (holo foil) ---------------------------------------------
  // Procedural foils composited over the graded artwork in this same pass: no
  // extra textures, no extra draw call, constant-bound loops only, so phones
  // keep the single cheap fragment program. uEdition == 0 never enters here,
  // which keeps the no-edition render bit-identical.

  float holoHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float holoNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = holoHash(i);
    float b = holoHash(i + vec2(1.0, 0.0));
    float c = holoHash(i + vec2(0.0, 1.0));
    float d = holoHash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  // Cosine palette: one smooth iridescent hue cycle.
  vec3 holoRainbow(float t) {
    return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
  }

  // --- Topographic heightfields (foil micro-relief) --------------------------
  // Deterministic, smooth heightfields - the canonical family used for 3D map
  // generation. The foil relief is a VERY slight extra 3D variation layered on
  // top of the card's real depth displacement: never random speckle.

  // Unit gradient vector for a lattice point, from the lattice hash.
  vec2 holoGradVec(vec2 p) {
    float a = 6.28318 * holoHash(p);
    return vec2(cos(a), sin(a));
  }

  // Classic Perlin gradient noise: lattice gradients interpolated by a quintic
  // fade - the standard heightfield of 3D map generation.
  float hPerlin(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = dot(holoGradVec(i), f);
    float b = dot(holoGradVec(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
    float c = dot(holoGradVec(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
    float d = dot(holoGradVec(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 0.5 + 0.5;
  }

  // Simplex noise on the skewed 2D lattice (Gustavson's formulation).
  float hSimplex(vec2 p) {
    const vec2 C = vec2(0.211324865405187, 0.366025403784439);
    vec2 i = floor(p + dot(p, C.yy));
    vec2 x0 = p - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec2 x1 = x0 - i1 + C.xx;
    vec2 x2 = x0 - 1.0 + 2.0 * C.xx;
    vec3 w = max(0.5 - vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2)), 0.0);
    w = w * w * w * w;
    float n = dot(w, vec3(
      dot(holoGradVec(i), x0),
      dot(holoGradVec(i + i1), x1),
      dot(holoGradVec(i + 1.0), x2)));
    return clamp(70.0 * n * 0.5 + 0.5, 0.0, 1.0);
  }

  // Fractal Brownian motion: four Perlin octaves, the terrain-workhorse sum.
  float hFbm(vec2 p) {
    float sum = 0.0;
    float amp = 0.5;
    for (int o = 0; o < 8; o++) {
      if (o >= uTfOctaves) break;
      sum += amp * (hPerlin(p) * 2.0 - 1.0);
      p *= uTfLacunarity;
      amp *= uTfGain;
    }
    return sum * 0.5 + 0.5;
  }

  // Ridged multifractal: creased octaves, mountain-range contour relief.
  float hRidged(vec2 p) {
    float sum = 0.0;
    float amp = 0.5;
    for (int o = 0; o < 8; o++) {
      if (o >= uTfOctaves) break;
      float n = 1.0 - abs(hPerlin(p) * 2.0 - 1.0);
      sum += pow(n, uTfSharpness) * amp;
      p *= uTfLacunarity;
      amp *= uTfGain;
    }
    return clamp(sum, 0.0, 1.0);
  }

  // Voronoi (Worley F1): distance to the nearest feature point of a cellular
  // lattice - cracked/cellular terrain relief.
  float hVoronoi(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float d = 2.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 o = uTfJitter * vec2(holoHash(i + g), holoHash(i + g + 3.7));
        d = min(d, length(g + o - f));
      }
    }
    return clamp(d, 0.0, 1.0);
  }

  float holoHeight(vec2 p) {
    p *= uTfScale;
    // No extra texture: flat field, so the relief gradient and depth term stay 0.
    if (uTexture == 0) return 0.5;
    if (uTexture == 1) return hPerlin(p);
    if (uTexture == 2) return hSimplex(p);
    if (uTexture == 3) return hFbm(p);
    if (uTexture == 4) return hRidged(p);
    return hVoronoi(p);
  }

  // One rainbow field over the whole face: every foil shape below is only a
  // MASK on top of it, so shapes that intersect share the exact same colour at
  // the shared coordinate. Tilt (rc) and the depth term move this single field,
  // which keeps the foil glued to the card's 3D pose. Nothing here reads a
  // clock: the foil is ink printed on the card, so it stays still until tilted.
  float holoHueField(vec2 uv, vec2 rc, float depthTerm) {
    return uv.x * 0.55 + uv.y * 0.35
      + rc.x * 1.1 + rc.y * 0.7
      + depthTerm * uHoloDepth * 0.45;
  }

  // Circle holo (cosmo rings): sharp-edged, organically disturbed rings that
  // mask the global rainbow field (no per-ring hue, so crossings agree).
  vec3 circleHolo(vec2 uv, vec2 rc, float depthTerm) {
    vec3 tint = holoRainbow(holoHueField(uv, rc, depthTerm));
    vec3 acc = vec3(0.0);
    vec2 asp = vec2(0.75, 1.0);
    for (int i = 0; i < 8; i++) {
      if (i >= uCircleRings) break;
      float fi = float(i);
      vec2 c = vec2(holoHash(vec2(fi, 3.7)), holoHash(vec2(fi, 9.1)));
      vec2 dv = (uv - c) * asp;
      float dist = length(dv);
      float ang = atan(dv.y, dv.x);
      // Organic disturbance: smooth low-frequency wobble of the radius,
      // sampled on the unit direction so it is periodic (no seam) and the
      // shape reads as a hand-drawn circle, not a true one.
      vec2 dir = vec2(cos(ang), sin(ang));
      float wob = holoNoise(dir * uCircleWobbleFreq + fi * 7.0) - 0.5;
      float rad = (uCircleRadiusBase + uCircleRadiusVar * holoHash(vec2(fi, 5.3)))
        * (1.0 + uCircleWobbleAmp * wob);
      float band = abs(dist - rad);
      // Very sharp border: a pixel or two of anti-aliasing, no halo at all.
      float ring = 1.0 - smoothstep(uCircleEdge, uCircleEdge * 2.0, band);
      acc += tint * ring;
    }
    return acc;
  }

  // Firework holo (crystal burst): polar spoke bursts around a few centers,
  // sharpened into shards; like the rings they only mask the global field.
  vec3 fireworkHolo(vec2 uv, vec2 rc, float depthTerm) {
    // Silver-biased tint: real crystal foil reads metallic with rainbow glints.
    vec3 tint = mix(holoRainbow(holoHueField(uv, rc, depthTerm)), vec3(0.85), uFwSilverMix);
    vec3 acc = vec3(0.0);
    vec2 asp = vec2(0.75, 1.0);
    for (int i = 0; i < 8; i++) {
      if (i >= uFwBursts) break;
      float fi = float(i);
      vec2 c = vec2(holoHash(vec2(fi, 1.3)), holoHash(vec2(fi, 8.2)));
      vec2 d = (uv - c) * asp;
      float rad = length(d);
      float ang = atan(d.y, d.x);
      // Dense fine needles: high ANGULAR frequency with only a slow radial
      // modulation, so each burst reads as radial shards from its centre (a
      // fast radial term turns the whole face into a concentric moire mesh).
      float spokes = 0.5 + 0.5 * sin(ang * (uFwSpokeBase + uFwSpokeVar * holoHash(vec2(fi, 4.4))) + rad * uFwRadialFreq * uHoloScale);
      float burst = pow(spokes, uFwShardSharp) * smoothstep(uFwBurstRadius, uFwBurstCore, rad);
      acc += tint * burst;
    }
    return acc;
  }

  vec3 applyEdition(vec3 c, float alpha) {
    // Reflection coordinate: face position + live card tilt (strong weight so
    // the colour sweep clearly follows the body rotation) + per-depth offset.
    vec2 rc = (vUv - 0.5) + uTilt * 1.2 + vDepth * uHoloDepth * 0.18;
    // Topographic micro-relief: a very slight extra 3D variation on top of the
    // real depth displacement. The heightfield gradient bends the reflection
    // like a bump map and the height nudges the depth term that drives hue.
    vec2 hp = vUv * uHoloScale * 8.0;
    float h = holoHeight(hp);
    float e = 0.02;
    vec2 grad = vec2(
      holoHeight(hp + vec2(e, 0.0)) - h,
      holoHeight(hp + vec2(0.0, e)) - h) / e;
    rc += grad * uHoloTexture * 0.08;
    float depthTerm = vDepth + (h - 0.5) * uHoloTexture * 1.2;
    float lum = colorLuminance(c);
    vec3 holo;
    if (uEdition == 1) {
      holo = circleHolo(vUv, rc, depthTerm);
    } else {
      holo = fireworkHolo(vUv, rc, depthTerm);
    }
    // Foil reads strongest in mid/dark ink; highlights stay clean.
    float foil = mix(1.0, 1.0 - lum * 0.75, 0.7);
    // Specular sweep: a narrow rainbow band crossing the face with the tilt,
    // coloured by the same global field (offset by half a cycle).
    float sweep = pow(max(0.0, 1.0 - abs((rc.x + rc.y) * 2.2)), 8.0);
    vec3 add = holo * uHoloIntensity * foil
      + holoRainbow(holoHueField(vUv, rc, depthTerm) + 0.5) * sweep * uHoloSheen;
    // Alpha-masked so cutout subjects keep their transparency.
    return c + add * alpha;
  }

  void main() {
    vec4 fg = texture2D(uFg, vUv);
    vec3 c = applyColorAlgorithm(max(fg.rgb, vec3(0.0)));
    float a;
    if (uHasDepth > 0.5) {
      a = texture2D(uDepth, vUv).a;
    } else {
      a = fg.a;
    }
    if (uEdition != 0) {
      c = applyEdition(c, a);
    }
    gl_FragColor = vec4(c, a);${encodeOutput ? "\n    #include <colorspace_fragment>" : ""}
  }
`;
}

export type ThreeObjects = {
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.OrthographicCamera;
    material: THREE.ShaderMaterial;
    mesh: THREE.Mesh;
    hasDepth: boolean;
    depthMin: number;
    depthRange: number;
    edgeJump: number;
    width: number;
    height: number;
    stats: ImageStats;
};

export function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        // Load in CORS mode so the pixels can be uploaded to a WebGL texture
        // without tainting the context. The r2.dev public buckets do send
        // Access-Control-Allow-Origin: *, so this succeeds; what matters is that
        // every request for a card's foreground uses the SAME CORS mode. If the
        // flat preload <img> fetched it in no-cors mode first, Chrome caches a
        // response without ACAO and this CORS re-fetch of the identical URL then
        // fails, dropping the card to the flat fallback. SwipeCard's <Image> and
        // ParallaxCanvas's fallback <img> therefore also set crossOrigin="anonymous"
        // to keep the shared cache entry CORS-clean.
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Failed to load ${src}`));
        img.src = src;
    });
}

export function makeTexture(img: HTMLImageElement, srgb: boolean): THREE.Texture {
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
export function computeDepthStats(img: HTMLImageElement): { min: number; range: number } {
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

// Per-image silhouette depth discontinuity in stored depth units (0..1): the
// jump the renderer must bridge at the drawn outline. The displaced vertex
// grid quantizes that jump into staircase steps (and stretches texels across
// it) with amplitude ~ shift * uDepthGain * edgeJump, so it is exactly the
// per-image term of the artifact predictor. Cutouts measure p90 of the depth
// over the mask edge ring (outside is 0 by construction); scenes measure p99.5
// of the strongest forward-difference gradient. Mirrors the pipeline's
// compute_edge_jump (scripts/image-pipeline/modal/modal_app.py) exactly.
export function computeEdgeJump(img: HTMLImageElement, isCutout: boolean): number {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return 0;
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, w, h);
    const n = w * h;
    const d = new Float32Array(n);
    const mask = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
        d[i] = data[i * 4] / 255;
        mask[i] = data[i * 4 + 3] > 127 ? 1 : 0;
    }
    if (isCutout) {
        // Ring = mask pixels within Chebyshev distance 2 of the background:
        // dilate the complement twice (separable 3-tap max per axis).
        let dil = new Uint8Array(n);
        for (let i = 0; i < n; i++) dil[i] = mask[i] ? 0 : 1;
        for (let pass = 0; pass < 2; pass++) {
            const src = dil;
            const tmp = new Uint8Array(n);
            for (let y = 0; y < h; y++) {
                const row = y * w;
                for (let x = 0; x < w; x++) {
                    const c = src[row + x];
                    const l = x > 0 ? src[row + x - 1] : 0;
                    const r = x < w - 1 ? src[row + x + 1] : 0;
                    tmp[row + x] = c || l || r ? 1 : 0;
                }
            }
            const out = new Uint8Array(n);
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const i2 = y * w + x;
                    const u = y > 0 ? tmp[i2 - w] : 0;
                    const dn = y < h - 1 ? tmp[i2 + w] : 0;
                    out[i2] = tmp[i2] || u || dn ? 1 : 0;
                }
            }
            dil = out;
        }
        const vals: number[] = [];
        for (let i = 0; i < n; i++) if (mask[i] && dil[i]) vals.push(d[i]);
        return percentile(vals, 0.9);
    }
    const vals: number[] = [];
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i2 = y * w + x;
            const gx = x < w - 1 ? Math.abs(d[i2 + 1] - d[i2]) : 0;
            const gy = y < h - 1 ? Math.abs(d[i2 + w] - d[i2]) : 0;
            vals.push(gx > gy ? gx : gy);
        }
    }
    return percentile(vals, 0.995);
}

// Linear-interpolated percentile, matching numpy's default method.
function percentile(values: number[], p: number): number {
    if (values.length === 0) return 0;
    values.sort((a, b) => a - b);
    const idx = p * (values.length - 1);
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    return values[lo] + (values[hi] - values[lo]) * (idx - lo);
}

// --- Adaptive color algorithms -----------------------------------------------
// Every card derives its own grading parameters from its pixel statistics
// (histogram medians/percentiles, per-channel means, log-average luminance),
// so no algorithm is ever "one baked value". Shader ids match the uAlgorithm
// branches in buildFragmentShader.
export const SRGB_TO_LINEAR_EXPONENT = 2.2;
const AUTO_TONE_MIDTONE_TARGET = 0.5;
const AUTO_TONE_GAMMA_MIN = 1 / SRGB_TO_LINEAR_EXPONENT;
const AUTO_TONE_GAMMA_MAX = SRGB_TO_LINEAR_EXPONENT;
const AUTO_LEVELS_BLACK_PERCENTILE = 0.005;
const AUTO_LEVELS_WHITE_PERCENTILE = 0.995;
const EXPOSURE_KEY_TARGET = 0.18;
const EXPOSURE_MIN = 0.5;
const EXPOSURE_MAX = 2;

export const ALGORITHM_IDS: Record<ColorAlgorithm, number> = {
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

export type ImageStats = {
    hist: Uint32Array; // 256-bin sRGB-encoded luminance histogram
    total: number;
    chanSum: Float64Array; // per-channel sums in linear light (s^2.2)
    logLumSum: number; // sum of log(linear luminance), for Reinhard's key
};

// s^2.2 lookup so the per-pixel stats pass stays cheap.
const SRGB_TO_LINEAR_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) SRGB_TO_LINEAR_LUT[i] = Math.pow(i / 255, SRGB_TO_LINEAR_EXPONENT);

export function computeImageStats(img: HTMLImageElement): ImageStats {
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

// Rebuilds the typed-array ImageStats from the JSON scalars the Modal pipeline
// stored, so production never runs getImageData. The wire histogram is a plain
// number[] and chanSum a [r,g,b] tuple; the math expects Uint32/Float64 arrays.
export function imageStatsFromWire(wire?: CardColorStats | null): ImageStats {
    const hist = new Uint32Array(256);
    const chanSum = new Float64Array(3);
    if (!wire) {
        return { hist, total: 0, chanSum, logLumSum: 0 };
    }
    const src = wire.hist ?? [];
    for (let i = 0; i < 256 && i < src.length; i++) hist[i] = src[i] >>> 0;
    chanSum[0] = wire.chanSum?.[0] ?? 0;
    chanSum[1] = wire.chanSum?.[1] ?? 0;
    chanSum[2] = wire.chanSum?.[2] ?? 0;
    return { hist, total: wire.total ?? 0, chanSum, logLumSum: wire.logLumSum ?? 0 };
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

export type GradingUniforms = {
    algorithm: number;
    gamma: number;
    exposure: number;
    toneMappingExposure: number;
    wbGains: [number, number, number];
    black: number;
    white: number;
    lumWhite: number;
};

export const IDENTITY_GRADING: GradingUniforms = {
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
export function deriveGradingUniforms(stats: ImageStats, algorithm: ColorAlgorithm): GradingUniforms {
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

export type ParallaxSceneInput = {
    canvas: HTMLCanvasElement;
    fgImg: HTMLImageElement;
    depthImg: HTMLImageElement | null;
    stats: ImageStats;
    depthMin: number;
    depthRange: number;
    edgeJump: number;
    edgeSmoothCells: number;
    edgeJumpSmooth: number;
    encodeOutput: boolean;
};

// Smoothing footprint in texture px for a grid-relative band, as the mip LOD
// the vertex shader samples the smoothed field at.
export function edgeSmoothLod(cells: number, width: number): number {
    return Math.log2(Math.max(1, cells * (width / PLANE_SEGMENTS)));
}

// Builds the orthographic Three.js scene: one foreground plane displaced by the
// depth map in the vertex shader and graded by the algorithm fragment shader.
export function initParallaxScene(input: ParallaxSceneInput): ThreeObjects {
    const { canvas, fgImg, depthImg, stats, depthMin, depthRange, edgeJump, edgeSmoothCells, edgeJumpSmooth, encodeOutput } = input;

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
        uEdgeLod: { value: edgeSmoothLod(edgeSmoothCells, fgImg.naturalWidth) },
        uEdgeCov: { value: EDGE_COVERAGE },
        uEdgeJump: { value: edgeJumpSmooth },
        uInvPlaneScale: { value: new THREE.Vector2(1, 1) },
        // Edition (holo foil) uniforms. uEdition 0 = no foil: the fragment stage
        // then skips the holo block entirely. The live values are written every
        // frame by ParallaxCanvas, so switching edition is a uniform write only.
        uEdition: { value: 0 },
        uTilt: { value: new THREE.Vector2(0, 0) },
        uHoloIntensity: { value: 0 },
        uHoloSheen: { value: 0 },
        uTexture: { value: 1 },
        uHoloTexture: { value: 0 },
        uCircleRings: { value: 4 },
        uCircleRadiusBase: { value: 0.16 },
        uCircleRadiusVar: { value: 0.2 },
        uCircleWobbleAmp: { value: 0.25 },
        uCircleWobbleFreq: { value: 1.6 },
        uCircleEdge: { value: 0.002 },
        uFwBursts: { value: 5 },
        uFwSpokeBase: { value: 48 },
        uFwSpokeVar: { value: 40 },
        uFwRadialFreq: { value: 24 },
        uFwShardSharp: { value: 10 },
        uFwBurstRadius: { value: 0.4 },
        uFwBurstCore: { value: 0.06 },
        uFwSilverMix: { value: 0.45 },
        uTfScale: { value: 1 },
        uTfOctaves: { value: 4 },
        uTfLacunarity: { value: 2 },
        uTfGain: { value: 0.5 },
        uTfSharpness: { value: 2 },
        uTfJitter: { value: 1 },
        uHoloScale: { value: 1 },
        uHoloDepth: { value: 0 },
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

    return {
        renderer,
        scene,
        camera,
        material,
        mesh,
        hasDepth: Boolean(depthImg),
        depthMin,
        depthRange,
        edgeJump,
        width: W,
        height: H,
        stats,
    };
}

export function disposeParallaxScene(three: ThreeObjects): void {
    // A disposed scene must never leave its canvas on screen (evicted handoff
    // deposits, render blow-ups): detach the effect-owned node with it.
    three.renderer.domElement.remove();
    three.mesh.geometry.dispose();
    (three.material.uniforms.uFg.value as THREE.Texture | null)?.dispose();
    (three.material.uniforms.uDepth.value as THREE.Texture | null)?.dispose();
    three.material.dispose();
    three.renderer.dispose();
}
