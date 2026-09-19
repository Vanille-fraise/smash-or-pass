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

  // --- Holographic foil (composited in this same pass) -----------------------
  // uFoil: 0 none, 1 regular, 2 cosmos, 3 reverse, 4 secret, 5 v-full-art.
  // The foil is evaluated at vUv, which is glued to the depth-displaced
  // vertices, so it wraps the card's 3D bend and rides the parallax for free
  // and is alpha-masked to the silhouette. uTilt is the live body tilt.
  uniform int uFoil;
  uniform vec2 uTilt;
  uniform float uFoilStrength;
  uniform sampler2D uFoilGlitter;
  uniform sampler2D uFoilGeometric;
  uniform sampler2D uFoilIllusion;
  uniform sampler2D uFoilCosmosTop;
  uniform sampler2D uFoilCosmosMid;
  uniform sampler2D uFoilCosmosBot;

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

  // --- Foil toolkit ----------------------------------------------------------
  // Blend modes and gradients mirror the vendored pokemon-cards-css layer
  // model; the darkening luminosity/exclusion stacks are deliberately replaced
  // by additive/screen speculars so hover never nets darker.

  float holoHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float holoNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = holoHash(i);
    float b = holoHash(i + vec2(1.0, 0.0));
    float c = holoHash(i + vec2(0.0, 1.0));
    float d = holoHash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  vec3 holoRainbow(float t) {
    return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
  }
  float holoPerlin(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = holoHash(i);
    float b = holoHash(i + vec2(1.0, 0.0));
    float c = holoHash(i + vec2(0.0, 1.0));
    float d = holoHash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Photoshop blend formulas (b = backdrop, s = source).
  vec3 blendScreen(vec3 b, vec3 s) { return 1.0 - (1.0 - b) * (1.0 - s); }
  vec3 blendMultiply(vec3 b, vec3 s) { return b * s; }
  vec3 blendOverlay(vec3 b, vec3 s) {
    return mix(2.0 * b * s, 1.0 - 2.0 * (1.0 - b) * (1.0 - s), step(0.5, b));
  }
  vec3 blendHardLight(vec3 b, vec3 s) { return blendOverlay(s, b); }
  vec3 blendSoftLight(vec3 b, vec3 s) {
    return mix(
      2.0 * b * s + b * b * (1.0 - 2.0 * s),
      sqrt(max(b, vec3(0.0))) * (2.0 * s - 1.0) + 2.0 * b * (1.0 - s),
      step(0.5, s));
  }
  vec3 blendLighten(vec3 b, vec3 s) { return max(b, s); }
  vec3 blendColorDodge(vec3 b, vec3 s) {
    return min(b / max(1.0 - s, vec3(1e-3)), vec3(1.0));
  }
  vec3 blendExclusion(vec3 b, vec3 s) { return b + s - 2.0 * b * s; }

  // brightness/contrast/saturate, matching CSS filter() ordering.
  vec3 fBCS(vec3 c, float br, float ct, float sa) {
    c *= br;
    c = (c - 0.5) * ct + 0.5;
    float l = colorLuminance(max(c, vec3(0.0)));
    return clamp(mix(vec3(l), c, sa), 0.0, 1.0);
  }

  // Repeating linear gradient sawtooth 0..1 along an angle, with a phase so the
  // pattern slides with the tilt like CSS background-position.
  float repLinear(vec2 uv, float deg, float freq, float phase) {
    vec2 d = vec2(cos(radians(deg)), sin(radians(deg)));
    return fract(dot(uv, d) * freq + phase);
  }
  float radialAt(vec2 uv, vec2 c, float asp) {
    return length((uv - c) * vec2(asp, 1.0));
  }
  float conicAt(vec2 uv, vec2 c) {
    return atan(uv.y - c.y, uv.x - c.x) / 6.28318 + 0.5;
  }

  // Light coordinate: where the specular gloss sits on the face. Only the
  // LIGHT travels with the tilt (a reflection crossing the surface); every
  // printed pattern below stays glued to vUv so the foil reads as ink on the
  // card, not as a layer sliding over it.
  vec2 foilRC() {
    return (vUv - 0.5) + uTilt * 0.55 + vDepth * 0.10;
  }
  // In-place iridescence: the hue at each printed point cycles with the
  // viewing angle (over a gentle static face gradient and depth offset), so
  // tilting recolors the pattern in place instead of translating it.
  float foilHue(vec2 uv) {
    return uv.x * 0.5 + uv.y * 0.3 + dot(uTilt, vec2(0.4, 0.25))
      + vDepth * 0.15;
  }
  // Micro-relief: a very slight bump that bends the reflection like real foil.
  vec2 foilReliefGrad(vec2 uv) {
    vec2 hp = uv * 24.0;
    float e = 0.05;
    float h = holoPerlin(hp);
    vec2 g = vec2(holoPerlin(hp + vec2(e, 0.0)) - h, holoPerlin(hp + vec2(0.0, e)) - h) / e;
    return g * 0.06;
  }
  // Narrow specular band crossing the face with the tilt (additive, never dark).
  float foilSpecular(vec2 rc, vec2 center) {
    float d = radialAt(rc + 0.5, center, 0.75);
    return pow(max(0.0, 1.0 - d * 1.6), 3.0);
  }

  // --- Per-foil recipes (rgb + weight in .a) ---------------------------------
  vec4 foilRegular(vec2 uv, vec2 rc) {
    // Streak positions are printed (static phase); the tilt only cycles the
    // color each streak shows, exactly like tilting a real holo card.
    float t = repLinear(uv, 110.0, 4.0, 0.0) + foilHue(uv);
    vec3 streak = holoRainbow(t);
    float scan = 0.5 + 0.5 * sin(uv.x * 700.0);
    vec3 col = blendOverlay(streak, vec3(scan));
    float bars = smoothstep(0.55, 0.75, sin(uv.x * 40.0) * 0.5 + 0.5);
    col = blendHardLight(col, vec3(bars));
    col = fBCS(col, 1.1, 1.1, 1.6);
    return vec4(col, 0.65 + 0.25 * foilSpecular(rc, vec2(0.5) + uTilt * 0.3));
  }
  vec4 foilCosmos(vec2 uv, vec2 rc) {
    vec3 base = holoRainbow(repLinear(uv, 70.0, 2.0, 0.0) + foilHue(uv));
    // Starfield layers are printed at fixed offsets; only their hue reacts.
    vec3 bot = texture2D(uFoilCosmosBot, uv).rgb;
    vec3 mid = texture2D(uFoilCosmosMid, uv + 0.31).rgb;
    vec3 top = texture2D(uFoilCosmosTop, uv + 0.62).rgb;
    vec3 col = blendScreen(base * 0.5, bot);
    col = blendScreen(col, mid);
    col = blendLighten(col, top);
    col = fBCS(col, 1.2, 1.4, 1.2);
    return vec4(col, 0.6 + 0.25 * foilSpecular(rc, vec2(0.5) + uTilt * 0.3));
  }
  vec4 foilReverse(vec2 uv, vec2 rc) {
    vec3 pat = texture2D(uFoilGeometric, uv).rgb;
    vec3 tint = holoRainbow(repLinear(uv, 45.0, 1.5, 0.0) + foilHue(uv));
    vec3 col = blendOverlay(pat, tint);
    col = blendHardLight(col, tint);
    col = fBCS(col, 1.1, 1.5, 1.4);
    return vec4(col, 0.6 + 0.25 * foilSpecular(rc, vec2(0.5)));
  }
  vec4 foilSecret(vec2 uv, vec2 rc) {
    vec3 glit = texture2D(uFoilGlitter, uv * 3.0).rgb;
    vec3 glit2 = texture2D(uFoilGlitter, uv * 3.5 + 0.37).rgb;
    float cone = conicAt(uv, vec2(0.5) + uTilt * 0.2);
    vec3 gold = mix(vec3(0.85, 0.65, 0.13), vec3(1.0, 0.9, 0.4), cone);
    // glitter.png is white sparkles on black, so its luminance IS the sparkle
    // mask. The sparkle POSITIONS are printed; the viewing angle only chooses
    // which of them catch the light (twinkle), like real glitter ink.
    float sp1 = colorLuminance(glit);
    float sp2 = colorLuminance(glit2);
    float flick = 0.5 + 0.5 * sin(sp1 * 60.0 + dot(uTilt, vec2(7.0, 5.0)) * 3.0);
    vec3 col = gold * (0.3 + 0.7 * smoothstep(0.12, 0.5, sp1));
    col += gold * (pow(sp1, 2.0) * flick + 0.5 * pow(sp2, 2.0) * (1.0 - flick)) * 1.6;
    col = fBCS(col, 1.2, 1.3, 1.4);
    return vec4(col, 0.6 + 0.25 * foilSpecular(rc, vec2(0.5)));
  }
  vec4 foilVFullArt(vec2 uv, vec2 rc) {
    vec3 ill = texture2D(uFoilIllusion, uv).rgb;
    vec3 sweep = holoRainbow(repLinear(uv, 0.0, 1.5, 0.0) + foilHue(uv));
    // Keep the artwork readable: the prismatic sweep is halved into both blends
    // (exclusion toward mid-grey, overlay at half contrast) instead of recoloring.
    vec3 col = blendExclusion(ill * 0.6, mix(vec3(0.5), sweep, 0.6));
    col = blendOverlay(col, mix(vec3(0.5), sweep, 0.5));
    col = fBCS(col, 1.1, 1.3, 1.2);
    return vec4(col, 0.45 + 0.2 * foilSpecular(rc, vec2(0.5)));
  }

  vec3 applyFoil(vec3 c, float alpha) {
    vec2 rc = foilRC() + foilReliefGrad(vUv);
    vec4 f;
    if (uFoil == 1) f = foilRegular(vUv, rc);
    else if (uFoil == 2) f = foilCosmos(vUv, rc);
    else if (uFoil == 3) f = foilReverse(vUv, rc);
    else if (uFoil == 4) f = foilSecret(vUv, rc);
    else f = foilVFullArt(vUv, rc);
    // Foil reads strongest in mid/dark ink; highlights stay clean.
    float lum = colorLuminance(c);
    float ink = mix(1.0, 1.0 - lum * 0.7, 0.7);
    float w = clamp(f.a * uFoilStrength * ink, 0.0, 1.0);
    vec3 dodged = blendColorDodge(c, f.rgb * 0.6);
    vec3 outc = mix(c, dodged, w);
    outc += holoRainbow(foilHue(vUv) + 0.5)
      * foilSpecular(rc, vec2(0.5) + uTilt * 0.3) * 0.25 * uFoilStrength;
    // Keep cutout transparency: no foil where the surface is transparent.
    return mix(c, outc, alpha);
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
    if (uFoil > 0) {
      c = applyFoil(c, a);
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

// A 1x1 white stand-in so the foil samplers are always bound (three warns and
// substitutes an empty texture for null samplers). Only used when the host is
// not foil-capable, in which case uFoil is 0 and they are never sampled.
function makePlaceholderTexture(): THREE.Texture {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
}

// The vendored pokemon-cards-css image assets, reused as foil samplers so the
// shader recipes keep the library's textures (glitter / geometric / illusion /
// cosmos starfield). Loaded once per page and cached.
export const FOIL_TEXTURE_PATHS = {
    glitter: "/foil/img/glitter.png",
    geometric: "/foil/img/geometric.png",
    illusion: "/foil/img/illusion.png",
    cosmosTop: "/foil/img/cosmos-top-trans.png",
    cosmosMid: "/foil/img/cosmos-middle-trans.png",
    cosmosBot: "/foil/img/cosmos-bottom.png",
} as const;

export type FoilImages = Record<keyof typeof FOIL_TEXTURE_PATHS, HTMLImageElement>;

let foilImagesCache: Promise<FoilImages> | null = null;
export function loadFoilImages(): Promise<FoilImages> {
    if (!foilImagesCache) {
        foilImagesCache = (async () => {
            const [glitter, geometric, illusion, cosmosTop, cosmosMid, cosmosBot] = await Promise.all([
                loadImage(FOIL_TEXTURE_PATHS.glitter),
                loadImage(FOIL_TEXTURE_PATHS.geometric),
                loadImage(FOIL_TEXTURE_PATHS.illusion),
                loadImage(FOIL_TEXTURE_PATHS.cosmosTop),
                loadImage(FOIL_TEXTURE_PATHS.cosmosMid),
                loadImage(FOIL_TEXTURE_PATHS.cosmosBot),
            ]);
            return { glitter, geometric, illusion, cosmosTop, cosmosMid, cosmosBot };
        })();
    }
    return foilImagesCache;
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
    // Foil texture sources. null/undefined = host is not foil-capable (the
    // samplers get 1x1 placeholders and uFoil stays 0, so the no-foil render is
    // untouched).
    foilImgs?: FoilImages | null;
};

// Smoothing footprint in texture px for a grid-relative band, as the mip LOD
// the vertex shader samples the smoothed field at.
export function edgeSmoothLod(cells: number, width: number): number {
    return Math.log2(Math.max(1, cells * (width / PLANE_SEGMENTS)));
}

// Builds the orthographic Three.js scene: one foreground plane displaced by the
// depth map in the vertex shader and graded by the algorithm fragment shader.
export function initParallaxScene(input: ParallaxSceneInput): ThreeObjects {
    const { canvas, fgImg, depthImg, stats, depthMin, depthRange, edgeJump, edgeSmoothCells, edgeJumpSmooth, encodeOutput, foilImgs } = input;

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
        // Foil: 0 = none (early-out in the fragment shader, pixel-identical).
        uFoil: { value: 0 },
        uTilt: { value: new THREE.Vector2(0, 0) },
        uFoilStrength: { value: 0.85 },
        uFoilGlitter: { value: foilImgs ? makeTexture(foilImgs.glitter, true) : makePlaceholderTexture() },
        uFoilGeometric: { value: foilImgs ? makeTexture(foilImgs.geometric, true) : makePlaceholderTexture() },
        uFoilIllusion: { value: foilImgs ? makeTexture(foilImgs.illusion, true) : makePlaceholderTexture() },
        uFoilCosmosTop: { value: foilImgs ? makeTexture(foilImgs.cosmosTop, true) : makePlaceholderTexture() },
        uFoilCosmosMid: { value: foilImgs ? makeTexture(foilImgs.cosmosMid, true) : makePlaceholderTexture() },
        uFoilCosmosBot: { value: foilImgs ? makeTexture(foilImgs.cosmosBot, true) : makePlaceholderTexture() },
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
    for (const key of ["uFoilGlitter", "uFoilGeometric", "uFoilIllusion", "uFoilCosmosTop", "uFoilCosmosMid", "uFoilCosmosBot"]) {
        (three.material.uniforms[key].value as THREE.Texture | null)?.dispose();
    }
    three.material.dispose();
    three.renderer.dispose();
}
