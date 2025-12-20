"use client";

import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import Image from "next/image";
import ImageUpload from "./ImageUpload";
import Modal from "./Modal";
import { useClipboardImage } from "../hooks/useClipboardImage";
import { isValidUsername, USERNAME_RULES_MESSAGE } from "../lib/validators";

type CompleteProfileModalProps = {
    isOpen: boolean;
};

import { useLanguage } from "../context/LanguageContext";
import { i18n } from "../i18n-config";

export default function CompleteProfileModal({ isOpen }: CompleteProfileModalProps) {
    const { user, completeProfile, detectedGoogleLang } = useAuth();
    const { lang } = useLanguage();
    const [username, setUsername] = useState("");
    const [image, setImage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const { handlePaste } = useClipboardImage((dataUrl) => {
        setImage(dataUrl);
    });

    if (!isOpen || !user) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            if (!isValidUsername(username)) {
                throw new Error(USERNAME_RULES_MESSAGE);
            }

            let finalLang = lang;
            if (detectedGoogleLang) {
                let googleLang = detectedGoogleLang;
                if (googleLang === 'es') googleLang = 'sp';

                if (i18n.locales.includes(googleLang as any)) {
                    finalLang = googleLang;
                } else {
                    finalLang = 'en';
                }
            }

            await completeProfile(username, image, finalLang);
        } catch (err: unknown) {
            console.error(err);
            if (err instanceof Error) {
                setError(err.message);
            } else {
                setError("Failed to complete profile");
            }
        } finally {
            setLoading(false);
        }
    };




    return (
        <Modal isOpen={isOpen}>
            <h2 className="mb-2 text-center text-2xl font-bold text-zinc-900 dark:text-white">
                Complete Your Profile
            </h2>
            <p className="mb-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                Choose a unique username to get started.
            </p>

            {error && (
                <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
                    {error}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="flex flex-col items-center gap-4">
                    <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-zinc-200 dark:border-zinc-700">
                        {image ? (
                            <Image src={image} alt="Preview" className="h-full w-full object-cover" width={96} height={96} unoptimized />
                        ) : user.photoURL ? (
                            <Image src={user.photoURL} alt="Current" className="h-full w-full object-cover" width={96} height={96} unoptimized />
                        ) : (
                            <div className="flex h-full w-full items-center justify-center bg-zinc-100 text-2xl font-bold text-zinc-400 dark:bg-zinc-800">
                                {username ? username[0].toUpperCase() : "?"}
                            </div>
                        )}
                    </div>
                    <ImageUpload
                        value={image || undefined}
                        onChange={(val) => setImage(val || null)}
                        hideLabel
                        onPasteClick={handlePaste}
                        variant="square"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">Username</label>
                    <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800"
                        placeholder="Unique username"
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading || !username}
                    className="w-full rounded-md bg-zinc-900 py-2 font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                    {loading ? "Saving..." : "Get Started"}
                </button>
            </form>
        </Modal>
    );
}
