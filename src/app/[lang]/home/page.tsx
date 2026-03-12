"use client";

import React, { useEffect, useState } from "react";
import UserAvatar from "../../../components/UserAvatar";
import ListThumbnail from "../../../components/ListThumbnail";
import Badge from "../../../components/Badge";
import PlayListLink from "../../../components/PlayListLink";
import { type PublicSmashListPreview } from "../../../lib/smashLists";
import { useLanguage } from "../../../context/LanguageContext";
import { useAuth } from "../../../context/AuthContext";
import Text from "../../../components/Text";

// We need a partial type for what the API returns if it differs, but SmashList should match.
// Note: Since `loading` states and client-side fetching are simple here, we use basic fetch.

export default function HomePage() {
    const { dictionary, lang } = useLanguage();
    const { language: preferredLang } = useAuth();
    // Use user's preferred language for navigation if available, otherwise fall back to URL lang
    const navLang = preferredLang || lang;
    const [lists, setLists] = useState<PublicSmashListPreview[]>([]);
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [loading, setLoading] = useState(true);

    // Debounce search
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
        }, 500);
        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        const fetchLists = async () => {
            setLoading(true);
            try {
                const params = new URLSearchParams();
                params.set("scope", "public");
                if (debouncedSearch) params.set("query", debouncedSearch);

                const res = await fetch(`/api/smash-lists?${params.toString()}`);
                if (!res.ok) throw new Error("Failed to fetch");
                const data = await res.json();
                setLists(data);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchLists();
    }, [debouncedSearch]);

    return (
        <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-black dark:text-zinc-500">
            {/* Hero Section */}
            <div className="relative overflow-hidden bg-zinc-900 px-6 py-24 text-center text-white dark:bg-zinc-950 sm:px-16">
                <div className="relative z-10 mx-auto max-w-2xl">
                    <Text variant="h1">
                        {dictionary.home.title_start} <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-600">{dictionary.home.title_end}</span>
                    </Text>
                    <Text variant="subtitle" className="mt-4">
                        {dictionary.home.subtitle}
                    </Text>

                    <div className="mt-8 flex justify-center">
                        <div className="relative w-full max-w-md">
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

                {/* Background decoration */}
                <div className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl sm:-top-80">
                    <div className="relative left-[calc(50%-11rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-[#ff80b5] to-[#9089fc] opacity-20 sm:left-[calc(50%-30rem)] sm:w-[72.1875rem]"></div>
                </div>
            </div>

            {/* Main Content */}
            <main className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
                <Text variant="h2" className="mb-8">
                    {debouncedSearch ? `${dictionary.home.results_for} "${debouncedSearch}"` : dictionary.home.most_popular}
                </Text>

                {loading ? (
                    <div className="flex justify-center py-20">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900 dark:border-zinc-700 dark:border-t-white"></div>
                    </div>
                ) : lists.length > 0 ? (
                    <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:gap-x-8">
                        {lists.map((list) => (
                            <PlayListLink key={list.id} href={`/${navLang}/smash-list/${list.id}`} className="group relative block aspect-square overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm transition-all dark:border-zinc-800 dark:bg-zinc-900">
                                {/* Thumbnail */}
                                <div className="absolute inset-0 h-full w-full">
                                    <ListThumbnail
                                        list={list}
                                        className="block h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                        fallbackClassName="bg-zinc-200 text-zinc-400 dark:bg-zinc-800 text-6xl"
                                    />
                                </div>

                                {/* Info */}
                                <div className="absolute inset-x-0 bottom-0 z-10 bg-white/95 p-4 backdrop-blur-sm dark:bg-zinc-900/95">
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
                ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <div className="rounded-full bg-zinc-100 p-6 dark:bg-zinc-900">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </div>
                        <h3 className="mt-4 text-sm font-semibold text-zinc-900 dark:text-white">{dictionary.home.search_no_results}</h3>
                        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{dictionary.home.search_try_adjusting}</p>
                    </div>
                )}
            </main>
        </div>
    );
}
