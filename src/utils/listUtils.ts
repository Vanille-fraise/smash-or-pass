export function getListThumbnailUrl(list: { thumbnail?: string | null; items?: Array<{ imageSrc?: string; imageURL?: string }> } | null | undefined): string | null {
    if (!list) return null;
    if (list.thumbnail) return list.thumbnail;
    // Potential future fallback to items?
    // if (list.items && list.items.length > 0) {
    //     const firstItem = list.items[0];
    //     return firstItem.imageSrc || firstItem.imageURL || null;
    // }
    return null;
}

export function getListInitials(name: string): string {
    return name ? name.charAt(0).toUpperCase() : "?";
}
