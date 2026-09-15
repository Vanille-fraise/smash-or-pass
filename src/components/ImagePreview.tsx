import React from "react";
import Image from "next/image";

type ImagePreviewProps = {
    src: string;
    onRemove?: () => void;
    alt?: string;
    variant?: "circle" | "square";
    allowRemove?: boolean;
};

export default function ImagePreview({ src, onRemove, alt = "Preview", variant = "square", allowRemove = true }: ImagePreviewProps) {
    const isCircle = variant === "circle";
    const isLocalPreview = src.startsWith("blob:") || src.startsWith("data:");
    const containerClasses = isCircle
        ? "h-24 w-24 rounded-full"
        : "h-32 w-32 rounded-md aspect-square";

    return (
        <div className={`group relative flex-shrink-0 overflow-hidden border-2 border-zinc-200 dark:border-zinc-700 ${isCircle ? "" : "bg-zinc-100 dark:bg-zinc-800"} ${containerClasses}`}>
            {isCircle ? (
                <Image src={src} alt={alt} className="h-full w-full object-cover" width={96} height={96} unoptimized={isLocalPreview} />
            ) : (
                <Image
                    src={src}
                    alt={alt}
                    className="h-full w-full object-cover aspect-square"
                    width={128}
                    height={128}
                    unoptimized={isLocalPreview}
                />
            )}

            {allowRemove && onRemove && (
                <button
                    type="button"
                    onClick={onRemove}
                    className={`cursor-pointer absolute ${isCircle ? "inset-0 flex items-center justify-center bg-black/40 text-transparent hover:text-white" : "right-2 top-2 rounded-full bg-black/50 p-1.5 text-white opacity-0 hover:bg-black/70 group-hover:opacity-100"} transition-all`}
                    title="Remove image"
                >
                    {isCircle ? (
                        <span className="font-bold opacity-0 group-hover:opacity-100">✕</span>
                    ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    )}
                </button>
            )}
        </div>
    );
}
