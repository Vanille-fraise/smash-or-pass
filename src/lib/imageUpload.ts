import { authFetch } from "./authFetch";
import { optimizeImageFile, analyzeImage, MAX_SIZE_KB, SPECIAL_MAX_SIZE_KB, type ImageVariant, type CropRect } from "./imageProcessing";
import { generateUuid } from "./uuid";

export interface UploadOptions {
    variant: ImageVariant;
    filename?: string;
    onProgress?: (status: string) => void;
    cropRect?: CropRect; // User-repositioned crop window (natural px)
}

/**
 * Centralized function to process and upload an image.
 * 1. Validates file type.
 * 2. Analyzes for animation/transparency (special handling if detected).
 * 3. Processes image (crop, resize, compress - preserves format for special images).
 * 4. Uploads to Vercel Blob.
 */
export async function processAndUploadImage(
    file: File | Blob,
    options: UploadOptions
): Promise<{ url: string; filename: string }> {
    const { variant, filename, onProgress, cropRect } = options;

    // Convert Blob to File if needed
    let fileToProcess: File;
    if (file instanceof File) {
        fileToProcess = file;
    } else {
        fileToProcess = new File([file], filename || `image-${generateUuid()}.png`, { type: file.type || 'image/png' });
    }

    if (!fileToProcess.type.startsWith('image/')) {
        throw new Error('Invalid file type: Must be an image.');
    }

    if (onProgress) onProgress("Analyzing image...");

    // Analyze for animation and transparency
    const analysis = await analyzeImage(fileToProcess);

    // Determine size limit: the larger special budget for animated or transparent
    // sources, the standard one otherwise
    const maxSizeKB = analysis.isSpecial ? SPECIAL_MAX_SIZE_KB : MAX_SIZE_KB;

    // Determine output format: PNG for transparent (to preserve alpha), WebP otherwise
    const outputFormat = analysis.hasTransparency ? 'png' : 'webp';

    if (onProgress) {
        if (analysis.isAnimated) {
            onProgress("Animated image detected, preserving format...");
        } else if (analysis.hasTransparency) {
            onProgress("Transparency detected, compressing as PNG...");
        } else {
            onProgress("Optimizing image...");
        }
    }

    // Process: Crop -> Resize -> Compress
    // Animated: preserve format (canvas loses animation)
    // Transparent: output PNG (preserve alpha)
    // Normal: output WebP (best compression)
    const processedFile = await optimizeImageFile(fileToProcess, {
        variant,
        maxSizeKB,
        outputFormat,
        preserveFormat: analysis.isAnimated,
        cropRect,
    });

    // Determine final filename - ALWAYS use a unique UUID to prevent collisions
    const uniqueId = generateUuid();
    const ext = processedFile.name.split('.').pop() || 'webp';
    // If a filename base was provided, use it as a prefix; otherwise use 'image'
    const prefix = filename ? filename.replace(/\\.[^/.]+$/, "") : 'image';
    const finalName = `${prefix}-${uniqueId}.${ext}`;

    if (onProgress) onProgress("Uploading...");

    const response = await authFetch("/api/upload", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            filename: finalName,
            contentType: processedFile.type,
        }),
    });

    if (!response.ok) {
        throw new Error(`Failed to request presigned upload URL: ${response.statusText}`);
    }

    const { uploadUrl, publicUrl } = await response.json();

    const uploadResponse = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
            "Content-Type": processedFile.type,
        },
        body: processedFile,
    });

    if (!uploadResponse.ok) {
        throw new Error(`Failed to upload file to Cloudflare R2: ${uploadResponse.statusText}`);
    }

    return { url: publicUrl, filename: finalName };
}
