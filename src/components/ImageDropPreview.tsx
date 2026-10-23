"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import RemoveCrossButton from "./RemoveCrossButton";
import RepositionButton from "./RepositionButton";
import Text from "./Text";
import ImageRepositionOverlay from "./ImageRepositionOverlay";
import { PHONE_REVEAL_CLASS_NAME } from "./hoverRevealClasses";
import { useClipboardImage } from "../hooks/useClipboardImage";
import { useReframeSession } from "../hooks/useReframeSession";
import { useCorsRetryImage } from "../hooks/useCorsRetryImage";
import { useLanguage } from "../context/LanguageContext";
import { processAndUploadImage } from "../lib/imageUpload";
import { fileFromImageUrl, normalizedImageFile, type CropRect, type ImageVariant } from "../lib/imageProcessing";

type ImageDropPreviewProps = {
  value?: string;
  onChange: (value: string | undefined) => void;
  // Portrait renders a 3:4 frame (the card visual); square renders a 1:1 frame
  // (the list thumbnail); circle renders a 1:1 round frame (the profile avatar).
  // The variant also drives the upload crop.
  variant?: "portrait" | "square" | "circle";
  disabled?: boolean;
  // Opt-in multi-image picking (the card creation panel only). With it on, the
  // input accepts several files and a selection of two or more is handed to the
  // caller as raw files so it can create one card per image. A single file
  // always keeps the usual preview-and-upload path.
  multiple?: boolean;
  onFiles?: (files: File[]) => void;
  // Optional filename base forwarded to processAndUploadImage for pick/drop.
  uploadFilename?: string;
  // Filled-state render. Defaults to a plain cover-fit image; the card panel
  // passes the live SwipeCard preview instead.
  renderPreview?: (value: string) => React.ReactNode;
  className?: string;
  // Caption rendered under the frame in the app's standard field-label style.
  label?: string;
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
  multiple = false,
  onFiles,
  uploadFilename,
  renderPreview,
  className = "",
  label,
}: ImageDropPreviewProps) {
  const { dictionary } = useLanguage();
  const { retry: valueRetry, onError: onValueError } = useCorsRetryImage(value);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [editing, setEditing] = useState(false);
  const [frameRect, setFrameRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  // The uncropped source behind `value`, which the reframe editor re-crops. Null
  // for images loaded from the DB (no uncropped original left client-side) and for
  // any value this component did not produce, which is what hides the pen once a
  // card is saved or a different one is opened.
  const { session, beginSession, bindSession } = useReframeSession(value);

  const isDisabled = disabled || isUploading;
  const isCircle = variant === "circle";
  const uploadVariant: ImageVariant = variant === "portrait" ? "portrait" : "square";
  const aspectClass = variant === "portrait" ? "aspect-[3/4]" : "aspect-square";
  const roundedClass = isCircle ? "rounded-full" : "rounded-xl";

  const { handlePaste } = useClipboardImage((dataUrl) => {
    beginSession(dataUrl, null, dataUrl);
    setEditing(false);
    onChange(dataUrl);
  });

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) return;
      setEditing(false);
      setIsUploading(true);
      try {
        // A vector is stamped with an explicit pixel size first, so the reframe
        // editor measures the same source the upload pipeline goes on to rasterize.
        const source = await normalizedImageFile(file);
        beginSession(URL.createObjectURL(source), source);
        const { url } = await processAndUploadImage(source, {
          variant: uploadVariant,
          filename: uploadFilename,
        });
        onChange(url);
        bindSession(url);
      } catch (error) {
        console.error("Preview upload failed:", error);
        alert("Failed to upload image.");
      } finally {
        setIsUploading(false);
      }
    },
    [uploadVariant, uploadFilename, onChange, beginSession, bindSession]
  );

  // Both entry points funnel through here. Two or more files go to the caller's
  // batch path; anything else keeps the single preview-and-upload flow, so a lone
  // pick still lands in the editable form instead of becoming an instant card.
  const handleFiles = useCallback(
    (files: File[]) => {
      if (multiple && onFiles && files.length > 1) {
        void onFiles(files);
        return;
      }
      const file = files[0];
      if (file) handleFile(file);
    },
    [multiple, onFiles, handleFile]
  );

  const handlePick = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      // FileList is live: snapshot it before the reset below empties it.
      const files = Array.from(e.target.files ?? []);
      handleFiles(files);
      e.target.value = "";
    },
    [handleFiles]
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
      handleFiles(Array.from(e.dataTransfer.files ?? []));
    },
    [handleFiles, isDisabled]
  );

  const canEdit = Boolean(session);
  const shape: "circle" | "rounded" = variant === "circle" ? "circle" : "rounded";

  // While editing, keep the overlay's crop hole glued to the frame's on-screen
  // rect (re-measured on resize / scroll).
  useEffect(() => {
    if (!editing) return;
    const measure = () => {
      const el = frameRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setFrameRect({ left: r.left, top: r.top, width: r.width, height: r.height });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [editing]);

  // Validate the repositioned crop: re-process the FULL original with the chosen
  // window and re-save. Falls back to fetching the paste data URL when there is
  // no File (clipboard source).
  const handleConfirm = useCallback(
    async (rect: CropRect | null) => {
      if (!session) return;
      setEditing(false);
      setIsUploading(true);
      try {
        const file = session.file ?? (await fileFromImageUrl(session.source));
        const { url } = await processAndUploadImage(file, {
          variant: uploadVariant,
          filename: uploadFilename,
          cropRect: rect ?? undefined,
        });
        onChange(url);
        bindSession(url, rect);
      } catch (error) {
        console.error("Reposition upload failed:", error);
        alert("Failed to update image.");
      } finally {
        setIsUploading(false);
      }
    },
    [session, uploadVariant, uploadFilename, onChange, bindSession]
  );

  const spinner = (
    <svg className="animate-spin h-8 w-8 text-zinc-300" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
  );

  return (
    <>
      <div
        ref={frameRef}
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
              // crossOrigin is load-bearing, not cosmetic: this frame renders the
              // list thumbnail, which for most lists is the first card's own
              // image_url. Fetched no-cors it poisons that URL for every later
              // CORS reader, the deck's WebGL upload included (see lib/imageCors).
              // eslint-disable-next-line @next/next/no-img-element
              <img src={valueRetry ?? value} alt="" className={`absolute inset-0 h-full w-full ${roundedClass} object-cover`} crossOrigin="anonymous" onError={onValueError} />
            )}
            {editing && session && frameRect ? (
              <ImageRepositionOverlay
                src={session.source}
                frameRect={frameRect}
                shape={shape}
                initialRect={session.rect}
                onConfirm={handleConfirm}
                onCancel={() => setEditing(false)}
                confirmTitle={dictionary.editor.confirm}
                cancelTitle={dictionary.editor.cancel}
                busy={isUploading}
              />
            ) : (
              <>
                {canEdit && (
                  <RepositionButton
                    editing={false}
                    title={dictionary.editor.reposition_image}
                    onClick={() => setEditing(true)}
                    disabled={isDisabled}
                    className={PHONE_REVEAL_CLASS_NAME}
                  />
                )}
                <RemoveCrossButton
                  title={dictionary.editor.remove_image}
                  onClick={() => onChange(undefined)}
                  className={PHONE_REVEAL_CLASS_NAME}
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
                <div className={`${isCircle ? "text-xs" : "text-sm"} text-zinc-400`}>
                  <span className="font-medium text-blue-400">{dictionary.editor.click_upload}</span>
                  {/* Drag-and-drop is pointer-only: it does not fit the small
                      circle frame and does not exist on touch screens. */}
                  {!isCircle && (
                    <span className="hidden md:inline">{` ${dictionary.editor.drag_drop}`}</span>
                  )}
                </div>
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
                  {/* Single word on phones: the full label wraps the button onto
                      two lines in the narrow editor column. */}
                  {!isCircle && (
                    <>
                      <span className="md:hidden">{dictionary.editor.paste}</span>
                      <span className="hidden md:inline">{dictionary.editor.paste_clipboard}</span>
                    </>
                  )}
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
          multiple={multiple}
          onChange={handlePick}
          className="hidden"
          disabled={isDisabled}
        />
      </div>
      {label && (
        <Text variant="label" as="label" className="mt-1.5 block text-center">{label}</Text>
      )}
    </>
  );
}
