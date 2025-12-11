"use client";

import React, { useState, useEffect } from "react";
import ImageUpload from "./ImageUpload";
import Modal from "./Modal";
import { useClipboardImage } from "../hooks/useClipboardImage";
import { useLanguage } from "../context/LanguageContext";

type EditListThumbnailModalProps = {
    isOpen: boolean;
    onClose: () => void;
    currentThumbnail?: string;
    onSave: (newThumbnail: string | undefined) => Promise<void>;
};

export default function EditListThumbnailModal({ isOpen, onClose, currentThumbnail, onSave }: EditListThumbnailModalProps) {
    const { dictionary } = useLanguage();
    const [image, setImage] = useState<string | undefined>(currentThumbnail);
    const [loading, setLoading] = useState(false);
    const { handlePaste } = useClipboardImage((dataUrl) => {
        setImage(dataUrl);
    });

    useEffect(() => {
        if (isOpen) {
            setImage(currentThumbnail);
        }
    }, [isOpen, currentThumbnail]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            await onSave(image);
            onClose();
        } catch (error) {
            console.error("Failed to save thumbnail", error);
            // Could add error state here if needed
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose}>
            <h2 className="mb-6 text-center text-2xl font-bold text-zinc-900 dark:text-white">
                {dictionary.editor.image}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="flex flex-col items-center gap-4">
                    <div className="group relative h-32 w-32 flex-shrink-0 overflow-hidden rounded-md border-2 border-zinc-200 bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800">
                        {image ? (
                            <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={image}
                                    alt="Preview"
                                    className="h-full w-full object-cover aspect-square"
                                />
                                <button
                                    type="button"
                                    onClick={() => setImage(undefined)}
                                    className="cursor-pointer absolute right-2 top-2 rounded-full bg-black/50 p-1.5 text-white opacity-0 transition-opacity hover:bg-black/70 group-hover:opacity-100"
                                    title={dictionary.editor.remove_image}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="18" y1="6" x2="6" y2="18"></line>
                                        <line x1="6" y1="6" x2="18" y2="18"></line>
                                    </svg>
                                </button>
                            </>
                        ) : (
                            <div className="flex h-full w-full items-center justify-center text-4xl font-bold text-zinc-400">
                                🖼️
                            </div>
                        )}
                    </div>
                    <ImageUpload
                        value={undefined} // Hide built-in preview
                        onChange={(val) => val && setImage(val)}
                        hideLabel
                        onPasteClick={handlePaste}
                    />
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
    );
}
