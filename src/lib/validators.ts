const USERNAME_ALLOWED_CHARACTERS_REGEX = /^[a-zA-Z0-9_-]+$/;

export function isValidUsername(username: string): boolean {
    return USERNAME_ALLOWED_CHARACTERS_REGEX.test(username);
}

export const USERNAME_RULES_MESSAGE = "Username must contain only letters, numbers, underscores, and hyphens";
