// useVerified: true for public display (home, play), false for edit page
export function getListThumbnailUrl(
    list: {
        thumbnail?: string | null;
        verifiedThumbnail?: string | null;
        items?: Array<{ imageSrc?: string; imageURL?: string }>
    } | null | undefined,
    useVerified: boolean = true
): string | null {
    if (!list) return null;
    // For public display, prefer verifiedThumbnail; fall back to thumbnail
    // For edit display (useVerified=false), use thumbnail directly
    if (useVerified) {
        return list.verifiedThumbnail || list.thumbnail || null;
    }
    return list.thumbnail || null;
}

export function getListInitials(name: string): string {
    return name ? name.charAt(0).toUpperCase() : "?";
}
