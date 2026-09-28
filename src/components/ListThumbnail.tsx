"use client";

import React from "react";
import Image from "next/image";
import { getListThumbnailUrl, getListInitials } from "../utils/listUtils";

type ListThumbnailProps = {
    list: {
        name: string;
        thumbnail?: string | null;
        verifiedThumbnail?: string | null;
        items?: Array<{ imageSrc?: string; imageURL?: string }>;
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
    if (!list) {
        return <div className={`${className} ${fallbackClassName} flex items-center justify-center`}>?</div>;
    }

    const url = getListThumbnailUrl(list, useVerified);

    if (url) {
        if (width && height) {
            return (
                <Image
                    src={url}
                    alt={list.name}
                    className={className}
                    width={width}
                    height={height}
                    crossOrigin="anonymous"
                    style={{ objectFit: 'cover' }}
                />
            );
        }
        return (
            <div className={`relative ${className}`}>
                <Image
                    src={url}
                    alt={list.name}
                    fill
                    className="object-cover"
                    crossOrigin="anonymous"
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
