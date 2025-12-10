export function isValidUsername(username: string): boolean {
    return /^[a-zA-Z0-9_]+$/.test(username);
}

export const USERNAME_RULES_MESSAGE = "Username must contain only letters, numbers, and underscores";
