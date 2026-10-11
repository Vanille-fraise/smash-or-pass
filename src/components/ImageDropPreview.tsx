"use client";

import React, { useCallback, useRef, useState } from "react";
import RemoveCrossButton from "./RemoveCrossButton";
import { useClipboardImage } from "../hooks/useClipboardImage";
import { useLanguage } from "../context/LanguageContext";
import { processAndUploadImage } from "../lib/imageUpload";
import { type ImageVariant } from "../lib/imageProcessing";

type ImageDropPreviewProps = {
  value?: string;
  onChange: (value: string | undefined) => void;
  // Portrait renders a 3:4 frame (the card visual); square renders a 1:1 frame
  // (the list thumbnail). The variant also drives the upload crop.
  variant?: "portrait" | "square";
  disabled?: boolean;
  // Optional filename base forwarded to processAndUploadImage for pick/drop.
  uploadFilename?: string;
  // Filled-state render. Defaults to a plain cover-fit image; the card panel
  // passes the live SwipeCard preview instead.
  renderPreview?: (value: string) => React.ReactNode;
  className?: string;
};

// The shared click / drag-drop / paste image uploader used by the card creation
// panel (portrait) and the list edit modal (square). Empty shows the dashed drop
// zone; filled shows renderPreview (or a cover image) plus the remove cross and
// an uploading overlay. Picked/dropped files upload immediately to a URL, while
// a clipboard paste stays a data URL for the caller to upload on save.
export default function ImageDropPreview({
  value,
  onChange,
  variant = "portrait",
  disabled = false,
  uploadFilename,
  renderPreview,
  className = "",
}: ImageDropPreviewProps) {
  const { dictionary } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const isDisabled = disabled || isUploading;
  const uploadVariant: ImageVariant = variant === "square" ? "square" : "portrait";
  const aspectClass = variant === "square" ? "aspect-square" : "aspect-[3/4]";

  const { handlePaste } = useClipboardImage((dataUrl) => onChange(dataUrl));

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) return;
      setIsUploading(true);
      try {
        const { url } = await processAndUploadImage(file, {
          variant: uploadVariant,
          filename: uploadFilename,
        });
        onChange(url);
      } catch (error) {
        console.error("Preview upload failed:", error);
        alert("Failed to upload image.");
      } finally {
        setIsUploading(false);
      }
    },
    [uploadVariant, uploadFilename, onChange]
  );

  const handlePick = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
      e.target.value = "";
    },
    [handleFile]
  );

  const openPicker = useCallback(() => {
    if (isDisabled) return;
    fileInputRef.current?.click();
  }, [isDisabled]);

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (isDisabled) return;
      setIsDragOver(true);
    },
    [isDisabled]
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      if (isDisabled) return;
      const file = e.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile, isDisabled]
  );

  const spinner = (
    <svg className="animate-spin h-8 w-8 text-zinc-300" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
  );

  return (
    <div
      className={`group relative w-full ${aspectClass} ${className}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {value ? (
        <>
          {renderPreview ? (
            renderPreview(value)
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="absolute inset-0 h-full w-full rounded-xl object-cover" />
          )}
          <RemoveCrossButton
            title={dictionary.editor.remove_image}
            onClick={() => onChange(undefined)}
          />
          {isUploading && (
            <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-zinc-950/60">
              {spinner}
            </div>
          )}
        </>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={openPicker}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPicker(); } }}
          className={`absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-zinc-700 bg-zinc-900/50 p-6 text-center ${isDisabled ? "pointer-events-none opacity-50" : "hover:border-zinc-600 hover:bg-zinc-800/50"}`}
        >
          {isUploading ? (
            <>
              {spinner}
              <span className="text-sm text-zinc-500">Uploading...</span>
            </>
          ) : (
            <>
              <svg className="h-8 w-8 text-zinc-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <div className="text-sm text-zinc-400">
                <span className="font-medium text-blue-400">{dictionary.editor.click_upload}</span> {dictionary.editor.drag_drop}
              </div>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); handlePaste(); }}
                disabled={isDisabled}
                className="inline-flex items-center gap-2 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                {dictionary.editor.paste_clipboard}
              </button>
            </>
          )}
        </div>
      )}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-20 rounded-xl border-2 border-blue-500 bg-blue-950/40" />
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePick}
        className="hidden"
        disabled={isDisabled}
      />
    </div>
  );
}
