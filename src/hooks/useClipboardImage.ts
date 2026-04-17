import { useCallback } from "react";
import { generateUuid } from "../lib/uuid";

const CLIPBOARD_FILE_PREFIX = "clipboard";

function getClipboardExtension(mimeType: string): string {
    const rawExtension = mimeType.split("/")[1] || "png";
    return rawExtension === "jpeg" ? "jpg" : rawExtension;
}

export async function readClipboardImageFiles(): Promise<File[]> {
    if (!navigator.clipboard?.read) {
        console.log("Clipboard API or read() method not available");
        return [];
    }

    const items = await navigator.clipboard.read();
    const files: File[] = [];

    for (const item of items) {
        const imageTypes = item.types.filter((type) => type.startsWith("image/"));

        for (const imageType of imageTypes) {
            const blob = await item.getType(imageType);
            const extension = getClipboardExtension(imageType);
            const filename = `${CLIPBOARD_FILE_PREFIX}-${generateUuid()}.${extension}`;
            files.push(new File([blob], filename, { type: imageType }));
        }
    }

    return files;
}

export function useClipboardImage(onImageFound: (dataUrl: string) => void) {
    const handlePaste = useCallback(async () => {
        try {
            const files = await readClipboardImageFiles();
            const firstFile = files[0];

            if (firstFile) {
                const reader = new FileReader();
                reader.onload = () => {
                    if (typeof reader.result === "string") {
                        onImageFound(reader.result);
                    }
                };
                reader.readAsDataURL(firstFile);
                return;
            }

            console.log("No image found in clipboard");
        } catch (err) {
            console.error("Failed to read clipboard:", err);
        }
    }, [onImageFound]);

    return { handlePaste };
}
