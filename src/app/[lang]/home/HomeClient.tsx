"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import UserAvatar from "../../../components/UserAvatar";
import ListThumbnail from "../../../components/ListThumbnail";
import Badge from "../../../components/Badge";
import PlayListLink from "../../../components/PlayListLink";
import { type PublicSmashListPreview } from "../../../lib/smashLists";
import { useLanguage } from "../../../context/LanguageContext";
import { useAuth } from "../../../context/AuthContext";
import Text from "../../../components/Text";
import { trackEvent } from "@/lib/analytics/tracker";
import { EVENT, pathnameToRoute } from "@/lib/analytics/events";
import { FEED_VIEWER_CHANGED_STATUS, FEED_VIEWER_PARAM, PUBLIC_LISTS_PAGE_SIZE } from "@/lib/listPagination";
import { optionalAuthFetch } from "@/lib/authFetch";
import { listApiPath } from "@/lib/listRoutes";
import { LatestRequest } from "@/lib/latestRequest";
import { fadeUpStaggerStyle } from "@/lib/entranceAnimation";
import styles from "./HomeHero.module.css";
import LegalLinks from "@/components/legal/LegalLinks";

const SEARCH_DEBOUNCE_DELAY_MS = 500;
const PUBLIC_LISTS_SCOPE = "public";
const RANDOM_PUBLIC_LISTS_SCOPE = "random-public";

type HomeClientProps = {
    initialLists: PublicSmashListPreview[];
    initialSeed: string;
    initialViewerId: string | null;
};

export default function HomeClient({ initialLists, initialSeed, initialViewerId }: HomeClientProps) {
    const { dictionary, lang } = useLanguage();
    const { language: preferredLang, sessionResolved } = useAuth();
    // Use user's preferred language for navigation if available, otherwise fall back to URL lang
    const navLang = preferredLang || lang;
    const [lists, setLists] = useState(initialLists);
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [loading, setLoading] = useState(false);
    const [requests] = useState(() => new LatestRequest());
    const previousQueryRef = useRef("");

    // Infinite scroll: `loadingMore` drives the bottom spinner, `hasMore`
    // unmounts the sentinel once a short/empty page comes back, `seedRef`
    // pins the random-public shuffle for the session so pages never repeat a
    // list, and `inFlightRef` guards against concurrent loads.
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(initialLists.length === PUBLIC_LISTS_PAGE_SIZE);
    const seedRef = useRef(initialSeed);
    const inFlightRef = useRef(false);
    const sentinelRef = useRef<HTMLDivElement>(null);

    useEffect(() => () => requests.cancel(), [requests]);

    // Scroll-depth tracking: the max fraction of the page seen, a rAF guard so
    // the passive scroll listener never thrashes, a once-guard so exactly one
    // home_scroll_depth event is emitted per visit, and the live results count.
    const maxScrollPctRef = useRef(0);
    const scrollFrameRef = useRef<number | null>(null);
    const scrollEmittedRef = useRef(false);
    const resultsCountRef = useRef(0);

    // The border-sweep overlay is an SVG <path> tracing the input's rounded-full
    // pill. The path is built from the measured wrapper so it starts at the
    // middle-top and runs clockwise: the visible dash never exceeds the path
    // length, so it never has to wrap across the seam (which mis-renders the
    // top-left corner). At rest the arc is dormant, so any first-frame value is
    // never painted.
    const searchWrapRef = useRef<HTMLDivElement>(null);
    const ringPathRef = useRef<SVGPathElement>(null);
    useEffect(() => {
        const wrap = searchWrapRef.current;
        const ring = ringPathRef.current;
        if (!wrap || !ring) return;
        const syncPath = () => {
            const { width: w, height: h } = wrap.getBoundingClientRect();
            const r = h / 2;
            ring.setAttribute(
                "d",
                `M ${w / 2} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 ${r} 0 H ${w / 2} Z`,
            );
        };
        syncPath();
        const observer = new ResizeObserver(syncPath);
        observer.observe(wrap);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        resultsCountRef.current = lists.length;
    }, [lists]);

    useEffect(() => {
        // Capture the home route now: the emit can fire on unmount (route change)
        // when location.pathname already points at the next page.
        const homeRoute = pathnameToRoute(window.location.pathname);

        const measure = () => {
            scrollFrameRef.current = null;
            const viewport = window.innerHeight;
            const total = document.documentElement.scrollHeight;
            const pct = total > viewport ? (window.scrollY + viewport) / total : 1;
            maxScrollPctRef.current = Math.max(
                maxScrollPctRef.current,
                Math.min(pct, 1),
            );
        };
        const onScroll = () => {
            if (scrollFrameRef.current !== null) return;
            scrollFrameRef.current = requestAnimationFrame(measure);
        };
        const emit = () => {
            if (scrollEmittedRef.current) return;
            scrollEmittedRef.current = true;
            const exceededViewport =
                document.documentElement.scrollHeight > window.innerHeight;
            trackEvent(EVENT.homeScrollDepth, {
                route: homeRoute,
                value: Math.round(maxScrollPctRef.current * 100),
                props: {
                    resultsCount: resultsCountRef.current,
                    exceededViewport,
                },
            });
        };

        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("pagehide", emit);
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("pagehide", emit);
            if (scrollFrameRef.current !== null) {
                cancelAnimationFrame(scrollFrameRef.current);
            }
            emit();
        };
    }, []);

    // Debounce search
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
        }, SEARCH_DEBOUNCE_DELAY_MS);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchLists = useCallback(async (offset: number) => {
        const isInitialPage = offset === 0;
        if (inFlightRef.current && !isInitialPage) return;
        const request = requests.start();
        inFlightRef.current = true;
        if (isInitialPage) {
            setLoading(true);
            setLoadingMore(false);
        }
        else setLoadingMore(true);
        try {
            const params = new URLSearchParams();
            params.set("scope", debouncedSearch ? PUBLIC_LISTS_SCOPE : RANDOM_PUBLIC_LISTS_SCOPE);
            if (debouncedSearch) params.set("query", debouncedSearch);
            else {
                params.set("seed", seedRef.current);
                params.set(FEED_VIEWER_PARAM, initialViewerId ?? '');
            }
            params.set("offset", String(offset));

            // Carries the viewer's token when there is one, so the server can sink
            // the decks they already finished.
            const res = await optionalAuthFetch(`${listApiPath()}?${params.toString()}`, { signal: request.signal, cache: "no-store" });
            if (!requests.isCurrent(request)) return;
            if (res.status === FEED_VIEWER_CHANGED_STATUS) {
                setHasMore(false);
                return;
            }
            if (!res.ok) throw new Error("Failed to fetch");
            const data: PublicSmashListPreview[] = await res.json();
            if (!requests.isCurrent(request)) return;
            setHasMore(data.length === PUBLIC_LISTS_PAGE_SIZE);
            if (isInitialPage) {
                setLists(data);
                // Log a search only when the user actually typed a query; the
                // query text is the one piece of user text we store (flagged).
                if (debouncedSearch) {
                    trackEvent(EVENT.homeSearch, {
                        value: data.length,
                        props: {
                            query: debouncedSearch,
                            zeroResults: data.length === 0,
                        },
                    });
                }
            } else {
                // Dedupe safety net on top of the server's stable ordering:
                // never render the same list id twice.
                setLists((prev) => {
                    const seen = new Set(prev.map((l) => l.id));
                    return [...prev, ...data.filter((l) => !seen.has(l.id))];
                });
            }
        } catch (err) {
            if (requests.isCurrent(request)) console.error(err);
        } finally {
            if (requests.isCurrent(request)) {
                inFlightRef.current = false;
                if (isInitialPage) setLoading(false);
                else setLoadingMore(false);
            }
        }
    }, [debouncedSearch, initialViewerId, requests]);

    // The server already chose the viewer's ordering. Auth/profile updates must
    // never replace a grid someone can already be browsing.
    useEffect(() => {
        if (!sessionResolved) return;
        const searchChanged = previousQueryRef.current !== debouncedSearch;
        if (!searchChanged) return;
        previousQueryRef.current = debouncedSearch;
        seedRef.current = crypto.randomUUID();
        fetchLists(0);
    }, [debouncedSearch, fetchLists, sessionResolved]);

    // Bottom sentinel: when it scrolls into view and no load is running,
    // fetch the next page. Re-created on each state change so it re-checks
    // visibility while the sentinel stays on screen.
    useEffect(() => {
        const sentinel = sentinelRef.current;
        if (!sentinel || !sessionResolved || loading || loadingMore || !hasMore) return;
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting) && !inFlightRef.current) {
                fetchLists(lists.length);
            }
        });
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [sessionResolved, loading, loadingMore, hasMore, lists.length, fetchLists]);

    return (
        <div className="relative min-h-screen overflow-hidden font-sans">
            {/* Hero Section. On phones the bottom padding drops to pb-8 so the gap
                down to "Check this out" (main's max-md:pt-0) equals the mt-8 gap
                between the subtitle and the search bar. */}
            <div className={`relative px-6 py-24 max-md:pb-8 text-center sm:px-16 ${styles.hero}`}>
                <div className="relative z-10 mx-auto max-w-2xl">
                    <Text variant="h1">
                        {dictionary.home.title_start} <span className={`text-transparent bg-clip-text ${styles.titleGradient}`}>{dictionary.home.title_end}</span>
                    </Text>
                    <Text variant="subtitle" className="mt-4">
                        {dictionary.home.subtitle}
                    </Text>

                    <div className="mt-8 flex justify-center">
                        <div ref={searchWrapRef} className="relative w-full max-w-md">
                            {/* Additive border-sweep overlay: an SVG pill stroked by arc
                                length (see HomeHero.module.css) so the highlight travels the
                                perimeter uniformly. pointer-events:none, no layout impact. */}
                            <svg className={styles.ringSvg} aria-hidden="true" focusable="false">
                                <path ref={ringPathRef} className={styles.ringPath} pathLength={1} />
                            </svg>
                            <input
                                type="text"
                                placeholder={dictionary.home.search_placeholder}
                                className="w-full rounded-full border border-zinc-700 bg-zinc-800/50 py-3 pl-5 pr-12 text-base sm:text-sm text-white placeholder-zinc-500 backdrop-blur-sm focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                            />
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500">
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="11" cy="11" r="8"></circle>
                                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                                </svg>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <main className="mx-auto max-w-7xl px-6 py-12 max-md:pt-0 lg:px-8">
                <Text variant="h2" className="mb-8">
                    {debouncedSearch ? `${dictionary.home.results_for} "${debouncedSearch}"` : dictionary.home.check_this_out}
                </Text>

                {loading ? (
                    <div className="flex justify-center py-20">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-white"></div>
                    </div>
                ) : lists.length > 0 ? (
                    <>
                        <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:gap-x-8">
                            {lists.map((list, index) => (
                                <PlayListLink key={list.id} href={`/${navLang}/smash-list/${list.id}`} onSelect={() => trackEvent(EVENT.homeListSelect, { refId: list.id, value: index, props: { scope: debouncedSearch ? PUBLIC_LISTS_SCOPE : RANDOM_PUBLIC_LISTS_SCOPE, query: debouncedSearch || null, resultsCount: lists.length } })} style={fadeUpStaggerStyle(index)} className="group relative block aspect-square overflow-hidden rounded-xl border shadow-sm backdrop-blur-md transition-all border-zinc-800/50 bg-zinc-900/50 animate-fade-up">
                                    {/* Thumbnail */}
                                    <div className="absolute inset-0 h-full w-full">
                                        <ListThumbnail
                                            list={list}
                                            className="block h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                            fallbackClassName="text-zinc-400 bg-zinc-800 text-6xl"
                                        />
                                    </div>

                                    {/* Right-edge banner: rounded left cap kept at
                                        the pill's former left edge (pr-6 offsets the
                                        removed right-4), flat right flush to the tile
                                        border, bold text. */}
                                    {list.isNew && (
                                        <Badge className="absolute right-0 top-4 rounded-l-full rounded-r-none pr-6 font-bold">
                                            {dictionary.home.new}
                                        </Badge>
                                    )}

                                    {/* Info */}
                                    <div className="absolute inset-x-0 bottom-0 z-10 p-4 backdrop-blur-md bg-zinc-950/80">
                                        <Text variant="h3" className="truncate">{list.verifiedName ?? list.name}</Text>
                                        <div className="mt-2 flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <UserAvatar
                                                    user={list.creator}
                                                    className="h-6 w-6"
                                                />
                                                <Text variant="small" className="truncate max-w-[100px]">
                                                    {list.creator?.username || dictionary.home.anonymous}
                                                </Text>
                                            </div>
                                            <Badge>
                                                {list.itemCount} {dictionary.home.items}
                                            </Badge>
                                        </div>
                                    </div>
                                </PlayListLink>
                            ))}
                        </div>
                        {/* Bottom sentinel: triggers the next page when scrolled into
                            view; the spinner is the same one used on first load. */}
                        {hasMore && (
                            <div ref={sentinelRef} className="flex justify-center py-10">
                                {loadingMore && (
                                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-white"></div>
                                )}
                            </div>
                        )}
                    </>
                ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <div className="rounded-full p-6 bg-zinc-900">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </div>
                        <h3 className="mt-4 text-sm font-semibold text-white">{dictionary.home.search_no_results}</h3>
                        <p className="mt-1 text-sm text-zinc-400">{dictionary.home.search_try_adjusting}</p>
                    </div>
                )}
            </main>
            <LegalLinks locale={navLang} />
        </div>
    );
}
