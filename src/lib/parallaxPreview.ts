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
};

export const DEFAULT_MOTION_PARAMS: MotionParams = {
    orbitAmp: 0.1,
    maxTilt: 20,
    speed: 0.2,
    ambient: 0.25,
    floatAmt: 1.7,
    depthGain: 3,
    maxDepth: 1,
};

// Per-image automatic color grading options (combinable). Each gamma-based
// algorithm derives its own correction exponent from the image histogram;
// when several are enabled the strongest correction wins. Filmic is a fixed
// ACES-style curve applied after the gamma. Grading only affects the
// "current" brightness mode (the dark linear-as-sRGB look).
export type ColorGrading = {
    autoGamma: boolean;
    shadowGuard: boolean;
    maxEntropy: boolean;
    filmic: boolean;
};

export const DEFAULT_COLOR_GRADING: ColorGrading = {
    autoGamma: false,
    shadowGuard: false,
    maxEntropy: false,
    filmic: false,
};

// Parallax strength is state-driven: stronger while auto-orbiting, gentle
// while the pointer hovers, eased between the two so it never jumps.
export const STRENGTH_ORBIT = 30;
export const STRENGTH_HOVER = 8;

// Rigid float base for the vertex shader displacement formula
// uShift * (uFloatBase + depth * uDepthGain).
export const FLOAT_BASE_CUTOUT = 0.45;
export const FLOAT_BASE_SCENE = 0.15;

export const PLANE_SEGMENTS = 160;

export const DEAL_IN_OFFSET_Y_PX = 220;
export const DEAL_IN_SCALE = 0.9;
