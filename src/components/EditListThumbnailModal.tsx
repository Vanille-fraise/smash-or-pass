"use client";

import React, { useState, useEffect } from "react";
import ImageUpload from "./ImageUpload";
import ImagePreview from "./ImagePreview";
import Modal from "./Modal";
import { useClipboardImage } from "../hooks/useClipboardImage";
import { useLanguage } from "../context/LanguageContext";

type EditListThumbnailModalProps = {
    isOpen: boolean;
    onClose: () => void;
    currentThumbnail?: string;
    currentName: string;
    onSave: (newName: string, newThumbnail: string | undefined) => Promise<void>;
};

export default function EditListThumbnailModal({ isOpen, onClose, currentThumbnail, currentName, onSave }: EditListThumbnailModalProps) {
    const { dictionary } = useLanguage();
    const [image, setImage] = useState<string | undefined>(currentThumbnail);
    const [name, setName] = useState(currentName);
    const [loading, setLoading] = useState(false);
    const { handlePaste } = useClipboardImage((dataUrl) => {
        setImage(dataUrl);
    });

    useEffect(() => {
        if (isOpen) {
            setImage(currentThumbnail);
            setName(currentName);
        }
    }, [isOpen, currentThumbnail, currentName]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;
        setLoading(true);
        try {
            await onSave(name.trim(), image);
            onClose();
        } catch (error) {
            console.error("Failed to save", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose}>
            <form onSubmit={handleSubmit} className="space-y-6">
                <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-md border px-3 py-2 text-center text-xl font-bold focus:border-zinc-500 focus:outline-none border-zinc-700 bg-zinc-900 text-white"
                    placeholder={dictionary.editor.name}
                />
                <div className="flex flex-col items-center gap-4">
                    {image ? (
                        <ImagePreview
                            src={image}
                            alt="Details"
                            onRemove={() => setImage(undefined)}
                        />
                    ) : (
                        <div className="h-32 w-32 flex-shrink-0 overflow-hidden rounded-md border-2 border-zinc-700 bg-zinc-800 flex items-center justify-center text-4xl font-bold text-zinc-400">
                            🖼️
                        </div>
                    )}
                    <ImageUpload
                        value={undefined} // Hide built-in preview
                        onChange={(val) => val && setImage(val)}
                        hideLabel
                        onPasteClick={handlePaste}
                        variant="square"
                    />
                </div>

                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 rounded-md border py-2 font-medium border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                    >
                        {dictionary.profile.cancel}
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        className="flex-1 rounded-md py-2 font-medium disabled:opacity-50 bg-white text-zinc-900 hover:bg-zinc-200"
                    >
                        {loading ? dictionary.profile.saving : dictionary.profile.save}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
