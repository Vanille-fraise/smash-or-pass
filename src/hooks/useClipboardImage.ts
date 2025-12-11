import { useCallback } from "react";

export function useClipboardImage(onImageFound: (dataUrl: string) => void) {
    const handlePaste = useCallback(async () => {
        try {
            if (!navigator.clipboard?.read) {
                console.log("Clipboard API or read() method not available");
                return;
            }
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
            // Silent return or optional UI feedback if no image is found, instead of alert
            console.log("No image found in clipboard");
        } catch (err) {
            console.error("Failed to read clipboard:", err);
            // Swallowed the error to prevent interruption, maybe show a toast in a real app
        }
    }, [onImageFound]);

    return { handlePaste };
}
