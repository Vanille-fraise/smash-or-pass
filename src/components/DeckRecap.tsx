"use client";

import React from "react";
import Link from "next/link";
import { type Dictionary } from "../get-dictionary";
import { type Card } from "../lib/smashLists";

interface DeckRecapProps {
    stats: {
        liked: number;
        disliked: number;
    };
    liked: Card[];
    disliked: Card[];
    dictionary: Dictionary;
    lang: string;
    initialListId?: string;
}

export default function DeckRecap({
    stats,
    liked,
    disliked,
    dictionary,
    lang,
    initialListId
}: DeckRecapProps) {
    const allCards = [
        ...liked.map((c) => ({ ...c, status: "smash" })),
        ...disliked.map((c) => ({ ...c, status: "pass" })),
    ];

    return (
        <div className="flex h-full w-full flex-col items-center justify-start overflow-y-auto pt-10 pb-20">
            <div className="mb-8 text-center">
                <h2 className="text-3xl font-bold text-zinc-900 dark:text-white">
                    {dictionary.deck.finished} 🎉
                </h2>
                <p className="mt-2 text-zinc-500 dark:text-zinc-400">
                    {dictionary.deck.recap}
                </p>
                <div className="mt-4 flex justify-center gap-4 text-sm font-medium">
                    <span className="rounded-full bg-green-100 px-3 py-1 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                        {stats.liked} {dictionary.deck.liked}
                    </span>
                    <span className="rounded-full bg-red-100 px-3 py-1 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                        {stats.disliked} {dictionary.deck.disliked}
                    </span>
                </div>
                <div className="mt-6 flex justify-center gap-4">
                    <button
                        onClick={() => window.location.reload()}
                        className="cursor-pointer rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                    >
                        (Again) Change me to share
                    </button>
                    <Link
                        href={`/${lang}/home`}
                        onClick={() => {
                            if (initialListId) window.location.href = `/${lang}/home`;
                        }}
                        className="cursor-pointer rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-black dark:text-zinc-300 dark:hover:bg-zinc-900"
                    >
                        {dictionary.deck.home}
                    </Link>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4 px-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {allCards.map((card) => (
                    <div
                        key={card.id}
                        className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800"
                    >
                        {/* Card Image */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={card.imageSrc || "/placeholder.svg"}
                            alt={card.name}
                            className="h-full w-full object-cover"
                        />

                        {/* Overlay Content */}
                        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/60 to-transparent p-3">
                            <span className="font-semibold text-white drop-shadow-md">
                                {card.name}
                            </span>
                        </div>

                        {/* Stamp Overlay */}
                        <div
                            className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 border-4 px-2 py-1 text-xl font-black uppercase tracking-widest opacity-80 shadow-lg backdrop-blur-sm ${card.status === "smash"
                                ? "border-green-500 text-green-500 bg-green-950/20"
                                : "border-red-500 text-red-500 bg-red-950/20"
                                }`}
                        >
                            {card.status === "smash"
                                ? dictionary.deck.smash
                                : dictionary.deck.pass}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
