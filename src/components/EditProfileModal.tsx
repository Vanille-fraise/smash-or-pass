"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import Image from "next/image";
import ImageUpload from "./ImageUpload";
import Modal from "./Modal";
import { useClipboardImage } from "../hooks/useClipboardImage";
import { isValidUsername, USERNAME_RULES_MESSAGE } from "../lib/validators";

type EditProfileModalProps = {
    isOpen: boolean;
    onClose: () => void;
};

export default function EditProfileModal({ isOpen, onClose }: EditProfileModalProps) {
    const { user, username: currentUsername, photoURL: currentPhotoURL, updateProfile } = useAuth();
    const [username, setUsername] = useState("");
    const [image, setImage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const { handlePaste } = useClipboardImage((dataUrl) => {
        setImage(dataUrl);
    });

    useEffect(() => {
        if (isOpen) {
            setUsername(currentUsername || "");
            setImage(currentPhotoURL || user?.photoURL || null);
            setError(null);
        }
    }, [isOpen, currentUsername, currentPhotoURL, user]);

    if (!isOpen || !user) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            // If username is empty, use the current one (or placeholder logic if we want to enforce non-empty)
            // The requirement says: "when our username is erased, the gray placeholder should be our old username"
            // This implies the input value can be empty, but we probably want to save the "old" one if they submit empty?
            // Or maybe just visually show it. Let's assume we submit the input value, but if empty we revert to old?
            // Actually, let's just enforce required for now, but show the placeholder.

            const finalUsername = username.trim() || currentUsername || "";

            if (!isValidUsername(finalUsername)) {
                throw new Error(USERNAME_RULES_MESSAGE);
            }

            await updateProfile(finalUsername, image);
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
            <h2 className="mb-6 text-center text-2xl font-bold text-zinc-900 dark:text-white">
                Edit Profile
            </h2>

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
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">Username</label>
                    <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800 placeholder:text-zinc-400"
                        placeholder={currentUsername || "Username"}
                    />
                </div>

                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 rounded-md border border-zinc-300 py-2 font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        className="flex-1 rounded-md bg-zinc-900 py-2 font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                    >
                        {loading ? "Saving..." : "Save Changes"}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
