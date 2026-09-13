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
    // Seconds over which the auto-orbit amplitude eases in after a card mounts
    // (or is promoted). The orbit curve starts at its x extreme, so without the
    // ramp a fresh surface visibly pulls sideways the moment it appears; the
    // ramp grows it out of the rest pose instead (and keeps the promotion
    // handoff continuous, frozen rest pose -> ramp start).
    entryRamp: number;
};

export const DEFAULT_MOTION_PARAMS: MotionParams = {
    orbitAmp: 0.1,
    maxTilt: 20,
    speed: 0.2,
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

// --- Card foils (holographic finishes) ---------------------------------------
// Foils are alternate surface finishes for the parallax card, reproducing the
// physical trading-card holograms of simeydotme/pokemon-cards-css (MIT). Unlike
// the old in-shader editions, a foil is a DOM overlay (.card__shine/.card__glare)
// rendered above the WebGL surface inside the tilting card body and driven by the
// SAME single tilt source, so it rides the real 3D perspective. "none" renders no
// overlay (bit-identical to the plain graded surface). Each option maps to the
// data-* attributes the vendored stylesheet's selectors key on; the intentional
// overlaps resolve by CSS source order exactly like the upstream demo.
export type FoilId =
    | "none"
    | "regular-holo"
    | "reverse-holo"
    | "cosmos-holo"
    | "amazing-rare"
    | "radiant-holo"
    | "rainbow-holo"
    | "rainbow-alt"
    | "shiny-rare"
    | "secret-rare"
    | "v-regular"
    | "v-full-art"
    | "v-max"
    | "v-star"
    | "shiny-v"
    | "shiny-vmax"
    | "swsh-pikachu"
    | "trainer-full-art"
    | "trainer-gallery-holo"
    | "trainer-gallery-v-regular"
    | "trainer-gallery-v-max"
    | "trainer-gallery-secret-rare";

// data-* attributes set on the foil root so the vendored attribute selectors
// activate exactly this foil. `trainerGallery` maps to data-trainer-gallery.
export type FoilAttrs = {
    rarity: string;
    subtypes?: string;
    supertype?: string;
    set?: string;
    number?: string;
    trainerGallery?: boolean;
};

export type FoilOption = {
    id: FoilId;
    label: string;
    title: string;
    attrs: FoilAttrs;
};

export const FOIL_OPTIONS: FoilOption[] = [
    { id: "none", label: "No foil", title: "The plain graded surface, exactly as authored", attrs: { rarity: "common" } },
    { id: "regular-holo", label: "Regular holo", title: "Classic rainbow holo: glittering foil masked to the artwork", attrs: { rarity: "rare holo", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "reverse-holo", label: "Reverse holo", title: "Reverse-holo foil across the whole card face", attrs: { rarity: "reverse holo", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "cosmos-holo", label: "Cosmos holo", title: "Cosmos holo: starfield layers drifting over the rainbow foil", attrs: { rarity: "rare holo cosmos", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "amazing-rare", label: "Amazing rare", title: "Amazing rare: dark prismatic foil", attrs: { rarity: "amazing rare", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "radiant-holo", label: "Radiant holo", title: "Radiant rare: radial sunburst foil", attrs: { rarity: "radiant rare", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "rainbow-holo", label: "Rainbow holo", title: "Rainbow rare: full-art rainbow foil", attrs: { rarity: "rare rainbow", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "rainbow-alt", label: "Rainbow alt", title: "Rainbow alt-art secret foil", attrs: { rarity: "rare rainbow alt", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "shiny-rare", label: "Shiny rare", title: "Shiny rare: glitter-heavy silver foil", attrs: { rarity: "rare shiny", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "secret-rare", label: "Secret rare", title: "Secret rare: gold/silver secret-art foil", attrs: { rarity: "rare secret", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "v-regular", label: "V (regular)", title: "Sword & Shield V: dark blue V foil", attrs: { rarity: "rare holo v", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "v-full-art", label: "V full art", title: "V full-art ultra-rare foil", attrs: { rarity: "rare ultra", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "v-max", label: "VMAX", title: "VMAX: prismatic vmax-background foil", attrs: { rarity: "rare holo vmax", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "v-star", label: "VSTAR", title: "VSTAR: golden star-pattern foil", attrs: { rarity: "rare holo vstar", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "shiny-v", label: "Shiny V", title: "Shiny V: glittering silver V foil", attrs: { rarity: "rare shiny v", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "shiny-vmax", label: "Shiny VMAX", title: "Shiny VMAX: glitter vmax foil", attrs: { rarity: "rare shiny vmax", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "swsh-pikachu", label: "Pikachu (SWSH secret)", title: "swsh12pt5 #160 Pikachu secret-art foil", attrs: { rarity: "rare secret", set: "swsh12pt5", number: "160", subtypes: "basic", supertype: "pokémon", trainerGallery: false } },
    { id: "trainer-full-art", label: "Trainer full art", title: "Trainer/supporter full-art ultra foil", attrs: { rarity: "rare ultra", subtypes: "supporter", supertype: "trainer", trainerGallery: false } },
    { id: "trainer-gallery-holo", label: "Trainer Gallery holo", title: "Trainer Gallery rare-holo foil", attrs: { rarity: "rare holo", subtypes: "basic", supertype: "trainer", trainerGallery: true } },
    { id: "trainer-gallery-v-regular", label: "Trainer Gallery V", title: "Trainer Gallery V foil", attrs: { rarity: "rare holo v", subtypes: "basic", supertype: "trainer", trainerGallery: true } },
    { id: "trainer-gallery-v-max", label: "Trainer Gallery VMAX", title: "Trainer Gallery VMAX (rainbow alt) foil", attrs: { rarity: "rare holo vmax", subtypes: "basic", supertype: "trainer", trainerGallery: true } },
    { id: "trainer-gallery-secret-rare", label: "Trainer Gallery secret", title: "Trainer Gallery secret-rare foil", attrs: { rarity: "rare secret", subtypes: "basic", supertype: "trainer", trainerGallery: true } },
];

export const DEFAULT_FOIL: FoilId = "none";

// Foil driver constants: the DOM-overlay adaptation of the repo's pointer model.
// Our card has no per-pixel pointer over the foil, so the single body tilt drives
// the repo's custom properties instead (see SwipeCard's tilt loop):
// - opacity eases toward FOIL_HOVER_OPACITY while the pointer steers the card and
//   toward FOIL_IDLE_OPACITY during the idle auto-orbit, mirroring the repo's own
//   "showcase" value so the foil stays visible on the live top card at rest.
// - the background percentages remap the 0..100 glare pointer through the repo's
//   adjust() sweep (Card.svelte), so the foil shifts with the tilt like upstream.
export const FOIL_IDLE_OPACITY = 0.8;
export const FOIL_HOVER_OPACITY = 1;
export const FOIL_BACKGROUND_X_RANGE: [number, number] = [37, 63];
export const FOIL_BACKGROUND_Y_RANGE: [number, number] = [33, 67];

// Two guards on the tilt->foil percent mapping (applied in SwipeCard's tilt loop)
// that keep the vendored layers reading correctly across the whole tilt range:
// - FOIL_POINTER_CLAMP narrows the 0..100 specular band so the hotspot never runs
//   off the face at full tilt. The repo's shine layers fall off to black far from
//   the hotspot (luminosity / black-edge radials), so an unclamped tilt extreme
//   would wipe the foil to a sliver at one edge; clamping keeps the stack lit and
//   also shortens the background translation, so the pattern rides the card
//   instead of sliding across it.
// - FOIL_FROM_CENTER_SCALE damps --pointer-from-center, which the repo uses to
//   drive per-layer brightness/opacity. Scaling it down stops the foil collapsing
//   toward the far edge as the tilt settles (the "goes dark on hover" artifact).
export const FOIL_POINTER_CLAMP: [number, number] = [15, 85];
export const FOIL_FROM_CENTER_SCALE = 0.75;

// Parallax strength is state-driven: stronger while auto-orbiting, gentle
// while the pointer hovers, eased between the two so it never jumps.
export const STRENGTH_ORBIT = 30;
export const STRENGTH_HOVER = 8;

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
