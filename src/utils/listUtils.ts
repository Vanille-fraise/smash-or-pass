export type ThumbnailSource = {
    thumbnail?: string | null;
    verifiedThumbnail?: string | null;
    autoThumbnail?: string | null;
};

// Single canonical thumbnail resolver.
// useVerified=true for public display (prefers moderation-approved copy),
// useVerified=false for edit display (shows current effective thumbnail).
export function getThumbnail(list: ThumbnailSource | null | undefined, useVerified = true): string | null {
    if (!list) return null;
    if (useVerified) {
        return list.verifiedThumbnail || list.thumbnail || list.autoThumbnail || null;
    }
    return list.thumbnail || list.autoThumbnail || null;
}

export function getListInitials(name: string): string {
    return name ? name.charAt(0).toUpperCase() : "?";
}
