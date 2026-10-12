import ColorThief from "colorthief";

const loadImage = (url: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        // Pixel readback (ColorThief) requires a CORS-clean canvas; without
        // crossOrigin the canvas is tainted and getImageData throws SecurityError.
        img.crossOrigin = "Anonymous";
        img.onload = () => resolve(img);
        img.onerror = (e) => reject(e);
        img.src = url;
    });
};

export const extractColors = async (imageUrl: string, count: number = 3): Promise<string[]> => {
    if (!imageUrl) return [];

    try {
        const img = await loadImage(imageUrl);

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
