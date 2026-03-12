import { safeGetLocalStorageItem, safeSetLocalStorageItem } from "../utils/storage";

const AUTH_PROMPT_STORAGE_KEY = "smashmaker.auth.prompts";
export const DEFAULT_AUTH_PROMPT_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export const GUEST_AUTH_MODAL_PROMPT = "guest-auth-modal";

type AuthPromptState = Record<string, number>;

const DEFAULT_AUTH_PROMPT_STATE: AuthPromptState = {};

function getAuthPromptState(): AuthPromptState {
  const storedState = safeGetLocalStorageItem<Record<string, unknown>>(
    AUTH_PROMPT_STORAGE_KEY,
    DEFAULT_AUTH_PROMPT_STATE
  );

  return Object.entries(storedState).reduce<AuthPromptState>((promptState, [promptId, value]) => {
    if (typeof value === "number") {
      promptState[promptId] = value;
    }

    return promptState;
  }, {});
}

export function shouldShowAuthPrompt(
  promptId: string,
  cooldownMs: number = DEFAULT_AUTH_PROMPT_COOLDOWN_MS
): boolean {
  const lastPromptAt = getAuthPromptState()[promptId];

  if (lastPromptAt === undefined) {
    return true;
  }

  return Date.now() - lastPromptAt >= cooldownMs;
}

export function markAuthPromptAsShown(promptId: string): void {
  const currentState = getAuthPromptState();
  const promptShownAt = Date.now();

  safeSetLocalStorageItem<AuthPromptState>(AUTH_PROMPT_STORAGE_KEY, {
    ...currentState,
    [promptId]: promptShownAt,
  });
}
