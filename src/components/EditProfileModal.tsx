"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";

import ImageUpload from "./ImageUpload";
import ImagePreview from "./ImagePreview";
import Modal from "./Modal";
import ReportBugModal from "./ReportBugModal";
import { useClipboardImage } from "../hooks/useClipboardImage";
import { isValidUsername, USERNAME_RULES_MESSAGE } from "../lib/validators";

type EditProfileModalProps = {
    isOpen: boolean;
    onClose: () => void;
};

import { useRouter } from "next/navigation";
import { useLanguage } from "../context/LanguageContext";
import { i18n } from "../i18n-config";

export default function EditProfileModal({ isOpen, onClose }: EditProfileModalProps) {
    const { user, username: currentUsername, photoURL: currentPhotoURL, language: currentLanguage, updateProfile } = useAuth();
    const { dictionary, lang } = useLanguage();
    const router = useRouter();

    const [username, setUsername] = useState("");
    const [image, setImage] = useState<string | null>(null);
    const [selectedLang, setSelectedLang] = useState(lang);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [isReportBugOpen, setIsReportBugOpen] = useState(false);
    const { handlePaste } = useClipboardImage((dataUrl) => {
        setImage(dataUrl);
    });

    useEffect(() => {
        if (isOpen) {
            setUsername(currentUsername || "");
            setImage(currentPhotoURL || user?.photoURL || null);
            // Default to current lang context, or user preference if available
            setSelectedLang(currentLanguage || lang);
            setError(null);
        }
    }, [isOpen, currentUsername, currentPhotoURL, currentLanguage, user, lang]);

    if (!isOpen || !user) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            const finalUsername = username.trim() || currentUsername || "";

            if (!isValidUsername(finalUsername)) {
                throw new Error(USERNAME_RULES_MESSAGE);
            }

            await updateProfile(finalUsername, image, selectedLang);

            // If language changed, redirect
            if (selectedLang !== lang) {
                // Replace current lang segment with new lang
                const currentPath = window.location.pathname;
                // Assuming path is like /en/some/path
                const segments = currentPath.split("/");
                // segments[0] is empty, segments[1] is lang
                segments[1] = selectedLang;
                const newPath = segments.join("/");
                router.push(newPath);
            }

            onClose();
        } catch (err: unknown) {
            console.error(err);
            if (err instanceof Error) {
                setError(err.message);
            } else {
                setError("Failed to update profile");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <Modal isOpen={isOpen} onClose={onClose}>
                <button
                    type="button"
                    onClick={() => setIsReportBugOpen(true)}
                    className="absolute right-8 top-8 flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                    title={dictionary.profile.report_bug.open}
                    aria-label={dictionary.profile.report_bug.open}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M8 2h8"></path>
                        <path d="M9 2v2.5"></path>
                        <path d="M15 2v2.5"></path>
                        <path d="M7 7h10"></path>
                        <path d="M6 10.5A5.5 5.5 0 0 1 11.5 5h1A5.5 5.5 0 0 1 18 10.5V14a2 2 0 0 0 .6 1.4l.8.8A1 1 0 0 1 18.7 18H16l-1 4h-2l-1-4h-2l-1 4H7l-1-4H5.3a1 1 0 0 1-.7-1.7l.8-.8A2 2 0 0 0 6 14z"></path>
                            <circle cx="9" cy="11" r="1"></circle>
                            <circle cx="15" cy="11" r="1"></circle>
                    </svg>
                </button>

                <h2 className="mb-6 text-center text-2xl font-bold text-zinc-900 dark:text-white">
                    {dictionary.profile.edit}
                </h2>

                {error && (
                    <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="flex flex-col items-center gap-4">
                        {image ? (
                            <ImagePreview
                                src={image}
                                alt="Profile"
                                variant="circle"
                                allowRemove={false}
                            />
                        ) : (
                            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-zinc-200 bg-zinc-100 text-2xl font-bold text-zinc-400 dark:border-zinc-700 dark:bg-zinc-800">
                                {username ? username[0].toUpperCase() : "?"}
                            </div>
                        )}
                        <ImageUpload
                            value={image || undefined}
                            onChange={(val) => setImage(val || null)}
                            hideLabel
                            onPasteClick={handlePaste}
                            variant="square"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">{dictionary.profile.username}</label>
                        <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800 placeholder:text-zinc-400"
                            placeholder={currentUsername || dictionary.profile.username}
                            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">{dictionary.profile.language}</label>
                        <select
                            value={selectedLang}
                            onChange={(e) => setSelectedLang(e.target.value)}
                            className="w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800"
                        >
                            {i18n.locales.map((l) => (
                                <option key={l} value={l}>
                                    {l.toUpperCase()}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 rounded-md border border-zinc-300 py-2 font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                            {dictionary.profile.cancel}
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex-1 rounded-md bg-zinc-900 py-2 font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                        >
                            {loading ? dictionary.profile.saving : dictionary.profile.save}
                        </button>
                    </div>
                </form>
            </Modal>

            <ReportBugModal
                isOpen={isReportBugOpen}
                onClose={() => setIsReportBugOpen(false)}
            />
        </>
    );
}
