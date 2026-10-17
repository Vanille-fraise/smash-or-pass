export const GUEST_USERNAME_PREFIX = "guest-";
export const TEMPORARY_USERNAME_PREFIX = "user_";
export const TEMPORARY_USERNAME_UID_LENGTH = 12;
const TEMPORARY_USERNAME_ALLOWED_CHARACTERS_REGEX = /[^a-zA-Z0-9_-]/g;

export function buildGuestUsername(uid: string): string {
    return `${GUEST_USERNAME_PREFIX}${uid}`;
}

export function buildTemporaryUsername(uid: string): string {
    const sanitizedUid = uid.replace(TEMPORARY_USERNAME_ALLOWED_CHARACTERS_REGEX, "");
    const shortUid = sanitizedUid.slice(0, TEMPORARY_USERNAME_UID_LENGTH);
    return `${TEMPORARY_USERNAME_PREFIX}${shortUid}`;
}

export function isGuestUsername(username: string | null | undefined): boolean {
    return !!username && username.startsWith(GUEST_USERNAME_PREFIX);
}

export function isTemporaryUsername(username: string | null | undefined): boolean {
    return !!username && username.startsWith(TEMPORARY_USERNAME_PREFIX);
}

export function requiresProfileCompletion(
    username: string | null | undefined,
    isGuest: boolean
): boolean {
    if (isGuest) {
        return false;
    }

    if (!username) {
        return true;
    }

    return isGuestUsername(username) || isTemporaryUsername(username);
}
