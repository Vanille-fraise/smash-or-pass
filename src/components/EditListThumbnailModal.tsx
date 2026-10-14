"use client";

import React, { useState, useEffect } from "react";
import Modal from "./Modal";
import Text from "./Text";
import ImageDropPreview from "./ImageDropPreview";
import { BUTTON_TEXT_CLASS } from "./recapButtonClasses";
import { useLanguage } from "../context/LanguageContext";

type EditListThumbnailModalProps = {
    isOpen: boolean;
    onClose: () => void;
    currentThumbnail?: string;
    currentName: string;
    // Resolves false when the save failed so the modal stays open for a retry.
    onSave: (newName: string, newThumbnail: string | undefined) => Promise<boolean>;
};

export default function EditListThumbnailModal({ isOpen, onClose, currentThumbnail, currentName, onSave }: EditListThumbnailModalProps) {
    const { dictionary } = useLanguage();
    const [image, setImage] = useState<string | undefined>(currentThumbnail);
    const [name, setName] = useState(currentName);
    const [loading, setLoading] = useState(false);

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
            const saved = await onSave(name.trim(), image);
            if (saved) onClose();
        } catch (error) {
            console.error("Failed to save", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose}>
            <Text variant="h2" className="mb-6 text-center">{dictionary.editor.edit_deck}</Text>
            <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                    <Text variant="label" as="label" className="mb-1.5 block">{dictionary.editor.list_name}</Text>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full rounded-md border px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none border-zinc-700 bg-zinc-900 text-white"
                        placeholder={dictionary.editor.name}
                    />
                </div>
                <div>
                    <Text variant="label" as="label" className="mb-1.5 block" hint={dictionary.editor.list_thumbnail_hint}>{dictionary.editor.list_thumbnail_optional}</Text>
                    <ImageDropPreview
                        value={image}
                        onChange={setImage}
                        variant="square"
                    />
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
