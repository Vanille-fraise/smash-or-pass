"use client";

import React from "react";
import { useSoundEffects } from "@/hooks/useSoundEffects";
import Link from "next/link";

export default function SoundTestPage({ params }: { params: { lang: string } }) {
    const { playSound } = useSoundEffects();
    const { lang } = params;

    const likeVariations = [
        { id: "like1", name: "C Major Warm" },
        { id: "like2", name: "D Minor Soft" },
        { id: "like3", name: "F Major" },
        { id: "like4", name: "G Major Bright" },
        { id: "like5", name: "A Minor Ethereal" },
    ];

    const swooshVariations = [
        { id: "swoosh1", name: "Heavy Air" },
        { id: "swoosh2", name: "Air Thud" },
    ];

    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-zinc-950 p-8 text-white">
            <div className="text-center">
                <h1 className="text-3xl font-bold mb-2">Sound Effects Test</h1>
                <p className="text-zinc-400">Click buttons to audition sounds</p>
            </div>

            <div className="grid gap-8 md:grid-cols-2">
                <div className="flex flex-col gap-4">
                    <h2 className="text-xl font-semibold text-green-400">Like Variations</h2>
                    {likeVariations.map((sound) => (
                        <button
                            key={sound.id}
                            onClick={() => playSound(sound.id)}
                            className="rounded-lg bg-zinc-800 px-6 py-3 text-left font-medium transition-colors hover:bg-zinc-700 active:bg-zinc-600 flex justify-between items-center"
                        >
                            <span>{sound.name}</span>
                            <span className="text-xs text-zinc-500 font-mono">{sound.id}</span>
                        </button>
                    ))}
                </div>

                <div className="flex flex-col gap-4">
                    <h2 className="text-xl font-semibold text-red-400">Swoosh Variations</h2>
                    {swooshVariations.map((sound) => (
                        <button
                            key={sound.id}
                            onClick={() => playSound(sound.id)}
                            className="rounded-lg bg-zinc-800 px-6 py-3 text-left font-medium transition-colors hover:bg-zinc-700 active:bg-zinc-600 flex justify-between items-center"
                        >
                            <span>{sound.name}</span>
                            <span className="text-xs text-zinc-500 font-mono">{sound.id}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="mt-8">
                <Link
                    href={`/${lang}/home`}
                    className="text-sm text-zinc-500 underline hover:text-white"
                >
                    Back to Home
                </Link>
            </div>
        </div>
    );
}
