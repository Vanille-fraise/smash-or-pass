import { useCallback } from "react";

export function useClipboardImage(onImageFound: (dataUrl: string) => void) {
    const handlePaste = useCallback(async () => {
        try {
            const items = await navigator.clipboard.read();
            for (const item of items) {
                const imageTypes = item.types.filter((t) => t.startsWith("image/"));
                if (imageTypes.length > 0) {
                    const blob = await item.getType(imageTypes[0]);
                    const reader = new FileReader();
                    reader.onload = () => {
                        if (typeof reader.result === "string") {
                            onImageFound(reader.result);
                        }
                    };
                    reader.readAsDataURL(blob);
                    return;
                }
            }
            alert("No image found in clipboard. Please copy an image first.");
        } catch (err) {
            console.error("Failed to read clipboard:", err);
            alert("Failed to read clipboard. Please ensure you have copied an image.");
        }
    }, [onImageFound]);

    return { handlePaste };
}
