"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import ListThumbnail from "../../../components/ListThumbnail";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import Sidebar from "../../../components/layout/Sidebar";
import SidebarItem from "../../../components/layout/SidebarItem";
import SwipeCard from "../../../components/SwipeCard";
import { useAuth } from "../../../context/AuthContext";
import { useLanguage } from "../../../context/LanguageContext";

/* Types for Review Data */
import { ListReview, PublicSmashList } from "../../../lib/smashLists";

type ReviewWithList = ListReview & {
    listName?: string;
    listThumbnail?: string;
};

/* Type for Grid Items */
type ReviewCardItem = {
    id: string;
    name: string;
    imageURL: string;
    status: "smash" | "pass";
};

export default function SmashedListsPage() {
    const { user } = useAuth();
    const { dictionary, lang } = useLanguage();
    const [reviews, setReviews] = useState<ReviewWithList[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [selectedReviewItems, setSelectedReviewItems] = useState<ReviewCardItem[]>([]);
    const [loadingItems, setLoadingItems] = useState(false);
    const [, startTransition] = useTransition();

    // Load User Reviews
    useEffect(() => {
        if (!user) return;
        const fetchReviews = async () => {
            try {
                const res = await fetch(`/api/reviews?userId=${user.uid}`);
                if (!res.ok) throw new Error("Failed to fetch reviews");
                const data: ListReview[] = await res.json();

                // Enhance with List names - fetching all lists is suboptimal but ok for list scale
                // Ideally we fetch list details for each review or have an endpoint.
                // For efficiency in this constrained env, let's fetch list details as needed or just basic info
                // Let's rely on fetching list details when selecting or minimal info map?
                // Actually Sidebar needs names.
                // Let's fetch all lists map since we likely want to show names.

                const listRes = await fetch("/api/smash-lists");
                const allLists: PublicSmashList[] = await listRes.json();
                const listMap = new Map(allLists.map(l => [l.id, l]));

                const enhanced = data.map(r => ({
                    ...r,
                    listName: listMap.get(r.listId)?.name || "Unknown List",
                    listThumbnail: listMap.get(r.listId)?.thumbnail
                }));

                setReviews(enhanced);
            } catch (err) {
                console.error(err);
            }
        };
        startTransition(() => { fetchReviews(); });
    }, [user]);

    // Load Review Details when Selected
    useEffect(() => {
        if (!selectedId) {
            setSelectedReviewItems([]);
            return;
        }

        const fetchDetails = async () => {
            setLoadingItems(true);
            try {
                // Get Review
                const reviewRes = await fetch(`/api/reviews/${selectedId}`);
                const review: ListReview = await reviewRes.json();

                // Get List for Cards
                const listRes = await fetch(`/api/smash-lists/${review.listId}`);
                const listData = await listRes.json();
                const listItemsMap = new Map((listData.items || []).map((i: any) => [i.id, i])); // eslint-disable-line @typescript-eslint/no-explicit-any

                // Map cards
                const mapped: ReviewCardItem[] = review.cards.map(c => {
                    const details = listItemsMap.get(c.cardId);
                    return {
                        id: c.cardId,
                        name: details?.name || "Unknown",
                        imageURL: details?.imageURL || "",
                        status: c.smashed ? "smash" : "pass"
                    };
                });

                setSelectedReviewItems(mapped);

            } catch (error) {
                console.error(error);
            } finally {
                setLoadingItems(false);
            }
        };

        fetchDetails();

    }, [selectedId]);


    const selectedReview = reviews.find(r => r.id === selectedId);

    const sidebarContent = (
        <Sidebar title="Smashed Lists">
            {reviews.map((r) => (
                <SidebarItem
                    key={r.id}
                    id={r.id}
                    name={r.listName || "List Review"}
                    thumbnail={r.listThumbnail}
                    isActive={selectedId === r.id}
                    onClick={() => setSelectedId(r.id)}
                >
                    <span className="text-xs text-zinc-400 mr-2">
                        {new Date(r.createdAt).toLocaleDateString()}
                    </span>
                </SidebarItem>
            ))}
            {reviews.length === 0 && (
                <div className="p-4 text-sm text-zinc-400 text-center">
                    No reviews found. Go smash some lists!
                </div>
            )}
        </Sidebar>
    );

    return (
        <DashboardLayout sidebar={sidebarContent}>
            {selectedId && selectedReview ? (
                <>
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-8 py-6 dark:border-zinc-800 dark:bg-black">
                        <div className="flex items-center gap-4">
                            <Link
                                href={`/${lang}/smash-list/${selectedReview.listId}`}
                                className="group relative flex h-10 w-28 items-center justify-center rounded-full border-2 border-zinc-900 bg-zinc-900 text-sm font-bold text-white transition-all hover:bg-white hover:text-zinc-900 dark:border-white dark:bg-white dark:text-zinc-900 dark:hover:bg-black dark:hover:text-white"
                            >
                                <span className="absolute transition-opacity duration-200 group-hover:opacity-0">{dictionary.editor.play}</span>
                                <span className="absolute opacity-0 transition-opacity duration-200 group-hover:opacity-100 whitespace-nowrap">{dictionary.editor.try_list}</span>
                            </Link>

                            <div className="h-16 w-16 overflow-hidden rounded-md border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900">
                                <ListThumbnail
                                    list={{ id: selectedReview.listId, name: selectedReview.listName || "", thumbnail: selectedReview.listThumbnail }}
                                    className="h-full w-full object-cover"
                                    fallbackClassName="bg-zinc-100 text-2xl font-bold text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500"
                                />
                            </div>

                            <div>
                                <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">{selectedReview.listName}</h1>
                                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                    {new Date(selectedReview.createdAt).toLocaleDateString()} • {selectedReviewItems.length} items
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto p-8">
                        {loadingItems ? (
                            <div className="flex h-full items-center justify-center">
                                <div className="animate-spin text-4xl">💿</div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                                {selectedReviewItems.map((item) => (
                                    <div key={item.id} className="relative flex flex-col items-center">
                                        {/* Stamp */}
                                        <div className={`absolute -right-4 top-4 z-20 rotate-12 transform border-4 px-2 py-1 text-xs font-black uppercase tracking-widest opacity-90 shadow-sm backdrop-blur-sm ${item.status === "smash"
                                                ? "border-green-500 text-green-500 bg-green-100/50 dark:bg-green-900/30"
                                                : "border-red-500 text-red-500 bg-red-100/50 dark:bg-red-900/30"
                                            }`}>
                                            {item.status === "smash" ? "SMASH" : "PASS"}
                                        </div>

                                        <div className="w-full max-w-[180px]">
                                            <SwipeCard
                                                id={item.id}
                                                name={item.name}
                                                imageSrc={item.imageURL}
                                                onSwipe={() => { }}
                                                disabled={true}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </>
            ) : (
                <div className="flex h-full flex-col items-center justify-center text-zinc-400">
                    <div className="mb-4 text-6xl">🕰️</div>
                    <h2 className="text-xl font-semibold text-zinc-900 dark:text-white">Start reviewing</h2>
                    <p className="mt-2 max-w-xs text-center text-sm">Select a past session to see who you smashed or passed.</p>
                </div>
            )}
        </DashboardLayout>
    );
}
