"use client";

import { useCallback, useState } from "react";
import { hasSeenAuthPrompt, markAuthPromptAsSeen } from "../lib/authPrompts";

export function useAuthPrompt(promptId: string) {
  const [hasPromptBeenSeen, setHasPromptBeenSeen] = useState(() => hasSeenAuthPrompt(promptId));

  const markPromptSeen = useCallback(() => {
    markAuthPromptAsSeen(promptId);
    setHasPromptBeenSeen(true);
  }, [promptId]);

  return { hasPromptBeenSeen, markPromptSeen };
}
