"use client";

import { useCallback } from "react";
import { markAuthPromptAsShown, shouldShowAuthPrompt } from "../lib/authPrompts";

export function useAuthPrompt(promptId: string) {
  const canShowPrompt = useCallback(() => {
    return shouldShowAuthPrompt(promptId);
  }, [promptId]);

  const markPromptShown = useCallback(() => {
    markAuthPromptAsShown(promptId);
  }, [promptId]);

  return { canShowPrompt, markPromptShown };
}
