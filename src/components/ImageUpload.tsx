"use client";

import React, { useCallback, useRef, useState } from "react";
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = () => {
        onChange(reader.result as string, file.name);
      };
      reader.readAsDataURL(file);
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
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const onFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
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
        />
        <svg className={styles.icon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <div className={styles.text}>
          <span className={styles.highlight}>{dictionary.editor.click_upload}</span> {dictionary.editor.drag_drop}
        </div>
        <div className={styles.subtext}>{dictionary.editor.image_requirements}</div>
      </div>
      {onPasteClick ? (
        <button
          type="button"
          onClick={onPasteClick}
          className={styles.pasteButton}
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
          >
            {dictionary.editor.remove_image}
          </button>
        </div>
      ) : null}
    </div>
  );
}


