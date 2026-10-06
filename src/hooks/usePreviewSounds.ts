"use client";

import { useCallback } from "react";
import { getAudioContext } from "@/lib/sounds/engine";
import { SOUND_STYLES, type SoundEvent } from "@/lib/sounds";

// Client hook for the /[lang]/preview/sounds audition page. Deliberately NOT
// gated by the user's soundsEnabled toggle: this is a dev preview surface
// (already analytics-ignored) that must always be audible for testing.
export function usePreviewSounds() {
  const play = useCallback(
    (styleId: string, event: SoundEvent, index = 0) => {
      const style = SOUND_STYLES.find((s) => s.id === styleId);
      if (!style) return;
      const ctx = getAudioContext();
      switch (event) {
        case "like":
          style.playLike(ctx, index);
          break;
        case "pass":
          style.playPass(ctx, index);
          break;
        case "stamp":
          style.playStamp(ctx, index);
          break;
        case "finish":
          style.playFinish(ctx);
          break;
      }
    },
    []
  );

  return { styles: SOUND_STYLES, play };
}
