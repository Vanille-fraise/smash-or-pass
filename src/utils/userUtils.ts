export interface UserProfile {
    username?: string | null;
    photoURL?: string | null;
    email?: string | null;
}

/**
 * Returns the avatar URL for a user based on their UID.
 * Returns the API endpoint that redirects to the actual image or 404.
 */
export function getUserAvatarUrl(uid: string | null | undefined): string | null {
    if (!uid) return null;
    return `/api/users/${uid}/avatar`;
}

/**
 * Returns initials for a user based on username or email.
 * Defaults to "U" if neither is available.
 */
export function getUserInitials(user: UserProfile | null | undefined): string {
    if (!user) return "?";

    if (user.username) {
        return user.username.charAt(0).toUpperCase();
    }

    if (user.email) {
        return user.email.charAt(0).toUpperCase();
    }

    return "?";
}
