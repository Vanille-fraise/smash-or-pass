"use client";

import React from "react";
import { type Dictionary } from "../get-dictionary";
import { optionalAuthFetch } from "../lib/authFetch";
import { useAuth } from "../context/AuthContext";

const POPULARITY_PERCENT_BASE = 100;
const POPULARITY_NEUTRAL_PERCENT = 50;
const SORT_MODE = {
    DEFAULT: "default",
    LIKED_DESC: "liked_desc",
    LIKED_ASC: "liked_asc",
} as const;
const SORT_MODE_CYCLE = [SORT_MODE.DEFAULT, SORT_MODE.LIKED_DESC, SORT_MODE.LIKED_ASC] as const;
const DEFAULT_SORT_ICON_SIZE = 18;
const RECAP_BUTTON_BASE_CLASS = "cursor-pointer flex items-center justify-center h-10 border-2 border-zinc-900 text-sm font-bold transition-all disabled:opacity-50 dark:border-zinc-100";
const RECAP_BUTTON_INACTIVE_CLASS = "bg-zinc-900 text-white hover:border-zinc-200 hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:border-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100";
const RECAP_BUTTON_ACTIVE_CLASS = "border-zinc-200 bg-zinc-200 text-zinc-900 hover:brightness-95 dark:border-zinc-800 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:brightness-110";

type Card = {
    id: string;
    name: string;
    imageSrc?: string;
    status?: "smash" | "pass";
};

type CardStats = {
    smashes: number;
    passes: number;
    total: number;
};

type SortMode = (typeof SORT_MODE_CYCLE)[number];

interface DeckRecapProps {
    reviewId: string;
    dictionary: Dictionary;


}

export default function DeckRecap({
    reviewId,
    dictionary,

}: DeckRecapProps) {
    const { loading: authLoading } = useAuth();
    const [liked, setLiked] = React.useState<Card[]>([]);
    const [disliked, setDisliked] = React.useState<Card[]>([]);
    const [allCards, setAllCards] = React.useState<Card[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [stats, setStats] = React.useState<Record<string, CardStats>>();
    const [computing, setComputing] = React.useState(false);
    const [showStats, setShowStats] = React.useState(false);
    const [statsLoaded, setStatsLoaded] = React.useState(false);
    const [unpopularOpinions, setUnpopularOpinions] = React.useState(false);
    const [sortMode, setSortMode] = React.useState<SortMode>(SORT_MODE.DEFAULT);
    const [listId, setListId] = React.useState<string>();

    const [notAccessible, setNotAccessible] = React.useState(false);

    const cardOrderById = React.useMemo(
        () => new Map(allCards.map((card, index) => [card.id, index])),
        [allCards]
    );

    React.useEffect(() => {
        // Wait for auth to finish loading before fetching
        if (authLoading) return;

        const fetchReview = async () => {
            try {
                // Fetch review with card details in one call
                const res = await optionalAuthFetch(`/api/reviews/${reviewId}/cards`);
                if (!res.ok) {
                    // 404 means not found or not authorized - this is expected for private reviews
                    if (res.status === 404) {
                        setNotAccessible(true);
                        return;
                    }
                    throw new Error("Failed to load review");
                }
                const data = await res.json();
                setListId(data.listId);

                const likedCards: Card[] = [];
                const dislikedCards: Card[] = [];

                // Process items maintaining original order (sorted by position from API)
                const cardsWithStatus: Card[] = data.items.map((item: { id: string; name: string; imageURL: string; smashed: boolean }) => {
                    const card: Card = {
                        id: item.id,
                        name: item.name,
                        imageSrc: item.imageURL,
                        status: item.smashed ? "smash" : "pass"
                    };
                    if (item.smashed) {
                        likedCards.push(card);
                    } else {
                        dislikedCards.push(card);
                    }
                    return card;
                });

                setAllCards(cardsWithStatus);
                setLiked(likedCards);
                setDisliked(dislikedCards);
            } catch (error) {
                console.error(error);
            } finally {
                setLoading(false);
            }
        };

        if (reviewId) {
            fetchReview();
        }
    }, [reviewId, authLoading]);

    const handleShowStats = async () => {
        if (statsLoaded) {
            setUnpopularOpinions(!unpopularOpinions);
            return;
        }

        if (!listId) return;
        setComputing(true);
        try {
            const res = await optionalAuthFetch(`/api/smash-lists/${listId}/stats`);
            if (res.ok) {
                const data = await res.json();
                setStats(data);
                setStatsLoaded(true);
                // Trigger animation after a brief delay to ensure DOM update
                setTimeout(() => setShowStats(true), 100);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setComputing(false);
        }
    };

    const getSmashPercentage = React.useCallback((cardId: string) => {
        const cardStats = stats?.[cardId];
        if (!cardStats || cardStats.total <= 0) {
            return 0;
        }

        return (cardStats.smashes / cardStats.total) * POPULARITY_PERCENT_BASE;
    }, [stats]);

    const getCardOrder = React.useCallback((cardId: string) => {
        return cardOrderById.get(cardId) ?? Number.MAX_SAFE_INTEGER;
    }, [cardOrderById]);

    const getNextSortMode = React.useCallback(() => {
        const currentIndex = SORT_MODE_CYCLE.indexOf(sortMode);
        return SORT_MODE_CYCLE[(currentIndex + 1) % SORT_MODE_CYCLE.length];
    }, [sortMode]);

    const statsCounts = {
        liked: liked.length,
        disliked: disliked.length
    };

    const filteredCards = React.useMemo(() => {
        if (!unpopularOpinions) {
            return allCards;
        }

        return allCards.filter((card) => {
            if (!stats || !stats[card.id]) return false;
            const smashPercent = getSmashPercentage(card.id);

            // Unpopular opinion:
            // Smashed but < 50% likes
            // Passed but > 50% likes
            if (card.status === "smash" && smashPercent < POPULARITY_NEUTRAL_PERCENT) return true;
            if (card.status === "pass" && smashPercent > POPULARITY_NEUTRAL_PERCENT) return true;
            return false;
        });
    }, [allCards, getSmashPercentage, stats, unpopularOpinions]);

    const visibleCards = React.useMemo(() => {
        if (sortMode === SORT_MODE.DEFAULT) {
            return filteredCards;
        }

        const sortedCards = [...filteredCards];
        sortedCards.sort((leftCard, rightCard) => {
            const percentageDelta = getSmashPercentage(leftCard.id) - getSmashPercentage(rightCard.id);

            if (percentageDelta !== 0) {
                return sortMode === SORT_MODE.LIKED_ASC ? percentageDelta : -percentageDelta;
            }

            return getCardOrder(leftCard.id) - getCardOrder(rightCard.id);
        });
        return sortedCards;
    }, [filteredCards, getCardOrder, getSmashPercentage, sortMode]);

    const unpopularOpinionsButtonClassName = `${RECAP_BUTTON_BASE_CLASS} rounded-full px-6 ${statsLoaded && unpopularOpinions ? RECAP_BUTTON_ACTIVE_CLASS : RECAP_BUTTON_INACTIVE_CLASS}`;
    const sortButtonClassName = `${RECAP_BUTTON_BASE_CLASS} w-10 rounded-full ${sortMode === SORT_MODE.DEFAULT ? RECAP_BUTTON_INACTIVE_CLASS : RECAP_BUTTON_ACTIVE_CLASS}`;

    const getHoverStats = (cardId: string) => {
        if (!stats || !stats[cardId]) return null;
        const smashPercent = getSmashPercentage(cardId);

        if (smashPercent > POPULARITY_NEUTRAL_PERCENT) {
            return `👍 ${smashPercent.toFixed(1)}%`;
        } else if (smashPercent < POPULARITY_NEUTRAL_PERCENT) {
            // Display pass percentage for disliked
            return `👎 ${(POPULARITY_PERCENT_BASE - smashPercent).toFixed(1)}%`;
        } else {
            return `👽 ${POPULARITY_NEUTRAL_PERCENT}%`;
        }
    };

    if (loading) {
        return (
            <div className="flex h-full w-full items-center justify-center">
                <div className="animate-spin text-4xl">💿</div>
            </div>
        );
    }

    if (notAccessible) {
        return (
            <div className="flex h-full w-full flex-col items-center justify-center gap-4">
                <div className="text-6xl">🔒</div>
                <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">
                    Private Review
                </h2>
                <p className="text-zinc-500 dark:text-zinc-400">
                    This review is private and only visible to its owner.
                </p>
            </div>
        );
    }

    return (
        <div className="flex h-full min-h-full w-full flex-1 flex-col items-center justify-start overflow-y-auto pt-20 md:pt-10 pb-20">
            <div className="mb-8 text-center">
                <h2 className="text-3xl font-bold text-zinc-900 dark:text-white">
                    {dictionary.deck.finished} 🎉
                </h2>
                <p className="mt-2 text-zinc-500 dark:text-zinc-400">
                    {dictionary.deck.recap}
                </p>
                <div className="mt-4 flex justify-center gap-4 text-sm font-medium">
                    <span className="rounded-full bg-green-100 px-3 py-1 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                        {statsCounts.liked} {dictionary.deck.liked}
                    </span>
                    <span className="rounded-full bg-red-100 px-3 py-1 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                        {statsCounts.disliked} {dictionary.deck.disliked}
                    </span>
                </div>
                <div className="mt-6 flex justify-center gap-4">
                    <button
                        onClick={handleShowStats}
                        disabled={computing}
                        className={unpopularOpinionsButtonClassName}
                    >
                        {computing ? (
                            <div className="flex items-center gap-2">
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                                {dictionary.deck.computing}
                            </div>
                        ) : statsLoaded ? (
                            dictionary.deck.unpopular_opinions
                        ) : (
                            dictionary.deck.show_stats
                        )}
                    </button>
                    {statsLoaded && showStats && (
                        <button
                            type="button"
                            onClick={() => setSortMode(getNextSortMode())}
                            className={sortButtonClassName}
                            aria-label={dictionary.deck.sort_by_popularity}
                            title={dictionary.deck.sort_by_popularity}
                            aria-pressed={sortMode !== SORT_MODE.DEFAULT}
                        >
                            {sortMode === SORT_MODE.LIKED_DESC ? (
                                <svg
                                    aria-hidden="true"
                                    xmlns="http://www.w3.org/2000/svg"
                                    width={DEFAULT_SORT_ICON_SIZE}
                                    height={DEFAULT_SORT_ICON_SIZE}
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <path d="M11 5h10" />
                                    <path d="M11 9h7" />
                                    <path d="M11 13h4" />
                                    <path d="m6 19 3-3" />
                                    <path d="m9 16-3-3" />
                                    <path d="M9 16V5" />
                                </svg>
                            ) : sortMode === SORT_MODE.LIKED_ASC ? (
                                <svg
                                    aria-hidden="true"
                                    xmlns="http://www.w3.org/2000/svg"
                                    width={DEFAULT_SORT_ICON_SIZE}
                                    height={DEFAULT_SORT_ICON_SIZE}
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <path d="M11 5h4" />
                                    <path d="M11 9h7" />
                                    <path d="M11 13h10" />
                                    <path d="m6 8 3 3" />
                                    <path d="m9 11-3 3" />
                                    <path d="M9 19V8" />
                                </svg>
                            ) : (
                                <svg
                                    aria-hidden="true"
                                    xmlns="http://www.w3.org/2000/svg"
                                    width={DEFAULT_SORT_ICON_SIZE}
                                    height={DEFAULT_SORT_ICON_SIZE}
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <path d="M11 5h10" />
                                    <path d="M11 9h7" />
                                    <path d="M11 13h4" />
                                    <path d="m6 8 3-3 3 3" />
                                    <path d="m6 16 3 3 3-3" />
                                    <path d="M9 6v12" />
                                </svg>
                            )}
                        </button>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4 px-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {visibleCards.map((card) => (
                    <div
                        key={card.id}
                        className="group relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800"
                    >
                        {/* Overlay Stats */}
                        {stats && stats[card.id] && (
                            <div className="absolute inset-0 z-20 pointer-events-none">
                                <div
                                    className="absolute top-0 left-0 w-full bg-green-500/60 transition-[height] duration-1000 ease-out will-change-[height]"
                                    style={{
                                        height: showStats
                                            ? `${(stats[card.id].smashes / stats[card.id].total) * 100}%`
                                            : "0%",
                                    }}
                                />
                                <div
                                    className="absolute bottom-0 left-0 w-full bg-red-500/60 transition-[height] duration-1000 ease-out will-change-[height]"
                                    style={{
                                        height: showStats
                                            ? `${(stats[card.id].passes / stats[card.id].total) * 100}%`
                                            : "0%",
                                    }}
                                />
                            </div>
                        )}

                        {/* Hover Stats Overlay */}
                        {stats && stats[card.id] && showStats && (
                            <div className="absolute inset-0 z-[30] flex items-center justify-center pointer-events-none opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                                <span className="text-3xl font-black text-black drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]">
                                    {getHoverStats(card.id)}
                                </span>
                            </div>
                        )}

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

                        {/* Stamp Overlay - Always visible per request, but overlaid content is below hover layer */}
                        <div
                            className={`absolute left-1/2 top-1/2 z-[25] -translate-x-1/2 -translate-y-1/2 -rotate-12 border-4 px-2 py-1 text-xl font-black uppercase tracking-widest opacity-80 shadow-lg backdrop-blur-sm ${card.status === "smash"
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
