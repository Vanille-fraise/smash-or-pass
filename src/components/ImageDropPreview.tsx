"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import RemoveCrossButton from "./RemoveCrossButton";
import RepositionButton from "./RepositionButton";
import ImageRepositionEditor from "./ImageRepositionEditor";
import { useClipboardImage } from "../hooks/useClipboardImage";
import { useLanguage } from "../context/LanguageContext";
import { processAndUploadImage } from "../lib/imageUpload";
import { fileFromImageUrl, type ImageVariant } from "../lib/imageProcessing";
import type { Area } from "react-easy-crop";

type ImageDropPreviewProps = {
  value?: string;
  onChange: (value: string | undefined) => void;
  // Portrait renders a 3:4 frame (the card visual); square renders a 1:1 frame
  // (the list thumbnail); circle renders a 1:1 round frame (the profile avatar).
  // The variant also drives the upload crop.
  variant?: "portrait" | "square" | "circle";
  disabled?: boolean;
  // Optional filename base forwarded to processAndUploadImage for pick/drop.
  uploadFilename?: string;
  // Filled-state render. Defaults to a plain cover-fit image; the card panel
  // passes the live SwipeCard preview instead.
  renderPreview?: (value: string) => React.ReactNode;
  className?: string;
};

// The shared click / drag-drop / paste image uploader used by the card creation
// panel (portrait), the list edit modal (square) and the profile modal (circle).
// Empty shows the dashed drop zone; filled shows renderPreview (or a cover image)
// plus the remove cross and an uploading overlay. Picked/dropped files upload
// immediately to a URL, while a clipboard paste stays a data URL for the caller
// to upload on save.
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
  // Reposition-editor source: the FULL uncropped image introduced this session
  // (object URL for pick/drop, data URL for paste). Null for images loaded from
  // the DB, which have no uncropped original left client-side (pen hidden).
  const [fullSource, setFullSource] = useState<string | null>(null);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [editing, setEditing] = useState(false);
  const [lastRect, setLastRect] = useState<Area | null>(null);

  const isDisabled = disabled || isUploading;
  const isCircle = variant === "circle";
  const uploadVariant: ImageVariant = variant === "portrait" ? "portrait" : "square";
  const aspectClass = variant === "portrait" ? "aspect-[3/4]" : "aspect-square";
  const roundedClass = isCircle ? "rounded-full" : "rounded-xl";

  const { handlePaste } = useClipboardImage((dataUrl) => {
    setOriginalFile(null);
    setFullSource(dataUrl);
    setLastRect(null);
    setEditing(false);
    onChange(dataUrl);
  });

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) return;
      setOriginalFile(file);
      setFullSource(URL.createObjectURL(file));
      setLastRect(null);
      setEditing(false);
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

  const canEdit = Boolean(value && fullSource);
  const editorAspect = uploadVariant === "square" ? 1 : 3 / 4;

  // Validate the repositioned crop: re-process the FULL original with the chosen
  // window and re-save. Falls back to fetching the paste data URL when there is
  // no File (clipboard source).
  const handleConfirm = useCallback(async () => {
    if (!fullSource) return;
    setEditing(false);
    setIsUploading(true);
    try {
      const file = originalFile ?? (await fileFromImageUrl(fullSource));
      const { url } = await processAndUploadImage(file, {
        variant: uploadVariant,
        filename: uploadFilename,
        cropRect: lastRect ?? undefined,
      });
      onChange(url);
    } catch (error) {
      console.error("Reposition upload failed:", error);
      alert("Failed to update image.");
    } finally {
      setIsUploading(false);
    }
  }, [fullSource, originalFile, lastRect, uploadVariant, uploadFilename, onChange]);

  // Enter validates / Escape cancels from anywhere while the editor is open
  // (focus may sit on the cropper, the zoom slider or the body).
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
            <img src={value} alt="" className={`absolute inset-0 h-full w-full ${roundedClass} object-cover`} />
          )}
          {editing && canEdit && fullSource ? (
            <div
              className={`absolute inset-0 z-30 overflow-hidden ${roundedClass} bg-zinc-950`}
            >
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
          ) : (
            <>
              {canEdit && (
                <RepositionButton
                  editing={false}
                  title={dictionary.editor.reposition_image}
                  onClick={() => setEditing(true)}
                  disabled={isDisabled}
                />
              )}
              <RemoveCrossButton
                title={dictionary.editor.remove_image}
                onClick={() => onChange(undefined)}
              />
            </>
          )}
          {isUploading && (
            <div className={`absolute inset-0 z-20 flex items-center justify-center ${roundedClass} bg-zinc-950/60`}>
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
          className={`absolute inset-0 flex cursor-pointer flex-col items-center justify-center ${isCircle ? "gap-2 p-2" : "gap-3 p-6"} ${roundedClass} border-2 border-dashed border-zinc-700 bg-zinc-900/50 text-center ${isDisabled ? "pointer-events-none opacity-50" : "hover:border-zinc-600 hover:bg-zinc-800/50"}`}
        >
          {isUploading ? (
            <>
              {spinner}
              <span className="text-sm text-zinc-500">Uploading...</span>
            </>
          ) : (
            <>
              <svg className={`${isCircle ? "h-6 w-6" : "h-8 w-8"} text-zinc-600`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              {!isCircle && (
                <div className="text-sm text-zinc-400">
                  <span className="font-medium text-blue-400">{dictionary.editor.click_upload}</span> {dictionary.editor.drag_drop}
                </div>
              )}
              <button
                type="button"
                title={dictionary.editor.paste_clipboard}
                onClick={(e) => { e.stopPropagation(); handlePaste(); }}
                disabled={isDisabled}
                className={`inline-flex items-center gap-2 rounded-md border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 ${isCircle ? "p-1.5" : "px-3 py-2 text-sm"}`}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                {!isCircle && dictionary.editor.paste_clipboard}
              </button>
            </>
          )}
        </div>
      )}
      {isDragOver && (
        <div className={`pointer-events-none absolute inset-0 z-20 ${roundedClass} border-2 border-blue-500 bg-blue-950/40`} />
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
