// Shared helpers for the /{lang}/preview/crop-test evaluation harness.
// Kept self-contained inside the route folder so production upload/crop code
// (src/lib/imageProcessing.ts, ImageDropPreview, etc.) stays untouched.

export interface CropRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface Aspect {
    id: string;
    label: string;
    value: number;
    round?: boolean;
}

// The three aspect targets used across the app: square thumbnails, 3:4 cards,
// and the round profile picture (a square crop shown through a circular mask).
export const ASPECTS: Aspect[] = [
    { id: 'square', label: 'Square 1:1', value: 1 },
    { id: 'card', label: 'Card 3:4', value: 3 / 4 },
    { id: 'round', label: 'Round (PP)', value: 1, round: true },
];

export function getAspect(id: string): Aspect {
    return ASPECTS.find((a) => a.id === id) ?? ASPECTS[0];
}

/**
 * Draw the given source-pixel rect out of a decoded image and return it as a
 * data URL. Used by Model A (react-easy-crop), whose croppedAreaPixels are in
 * natural image pixels. Clamped/guarded so partial rects never crash the canvas.
 */
export function renderCrop(img: HTMLImageElement, r: CropRect): string {
    const nw = img.naturalWidth || img.width;
    const nh = img.naturalHeight || img.height;
    if (!nw || !nh) return '';

    const x = Math.min(Math.max(0, Math.round(r.x)), nw - 1);
    const y = Math.min(Math.max(0, Math.round(r.y)), nh - 1);
    const w = Math.max(1, Math.min(Math.round(r.width), nw - x));
    const h = Math.max(1, Math.min(Math.round(r.height), nh - y));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, x, y, w, h, 0, 0, w, h);
    // Safari may not support webp and silently falls back to png.
    return canvas.toDataURL('image/webp', 0.9);
}

/**
 * Build a default sample landscape at runtime (no binary asset, no CORS taint).
 * The "subject" sits at the LEFT edge while the red outline marks the 3:4
 * center slice the app saves today, reproducing the reported bug: the subject
 * falls outside the saved crop. Flat solid colors only (no gradients).
 */
export function makeSampleImage(): string {
    const W = 1200;
    const H = 800;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // Flat background bands.
    ctx.fillStyle = '#3f3f46'; // zinc-700
    ctx.fillRect(0, 0, W, Math.round(H * 0.55));
    ctx.fillStyle = '#18181b'; // zinc-900
    ctx.fillRect(0, Math.round(H * 0.55), W, H - Math.round(H * 0.55));

    // Subject block near the left edge.
    ctx.fillStyle = '#3b82f6'; // blue-500
    ctx.fillRect(40, 240, 200, 320);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(140, 400);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('SUBJECT', 0, 0);
    ctx.restore();

    // The 3:4 center crop the app saves today.
    const cropH = H;
    const cropW = Math.round((cropH * 3) / 4); // 600
    const cropX = Math.round((W - cropW) / 2); // 300
    ctx.strokeStyle = '#ef4444'; // red-500
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(cropX, 0, cropW, cropH);
    ctx.setLineDash([]);

    // Labels.
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('saved today (center 3:4)', W / 2, 44);
    ctx.fillStyle = '#a1a1aa'; // zinc-400
    ctx.font = '22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('subject is at the left edge, outside the saved slice', 40, 640);

    return canvas.toDataURL('image/png');
}
