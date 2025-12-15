"use client";

import React, { useCallback, useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import styles from "./ImageUpload.module.css";
import { useLanguage } from "../context/LanguageContext";

export type ImageUploadProps = {
  value?: string;
  onChange: (dataUrl: string | undefined, filename?: string) => void;
  onPasteClick?: () => void;
  hideLabel?: boolean;
};

export default function ImageUpload({ value, onChange, onPasteClick, hideLabel }: ImageUploadProps) {
  const { dictionary } = useLanguage();
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) return;

      setIsUploading(true);
      try {
        const newBlob = await upload(file.name, file, {
          access: 'public',
          handleUploadUrl: '/api/upload',
        });

        onChange(newBlob.url, file.name);
      } catch (error) {
        console.error("Upload failed:", error);
        alert("Failed to upload image.");
      } finally {
        setIsUploading(false);
      }
    },
    [onChange]
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleUploadFile(file);
    },
    [handleUploadFile]
  );

  const onFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleUploadFile(file);
    },
    [handleUploadFile]
  );

  return (
    <div className={styles.container}>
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
          disabled={isUploading}
        />
        {isUploading ? (
          <div className="flex flex-col items-center justify-center p-4">
            <svg className="animate-spin h-8 w-8 text-zinc-500 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span className="text-sm text-zinc-500">Uploading...</span>
          </div>
        ) : (
          <>
            <svg className={styles.icon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <div className={styles.text}>
              <span className={styles.highlight}>{dictionary.editor.click_upload}</span> {dictionary.editor.drag_drop}
            </div>
            <div className={styles.subtext}>{dictionary.editor.image_requirements}</div>
          </>
        )}
      </div>
      {onPasteClick ? (
        <button
          type="button"
          onClick={onPasteClick}
          className={styles.pasteButton}
          disabled={isUploading}
        >
          {dictionary.editor.paste_clipboard}
        </button>
      ) : null}
      {value ? (
        <div className={styles.previewContainer}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="Preview" className={styles.previewImage} />
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className={styles.removeButton}
            disabled={isUploading}
          >
            {dictionary.editor.remove_image}
          </button>
        </div>
      ) : null}
    </div>
  );
}



