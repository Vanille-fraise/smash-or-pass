"use client";

import React from "react";
import { getListThumbnailUrl, getListInitials } from "../utils/listUtils";

type ListThumbnailProps = {
    list: {
        name: string;
        thumbnail?: string | null;
        items?: Array<{ imageSrc?: string; imageURL?: string }>;
    } | null | undefined;
    className?: string; // For the container/image
    fallbackClassName?: string; // Specific for the fallback div (bg color, text color)
    width?: number;
    height?: number;
};

export default function ListThumbnail({
    list,
    className = "h-full w-full object-cover",
    fallbackClassName = "bg-zinc-200 text-zinc-500 dark:bg-zinc-700 dark:text-zinc-400",
    width,
    height
}: ListThumbnailProps) {
    if (!list) {
        return <div className={`${className} ${fallbackClassName} flex items-center justify-center`}>?</div>;
    }

    const url = getListThumbnailUrl(list);

    if (url) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={url} alt={list.name} className={className} width={width} height={height} />;
    }

    return (
        <div className={`${className} ${fallbackClassName} flex items-center justify-center font-bold select-none`}>
            {getListInitials(list.name)}
        </div>
    );
}
