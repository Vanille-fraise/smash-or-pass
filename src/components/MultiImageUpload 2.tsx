"use client";

import React, { useCallback, useRef, useState } from "react";
import styles from "./ImageUpload.module.css";
import ImagePreview from "./ImagePreview";
import { useLanguage } from "../context/LanguageContext";
import { generateUuid } from "../lib/uuid";
import { readClipboardImageFiles } from "../hooks/useClipboardImage";
import { optimizeImageFile } from "../lib/imageProcessing";
import {
    CONTACT_ATTACHMENT_ACCEPT_ATTRIBUTE,
    CONTACT_ATTACHMENT_ACCEPTED_MIME_TYPES,
    CONTACT_ATTACHMENT_MAX_COUNT,
    CONTACT_ATTACHMENT_MAX_FILE_SIZE_KB,
    CONTACT_ATTACHMENT_MAX_WIDTH_PX,
    CONTACT_ATTACHMENT_VARIANT,
} from "../lib/contact";

export type ContactAttachment = {
    id: string;
    file: File;
    previewUrl: string;
};

type MultiImageUploadProps = {
    attachments: ContactAttachment[];
    disabled?: boolean;
    onChange: (attachments: ContactAttachment[]) => void;
};

function formatCountMessage(template: string, count: number): string {
    return template.replace("{count}", String(count));
}

function revokePreviewUrl(attachment: ContactAttachment) {
    URL.revokeObjectURL(attachment.previewUrl);
}

export function revokeAttachmentPreviews(attachments: ContactAttachment[]) {
    attachments.forEach(revokePreviewUrl);
}

export default function MultiImageUpload({ attachments, disabled = false, onChange }: MultiImageUploadProps) {
    const { dictionary } = useLanguage();
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [processingStatus, setProcessingStatus] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const isDisabled = disabled || isProcessing;
    const canAddMoreAttachments = attachments.length < CONTACT_ATTACHMENT_MAX_COUNT;

    const appendFiles = useCallback(async (files: File[]) => {
        setError(null);

        const availableSlots = CONTACT_ATTACHMENT_MAX_COUNT - attachments.length;
        if (availableSlots <= 0) {
            setError(formatCountMessage(dictionary.profile.report_bug.errors.attachment_limit, CONTACT_ATTACHMENT_MAX_COUNT));
            return;
        }

        const limitedFiles = files.slice(0, availableSlots);
        if (files.length > availableSlots) {
            setError(formatCountMessage(dictionary.profile.report_bug.errors.attachment_limit, CONTACT_ATTACHMENT_MAX_COUNT));
        }

        if (!limitedFiles.length) {
            return;
        }

        const nextAttachments: ContactAttachment[] = [];
        setIsProcessing(true);

        try {
            for (let index = 0; index < limitedFiles.length; index += 1) {
                const currentFile = limitedFiles[index];

                if (!CONTACT_ATTACHMENT_ACCEPTED_MIME_TYPES.includes(currentFile.type as typeof CONTACT_ATTACHMENT_ACCEPTED_MIME_TYPES[number])) {
                    setError(dictionary.profile.report_bug.errors.invalid_file_type);
                    continue;
                }

                setProcessingStatus(`${dictionary.profile.report_bug.optimizing} ${index + 1}/${limitedFiles.length}`);

                const optimizedFile = await optimizeImageFile(currentFile, {
                    variant: CONTACT_ATTACHMENT_VARIANT,
                    maxSizeKB: CONTACT_ATTACHMENT_MAX_FILE_SIZE_KB,
                    maxWidth: CONTACT_ATTACHMENT_MAX_WIDTH_PX,
                });

                nextAttachments.push({
                    id: generateUuid(),
                    file: optimizedFile,
                    previewUrl: URL.createObjectURL(optimizedFile),
                });
            }

            if (nextAttachments.length > 0) {
                onChange([...attachments, ...nextAttachments]);
            }
        } catch (processingError) {
            console.error("Failed to optimize contact attachment:", processingError);
            revokeAttachmentPreviews(nextAttachments);
            setError(dictionary.profile.report_bug.errors.processing_failed);
        } finally {
            setIsProcessing(false);
            setProcessingStatus(null);
        }
    }, [attachments, dictionary.profile.report_bug.errors.attachment_limit, dictionary.profile.report_bug.errors.invalid_file_type, dictionary.profile.report_bug.errors.processing_failed, dictionary.profile.report_bug.optimizing, onChange]);

    const handleDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragging(false);

        if (isDisabled) {
            return;
        }

        const droppedFiles = Array.from(event.dataTransfer.files || []).filter((file) => file.type.startsWith("image/"));
        void appendFiles(droppedFiles);
    }, [appendFiles, isDisabled]);

    const handleFileInputChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = Array.from(event.target.files || []);
        void appendFiles(selectedFiles);
        event.target.value = "";
    }, [appendFiles]);

    const handlePaste = useCallback(async () => {
        if (isDisabled) {
            return;
        }

        try {
            const pastedFiles = await readClipboardImageFiles();

            if (pastedFiles.length === 0) {
                setError(dictionary.profile.report_bug.errors.clipboard_empty);
                return;
            }

            await appendFiles(pastedFiles);
        } catch (clipboardError) {
            console.error("Failed to read clipboard attachments:", clipboardError);
            setError(dictionary.profile.report_bug.errors.clipboard_failed);
        }
    }, [appendFiles, dictionary.profile.report_bug.errors.clipboard_empty, dictionary.profile.report_bug.errors.clipboard_failed, isDisabled]);

    const handleRemoveAttachment = useCallback((attachmentId: string) => {
        const attachmentToRemove = attachments.find((attachment) => attachment.id === attachmentId);
        if (!attachmentToRemove) {
            return;
        }

        revokePreviewUrl(attachmentToRemove);
        onChange(attachments.filter((attachment) => attachment.id !== attachmentId));
    }, [attachments, onChange]);

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    {dictionary.profile.report_bug.attachments}
                </label>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {attachments.length}/{CONTACT_ATTACHMENT_MAX_COUNT}
                </span>
            </div>

            <div className={`${styles.container} ${isDisabled ? "opacity-50 pointer-events-none" : ""}`}>
                <div
                    onDragOver={(event) => {
                        event.preventDefault();
                        if (!isDisabled) {
                            setIsDragging(true);
                        }
                    }}
                    onDragLeave={(event) => {
                        event.preventDefault();
                        setIsDragging(false);
                    }}
                    onDrop={handleDrop}
                    className={`${styles.dropZone} ${isDragging ? styles.dropZoneDragging : styles.dropZoneDefault}`}
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept={CONTACT_ATTACHMENT_ACCEPT_ATTRIBUTE}
                        onChange={handleFileInputChange}
                        className={styles.fileInput}
                        disabled={isDisabled || !canAddMoreAttachments}
                    />

                    {isProcessing ? (
                        <div className="flex flex-col items-center justify-center p-4">
                            <svg className="mb-2 h-8 w-8 animate-spin text-zinc-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            <span className="text-sm text-zinc-500">{processingStatus}</span>
                        </div>
                    ) : (
                        <>
                            <svg className={styles.icon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            <div className={styles.text}>
                                <span className={styles.highlight}>{dictionary.editor.click_upload}</span> {dictionary.editor.drag_drop}
                            </div>
                            <div className={styles.subtext}>
                                {formatCountMessage(dictionary.profile.report_bug.attachments_hint, CONTACT_ATTACHMENT_MAX_COUNT)}
                            </div>
                        </>
                    )}
                </div>

                <button
                    type="button"
                    onClick={() => void handlePaste()}
                    className={styles.pasteButton}
                    disabled={isDisabled || !canAddMoreAttachments}
                >
                    {dictionary.editor.paste_clipboard}
                </button>
            </div>

            {error ? (
                <div className="rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
                    {error}
                </div>
            ) : null}

            {attachments.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {attachments.map((attachment) => (
                        <ImagePreview
                            key={attachment.id}
                            src={attachment.previewUrl}
                            alt={attachment.file.name}
                            onRemove={() => handleRemoveAttachment(attachment.id)}
                        />
                    ))}
                </div>
            ) : null}
        </div>
    );
}
