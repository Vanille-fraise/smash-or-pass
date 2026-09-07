"use client";

import React, { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import magnifyingGlassIcon from "../../../../public/magnifying-glass.png";
import ListThumbnail from "../../../components/ListThumbnail";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import Sidebar from "../../../components/layout/Sidebar";
import SidebarItem from "../../../components/layout/SidebarItem";
import SwipeCard from "../../../components/SwipeCard";
import LoadingCards, { LOADING_CARDS_WIDTH_CSS } from "../../../components/LoadingCards";
import { useLoaderReveal } from "../../../hooks/useLoaderReveal";
import { useAuth } from "../../../context/AuthContext";
import { useLanguage } from "../../../context/LanguageContext";

/* Types for Review Data */
import { ListReview, PublicSmashListPreview } from "../../../lib/smashLists";
import VisibilityChangeModal from "../../../components/VisibilityChangeModal";
import CopyLinkButton from "../../../components/CopyLinkButton";
import { HEADER_ACTION_BUTTON_SIZE_CLASS_NAME } from "../../../components/CopyLinkButton";
import { getVisibilityIcon } from "../../../components/VisibilityUtils";
import { useNotification } from "../../../hooks/useNotification";
import { authFetch, optionalAuthFetch } from "../../../lib/authFetch";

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

const MOBILE_REVIEW_ICON_SIZE = 18;
const LINK_COPIED_NOTIFICATION_FALLBACK = "Link copied!";

export default function SmashedListsPage() {
    const { user, language: preferredLang } = useAuth();
    const { dictionary, lang } = useLanguage();
    // Use user's preferred language for navigation if available, otherwise fall back to URL lang
    const navLang = preferredLang || lang;
    const [reviews, setReviews] = useState<ReviewWithList[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [selectedReviewItems, setSelectedReviewItems] = useState<ReviewCardItem[]>([]);
    const [loadingItems, setLoadingItems] = useState(false);
    const { notification, showNotification } = useNotification();
    const [, startTransition] = useTransition();
    // Keep the loader animating until it completes a cycle, then reveal the grid.
    const { showLoader: showItemsLoader, loaderProps: itemsLoaderProps } = useLoaderReveal(loadingItems);


    // Load User Reviews
    useEffect(() => {
        if (!user) return;
        const fetchReviews = async () => {
            try {
                const res = await authFetch(`/api/reviews?userId=${user.uid}`);
                if (!res.ok) throw new Error("Failed to fetch reviews");
                const data: ListReview[] = await res.json();

                // Enhance with List names - fetching all lists is suboptimal but ok for list scale
                // Ideally we fetch list details for each review or have an endpoint.
                // For efficiency in this constrained env, let's fetch list details as needed or just basic info
                // Let's rely on fetching list details when selecting or minimal info map?
                // Actually Sidebar needs names.
                // Let's fetch all lists map since we likely want to show names.

                const listRes = await fetch("/api/smash-lists");
                const allLists: PublicSmashListPreview[] = await listRes.json();
                const listMap = new Map(allLists.map(l => [l.id, l]));

                const enhanced = data.map(r => ({
                    ...r,
                    listName: listMap.get(r.listId)?.verifiedName ?? listMap.get(r.listId)?.name ?? "Unknown List",
                    listThumbnail: listMap.get(r.listId)?.verifiedThumbnail ?? listMap.get(r.listId)?.thumbnail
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
                // Use the new endpoint that returns card details with review
                const res = await optionalAuthFetch(`/api/reviews/${selectedId}/cards`);
                if (!res.ok) throw new Error("Failed to load review details");
                const data = await res.json();

                // Map cards to expected format
                const mapped: ReviewCardItem[] = data.items.map((item: { id: string; name: string; imageURL: string; smashed: boolean }) => ({
                    id: item.id,
                    name: item.name,
                    imageURL: item.imageURL,
                    status: item.smashed ? "smash" : "pass"
                }));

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

    const copyReviewLink = React.useCallback((reviewId: string) => {
        const url = `${window.location.origin}/${navLang}/list-reviews/${reviewId}`;
        navigator.clipboard.writeText(url);
        showNotification(dictionary?.sidebar?.link_copied || LINK_COPIED_NOTIFICATION_FALLBACK);
    }, [dictionary?.sidebar?.link_copied, navLang, showNotification]);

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
                    onCopyLink={() => copyReviewLink(r.id)}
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
    const visibilityMenuRef = useRef<HTMLDivElement | null>(null);

    const handleVisibilityClick = (vis: PrivacyLevel) => {
        setShowVisMenu(false);
        if (!selectedReview || selectedReview.privacy === vis) return;
        setPendingVis(vis);
        setShowVisConfirm(true);
    };

    useEffect(() => {
        if (!showVisMenu) return;

        const handlePointerDown = (event: PointerEvent) => {
            if (!visibilityMenuRef.current?.contains(event.target as Node)) {
                setShowVisMenu(false);
            }
        };

        document.addEventListener("pointerdown", handlePointerDown);
        return () => document.removeEventListener("pointerdown", handlePointerDown);
    }, [showVisMenu]);

    const updateReviewPrivacy = async (id: string, privacy: PrivacyLevel) => {
        try {
            const res = await authFetch(`/api/reviews/${id}`, {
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





    return (
        <DashboardLayout
            sidebar={sidebarContent}
            notification={notification}
            autoOpenSidebarOnMobile
        >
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
                    <div className="relative z-30 flex items-center justify-between border-b border-zinc-200/50 bg-white/80 px-4 md:px-8 py-4 md:py-6 backdrop-blur-md dark:border-zinc-800/50 dark:bg-zinc-950/80">
                        <div className="flex items-center gap-4">
                            {/* Desktop: original rectangle style */}
                            <Link
                                href={`/${navLang}/list-reviews/${selectedReview.id}`}
                                className="hidden md:flex group relative h-10 w-28 items-center justify-center rounded-full border-2 border-zinc-900 bg-zinc-900 text-sm font-bold text-white transition-all hover:bg-white hover:text-zinc-900 dark:border-white dark:bg-white dark:text-zinc-900 dark:hover:bg-black dark:hover:text-white"
                            >
                                <span>Review</span>
                            </Link>
                            {/* Mobile: circular icon button */}
                            <Link
                                href={`/${navLang}/list-reviews/${selectedReview.id}`}
                                className="flex md:hidden flex-shrink-0 items-center justify-center h-10 w-10 min-w-10 min-h-10 rounded-full border-2 border-zinc-900 bg-zinc-900 dark:border-white dark:bg-white"
                            >
                                <Image
                                    src={magnifyingGlassIcon}
                                    alt="Review"
                                    width={MOBILE_REVIEW_ICON_SIZE}
                                    height={MOBILE_REVIEW_ICON_SIZE}
                                    className="h-[18px] w-[18px] object-contain invert dark:invert-0"
                                />
                            </Link>

                            <div className="h-10 w-10 md:h-16 md:w-16 overflow-hidden rounded-md border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900">
                                <ListThumbnail
                                    list={{ name: selectedReview.listName || "", thumbnail: selectedReview.listThumbnail }}
                                    className="h-full w-full object-cover"
                                    fallbackClassName="bg-zinc-100 text-lg md:text-2xl font-bold text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500"
                                />
                            </div>

                            <div>
                                <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">{selectedReview.listName}</h1>
                                <div className="flex items-center gap-3">
                                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                        {new Date(selectedReview.createdAt).toLocaleDateString()} • {selectedReviewItems.length} items
                                    </p>

                                    {/* Visibility Badge */}
                                    <div ref={visibilityMenuRef} className="relative">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setShowVisMenu(!showVisMenu); }}
                                            className={`flex items-center justify-center gap-1.5 rounded-full bg-zinc-100 ${HEADER_ACTION_BUTTON_SIZE_CLASS_NAME} text-xs font-medium text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700`}
                                        >
                                            {getVisibilityIcon(selectedReview.privacy || 'unlisted')}

                                            <span className="hidden md:inline">{dictionary?.editor?.[`visibility_${selectedReview.privacy || 'unlisted'}`] || selectedReview.privacy}</span>
                                        </button>

                                        {showVisMenu && (
                                            <div className="absolute left-1/2 -translate-x-1/2 md:left-0 md:translate-x-0 mt-2 w-72 origin-top rounded-lg border border-zinc-200 bg-white p-1 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 z-50">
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

                                                            <span className={`block font-medium ${selectedReview.privacy === v ? "text-zinc-900 dark:text-white" : "text-zinc-700 dark:text-zinc-200"}`}>{dictionary?.editor?.[`visibility_${v}`] || v}</span>

                                                            <span className="block text-xs text-zinc-500 dark:text-zinc-400 leading-tight mt-0.5">{dictionary?.editor?.[`visibility_${v}_desc`] || ""}</span>
                                                        </div>
                                                        {selectedReview.privacy === v && (
                                                            <div className="ml-auto self-center text-zinc-900 dark:text-white">
                                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                                                            </div>
                                                        )}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {selectedReview.privacy !== "private" && (
                                        <CopyLinkButton
                                            onClick={() => copyReviewLink(selectedReview.id)}
                                            label={dictionary?.sidebar?.copy_link || "Copy Link"}
                                            variant="header"
                                        />
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto p-8">
                        {showItemsLoader ? (
                            <div className="flex h-full items-center justify-center">
                                <div style={{ width: LOADING_CARDS_WIDTH_CSS }}>
                                    <LoadingCards {...itemsLoaderProps} />
                                </div>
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
