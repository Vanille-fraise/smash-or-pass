"use client";

import { useCallback, useEffect } from "react";
import { ensureAudioContext, unlockAudioContext } from "@/lib/audioContext";
import { FINISH_VARIANTS, SOUND_STYLES, type SoundEvent } from "@/lib/sounds";

// Client hook for the /[lang]/preview/sounds audition page. Deliberately NOT
// gated by the user's soundsEnabled toggle: this is a dev preview surface
// (already analytics-ignored) that must always be audible for testing.
export function usePreviewSounds() {
  // Safari only unlocks an AudioContext built inside a user gesture, so register the
  // unlock now and let the first click on this page be the gesture that builds it.
  useEffect(() => {
    unlockAudioContext();
  }, []);

  const play = useCallback(
    async (styleId: string, event: SoundEvent, index = 0) => {
      const style = SOUND_STYLES.find((s) => s.id === styleId);
      if (!style) return;
      const ctx = await ensureAudioContext();
      if (!ctx) return;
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

  // Finish variants are self-contained arrangements: no event to switch on and no
  // evolution index to pass.
  const playVariant = useCallback(async (variantId: string) => {
    const variant = FINISH_VARIANTS.find((v) => v.id === variantId);
    if (!variant) return;
    const ctx = await ensureAudioContext();
    if (!ctx) return;
    variant.play(ctx);
  }, []);

  return { styles: SOUND_STYLES, variants: FINISH_VARIANTS, play, playVariant };
}
