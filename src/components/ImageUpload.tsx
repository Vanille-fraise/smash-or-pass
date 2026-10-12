"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import styles from "./ImageUpload.module.css";
import RepositionButton from "./RepositionButton";
import RemoveCrossButton from "./RemoveCrossButton";
import ImageRepositionEditor from "./ImageRepositionEditor";
import { useLanguage } from "../context/LanguageContext";
import { fileFromImageUrl, type ImageVariant } from "../lib/imageProcessing";
import { processAndUploadImage } from "../lib/imageUpload";
import type { Area } from "react-easy-crop";

export type ImageUploadProps = {
  value?: string;
  onChange: (dataUrl: string | undefined, filename?: string) => void;
  onPasteClick?: () => void;
  hideLabel?: boolean;
  variant?: ImageVariant;
  filename?: string;
  disabled?: boolean;
};

export default function ImageUpload({ value, onChange, onPasteClick, hideLabel, variant = 'default', filename, disabled }: ImageUploadProps) {
  const { dictionary } = useLanguage();
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // Reposition-editor source: the FULL uncropped image introduced this session.
  // Null for DB-loaded images (no uncropped original left) so the pen is hidden.
  const [fullSource, setFullSource] = useState<string | null>(null);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [editing, setEditing] = useState(false);
  const [lastRect, setLastRect] = useState<Area | null>(null);

  const isDisabled = disabled || isUploading;

  const handleUploadFile = useCallback(
    async (file: File) => {
      // Basic client-side check, robust check is in the utility
      if (!file.type.startsWith("image/")) return;

      setOriginalFile(file);
      setFullSource(URL.createObjectURL(file));
      setLastRect(null);
      setEditing(false);
      setIsUploading(true);
      setProcessingStatus("Optimizing image...");
      try {
        const { url, filename: finalName } = await processAndUploadImage(file, {
          variant,
          filename,
          onProgress: setProcessingStatus
        });

        onChange(url, finalName);
      } catch (error) {
        console.error("Upload failed:", error);
        alert("Failed to upload image.");
      } finally {
        setIsUploading(false);
        setProcessingStatus(null);
      }
    },
    [onChange, variant, filename]
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!isDisabled) setIsDragging(true);
  }, [isDisabled]);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (isDisabled) return;
      const file = e.dataTransfer.files?.[0];
      if (file) handleUploadFile(file);
    },
    [handleUploadFile, isDisabled]
  );

  const onFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleUploadFile(file);
    },
    [handleUploadFile]
  );

  // A pasted image arrives as a data URL set directly on `value` by the parent
  // (onPasteClick); treat any fresh data URL as the full uncropped source.
  useEffect(() => {
    if (value && value.startsWith("data:") && !fullSource) {
      setOriginalFile(null);
      setFullSource(value);
      setLastRect(null);
      setEditing(false);
    }
  }, [value, fullSource]);

  const canEdit = Boolean(value && fullSource && variant !== "default");
  const editorAspect = variant === "portrait" ? 3 / 4 : 1;

  const handleConfirm = useCallback(async () => {
    if (!fullSource) return;
    setEditing(false);
    setIsUploading(true);
    setProcessingStatus("Optimizing image...");
    try {
      const file = originalFile ?? (await fileFromImageUrl(fullSource));
      const { url, filename: finalName } = await processAndUploadImage(file, {
        variant,
        filename,
        cropRect: lastRect ?? undefined,
        onProgress: setProcessingStatus,
      });
      onChange(url, finalName);
    } catch (error) {
      console.error("Reposition upload failed:", error);
      alert("Failed to update image.");
    } finally {
      setIsUploading(false);
      setProcessingStatus(null);
    }
  }, [fullSource, originalFile, lastRect, variant, filename, onChange]);

  // Enter validates / Escape cancels from anywhere while the modal editor is
  // open (focus may sit on the cropper, the zoom slider or the body).
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleConfirm();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setEditing(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [editing, handleConfirm]);

  return (
    <div className={`${styles.container} ${isDisabled ? 'opacity-50 pointer-events-none' : ''}`}>
      {!hideLabel && <label className={styles.label}>Image</label>}
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`${styles.dropZone} ${isDragging ? styles.dropZoneDragging : styles.dropZoneDefault}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={onFileChange}
          className={styles.fileInput}
          disabled={isDisabled}
        />
        {isUploading ? (
          <div className="flex flex-col items-center justify-center p-4">
            <svg className="animate-spin h-8 w-8 text-zinc-500 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span className="text-sm text-zinc-500">{processingStatus || "Uploading..."}</span>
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
              Large images will be automatically optimized
            </div>
          </>
        )}
      </div>
      {onPasteClick ? (
        <button
          type="button"
          onClick={onPasteClick}
          className={styles.pasteButton}
          disabled={isDisabled}
        >
          {dictionary.editor.paste_clipboard}
        </button>
      ) : null}
      {value ? (
        <div className={styles.previewContainer}>
          <div className="group relative inline-block">
            <Image src={value} alt="Preview" className={styles.previewImage} width={128} height={128} />
            {canEdit && !editing && (
              <RepositionButton
                editing={false}
                title={dictionary.editor.reposition_image}
                onClick={() => setEditing(true)}
                disabled={isDisabled}
                positionClass="right-2 top-2"
              />
            )}
          </div>
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className={styles.removeButton}
            disabled={isDisabled}
          >
            {dictionary.editor.remove_image}
          </button>
        </div>
      ) : null}
      {editing && canEdit && fullSource ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-zinc-950/80 p-4"
        >
          <div className="relative aspect-square w-[min(80vw,420px)] overflow-hidden rounded-xl bg-zinc-900">
            <ImageRepositionEditor
              src={fullSource}
              aspect={editorAspect}
              initialRect={lastRect}
              onRectChange={setLastRect}
            />
            <RepositionButton
              editing
              title={dictionary.editor.confirm}
              onClick={handleConfirm}
              disabled={isUploading}
            />
            <RemoveCrossButton
              title={dictionary.editor.cancel}
              onClick={() => setEditing(false)}
              alwaysVisible
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
