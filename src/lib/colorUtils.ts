import ColorThief from "colorthief";
// ColorThief reads pixels back, so the load has to be CORS-clean or getImageData
// throws SecurityError.
import { loadImageCors } from "./imageCors";

export const extractColors = async (imageUrl: string, count: number = 3): Promise<string[]> => {
    if (!imageUrl) return [];

    try {
        const img = await loadImageCors(imageUrl);

        const colorThief = new ColorThief();
        const palette = colorThief.getPalette(img, count) as [number, number, number][];

        if (!palette || palette.length === 0) {
            return [];
        }

        return palette.map(rgb =>
            "#" + rgb.map(x => x.toString(16).padStart(2, "0")).join("")
        );
    } catch (e) {
        console.warn("Color extraction failed:", e);
        return [];
    }
};
