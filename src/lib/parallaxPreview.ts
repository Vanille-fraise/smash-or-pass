// Local-only parallax preview helpers. The card data comes from the
// visualizer manifest in local-work/parallax, served by dev-only API routes.
// Nothing here touches the database.

export type ParallaxCardKind = "cutout" | "scene";

type ManifestCard = {
    name: string;
    list: string;
    fg: string;
    depth?: string;
    kind?: ParallaxCardKind;
    // Per-card override of the artifact controls, for A/B demo entries in the
    // deck (e.g. a duplicate card rendered with smoothing/clamp disabled).
    tuning?: { edgeSmoothCells?: number; maxEdgeStep?: number };
};

type Manifest = {
    cards: ManifestCard[];
};

export type PreviewCard = {
    id: string;
    name: string;
    list: string;
    imageSrc: string;
    depthSrc?: string;
    kind: ParallaxCardKind;
    tuning?: { edgeSmoothCells?: number; maxEdgeStep?: number };
};

const FILE_ROUTE = "/api/preview/parallax/file";

function toFileUrl(relativePath: string): string {
    return `${FILE_ROUTE}/${relativePath
        .split("/")
        .map((segment) => encodeURIComponent(segment))
        .join("/")}`;
}

export async function fetchPreviewCards(): Promise<PreviewCard[]> {
    const response = await fetch("/api/preview/parallax/manifest", { cache: "no-store" });

    if (!response.ok) {
        throw new Error(`Preview manifest unavailable (${response.status})`);
    }

    const manifest: Manifest = await response.json();

    return manifest.cards.map((card, index) => ({
        id: `${card.list}-${index}-${card.name}`,
        name: card.name,
        list: card.list,
        imageSrc: toFileUrl(card.fg),
        depthSrc: card.depth ? toFileUrl(card.depth) : undefined,
        kind: card.kind ?? "scene",
        tuning: card.tuning,
    }));
}

// Motion tuning parameters, defaults mirror local-work/parallax/index.html.
export type MotionParams = {
    orbitAmp: number;
    maxTilt: number;
    speed: number;
    ambient: number;
    floatAmt: number;
    depthGain: number;
    maxDepth: number;
    // Safety budget (px) for the predicted silhouette step/stretch amplitude
    // (shift x depth gain x edgeJump). Cards whose prediction exceeds it get
    // their depth term scaled down so the artifact can never appear.
    maxEdgeStep: number;
    // Seconds over which the entry motion eases after a card mounts (or is
    // promoted), growing out of the exact rest pose. Scene (full-picture)
    // cards rest slightly tilted LEFT while stacked (SCENE_ENTRY_SHIFT plane
    // units of parallax offset inside ParallaxCanvas) and re-align to center
    // over entryRamp via the global smooth-out (easeOutCubic) on promotion;
    // their body x orbit starts at its rightward center crossing at the
    // orbit's own natural speed, so the settle carries its momentum straight
    // into the orbit. Cutouts instead play one out-and-back x body swing over
    // 2 * entryRamp (out via the global smooth-in easeInOutCubic, home via
    // easeOutCubic), and the y drift, the card-body sway and the cutout float
    // sway ramp their amplitude in over entryRamp (their sines run on absolute
    // time, so an un-ramped amplitude jumps to an arbitrary phase the moment
    // the frame loop starts).
    entryRamp: number;
};

export const DEFAULT_MOTION_PARAMS: MotionParams = {
    orbitAmp: 0.168,
    maxTilt: 20,
    speed: 0.24,
    ambient: 0.25,
    floatAmt: 1.7,
    depthGain: 3,
    maxDepth: 1,
    maxEdgeStep: 1.5,
    entryRamp: 1.2,
};

// Silhouette edge smoothing footprint, in vertex-grid cells: the displaced
// field blends to a mip-averaged, coverage-renormalized depth in a ring around
// the mask edge so the outline stays a smooth curve instead of quantizing to
// the grid. Sized in cells (not px) so the band is always resolved by the
// plane tessellation, whatever the image resolution.
export const DEFAULT_EDGE_SMOOTH_CELLS = 2.5;

// Jump-keyed smoothing threshold in stored-depth units: the ring-limited band
// keys on the mask edge via mip alpha, but scene cards carry their silhouette
// as a depth step INSIDE an opaque mask (alpha = 1 everywhere), so a second
// weight keys on the mip-0 vs mip-L divergence, which peaks exactly at depth
// discontinuities whatever the alpha. The band ramps over [T, 2T] of the jump.
export const DEFAULT_EDGE_JUMP_SMOOTH = 0.06;

// Proven color algorithms selectable per card in the preview. All render in
// linear light with a correct sRGB re-encode; the adaptive entries derive
// their parameters from the card's own pixel statistics at load time, so
// every image gets its own correction instead of a single baked value.
export type ColorAlgorithm =
    | "original"
    | "linear"
    | "autoTone"
    | "autoLevels"
    | "grayWorld"
    | "reinhard"
    | "aces"
    | "uncharted2"
    | "agx"
    | "pbrNeutral";

export const COLOR_ALGORITHM_OPTIONS: { value: ColorAlgorithm; label: string; title: string }[] = [
    { value: "original", label: "Original (default colors)", title: "Identity: decode sRGB to linear, re-encode. Exactly the artwork as authored" },
    { value: "linear", label: "Linear light — no re-encode", title: "The dark legacy look: scene-linear values written straight to the canvas (gamma 2.2 crush)" },
    { value: "autoTone", label: "Auto Tone (midtone key)", title: "Adaptive gamma from the histogram median: keys the median luminance to middle gray, limited to one gamma step either way" },
    { value: "autoLevels", label: "Auto Levels (percentile stretch)", title: "Adaptive black/white points from the 0.5%/99.5% luminance percentiles, scaled on luminance so hue is preserved" },
    { value: "grayWorld", label: "Gray World WB", title: "Adaptive white balance equalizing per-channel linear means (kills color casts) plus median-key exposure" },
    { value: "reinhard", label: "Reinhard photographic", title: "Adaptive Reinhard (2002): key scale from the log-average luminance, extended operator with the measured white point" },
    { value: "aces", label: "ACES filmic", title: "Industry-standard ACES curve (three.js implementation) with adaptive median-luminance auto exposure" },
    { value: "uncharted2", label: "Uncharted 2 (Hable)", title: "Naughty Dog's game-industry curve with white-point normalization and adaptive auto exposure" },
    { value: "agx", label: "AgX (Blender)", title: "Blender's default tone mapper: preserves hue through highlights, never over-saturates; adaptive auto exposure" },
    { value: "pbrNeutral", label: "Khronos PBR Neutral", title: "glTF standard neutral mapper: authoring colors pass through untouched below 0.76 luminance, highlights compressed and desaturated" },
];

export const DEFAULT_COLOR_ALGORITHM: ColorAlgorithm = "pbrNeutral";

// Display-type defaults shared by the production card and the preview so the
// dev-only tuning panel can persist changes back here (see src/lib/tuning).
export const DEFAULT_INVERT_DEPTH: boolean = false;
export const DEFAULT_SHOW_SUBJECT_SHADOW: boolean = false;

// --- Card editions (holo foil) ------------------------------------------------
// Editions are alternate surface finishes for the parallax card, inspired by
// physical trading-card foils (Pokemon holo, Balatro editions). The value is a
// shader-branch id: "none" leaves the surface exactly as authored (bit-identical
// render), every other entry composites a procedural foil inside the same WebGL
// pass (see parallaxCore). New editions are one enum entry + one shader branch.
export type EditionId = "none" | "circleHolo" | "fireworkHolo";

export const EDITION_OPTIONS: { value: EditionId; label: string; title: string }[] = [
    { value: "none", label: "No edition", title: "The plain graded surface, exactly as authored" },
    { value: "circleHolo", label: "Circle holo (cosmo rings)", title: "Sharp disturbed rainbow rings masking one time-evolving gradient, sweeping with the tilt" },
    { value: "fireworkHolo", label: "Firework holo (crystal burst)", title: "Crystalline radial burst foil masking the same evolving rainbow gradient" },
];

// Fragment-shader branch ids; must match the uEdition comparisons in parallaxCore.
export const EDITION_SHADER_IDS: Record<EditionId, number> = {
    none: 0,
    circleHolo: 1,
    fireworkHolo: 2,
};

export const DEFAULT_EDITION: EditionId = "none";

// Foil micro-relief texture: the heightfield algorithm that adds a very slight
// extra 3D variation on top of the card's real depth displacement. These are
// the canonical topography heightfields from 3D map generation (Perlin first,
// the standard one); the fragment shader branches on the matching id.
export type HoloTextureId = "none" | "perlin" | "simplex" | "fbm" | "ridged" | "voronoi";

export const HOLO_TEXTURE_OPTIONS: { value: HoloTextureId; label: string; title: string }[] = [
    { value: "none", label: "No extra texture", title: "Plain foil: no topographic micro-relief layered on top" },
    { value: "perlin", label: "Perlin noise", title: "Classic gradient noise - the standard 3D map generation heightfield" },
    { value: "simplex", label: "Simplex noise", title: "Perlin's simplex lattice: smoother, fewer directional artifacts" },
    { value: "fbm", label: "Fractal Brownian motion", title: "Layered Perlin octaves: natural terrain-like relief" },
    { value: "ridged", label: "Ridged multifractal", title: "Ridge-crested octaves: mountain-range contour relief" },
    { value: "voronoi", label: "Voronoi cells", title: "Worley cellular distance: cracked/cellular terrain relief" },
];

// Fragment-shader branch ids; must match the uTexture comparisons in parallaxCore.
export const HOLO_TEXTURE_SHADER_IDS: Record<HoloTextureId, number> = {
    none: 0,
    perlin: 1,
    simplex: 2,
    fbm: 3,
    ridged: 4,
    voronoi: 5,
};

export const DEFAULT_HOLO_TEXTURE: HoloTextureId = "none";

// Foil look parameters, tunable through the dev panel like the motion params.
// intensity: overall foil strength; sheen: tilt-driven specular sweep; texture:
// micro-relief strength (topographic heightfield bend); patternScale: pattern
// frequency; depthCoupling: how much the depth parallax shifts the iridescence
// (near vs far catch different hues).
export type HoloParams = {
    intensity: number;
    sheen: number;
    texture: number;
    patternScale: number;
    depthCoupling: number;
};

export const DEFAULT_HOLO_PARAMS: HoloParams = {
    intensity: 0.5,
    sheen: 0.3,
    texture: 0.25,
    patternScale: 1,
    depthCoupling: 0.6,
};

// Per-edition formula parameters: the constants of each foil's shape formula,
// exposed to the dev panel so the look of each edition is tunable per option.
// rings/bursts count the masked shapes (the shader loops to a constant bound
// and breaks on the count); the rest shape the disturbance, border and falloff.
export type CircleHoloParams = {
    rings: number;
    radiusBase: number;
    radiusVar: number;
    wobbleAmp: number;
    wobbleFreq: number;
    edge: number;
};

export const DEFAULT_CIRCLE_HOLO_PARAMS: CircleHoloParams = {
    rings: 4,
    radiusBase: 0.16,
    radiusVar: 0.2,
    wobbleAmp: 0.25,
    wobbleFreq: 1.6,
    edge: 0.002,
};

// Firework holo (crystal burst) formula parameters: `bursts` radial burst
// centres, each with hash-jittered spoke count (spokeBase + spokeVar) and a
// slow radial modulation (radialFreq); shardSharp pow-sharpens the spokes into
// needles, burstRadius/burstCore bound the radial falloff, silverMix biases the
// shared rainbow tint towards metal.
export type FireworkHoloParams = {
    bursts: number;
    spokeBase: number;
    spokeVar: number;
    radialFreq: number;
    shardSharp: number;
    burstRadius: number;
    burstCore: number;
    silverMix: number;
};

export const DEFAULT_FIREWORK_HOLO_PARAMS: FireworkHoloParams = {
    bursts: 5,
    spokeBase: 48,
    spokeVar: 40,
    radialFreq: 24,
    shardSharp: 10,
    burstRadius: 0.4,
    burstCore: 0.06,
    silverMix: 0.45,
};

// Per-texture heightfield formula parameters. One typed shape for every
// algorithm: keys a given formula does not use stay dormant (never displayed,
// never read by that shader branch) so the record stays uniformly typed.
// scale multiplies the lattice frequency; octaves/lacunarity/gain shape the
// multifractal sums; sharpness creases the ridges; jitter spreads the Voronoi
// feature points.
export type HoloTextureFormulaParams = {
    scale: number;
    octaves: number;
    lacunarity: number;
    gain: number;
    sharpness: number;
    jitter: number;
};

export const DEFAULT_PERLIN_PARAMS: HoloTextureFormulaParams = {
    scale: 1,
    octaves: 4,
    lacunarity: 2,
    gain: 0.5,
    sharpness: 2,
    jitter: 1,
};

export const DEFAULT_SIMPLEX_PARAMS: HoloTextureFormulaParams = {
    scale: 1,
    octaves: 4,
    lacunarity: 2,
    gain: 0.5,
    sharpness: 2,
    jitter: 1,
};

export const DEFAULT_FBM_PARAMS: HoloTextureFormulaParams = {
    scale: 1,
    octaves: 4,
    lacunarity: 2.03,
    gain: 0.5,
    sharpness: 2,
    jitter: 1,
};

export const DEFAULT_RIDGED_PARAMS: HoloTextureFormulaParams = {
    scale: 1,
    octaves: 4,
    lacunarity: 2.17,
    gain: 0.5,
    sharpness: 2,
    jitter: 1,
};

export const DEFAULT_VORONOI_PARAMS: HoloTextureFormulaParams = {
    scale: 1,
    octaves: 4,
    lacunarity: 2,
    gain: 0.5,
    sharpness: 2,
    jitter: 1,
};

// "No extra texture": the relief is off, so every key stays dormant forever.
export const DEFAULT_NO_TEXTURE_PARAMS: HoloTextureFormulaParams = {
    scale: 1,
    octaves: 4,
    lacunarity: 2,
    gain: 0.5,
    sharpness: 2,
    jitter: 1,
};

export const DEFAULT_HOLO_TEXTURE_FORMULAS: Record<HoloTextureId, HoloTextureFormulaParams> = {
    none: DEFAULT_NO_TEXTURE_PARAMS,
    perlin: DEFAULT_PERLIN_PARAMS,
    simplex: DEFAULT_SIMPLEX_PARAMS,
    fbm: DEFAULT_FBM_PARAMS,
    ridged: DEFAULT_RIDGED_PARAMS,
    voronoi: DEFAULT_VORONOI_PARAMS,
};

// Parallax strength is state-driven: stronger while auto-orbiting, gentle
// while the pointer hovers, eased between the two so it never jumps.
export const STRENGTH_ORBIT = 30;
export const STRENGTH_HOVER = 8;

// X-amplitude factor of the idle orbit (relative to orbitAmp): the yaw orbit
// is trimmed against the pitch orbit to suit the 3:4 card.
export const ORBIT_X_FACTOR = 0.7;

// Left rest offset of a scene (full-picture) card, in parallax plane units
// (the uShift unit): the stacked frozen pose rests at the full offset and
// promotion eases it home over entryRamp. Sized independently of the orbit
// so the settle stays a subtle hint of left tilt.
export const SCENE_ENTRY_SHIFT = 1;

// Ambient idle body sway on the yaw: amplitude gain over params.ambient and
// angular frequency (rad/s). Raised +20% from the original 1.2 / 1.2.
export const SWAY_GAIN = 1.44;
export const SWAY_FREQ = 1.44;

// Per-axis displacement factor on the published tilt: shift = tilt * strength *
// factor, clamped to STRENGTH_HOVER * factor. X is the isotropic factor (phone
// uses it on BOTH axes so the depth shift is circular); desktop hover trims Y
// to suit the 3:4 card, where an equal pointer offset spans more height.
export const PARALLAX_SHIFT_X = 0.4;
export const PARALLAX_SHIFT_Y_DESKTOP = 0.25;

// Rigid float base for the vertex shader displacement formula
// uShift * (uFloatBase + depth * uDepthGain).
export const FLOAT_BASE_CUTOUT = 0.45;
export const FLOAT_BASE_SCENE = 0.15;

// Card box aspect (width / height). The canvas is cover-fit into this fixed
// ratio, so an image whose natural aspect differs is cropped on one axis; that
// crop margin is real hidden artwork a tilt can reveal instead of uncovering
// transparent canvas. Mirrors the `aspect-[3/4]` on the card (SwipeCard).
export const CARD_ASPECT = 3 / 4;

// A cover margin below this many canvas pixels is aspect-rounding noise, not a
// real crop (e.g. a 415x554 image in a 3:4 box yields ~0.3px). Such an axis is
// treated as non-cropped: no reveal zoom, and any transparency a tilt exposes
// at that edge is the artwork's true boundary, which is the intended look.
export const COVER_CROP_EPSILON = 2;

export const PLANE_SEGMENTS = 160;
