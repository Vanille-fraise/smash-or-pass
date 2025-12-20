import ColorThief from "colorthief";

const loadImage = (url: string, useCors: boolean): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        if (useCors) {
            img.crossOrigin = "Anonymous";
        }
        img.onload = () => resolve(img);
        img.onerror = (e) => reject(e);
        img.src = url;
    });
};

export const extractColors = async (imageUrl: string, count: number = 3): Promise<string[]> => {
    if (!imageUrl) return [];

    // Determine if we should use CORS (only for http/https URLs, not data URLs)
    const isDataUrl = imageUrl.startsWith("data:");
    const useCors = !isDataUrl;

    try {
        let img: HTMLImageElement;
        try {
            img = await loadImage(imageUrl, useCors);
        } catch {
            // If CORS load failed and we were using CORS, retry without
            if (useCors) {
                console.warn("Color extraction: retrying without CORS");
                img = await loadImage(imageUrl, false);
            } else {
                throw new Error("Image load failed");
            }
        }

        const colorThief = new ColorThief();
        const palette = colorThief.getPalette(img, count) as [number, number, number][];

        if (!palette || palette.length === 0) {
            return [];
        }

        return palette.map(rgb =>
            "#" + rgb.map(x => x.toString(16).padStart(2, "0")).join("")
        );
    } catch (e) {
        console.error("Color extraction failed:", e);
        return [];
    }
};
