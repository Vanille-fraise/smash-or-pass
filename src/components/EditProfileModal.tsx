"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";

import Modal from "./Modal";
import Text from "./Text";
import ImageDropPreview from "./ImageDropPreview";
import { BUTTON_TEXT_CLASS } from "./recapButtonClasses";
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
        <Modal isOpen={isOpen} onClose={onClose}>
                <Text variant="h2" className="mb-6 text-center">
                    {dictionary.profile.edit}
                </Text>

                {error && (
                    <div className="mb-4 rounded-md p-3 text-sm bg-red-900/20 text-red-400">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="mx-auto w-40">
                        <ImageDropPreview
                            value={image || undefined}
                            onChange={(val) => setImage(val ?? null)}
                            variant="circle"
                        />
                    </div>

                    <div>
                        <Text variant="label" as="label" className="mb-1.5 block" hint={dictionary.profile.username_hint}>{dictionary.profile.username}</Text>
                        <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full rounded-md border px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none border-zinc-700 bg-zinc-900 text-white"
                            placeholder={currentUsername || dictionary.profile.username}
                            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                        />
                    </div>

                    <div>
                        <Text variant="label" as="label" className="mb-1.5 block">{dictionary.profile.language}</Text>
                        <select
                            value={selectedLang}
                            onChange={(e) => setSelectedLang(e.target.value)}
                            className="w-full rounded-md border px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none border-zinc-700 bg-zinc-900 text-white"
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
                            className={`flex-1 rounded-md border py-2 ${BUTTON_TEXT_CLASS} border-zinc-700 text-zinc-300 hover:bg-zinc-800`}
                        >
                            {dictionary.profile.cancel}
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className={`flex-1 rounded-md py-2 ${BUTTON_TEXT_CLASS} disabled:opacity-50 bg-white text-zinc-900 hover:bg-zinc-200`}
                        >
                            {loading ? dictionary.profile.saving : dictionary.profile.save}
                        </button>
                    </div>
                </form>
        </Modal>
    );
}
