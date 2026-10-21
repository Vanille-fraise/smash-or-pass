"use client";

import React from "react";
import Image from "next/image";
import { getThumbnail, getListInitials } from "../utils/listUtils";
import { useCorsRetryImage } from "../hooks/useCorsRetryImage";

type ListThumbnailProps = {
    list: {
        name: string;
        thumbnail?: string | null;
        verifiedThumbnail?: string | null;
        autoThumbnail?: string | null;
    } | null | undefined;
    className?: string; // For the container/image
    fallbackClassName?: string; // Specific for the fallback div (bg color, text color)
    width?: number;
    height?: number;
    useVerified?: boolean; // true for public display, false for edit page
};

export default function ListThumbnail({
    list,
    className = "h-full w-full object-cover",
    fallbackClassName = "bg-zinc-700 text-zinc-400",
    width,
    height,
    useVerified = true
}: ListThumbnailProps) {
    // Called before the early return below so the hook order is stable;
    // getThumbnail tolerates a null list.
    const url = getThumbnail(list, useVerified);
    const { retry, onError } = useCorsRetryImage(url);

    if (!list) {
        return <div className={`${className} ${fallbackClassName} flex items-center justify-center`}>?</div>;
    }

    if (url) {
        if (width && height) {
            return (
                <Image
                    src={retry ?? url}
                    alt={list.name}
                    className={className}
                    width={width}
                    height={height}
                    crossOrigin="anonymous"
                    onError={onError}
                    style={{ objectFit: 'cover' }}
                />
            );
        }
        return (
            <div className={`relative ${className}`}>
                <Image
                    src={retry ?? url}
                    alt={list.name}
                    fill
                    className="object-cover"
                    crossOrigin="anonymous"
                    onError={onError}
                    sizes="(max-width: 768px) 100vw, 300px"
                />
            </div>
        );
    }

    return (
        <div className={`${className} ${fallbackClassName} flex items-center justify-center font-bold select-none`}>
            {getListInitials(list.name)}
        </div>
    );
}
