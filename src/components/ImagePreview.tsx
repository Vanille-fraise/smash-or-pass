import React from "react";
import Image from "next/image";
import RemoveCrossButton from "./RemoveCrossButton";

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
        <div className={`group relative flex-shrink-0 overflow-hidden border-2 border-zinc-700 ${isCircle ? "" : "bg-zinc-100 bg-zinc-800"} ${containerClasses}`}>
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

            {allowRemove && onRemove && (isCircle ? (
                <button
                    type="button"
                    onClick={onRemove}
                    className="cursor-pointer absolute inset-0 flex items-center justify-center bg-black/40 text-transparent hover:text-white transition-all"
                    title="Remove image"
                >
                    <span className="font-bold opacity-0 group-hover:opacity-100">✕</span>
                </button>
            ) : (
                <RemoveCrossButton title="Remove image" onClick={onRemove} />
            ))}
        </div>
    );
}
