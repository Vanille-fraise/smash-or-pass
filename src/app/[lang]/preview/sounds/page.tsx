"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { usePreviewSounds } from "@/hooks/usePreviewSounds";
import type { SoundEvent } from "@/lib/sounds";

const MAX_INDEX = 40;
// Demo fires 16 evolving Likes (index 0..15) then resolves with the Finish.
const DEMO_LIKES = 16;
const DEMO_INTERVAL_MS = 380;

// Shared by a style's Finish and a variant's Play: both fire a resolution cue, so
// they should read as the same kind of action.
const RESOLVE_BUTTON_CLASSES =
  "bg-sky-600/20 text-sky-300 hover:bg-sky-600/30 border-sky-700/40";

const CARD_CLASSES =
  "flex flex-col gap-3 rounded-lg border border-zinc-800 bg-zinc-900 p-4";

const EVENT_BUTTONS: { event: SoundEvent; label: string; className: string }[] = [
  { event: "like", label: "Like", className: "bg-green-600/20 text-green-300 hover:bg-green-600/30 border-green-700/40" },
  { event: "pass", label: "Pass", className: "bg-red-600/20 text-red-300 hover:bg-red-600/30 border-red-700/40" },
  { event: "stamp", label: "Stamp", className: "bg-zinc-700/40 text-zinc-200 hover:bg-zinc-700/60 border-zinc-600/40" },
  { event: "finish", label: "Finish", className: RESOLVE_BUTTON_CLASSES },
];

export default function PreviewSoundsPage() {
  const params = useParams<{ lang: string }>();
  const lang = params?.lang ?? "en";
  const { styles, variants, play, playVariant } = usePreviewSounds();
  const [index, setIndex] = useState(0);
  const [demoingId, setDemoingId] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearDemo = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setDemoingId(null);
  }, []);

  useEffect(() => clearDemo, [clearDemo]);

  // Fire the Like sound 16 times with an incrementing index so the evolution
  // curve (rise then plateau) can be heard in one pass, then resolve with the
  // Finish sound.
  const runDemo = useCallback(
    (styleId: string) => {
      if (demoingId) return;
      setDemoingId(styleId);
      let step = 0;
      play(styleId, "like", step);
      intervalRef.current = setInterval(() => {
        step += 1;
        if (step < DEMO_LIKES) {
          play(styleId, "like", step);
          return;
        }
        play(styleId, "finish");
        clearDemo();
      }, DEMO_INTERVAL_MS);
    },
    [demoingId, play, clearDemo]
  );

  return (
    <div className="min-h-screen bg-zinc-950 p-6 text-white font-sans">
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <header className="text-center">
          <h1 className="text-3xl font-bold">Preview Sound Sets</h1>
          <p className="mt-2 text-zinc-400">
            Audition sets for the swipe sounds. Like, Pass and Stamp evolve
            with the index; Finish is a fixed resolution.
          </p>
        </header>

        {/* Global evolution index shared by every Like/Pass/Stamp button. */}
        <div className="flex flex-col gap-2 rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-zinc-300">Evolution index</span>
            <span className="font-mono text-zinc-500">{index}</span>
          </div>
          <input
            type="range"
            min={0}
            max={MAX_INDEX}
            value={index}
            onChange={(e) => setIndex(parseInt(e.target.value, 10))}
            className="w-full accent-green-500"
          />
          <p className="text-xs text-zinc-500">
            Slide to audition how each sound progresses over a long session.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {styles.map((style) => (
            <section key={style.id} className={CARD_CLASSES}>
              <div>
                <h2 className="text-lg font-semibold">{style.name}</h2>
                <p className="text-sm text-zinc-400">{style.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {EVENT_BUTTONS.map((btn) => (
                  <button
                    key={btn.event}
                    onClick={() => play(style.id, btn.event, index)}
                    className={`rounded-md border px-3 py-2 text-sm font-medium transition-colors ${btn.className}`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              <button
                onClick={() => runDemo(style.id)}
                disabled={!!demoingId}
                className="rounded-md border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {demoingId === style.id ? "Playing sequence..." : "Auto-demo (16 Likes + Finish)"}
              </button>
            </section>
          ))}
        </div>

        {/* Longer, denser resolution cues. The Finish buttons above are the A/B
            reference: those stay exactly as they were. */}
        <div className="flex flex-col gap-4">
          <div className="text-center">
            <h2 className="text-xl font-semibold">Finish Variants</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Full list-completion stingers built from the same library: a drum kit,
              a formant vowel choir and a shared crash-and-sub downbeat.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {variants.map((variant) => (
              <section key={variant.id} className={CARD_CLASSES}>
                <div>
                  <h3 className="text-lg font-semibold">{variant.name}</h3>
                  <p className="text-sm text-zinc-400">{variant.description}</p>
                </div>

                <button
                  onClick={() => playVariant(variant.id)}
                  className={`rounded-md border px-3 py-2 text-sm font-medium transition-colors ${RESOLVE_BUTTON_CLASSES}`}
                >
                  Play
                </button>
              </section>
            ))}
          </div>
        </div>

        <div className="pb-8 text-center">
          <Link href={`/${lang}/home`} className="text-sm text-zinc-500 underline hover:text-white">
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
