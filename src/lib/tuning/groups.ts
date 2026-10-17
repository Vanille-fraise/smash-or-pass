// Registry of tunable groups for the dev-only preview panel. Each field points
// at the exact source declaration the persist route rewrites, and getDefaults()
// reads the live constants so Reset and the 0.1x-10x slider range always track
// the values production actually uses.

import {
    COLOR_ALGORITHM_OPTIONS,
    DEFAULT_CIRCLE_HOLO_PARAMS,
    DEFAULT_COLOR_ALGORITHM,
    DEFAULT_EDGE_JUMP_SMOOTH,
    DEFAULT_EDGE_SMOOTH_CELLS,
    DEFAULT_FBM_PARAMS,
    DEFAULT_FIREWORK_HOLO_PARAMS,
    DEFAULT_HOLO_PARAMS,
    DEFAULT_INVERT_DEPTH,
    DEFAULT_MOTION_PARAMS,
    DEFAULT_PERLIN_PARAMS,
    DEFAULT_RIDGED_PARAMS,
    DEFAULT_SHOW_SUBJECT_SHADOW,
    DEFAULT_SIMPLEX_PARAMS,
    DEFAULT_VORONOI_PARAMS,
} from "../parallaxPreview";
import type { EditionId, HoloTextureId } from "../parallaxPreview";
import { GRAB_BUBBLE_SCALE, LOGO_SIZE_PX } from "../constants";
import type { TunableField, TunableGroup, TunableValue } from "./types";

const PARALLAX_FILE = "src/lib/parallaxPreview.ts";
const CONSTANTS_FILE = "src/lib/constants.ts";

// Throwable Logo Size slider bounds (px). Kept wide enough to judge the logo
// against the nav bar while staying inside a sensible nav height.
const LOGO_SIZE_MIN_PX = 24;
const LOGO_SIZE_MAX_PX = 96;

function motionField(key: keyof typeof DEFAULT_MOTION_PARAMS, label: string): TunableField {
    return {
        key,
        label,
        type: "number",
        section: "Motion",
        target: { file: PARALLAX_FILE, symbol: "DEFAULT_MOTION_PARAMS", property: key },
    };
}

// Holo foil look parameters. The panel keys are prefixed so they stay distinct
// from the motion params in the flat values map.
const HOLO_KEYS = {
    intensity: "holoIntensity",
    sheen: "holoSheen",
    texture: "holoTexture",
    patternScale: "holoPatternScale",
    depthCoupling: "holoDepthCoupling",
} as const;

function holoField(key: keyof typeof DEFAULT_HOLO_PARAMS, label: string): TunableField {
    return {
        key: HOLO_KEYS[key],
        label,
        type: "number",
        section: "Holo look",
        target: { file: PARALLAX_FILE, symbol: "DEFAULT_HOLO_PARAMS", property: key },
    };
}

// Formula parameters of one edition or heightfield: tagged so the panel view
// only shows the set belonging to the currently selected option, and sectioned
// so each set reads as its own block.
function formulaField(
    key: string,
    label: string,
    symbol: string,
    property: string,
    section: string,
    tags: string[],
    int = false
): TunableField {
    return {
        key,
        label,
        type: int ? "int" : "number",
        min: int ? 1 : undefined,
        max: int ? 8 : undefined,
        section,
        tags,
        target: { file: PARALLAX_FILE, symbol, property },
    };
}

const CIRCLE_TAG = "edition:circleHolo";
const FIREWORK_TAG = "edition:fireworkHolo";

export const PARALLAX_GROUP: TunableGroup = {
    id: "parallax",
    label: "Parallax / swipe card",
    fields: [
        motionField("orbitAmp", "Orbit"),
        motionField("maxTilt", "Max tilt"),
        motionField("speed", "Speed"),
        motionField("ambient", "Ambient"),
        motionField("floatAmt", "Float"),
        motionField("depthGain", "Depth"),
        motionField("maxDepth", "Max depth"),
        motionField("maxEdgeStep", "Max edge step"),
        motionField("entryRamp", "Entry ramp"),
        {
            key: "grabBubbleScale",
            label: "Grab scale",
            type: "number",
            section: "Motion",
            target: { file: CONSTANTS_FILE, symbol: "GRAB_BUBBLE_SCALE" },
        },
        {
            key: "edgeSmoothCells",
            label: "Edge smooth",
            type: "number",
            section: "Surface",
            target: { file: PARALLAX_FILE, symbol: "DEFAULT_EDGE_SMOOTH_CELLS" },
        },
        {
            key: "edgeJumpSmooth",
            label: "Edge jump smooth",
            type: "number",
            section: "Surface",
            target: { file: PARALLAX_FILE, symbol: "DEFAULT_EDGE_JUMP_SMOOTH" },
        },
        {
            key: "colorAlgorithm",
            label: "Color algorithm",
            type: "enum",
            section: "Surface",
            options: COLOR_ALGORITHM_OPTIONS.map((option) => ({
                value: option.value,
                label: option.label,
            })),
            target: { file: PARALLAX_FILE, symbol: "DEFAULT_COLOR_ALGORITHM" },
        },
        {
            key: "invertDepth",
            label: "Invert depth",
            type: "bool",
            section: "Surface",
            target: { file: PARALLAX_FILE, symbol: "DEFAULT_INVERT_DEPTH" },
        },
        {
            key: "showSubjectShadow",
            label: "Subject shadow",
            type: "bool",
            section: "Surface",
            target: { file: PARALLAX_FILE, symbol: "DEFAULT_SHOW_SUBJECT_SHADOW" },
        },
        holoField("intensity", "Holo intensity"),
        holoField("sheen", "Holo sheen"),
        holoField("texture", "Holo texture"),
        holoField("patternScale", "Holo scale"),
        holoField("depthCoupling", "Holo depth"),
        // Circle holo formula (visible only while that edition is selected).
        formulaField("cirRings", "Rings", "DEFAULT_CIRCLE_HOLO_PARAMS", "rings", "Circle holo formula", [CIRCLE_TAG], true),
        formulaField("cirRadiusBase", "Radius base", "DEFAULT_CIRCLE_HOLO_PARAMS", "radiusBase", "Circle holo formula", [CIRCLE_TAG]),
        formulaField("cirRadiusVar", "Radius variance", "DEFAULT_CIRCLE_HOLO_PARAMS", "radiusVar", "Circle holo formula", [CIRCLE_TAG]),
        formulaField("cirWobbleAmp", "Wobble amount", "DEFAULT_CIRCLE_HOLO_PARAMS", "wobbleAmp", "Circle holo formula", [CIRCLE_TAG]),
        formulaField("cirWobbleFreq", "Wobble frequency", "DEFAULT_CIRCLE_HOLO_PARAMS", "wobbleFreq", "Circle holo formula", [CIRCLE_TAG]),
        formulaField("cirEdge", "Edge softness", "DEFAULT_CIRCLE_HOLO_PARAMS", "edge", "Circle holo formula", [CIRCLE_TAG]),
        // Firework holo formula.
        formulaField("fwBursts", "Bursts", "DEFAULT_FIREWORK_HOLO_PARAMS", "bursts", "Firework holo formula", [FIREWORK_TAG], true),
        formulaField("fwSpokeBase", "Spoke base", "DEFAULT_FIREWORK_HOLO_PARAMS", "spokeBase", "Firework holo formula", [FIREWORK_TAG]),
        formulaField("fwSpokeVar", "Spoke variance", "DEFAULT_FIREWORK_HOLO_PARAMS", "spokeVar", "Firework holo formula", [FIREWORK_TAG]),
        formulaField("fwRadialFreq", "Radial freq", "DEFAULT_FIREWORK_HOLO_PARAMS", "radialFreq", "Firework holo formula", [FIREWORK_TAG]),
        formulaField("fwShardSharp", "Shard sharpness", "DEFAULT_FIREWORK_HOLO_PARAMS", "shardSharp", "Firework holo formula", [FIREWORK_TAG]),
        formulaField("fwBurstRadius", "Burst radius", "DEFAULT_FIREWORK_HOLO_PARAMS", "burstRadius", "Firework holo formula", [FIREWORK_TAG]),
        formulaField("fwBurstCore", "Burst core", "DEFAULT_FIREWORK_HOLO_PARAMS", "burstCore", "Firework holo formula", [FIREWORK_TAG]),
        formulaField("fwSilverMix", "Silver mix", "DEFAULT_FIREWORK_HOLO_PARAMS", "silverMix", "Firework holo formula", [FIREWORK_TAG]),
        // Heightfield formula of each texture algorithm.
        formulaField("tfPerlinScale", "Relief scale", "DEFAULT_PERLIN_PARAMS", "scale", "Perlin relief", ["texture:perlin"]),
        formulaField("tfSimplexScale", "Relief scale", "DEFAULT_SIMPLEX_PARAMS", "scale", "Simplex relief", ["texture:simplex"]),
        formulaField("tfFbmScale", "Relief scale", "DEFAULT_FBM_PARAMS", "scale", "FBM relief", ["texture:fbm"]),
        formulaField("tfFbmOctaves", "Octaves", "DEFAULT_FBM_PARAMS", "octaves", "FBM relief", ["texture:fbm"], true),
        formulaField("tfFbmLacunarity", "Lacunarity", "DEFAULT_FBM_PARAMS", "lacunarity", "FBM relief", ["texture:fbm"]),
        formulaField("tfFbmGain", "Gain", "DEFAULT_FBM_PARAMS", "gain", "FBM relief", ["texture:fbm"]),
        formulaField("tfRidgedScale", "Relief scale", "DEFAULT_RIDGED_PARAMS", "scale", "Ridged relief", ["texture:ridged"]),
        formulaField("tfRidgedOctaves", "Octaves", "DEFAULT_RIDGED_PARAMS", "octaves", "Ridged relief", ["texture:ridged"], true),
        formulaField("tfRidgedLacunarity", "Lacunarity", "DEFAULT_RIDGED_PARAMS", "lacunarity", "Ridged relief", ["texture:ridged"]),
        formulaField("tfRidgedGain", "Gain", "DEFAULT_RIDGED_PARAMS", "gain", "Ridged relief", ["texture:ridged"]),
        formulaField("tfRidgedSharpness", "Ridge sharpness", "DEFAULT_RIDGED_PARAMS", "sharpness", "Ridged relief", ["texture:ridged"]),
        formulaField("tfVoronoiScale", "Relief scale", "DEFAULT_VORONOI_PARAMS", "scale", "Voronoi relief", ["texture:voronoi"]),
        formulaField("tfVoronoiJitter", "Cell jitter", "DEFAULT_VORONOI_PARAMS", "jitter", "Voronoi relief", ["texture:voronoi"]),
        {
            key: "logoSize",
            label: "Logo size",
            type: "throw",
            section: "Nav",
            min: LOGO_SIZE_MIN_PX,
            max: LOGO_SIZE_MAX_PX,
            target: { file: CONSTANTS_FILE, symbol: "LOGO_SIZE_PX" },
        },
    ],
    getDefaults: (): Record<string, TunableValue> => ({
        orbitAmp: DEFAULT_MOTION_PARAMS.orbitAmp,
        maxTilt: DEFAULT_MOTION_PARAMS.maxTilt,
        speed: DEFAULT_MOTION_PARAMS.speed,
        ambient: DEFAULT_MOTION_PARAMS.ambient,
        floatAmt: DEFAULT_MOTION_PARAMS.floatAmt,
        depthGain: DEFAULT_MOTION_PARAMS.depthGain,
        maxDepth: DEFAULT_MOTION_PARAMS.maxDepth,
        maxEdgeStep: DEFAULT_MOTION_PARAMS.maxEdgeStep,
        entryRamp: DEFAULT_MOTION_PARAMS.entryRamp,
        grabBubbleScale: GRAB_BUBBLE_SCALE,
        edgeSmoothCells: DEFAULT_EDGE_SMOOTH_CELLS,
        edgeJumpSmooth: DEFAULT_EDGE_JUMP_SMOOTH,
        colorAlgorithm: DEFAULT_COLOR_ALGORITHM,
        invertDepth: DEFAULT_INVERT_DEPTH,
        showSubjectShadow: DEFAULT_SHOW_SUBJECT_SHADOW,
        holoIntensity: DEFAULT_HOLO_PARAMS.intensity,
        holoSheen: DEFAULT_HOLO_PARAMS.sheen,
        holoTexture: DEFAULT_HOLO_PARAMS.texture,
        holoPatternScale: DEFAULT_HOLO_PARAMS.patternScale,
        holoDepthCoupling: DEFAULT_HOLO_PARAMS.depthCoupling,
        cirRings: DEFAULT_CIRCLE_HOLO_PARAMS.rings,
        cirRadiusBase: DEFAULT_CIRCLE_HOLO_PARAMS.radiusBase,
        cirRadiusVar: DEFAULT_CIRCLE_HOLO_PARAMS.radiusVar,
        cirWobbleAmp: DEFAULT_CIRCLE_HOLO_PARAMS.wobbleAmp,
        cirWobbleFreq: DEFAULT_CIRCLE_HOLO_PARAMS.wobbleFreq,
        cirEdge: DEFAULT_CIRCLE_HOLO_PARAMS.edge,
        fwBursts: DEFAULT_FIREWORK_HOLO_PARAMS.bursts,
        fwSpokeBase: DEFAULT_FIREWORK_HOLO_PARAMS.spokeBase,
        fwSpokeVar: DEFAULT_FIREWORK_HOLO_PARAMS.spokeVar,
        fwRadialFreq: DEFAULT_FIREWORK_HOLO_PARAMS.radialFreq,
        fwShardSharp: DEFAULT_FIREWORK_HOLO_PARAMS.shardSharp,
        fwBurstRadius: DEFAULT_FIREWORK_HOLO_PARAMS.burstRadius,
        fwBurstCore: DEFAULT_FIREWORK_HOLO_PARAMS.burstCore,
        fwSilverMix: DEFAULT_FIREWORK_HOLO_PARAMS.silverMix,
        tfPerlinScale: DEFAULT_PERLIN_PARAMS.scale,
        tfSimplexScale: DEFAULT_SIMPLEX_PARAMS.scale,
        tfFbmScale: DEFAULT_FBM_PARAMS.scale,
        tfFbmOctaves: DEFAULT_FBM_PARAMS.octaves,
        tfFbmLacunarity: DEFAULT_FBM_PARAMS.lacunarity,
        tfFbmGain: DEFAULT_FBM_PARAMS.gain,
        tfRidgedScale: DEFAULT_RIDGED_PARAMS.scale,
        tfRidgedOctaves: DEFAULT_RIDGED_PARAMS.octaves,
        tfRidgedLacunarity: DEFAULT_RIDGED_PARAMS.lacunarity,
        tfRidgedGain: DEFAULT_RIDGED_PARAMS.gain,
        tfRidgedSharpness: DEFAULT_RIDGED_PARAMS.sharpness,
        tfVoronoiScale: DEFAULT_VORONOI_PARAMS.scale,
        tfVoronoiJitter: DEFAULT_VORONOI_PARAMS.jitter,
        logoSize: LOGO_SIZE_PX,
    }),
};

// Dynamic panel view: the full registry above is what the persist route
// validates against, but the panel only shows the fields of the currently
// selected edition and heightfield - untagged fields always stay visible.
export function parallaxGroupView(edition: EditionId, texture: HoloTextureId): TunableGroup {
    const selected = [`edition:${edition}`, `texture:${texture}`];
    return {
        ...PARALLAX_GROUP,
        fields: PARALLAX_GROUP.fields.filter(
            (field) => !field.tags || field.tags.some((tag) => selected.includes(tag))
        ),
    };
}

export const TUNING_GROUPS: Record<string, TunableGroup> = {
    parallax: PARALLAX_GROUP,
};
