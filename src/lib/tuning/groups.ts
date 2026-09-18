// Registry of tunable groups for the dev-only preview panel. Each field points
// at the exact source declaration the persist route rewrites, and getDefaults()
// reads the live constants so Reset and the 0.1x-10x slider range always track
// the values production actually uses.

import {
    COLOR_ALGORITHM_OPTIONS,
    DEFAULT_COLOR_ALGORITHM,
    DEFAULT_EDGE_JUMP_SMOOTH,
    DEFAULT_EDGE_SMOOTH_CELLS,
    DEFAULT_INVERT_DEPTH,
    DEFAULT_MOTION_PARAMS,
    DEFAULT_SHOW_SUBJECT_SHADOW,
} from "../parallaxPreview";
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
        logoSize: LOGO_SIZE_PX,
    }),
};

export const TUNING_GROUPS: Record<string, TunableGroup> = {
    parallax: PARALLAX_GROUP,
};
