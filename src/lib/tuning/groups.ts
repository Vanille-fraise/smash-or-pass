// Registry of tunable groups for the dev-only preview panel. Each field points
// at the exact source declaration the persist route rewrites, and getDefaults()
// reads the live constants so Reset and the 0.1x-10x slider range always track
// the values production actually uses.

import {
    COLOR_ALGORITHM_OPTIONS,
    DEFAULT_COLOR_ALGORITHM,
    DEFAULT_EDGE_JUMP_SMOOTH,
    DEFAULT_EDGE_SMOOTH_CELLS,
    DEFAULT_HOLO_PARAMS,
    DEFAULT_INVERT_DEPTH,
    DEFAULT_MOTION_PARAMS,
    DEFAULT_SHOW_SUBJECT_SHADOW,
} from "../parallaxPreview";
import type { TunableField, TunableGroup, TunableValue } from "./types";

const PARALLAX_FILE = "src/lib/parallaxPreview.ts";

function motionField(key: keyof typeof DEFAULT_MOTION_PARAMS, label: string): TunableField {
    return {
        key,
        label,
        type: "number",
        target: { file: PARALLAX_FILE, symbol: "DEFAULT_MOTION_PARAMS", property: key },
    };
}

// Holo foil look parameters. The panel keys are prefixed so they stay distinct
// from the motion params in the flat values map.
const HOLO_KEYS = {
    intensity: "holoIntensity",
    sheen: "holoSheen",
    sparkle: "holoSparkle",
    patternScale: "holoPatternScale",
    depthCoupling: "holoDepthCoupling",
} as const;

function holoField(key: keyof typeof DEFAULT_HOLO_PARAMS, label: string): TunableField {
    return {
        key: HOLO_KEYS[key],
        label,
        type: "number",
        target: { file: PARALLAX_FILE, symbol: "DEFAULT_HOLO_PARAMS", property: key },
    };
}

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
            key: "edgeSmoothCells",
            label: "Edge smooth",
            type: "number",
            target: { file: PARALLAX_FILE, symbol: "DEFAULT_EDGE_SMOOTH_CELLS" },
        },
        {
            key: "edgeJumpSmooth",
            label: "Edge jump smooth",
            type: "number",
            target: { file: PARALLAX_FILE, symbol: "DEFAULT_EDGE_JUMP_SMOOTH" },
        },
        {
            key: "colorAlgorithm",
            label: "Color algorithm",
            type: "enum",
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
            target: { file: PARALLAX_FILE, symbol: "DEFAULT_INVERT_DEPTH" },
        },
        {
            key: "showSubjectShadow",
            label: "Subject shadow",
            type: "bool",
            target: { file: PARALLAX_FILE, symbol: "DEFAULT_SHOW_SUBJECT_SHADOW" },
        },
        holoField("intensity", "Holo intensity"),
        holoField("sheen", "Holo sheen"),
        holoField("sparkle", "Holo sparkle"),
        holoField("patternScale", "Holo scale"),
        holoField("depthCoupling", "Holo depth"),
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
        edgeSmoothCells: DEFAULT_EDGE_SMOOTH_CELLS,
        edgeJumpSmooth: DEFAULT_EDGE_JUMP_SMOOTH,
        colorAlgorithm: DEFAULT_COLOR_ALGORITHM,
        invertDepth: DEFAULT_INVERT_DEPTH,
        showSubjectShadow: DEFAULT_SHOW_SUBJECT_SHADOW,
        holoIntensity: DEFAULT_HOLO_PARAMS.intensity,
        holoSheen: DEFAULT_HOLO_PARAMS.sheen,
        holoSparkle: DEFAULT_HOLO_PARAMS.sparkle,
        holoPatternScale: DEFAULT_HOLO_PARAMS.patternScale,
        holoDepthCoupling: DEFAULT_HOLO_PARAMS.depthCoupling,
    }),
};

export const TUNING_GROUPS: Record<string, TunableGroup> = {
    parallax: PARALLAX_GROUP,
};
