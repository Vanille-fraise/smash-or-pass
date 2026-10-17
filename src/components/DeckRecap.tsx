"use client";

import React from "react";
import { type Dictionary } from "../get-dictionary";
import { optionalAuthFetch } from "../lib/authFetch";
import { fadeUpStaggerStyle, useEntranceOnce } from "../lib/entranceAnimation";
import { useAuth } from "../context/AuthContext";
import { SortIcon, type SortMode } from "./SortIcon";
import { useLoaderGate } from "../context/LoaderContext";
import {
    RECAP_BUTTON_ACTIVE_CLASS,
    RECAP_BUTTON_BASE_CLASS,
    RECAP_BUTTON_INACTIVE_CLASS,
} from "./recapButtonClasses";
import RecapShareButton from "./RecapShare";
import Card from "./Card";
import GoatMedal from "./GoatMedal";
import { RecapStatFill, RecapStatPill } from "./recapCardStats";
import { useLanguage } from "../context/LanguageContext";
import { useAmbientBackground } from "../hooks/useAmbientBackground";
import { useSoundEffects } from "../hooks/useSoundEffects";

const POPULARITY_PERCENT_BASE = 100;
const POPULARITY_NEUTRAL_PERCENT = 50;
const SORT_MODE = {
    DEFAULT: "default",
    LIKED_DESC: "liked_desc",
    LIKED_ASC: "liked_asc",
} as const;
const SORT_MODE_CYCLE = [SORT_MODE.DEFAULT, SORT_MODE.LIKED_DESC, SORT_MODE.LIKED_ASC] as const;
const DEFAULT_SORT_ICON_SIZE = 18;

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

interface DeckRecapProps {
    reviewId: string;
    dictionary: Dictionary;


}

export default function DeckRecap({
    reviewId,
    dictionary,

}: DeckRecapProps) {
    const { loading: authLoading } = useAuth();
    const { lang } = useLanguage();
    const { playFinishSound } = useSoundEffects();
    // Entrance cascade plays once per individual review this session.
    const animateEntrance = useEntranceOnce("recap:" + reviewId);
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
    // Resolved by the review-cards endpoint from the deck this recap belongs to;
    // drives the page background.
    const [listThumbnail, setListThumbnail] = React.useState<string | null>(null);

    const [notAccessible, setNotAccessible] = React.useState(false);

    // Cards reveal their stats overlay on hover, but Tailwind gates
    // group-hover behind @media (hover: hover) so touch devices never trigger
    // it. Clicking/tapping pins the overlay instead, letting those devices
    // toggle it on and off; several cards can stay pinned at once.
    const [pinnedIds, setPinnedIds] = React.useState<Set<string>>(new Set());

    useAmbientBackground({ thumbnail: listThumbnail });

    const togglePinned = (cardId: string) => {
        setPinnedIds((previous) => {
            const next = new Set(previous);
            if (next.has(cardId)) {
                next.delete(cardId);
            } else {
                next.add(cardId);
            }
            return next;
        });
    };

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
                setListThumbnail(data.listThumbnail ?? null);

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
    const sortButtonClassName = `${RECAP_BUTTON_BASE_CLASS} w-11 rounded-full ${sortMode === SORT_MODE.DEFAULT ? RECAP_BUTTON_INACTIVE_CLASS : RECAP_BUTTON_ACTIVE_CLASS}`;

    // Minority verdict: the crowd mostly disagreed with this card's smash/pass.
    const isUnpopularOpinion = (card: Card) => {
        const cardStats = stats?.[card.id];
        if (!cardStats || cardStats.total <= 0 || !card.status) return false;
        const smashPercent = getSmashPercentage(card.id);
        if (card.status === "smash" && smashPercent < POPULARITY_NEUTRAL_PERCENT) return true;
        if (card.status === "pass" && smashPercent > POPULARITY_NEUTRAL_PERCENT) return true;
        return false;
    };

    // The recap reports its loading to the persistent on-top overlay and keeps
    // its content hidden until that overlay has come to rest.
    const { showContent } = useLoaderGate(loading, "recap");

    // Sting the recap as it is revealed, not while the overlay is still up. Fires
    // on every load; the private-review screen is not a completed deck.
    React.useEffect(() => {
        if (showContent && !notAccessible) playFinishSound();
    }, [showContent, notAccessible, playFinishSound]);

    if (!showContent) {
        // Layout-preserving spacer: the overlay is the loader now.
        return <div className="h-full w-full" />;
    }

    if (notAccessible) {
        return (
            <div className="flex h-full w-full flex-col items-center justify-center gap-4">
                <div className="text-6xl">🔒</div>
                <h2 className="text-2xl font-bold text-white">
                    Private Review
                </h2>
                <p className="text-zinc-400">
                    This review is private and only visible to its owner.
                </p>
            </div>
        );
    }

    return (
        <div className="flex h-full min-h-full w-full flex-1 flex-col items-center justify-start overflow-y-auto pt-20 md:pt-10 pb-20">
            <div className="mb-8 text-center">
                <h2 className="text-3xl font-bold text-white">
                    {dictionary.deck.finished} 🎉
                </h2>
                <p className="mt-2 text-zinc-400">
                    {dictionary.deck.recap}
                </p>
                <div className="mt-4 flex justify-center gap-4 text-sm font-medium">
                    <span className="rounded-full px-3 py-1 bg-green-900/30 text-green-400">
                        {statsCounts.liked} {dictionary.deck.liked}
                    </span>
                    <span className="rounded-full px-3 py-1 bg-red-900/30 text-red-400">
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
                            <SortIcon sortMode={sortMode as SortMode} size={DEFAULT_SORT_ICON_SIZE} />
                        </button>
                    )}
                </div>
            </div>

            <div className="grid w-full grid-cols-2 gap-4 px-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {visibleCards.map((card, index) => (
                    <div key={card.id} className={animateEntrance ? "animate-fade-up" : undefined} style={animateEntrance ? fadeUpStaggerStyle(index) : undefined}>
                        <Card
                            variant="review"
                            verdict={card.status}
                            verdictLabel={card.status === "smash" ? dictionary.deck.smash : dictionary.deck.pass}
                            id={card.id}
                            name={card.name}
                            imageSrc={card.imageSrc}
                            onSwipe={() => { }}
                            className="group shadow-sm ring-1 ring-zinc-800"
                            onClick={() => togglePinned(card.id)}
                        >
                            {/* Overlay Stats */}
                            {stats && stats[card.id] && (
                                <RecapStatFill
                                    smashes={stats[card.id].smashes}
                                    passes={stats[card.id].passes}
                                    total={stats[card.id].total}
                                    shown={showStats}
                                />
                            )}

                            {/* Hover/Tap Stats Overlay */}
                            {stats && stats[card.id] && showStats && (
                                <RecapStatPill
                                    smashes={stats[card.id].smashes}
                                    passes={stats[card.id].passes}
                                    pinned={pinnedIds.has(card.id)}
                                />
                            )}

                            {/* Minority-verdict medal */}
                            {stats && stats[card.id] && showStats && isUnpopularOpinion(card) && (
                                <GoatMedal label={dictionary.deck.unpopular_opinions} />
                            )}
                        </Card>
                    </div>
                ))}
            </div>

            <RecapShareButton reviewId={reviewId} lang={lang} dictionary={dictionary} />
        </div>
    );
}
