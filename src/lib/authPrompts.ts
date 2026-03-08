import { safeGetLocalStorageItem, safeSetLocalStorageItem } from "../utils/storage";

const AUTH_PROMPT_STORAGE_KEY = "smashmaker.auth.prompts";

export const CREATE_LIST_AUTH_PROMPT = "create-list";

type AuthPromptState = Record<string, boolean>;

const DEFAULT_AUTH_PROMPT_STATE: AuthPromptState = {};

function getAuthPromptState(): AuthPromptState {
  return safeGetLocalStorageItem<AuthPromptState>(AUTH_PROMPT_STORAGE_KEY, DEFAULT_AUTH_PROMPT_STATE);
}

export function hasSeenAuthPrompt(promptId: string): boolean {
  return Boolean(getAuthPromptState()[promptId]);
}

export function markAuthPromptAsSeen(promptId: string): void {
  const currentState = getAuthPromptState();

  if (currentState[promptId]) {
    return;
  }

  safeSetLocalStorageItem<AuthPromptState>(AUTH_PROMPT_STORAGE_KEY, {
    ...currentState,
    [promptId]: true,
  });
}
