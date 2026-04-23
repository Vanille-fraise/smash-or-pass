import type { AuthError } from "firebase/auth";

type AuthDictionary = typeof import("../dictionaries/en.json")["auth"];
type AuthErrorMessages = AuthDictionary["errors"];

const FIREBASE_AUTH_ERROR_CODES = {
    ACCOUNT_EXISTS_WITH_DIFFERENT_CREDENTIAL: "auth/account-exists-with-different-credential",
    CREDENTIAL_ALREADY_IN_USE: "auth/credential-already-in-use",
    EMAIL_ALREADY_IN_USE: "auth/email-already-in-use",
    INVALID_CREDENTIAL: "auth/invalid-credential",
    INVALID_EMAIL: "auth/invalid-email",
    INVALID_LOGIN_CREDENTIALS: "auth/invalid-login-credentials",
    NETWORK_REQUEST_FAILED: "auth/network-request-failed",
    POPUP_BLOCKED: "auth/popup-blocked",
    POPUP_CLOSED_BY_USER: "auth/popup-closed-by-user",
    TOO_MANY_REQUESTS: "auth/too-many-requests",
    USER_DISABLED: "auth/user-disabled",
    USER_NOT_FOUND: "auth/user-not-found",
    WEAK_PASSWORD: "auth/weak-password",
    WRONG_PASSWORD: "auth/wrong-password",
} as const;

const DEFAULT_AUTH_ERROR_MESSAGES: AuthErrorMessages = {
    generic: "Authentication failed. Please try again.",
    invalid_credentials: "Incorrect email or password.",
    invalid_email: "Please enter a valid email address.",
    user_disabled: "This account has been disabled.",
    too_many_requests: "Too many attempts. Please wait and try again.",
    network_failed: "Network error. Check your connection and try again.",
    popup_closed: "Sign-in was canceled before completion.",
    popup_blocked: "Sign-in pop-up was blocked. Please allow pop-ups and try again.",
    email_already_in_use: "This email is already in use.",
    weak_password: "Password is too weak. Please use at least 6 characters.",
    account_exists_with_different_credential: "An account already exists with a different sign-in method.",
} as const;

const FIREBASE_AUTH_ERROR_MESSAGE_KEYS: Record<string, keyof AuthErrorMessages> = {
    [FIREBASE_AUTH_ERROR_CODES.ACCOUNT_EXISTS_WITH_DIFFERENT_CREDENTIAL]: "account_exists_with_different_credential",
    [FIREBASE_AUTH_ERROR_CODES.CREDENTIAL_ALREADY_IN_USE]: "account_exists_with_different_credential",
    [FIREBASE_AUTH_ERROR_CODES.EMAIL_ALREADY_IN_USE]: "email_already_in_use",
    [FIREBASE_AUTH_ERROR_CODES.INVALID_CREDENTIAL]: "invalid_credentials",
    [FIREBASE_AUTH_ERROR_CODES.INVALID_EMAIL]: "invalid_email",
    [FIREBASE_AUTH_ERROR_CODES.INVALID_LOGIN_CREDENTIALS]: "invalid_credentials",
    [FIREBASE_AUTH_ERROR_CODES.NETWORK_REQUEST_FAILED]: "network_failed",
    [FIREBASE_AUTH_ERROR_CODES.POPUP_BLOCKED]: "popup_blocked",
    [FIREBASE_AUTH_ERROR_CODES.POPUP_CLOSED_BY_USER]: "popup_closed",
    [FIREBASE_AUTH_ERROR_CODES.TOO_MANY_REQUESTS]: "too_many_requests",
    [FIREBASE_AUTH_ERROR_CODES.USER_DISABLED]: "user_disabled",
    [FIREBASE_AUTH_ERROR_CODES.USER_NOT_FOUND]: "invalid_credentials",
    [FIREBASE_AUTH_ERROR_CODES.WEAK_PASSWORD]: "weak_password",
    [FIREBASE_AUTH_ERROR_CODES.WRONG_PASSWORD]: "invalid_credentials",
};

function getFirebaseAuthErrorCode(error: unknown): AuthError["code"] | null {
    if (typeof error !== "object" || error === null || !("code" in error)) {
        return null;
    }

    const { code } = error as Pick<AuthError, "code">;
    return typeof code === "string" ? code : null;
}

export function getFirebaseAuthErrorMessage(error: unknown, authDictionary?: AuthDictionary): string {
    const errorCode = getFirebaseAuthErrorCode(error);

    if (!errorCode) {
        return authDictionary?.errors.generic ?? DEFAULT_AUTH_ERROR_MESSAGES.generic;
    }

    const messageKey = FIREBASE_AUTH_ERROR_MESSAGE_KEYS[errorCode];

    if (!messageKey) {
        return authDictionary?.errors.generic ?? DEFAULT_AUTH_ERROR_MESSAGES.generic;
    }

    return authDictionary?.errors[messageKey] ?? DEFAULT_AUTH_ERROR_MESSAGES[messageKey];
}
