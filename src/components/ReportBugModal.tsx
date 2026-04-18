"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Modal from "./Modal";
import MultiImageUpload, { type ContactAttachment, revokeAttachmentPreviews } from "./MultiImageUpload";
import Text from "./Text";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";
import { useGlobalNotification } from "../context/NotificationContext";
import { authFetch } from "../lib/authFetch";
import {
    CONTACT_EMAIL_TOTAL_PAYLOAD_MAX_BYTES,
    CONTACT_FORM_ATTACHMENTS_FIELD,
    CONTACT_FORM_LANGUAGE_FIELD,
    CONTACT_FORM_MESSAGE_FIELD,
    CONTACT_FORM_TOPIC_FIELD,
    CONTACT_MODAL_SIZE,
} from "../lib/contact";

type ReportBugModalProps = {
    isOpen: boolean;
    onClose: () => void;
};

function trimInput(value: string): string {
    return value.trim();
}

function getTotalAttachmentSize(attachments: ContactAttachment[]): number {
    return attachments.reduce((totalSize, attachment) => totalSize + attachment.file.size, 0);
}

export default function ReportBugModal({ isOpen, onClose }: ReportBugModalProps) {
    const { dictionary, lang } = useLanguage();
    const { user, username, language } = useAuth();
    const { showNotification } = useGlobalNotification();

    const [topic, setTopic] = useState("");
    const [message, setMessage] = useState("");
    const [attachments, setAttachments] = useState<ContactAttachment[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [isSuccessOpen, setIsSuccessOpen] = useState(false);
    const attachmentsRef = useRef<ContactAttachment[]>([]);

    useEffect(() => {
        attachmentsRef.current = attachments;
    }, [attachments]);

    useEffect(() => {
        return () => {
            revokeAttachmentPreviews(attachmentsRef.current);
        };
    }, []);

    const resetForm = useCallback(() => {
        revokeAttachmentPreviews(attachmentsRef.current);
        attachmentsRef.current = [];
        setTopic("");
        setMessage("");
        setAttachments([]);
        setError(null);
        setLoading(false);
        setIsSuccessOpen(false);
    }, []);

    useEffect(() => {
        if (!isOpen) {
            resetForm();
        }
    }, [isOpen, resetForm]);

    if (!isOpen || !user) {
        return null;
    }

    const handleClose = () => {
        resetForm();
        onClose();
    };

    const handleSuccessClose = () => {
        handleClose();
    };

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const trimmedTopic = trimInput(topic);
        const trimmedMessage = trimInput(message);

        if (!trimmedTopic) {
            setError(dictionary.profile.report_bug.errors.topic_required);
            return;
        }

        if (!trimmedMessage) {
            setError(dictionary.profile.report_bug.errors.message_required);
            return;
        }

        if (getTotalAttachmentSize(attachments) > CONTACT_EMAIL_TOTAL_PAYLOAD_MAX_BYTES) {
            setError(dictionary.profile.report_bug.errors.payload_too_large);
            return;
        }

        setError(null);
        setLoading(true);

        try {
            const formData = new FormData();
            formData.append(CONTACT_FORM_TOPIC_FIELD, trimmedTopic);
            formData.append(CONTACT_FORM_MESSAGE_FIELD, trimmedMessage);
            formData.append(CONTACT_FORM_LANGUAGE_FIELD, language || lang);

            attachments.forEach((attachment) => {
                formData.append(CONTACT_FORM_ATTACHMENTS_FIELD, attachment.file, attachment.file.name);
            });

            const response = await authFetch("/api/contact-report", {
                method: "POST",
                body: formData,
            });

            if (!response.ok) {
                let errorMessage = dictionary.profile.report_bug.errors.send_failed;

                try {
                    const responseBody = await response.json() as { error?: string };
                    if (typeof responseBody.error === "string" && responseBody.error) {
                        errorMessage = responseBody.error;
                    }
                } catch {
                    // Use default translated error.
                }

                throw new Error(errorMessage);
            }

            setIsSuccessOpen(true);
        } catch (submitError) {
            console.error("Failed to send contact report:", submitError);
            const nextError = submitError instanceof Error
                ? submitError.message
                : dictionary.profile.report_bug.errors.send_failed;
            setError(nextError);
            showNotification(nextError, "error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <Modal isOpen={isOpen} onClose={handleClose} size={CONTACT_MODAL_SIZE}>
                <div className="space-y-6">
                    <div className="space-y-2">
                        <h2 className="text-center text-2xl font-bold text-zinc-900 dark:text-white">
                            {dictionary.profile.report_bug.title}
                        </h2>
                        <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">
                            {dictionary.profile.report_bug.description}
                        </p>
                    </div>

                    {error ? (
                        <div className="rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
                            {error}
                        </div>
                    ) : null}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div>
                            <Text variant="label" as="label" className="mb-1.5 block">
                                {dictionary.profile.report_bug.topic}
                            </Text>
                            <input
                                type="text"
                                value={topic}
                                onChange={(event) => setTopic(event.target.value)}
                                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                                placeholder={dictionary.profile.report_bug.topic_placeholder}
                                disabled={loading}
                            />
                        </div>

                        <div>
                            <Text variant="label" as="label" className="mb-1.5 block">
                                {dictionary.profile.report_bug.message}
                            </Text>
                            <textarea
                                value={message}
                                onChange={(event) => setMessage(event.target.value)}
                                className="min-h-40 w-full resize-none rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                                placeholder={dictionary.profile.report_bug.message_placeholder}
                                disabled={loading}
                            />
                        </div>

                        <MultiImageUpload
                            attachments={attachments}
                            onChange={setAttachments}
                            disabled={loading}
                        />

                        <div className="rounded-md border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                            <span className="font-medium text-zinc-700 dark:text-zinc-300">{dictionary.profile.report_bug.reporter}</span>{" "}
                            {username || user.uid}
                        </div>

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={handleClose}
                                className="flex-1 rounded-md border border-zinc-300 py-2 font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                disabled={loading}
                            >
                                {dictionary.profile.cancel}
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="flex-1 rounded-md bg-zinc-900 py-2 font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                            >
                                {loading ? dictionary.profile.report_bug.submitting : dictionary.profile.report_bug.submit}
                            </button>
                        </div>
                    </form>
                </div>
            </Modal>

            <Modal isOpen={isSuccessOpen} onClose={handleSuccessClose}>
                <div className="space-y-5 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-white">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20 6 9 17l-5-5"></path>
                        </svg>
                    </div>
                    <p className="text-base font-medium text-zinc-900 dark:text-white">
                        {dictionary.profile.report_bug.success}
                    </p>
                    <button
                        type="button"
                        onClick={handleSuccessClose}
                        className="w-full rounded-md bg-zinc-900 py-2 font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                    >
                        {dictionary.editor.confirm}
                    </button>
                </div>
            </Modal>
        </>
    );
}
