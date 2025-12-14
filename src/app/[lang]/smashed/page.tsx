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
import VisibilityChangeModal from "../../../components/VisibilityChangeModal";

type PrivacyLevel = "public" | "private" | "unlisted";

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
    const [notification, setNotification] = useState<{ message: string; type: "success" | "error" } | null>(null);
    const [, startTransition] = useTransition();

    useEffect(() => {
        if (notification) {
            const timer = setTimeout(() => setNotification(null), 3000);
            return () => clearTimeout(timer);
        }
    }, [notification]);

    const showNotification = (message: string, type: "success" | "error" = "success") => {
        setNotification({ message, type });
    };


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
                    privacy={r.privacy}
                    onCopyLink={() => {
                        const url = `${window.location.origin}/${lang}/list-reviews/${r.id}`;
                        navigator.clipboard.writeText(url);
                        showNotification("Link copied to clipboard");
                    }}
                />
            ))}
            {reviews.length === 0 && (
                <div className="p-4 text-sm text-zinc-400 text-center">
                    No reviews found. Go smash some lists!
                </div>
            )}
        </Sidebar>
    );

    /* Visibility Logic */
    const [showVisMenu, setShowVisMenu] = useState(false);
    const [showVisConfirm, setShowVisConfirm] = useState(false);
    const [pendingVis, setPendingVis] = useState<PrivacyLevel | null>(null);

    const handleVisibilityClick = (vis: PrivacyLevel) => {
        setShowVisMenu(false);
        if (!selectedReview || selectedReview.privacy === vis) return;
        setPendingVis(vis);
        setShowVisConfirm(true);
    };

    const updateReviewPrivacy = async (id: string, privacy: PrivacyLevel) => {
        try {
            const res = await fetch(`/api/reviews/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ privacy }),
            });
            if (!res.ok) throw new Error("Failed to update");

            // Update local state
            setReviews(prev => prev.map(r => r.id === id ? { ...r, privacy } : r));
        } catch (err) {
            console.error(err);
            alert("Failed to update visibility");
        }
    };

    const confirmVisibilityChange = async () => {
        if (!selectedId || !pendingVis) return;
        await updateReviewPrivacy(selectedId, pendingVis);
        setShowVisConfirm(false);
        setPendingVis(null);
    };

    const getVisibilityIcon = (privacy: PrivacyLevel) => {
        switch (privacy) {
            case "public": return (
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
            );
            case "private": return (
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
            );
            case "unlisted": return (
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
            );
            default: return null;
        }
    };

    // Labels mapping (simplified usage directly in render for now or reuse helpers)
    const visibilityLabels: Record<PrivacyLevel, string> = {
        public: "Public", // Using hardcoded fallback or dictionary keys in render
        private: "Private",
        unlisted: "Unlisted"
    };

    return (
        <DashboardLayout sidebar={sidebarContent} notification={notification}>
            {/* Confirmation Modal */}
            <VisibilityChangeModal
                isOpen={showVisConfirm}
                onClose={() => setShowVisConfirm(false)}
                onConfirm={confirmVisibilityChange}
                pendingVisibility={pendingVis}
                dictionary={dictionary}
                entityType="review"
            />
            {selectedId && selectedReview ? (
                <>
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-8 py-6 dark:border-zinc-800 dark:bg-black">
                        <div className="flex items-center gap-4">
                            <Link
                                href={`/${lang}/list-reviews/${selectedReview.id}`}
                                className="group relative flex h-10 w-28 items-center justify-center rounded-full border-2 border-zinc-900 bg-zinc-900 text-sm font-bold text-white transition-all hover:bg-white hover:text-zinc-900 dark:border-white dark:bg-white dark:text-zinc-900 dark:hover:bg-black dark:hover:text-white"
                            >
                                <span>Review</span>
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
                                <div className="flex items-center gap-3">
                                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                        {new Date(selectedReview.createdAt).toLocaleDateString()} • {selectedReviewItems.length} items
                                    </p>

                                    {/* Visibility Badge */}
                                    <div className="relative">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setShowVisMenu(!showVisMenu); }}
                                            className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                                        >
                                            {getVisibilityIcon(selectedReview.privacy || 'unlisted')}
                                            {/* @ts-expect-error keys */}
                                            <span>{dictionary?.editor?.[`visibility_${selectedReview.privacy || 'unlisted'}`] || selectedReview.privacy}</span>
                                        </button>

                                        {showVisMenu && (
                                            <div className="absolute left-0 mt-2 w-72 origin-top-left rounded-lg border border-zinc-200 bg-white p-1 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 z-50">
                                                {(["unlisted", "private"] as const).map((v) => (
                                                    <button
                                                        key={v}
                                                        onClick={() => handleVisibilityClick(v)}
                                                        className={`flex w-full items-start gap-3 rounded-md px-3 py-2 text-left text-sm ${selectedReview.privacy === v ? "bg-zinc-50 dark:bg-zinc-800" : "hover:bg-zinc-50 dark:hover:bg-zinc-800"}`}
                                                    >
                                                        <span className={`mt-0.5 ${selectedReview.privacy === v ? "text-zinc-900 dark:text-white" : "text-zinc-500 dark:text-zinc-400"}`}>
                                                            {getVisibilityIcon(v)}
                                                        </span>
                                                        <div>
                                                            {/* @ts-expect-error keys */}
                                                            <span className={`block font-medium ${selectedReview.privacy === v ? "text-zinc-900 dark:text-white" : "text-zinc-700 dark:text-zinc-200"}`}>{dictionary?.editor?.[`visibility_${v}`] || v}</span>
                                                            {/* @ts-expect-error keys */}
                                                            <span className="block text-xs text-zinc-500 dark:text-zinc-400 leading-tight mt-0.5">{dictionary?.editor?.[`visibility_${v}_desc`] || ""}</span>
                                                        </div>
                                                        {selectedReview.privacy === v && (
                                                            <div className="ml-auto mt-0.5 text-zinc-900 dark:text-white">
                                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                                                            </div>
                                                        )}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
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
