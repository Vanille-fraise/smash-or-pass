/**
 * Image processing utilities for client-side optimization.
 * Handles cropping, resizing, format conversion, and special handling for animated/transparent images.
 */

export type ImageVariant = 'square' | 'portrait' | 'default';

// A crop window in natural-source pixels, used to override the default center
// crop when the user repositions the kept slice in the editor.
export interface CropRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface ImageProcessingOptions {
    variant: ImageVariant;
    maxSizeKB?: number;
    maxWidth?: number;
    quality?: number;
    preserveFormat?: boolean; // If true, return original file (for animated images)
    outputFormat?: 'webp' | 'png'; // Output format - png for transparency, webp otherwise
    cropRect?: CropRect; // Explicit crop window (natural px); overrides center crop
}

export interface ImageAnalysis {
    isAnimated: boolean;
    hasTransparency: boolean;
    isSpecial: boolean; // true if animated OR has transparency
}

// Byte budget of a processed upload. Sources that have to keep extra data (an
// animation, an alpha channel) are allowed the larger special budget instead.
export const MAX_SIZE_KB = 400;
export const SPECIAL_MAX_SIZE_KB = 1200;

const DEFAULT_OPTIONS = {
    maxSizeKB: MAX_SIZE_KB,
    maxWidth: 1200,
    quality: 0.9
};

const SPECIAL_SIZE_MULTIPLIER = 2; // Double size limit for animated/transparent images

/**
 * Check if a GIF file has multiple frames (is animated).
 */
async function isAnimatedGif(buffer: ArrayBuffer): Promise<boolean> {
    const view = new Uint8Array(buffer);
    let frameCount = 0;
    // Look for Graphics Control Extension (0x21 0xF9) which precedes each frame
    for (let i = 0; i < view.length - 1; i++) {
        if (view[i] === 0x21 && view[i + 1] === 0xF9) {
            frameCount++;
            if (frameCount > 1) return true;
        }
    }
    return false;
}

/**
 * Check if a PNG is an APNG (animated PNG) by looking for acTL chunk.
 */
async function isAnimatedPng(buffer: ArrayBuffer): Promise<boolean> {
    const view = new Uint8Array(buffer);
    // APNG has an acTL (animation control) chunk: 0x61 0x63 0x54 0x4C
    const acTL = [0x61, 0x63, 0x54, 0x4C];
    for (let i = 0; i < view.length - 4; i++) {
        if (view[i] === acTL[0] && view[i + 1] === acTL[1] &&
            view[i + 2] === acTL[2] && view[i + 3] === acTL[3]) {
            return true;
        }
    }
    return false;
}

/**
 * Check if a WebP is animated by looking for ANIM chunk.
 */
async function isAnimatedWebp(buffer: ArrayBuffer): Promise<boolean> {
    const view = new Uint8Array(buffer);
    // WebP animation has ANIM chunk: 0x41 0x4E 0x49 0x4D
    const ANIM = [0x41, 0x4E, 0x49, 0x4D];
    for (let i = 0; i < view.length - 4; i++) {
        if (view[i] === ANIM[0] && view[i + 1] === ANIM[1] &&
            view[i + 2] === ANIM[2] && view[i + 3] === ANIM[3]) {
            return true;
        }
    }
    return false;
}

/**
 * Detect if an image file is animated.
 */
export async function isAnimatedImage(file: File): Promise<boolean> {
    const buffer = await file.arrayBuffer();
    const type = file.type.toLowerCase();

    if (type === 'image/gif') {
        return isAnimatedGif(buffer);
    }
    if (type === 'image/png') {
        return isAnimatedPng(buffer);
    }
    if (type === 'image/webp') {
        return isAnimatedWebp(buffer);
    }
    return false;
}

const SVG_MIME = 'image/svg+xml';

// A vector has no pixels of its own, so it is rasterized onto this long edge.
// Going larger is wasted work: processImage caps the output at maxWidth and then
// shrinks it further until the encoded file fits the byte budget.
const VECTOR_RASTER_LONG_EDGE = 2048;

// Intrinsic size assumed for an SVG declaring neither width/height nor viewBox.
const VECTOR_FALLBACK_SIZE = { w: 512, h: 512 };

export function isVectorImage(file: Blob): boolean {
    if (file.type.toLowerCase() === SVG_MIME) return true;
    // Drag-and-dropped files sometimes arrive with an empty MIME type.
    return file instanceof File && /\.svg$/i.test(file.name);
}

// The size an SVG declares for itself, in user units. Percentages and physical
// units need a viewport to resolve, so they are ignored in favour of the viewBox.
function vectorIntrinsicSize(markup: string): { w: number; h: number } {
    const root = markup.match(/<svg[^>]*>/i)?.[0] ?? '';
    const length = (name: string) => {
        const raw = root.match(new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1]?.trim();
        const unitless = raw ? /^(\d*\.?\d+)(px)?$/i.exec(raw) : null;
        return unitless ? parseFloat(unitless[1]) : 0;
    };
    const w = length('width');
    const h = length('height');
    if (w > 0 && h > 0) return { w, h };
    const box = (root.match(/\sviewBox\s*=\s*["']([^"']*)["']/i)?.[1] ?? '').trim().split(/[\s,]+/).map(Number);
    if (box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0) return { w: box[2], h: box[3] };
    if (w > 0) return { w, h: w };
    if (h > 0) return { w: h, h };
    return VECTOR_FALLBACK_SIZE;
}

// Stamp the raster size onto the root <svg> so every browser decodes it at exactly
// the dimensions computed here instead of guessing from the viewBox.
function sizedVectorMarkup(markup: string, w: number, h: number): string {
    return markup.replace(
        /<svg\b([^>]*?)(\/?)>/i,
        (_match, attrs: string, selfClosing: string) =>
            `<svg${attrs.replace(/\s(?:width|height)\s*=\s*["'][^"']*["']/gi, '')} width="${w}" height="${h}"${selfClosing}>`
    );
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Could not decode image'));
        img.src = src;
    });
}

export type ImageSource = { drawable: CanvasImageSource; width: number; height: number };

/**
 * Re-declare a vector at an explicit raster size; raster files pass through.
 *
 * This is what makes SVG usable downstream. The reframe overlay and the canvas
 * pipeline then read the same intrinsic size, so a crop rect measured in one lands
 * on the same window in the other. And an explicitly sized SVG is rasterized once
 * on load instead of being re-read from its URL at every draw, which is also what
 * makes it safe to release that URL afterwards.
 */
export async function normalizedImageFile(file: File): Promise<File> {
    if (!isVectorImage(file)) return file;

    const markup = await file.text();
    const intrinsic = vectorIntrinsicSize(markup);
    const scale = VECTOR_RASTER_LONG_EDGE / Math.max(intrinsic.w, intrinsic.h);
    const width = Math.max(1, Math.round(intrinsic.w * scale));
    const height = Math.max(1, Math.round(intrinsic.h * scale));
    return new File([sizedVectorMarkup(markup, width, height)], file.name, { type: SVG_MIME });
}

/**
 * Load an image as something a 2D canvas can draw, together with its pixel size.
 * Raster formats decode straight to an ImageBitmap. SVG has no bitmap of its own,
 * so it is decoded as an <img> element and left to the canvas to rasterize at
 * whatever size it is drawn to, which keeps the vector sharp at every pass of the
 * byte-budget loop.
 */
export async function loadImageSource(file: File): Promise<ImageSource> {
    const normalized = await normalizedImageFile(file);

    if (!isVectorImage(normalized)) {
        const bitmap = await createImageBitmap(normalized);
        return { drawable: bitmap, width: bitmap.width, height: bitmap.height };
    }

    const url = URL.createObjectURL(normalized);
    try {
        const img = await loadImageElement(url);
        return { drawable: img, width: img.naturalWidth, height: img.naturalHeight };
    } finally {
        URL.revokeObjectURL(url);
    }
}

/**
 * Detect if an image has any transparent pixels by drawing to canvas and checking alpha values.
 */
export async function hasTransparency(file: File): Promise<boolean> {
    const type = file.type.toLowerCase();
    // JPEG doesn't support transparency
    if (type === 'image/jpeg' || type === 'image/jpg') return false;

    try {
        const { drawable, width, height } = await loadImageSource(file);
        const canvas = document.createElement('canvas');
        // Use smaller size for performance (scale down large images)
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(width, height));
        canvas.width = Math.floor(width * scale);
        canvas.height = Math.floor(height * scale);

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return false;

        ctx.drawImage(drawable, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        // Check every 4th value (alpha channel) - sample every few pixels for speed
        for (let i = 3; i < data.length; i += 16) { // Check every 4th pixel
            if (data[i] < 255) return true;
        }
        return false;
    } catch {
        return false;
    }
}

/**
 * Analyze an image file for animation and transparency.
 */
export async function analyzeImage(file: File): Promise<ImageAnalysis> {
    const [isAnimated, transparent] = await Promise.all([
        isAnimatedImage(file),
        hasTransparency(file)
    ]);
    return {
        isAnimated,
        hasTransparency: transparent,
        isSpecial: isAnimated || transparent
    };
}

/**
 * Process an image file: crop, resize, and compress.
 * - Animated images: return original (canvas processing loses animation)
 * - Transparent images: output PNG (preserve transparency), compress via dimension reduction
 * - Other images: output WebP with quality+dimension compression
 */
export async function processImage(
    file: File,
    options: ImageProcessingOptions
): Promise<File> {
    const { variant, maxSizeKB = DEFAULT_OPTIONS.maxSizeKB, maxWidth = DEFAULT_OPTIONS.maxWidth, preserveFormat = false, outputFormat = 'webp' } = options;

    // For animated images, we can't process through canvas (loses animation)
    if (preserveFormat) {
        const effectiveMaxKB = maxSizeKB * SPECIAL_SIZE_MULTIPLIER;
        if (file.size > effectiveMaxKB * 1024) {
            console.warn(`Animated image exceeds ${effectiveMaxKB}KB limit. Size: ${(file.size / 1024).toFixed(2)}KB. Cannot compress without losing animation.`);
        }
        return file;
    }

    const { drawable, width: srcWidth, height: srcHeight } = await loadImageSource(file);

    // Calculate crop dimensions
    let cropWidth = srcWidth;
    let cropHeight = srcHeight;
    let cropX = 0;
    let cropY = 0;

    if (variant === 'square') {
        const minDim = Math.min(srcWidth, srcHeight);
        cropWidth = minDim;
        cropHeight = minDim;
        cropX = (srcWidth - minDim) / 2;
        cropY = (srcHeight - minDim) / 2;
    } else if (variant === 'portrait') {
        const targetRatio = 3 / 4;
        const currentRatio = srcWidth / srcHeight;

        if (currentRatio > targetRatio) {
            cropWidth = srcHeight * targetRatio;
            cropHeight = srcHeight;
            cropX = (srcWidth - cropWidth) / 2;
            cropY = 0;
        } else {
            cropWidth = srcWidth;
            cropHeight = srcWidth / targetRatio;
            cropX = 0;
            cropY = (srcHeight - cropHeight) / 2;
        }
    }

    // An explicit crop window (user-repositioned) replaces the center crop.
    if (options.cropRect && variant !== 'default') {
        const r = options.cropRect;
        cropWidth = Math.min(Math.max(1, r.width), srcWidth);
        cropHeight = Math.min(Math.max(1, r.height), srcHeight);
        cropX = Math.min(Math.max(0, r.x), srcWidth - cropWidth);
        cropY = Math.min(Math.max(0, r.y), srcHeight - cropHeight);
    }

    // Setup canvas
    const canvas = document.createElement('canvas');
    let finalWidth = cropWidth;
    let finalHeight = cropHeight;

    if (finalWidth > maxWidth) {
        const scale = maxWidth / finalWidth;
        finalWidth = maxWidth;
        finalHeight = finalHeight * scale;
    }

    canvas.width = finalWidth;
    canvas.height = finalHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get canvas context');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(
        drawable,
        cropX, cropY, cropWidth, cropHeight,
        0, 0, finalWidth, finalHeight
    );

    const maxBytes = maxSizeKB * 1024;
    let currentWidth = finalWidth;
    let currentHeight = finalHeight;
    let blob: Blob;

    if (outputFormat === 'png') {
        // PNG compression: lossless, only dimension reduction works
        const createPngBlob = async (): Promise<Blob> => {
            const b = await new Promise<Blob | null>((resolve) =>
                canvas.toBlob(resolve, 'image/png')
            );
            if (!b) throw new Error('Canvas processing failed');
            return b;
        };

        blob = await createPngBlob();

        while (blob.size > maxBytes) {
            const sizeRatio = maxBytes / blob.size;
            const scaleFactor = Math.sqrt(sizeRatio) * 0.9;

            currentWidth = Math.floor(currentWidth * scaleFactor);
            currentHeight = Math.floor(currentHeight * scaleFactor);

            if (currentWidth < 100 || currentHeight < 100) {
                console.warn(`PNG compression reached minimum dimensions. Final size: ${(blob.size / 1024).toFixed(2)}KB`);
                break;
            }

            canvas.width = currentWidth;
            canvas.height = currentHeight;

            ctx.drawImage(
                drawable,
                cropX, cropY, cropWidth, cropHeight,
                0, 0, currentWidth, currentHeight
            );

            blob = await createPngBlob();
        }

        const newFilename = file.name.replace(/\.[^/.]+$/, "") + ".png";
        return new File([blob], newFilename, { type: 'image/png' });
    } else {
        // WebP compression: quality + dimension reduction
        let quality = options.quality ?? DEFAULT_OPTIONS.quality;

        const createWebpBlob = async (q: number): Promise<Blob> => {
            const b = await new Promise<Blob | null>((resolve) =>
                canvas.toBlob(resolve, 'image/webp', q)
            );
            if (!b) throw new Error('Canvas processing failed');
            return b;
        };

        blob = await createWebpBlob(quality);

        while (blob.size > maxBytes) {
            if (quality > 0.3) {
                quality -= 0.1;
                blob = await createWebpBlob(quality);
                continue;
            }

            const sizeRatio = maxBytes / blob.size;
            const scaleFactor = Math.sqrt(sizeRatio) * 0.9;

            currentWidth = Math.floor(currentWidth * scaleFactor);
            currentHeight = Math.floor(currentHeight * scaleFactor);

            if (currentWidth < 100 || currentHeight < 100) {
                console.warn(`WebP compression reached minimum dimensions. Final size: ${(blob.size / 1024).toFixed(2)}KB`);
                break;
            }

            canvas.width = currentWidth;
            canvas.height = currentHeight;

            ctx.drawImage(
                drawable,
                cropX, cropY, cropWidth, cropHeight,
                0, 0, currentWidth, currentHeight
            );

            quality = 0.7;
            blob = await createWebpBlob(quality);
        }

        const newFilename = file.name.replace(/\.[^/.]+$/, "") + ".webp";
        return new File([blob], newFilename, { type: 'image/webp' });
    }
}

/**
 * Build a File from an image URL / object URL / data URL. Used to re-process a
 * pasted (never-uploaded) source when the user confirms a repositioned crop.
 */
export async function fileFromImageUrl(url: string, name?: string): Promise<File> {
    const res = await fetch(url);
    const blob = await res.blob();
    const filename = name || `image-${Date.now()}.png`;
    return new File([blob], filename, { type: blob.type || 'image/png' });
}

/**
 * Analyze and optimize an image without uploading it.
 * Useful for flows that need compressed local files, such as email attachments.
 */
export async function optimizeImageFile(
    file: File,
    options: ImageProcessingOptions
): Promise<File> {
    const analysis = await analyzeImage(file);

    return processImage(file, {
        ...options,
        preserveFormat: options.preserveFormat ?? analysis.isAnimated,
        outputFormat: options.outputFormat ?? (analysis.hasTransparency ? 'png' : 'webp'),
    });
}
