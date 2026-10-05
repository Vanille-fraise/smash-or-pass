"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Modal from "./Modal";
import { type Dictionary } from "../get-dictionary";
import { optionalAuthFetch } from "../lib/authFetch";
import { useGlobalNotification } from "../context/NotificationContext";
import {
  RECAP_BUTTON_BASE_CLASS,
  RECAP_BUTTON_INACTIVE_CLASS,
} from "./recapButtonClasses";

// Floating "Share your opinion" export button + modal, shown only for reviews
// whose recap has at least one verified card (probed from
// /api/reviews/{id}). Clicking the button swaps its icon for the home-screen
// ring spinner while the review renders as the design-7 recap PNG through
// /api/reviews/{id}/recap; the modal opens only once the image is ready, and
// offers a clipboard copy (PNG only), a copy playing link action (the list's
// /[lang]/smash-list/{listId} playing page) and an underlined download link.
// Generation failures surface as a toast.

type ExportedRecap = {
  blob: Blob;
  fileName: string;
  objectUrl: string;
};

const ICON_SIZE = 16;
const COPIED_RESET_MS = 1500;
const FALLBACK_FILENAME = "smashmaker-recap.png";
// Shared look of the two text links flanking the action row; each picks its
// own side. The underline is a bottom border so it spans icon and label alike
// (text-decoration would stop at the svg), and it only shows on hover.
const ACTION_LINK_CLASS_NAME =
  "absolute top-1/2 -translate-y-1/2 cursor-pointer text-sm font-semibold text-zinc-200 hover:text-white border-b border-transparent hover:border-current";
const PILL_BUTTON_CLASS_NAME = `${RECAP_BUTTON_BASE_CLASS} rounded-full gap-2 px-6 ${RECAP_BUTTON_INACTIVE_CLASS}`;
// White-glass variant of the burger menu panel recipe (TopNav.module.css
// `.panel`): semi-transparent white fill, blurred backdrop, faint white
// border. p-8 matches the Modal default padding the export column's 85vh cap
// is computed against.
const GLASS_PANEL_CLASS_NAME =
  "rounded-2xl border border-white/10 bg-white/30 backdrop-blur-xl p-8 shadow-2xl";
// The burger menu overlay recipe (`.overlay`): a light dim, so the page stays
// visible through the panel blur — a heavier backdrop would hide the glass.
const GLASS_BACKDROP_CLASS_NAME = "bg-black/30 backdrop-blur-sm";

function ShareIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={ICON_SIZE}
      height={ICON_SIZE}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={ICON_SIZE}
      height={ICON_SIZE}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={ICON_SIZE}
      height={ICON_SIZE}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

// Vector path of public/cards-ico.svg; currentColor keeps the glyph in step
// with the action link text it sits in.
function CardsIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={ICON_SIZE}
      height={ICON_SIZE}
      viewBox="-5 -10 110 135"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="m20.844 94.184h37.082c4.6016 0 8.6016-2.6016 10.602-6.4258 1.3672-0.070312 6.5469 1.8945 11.699-2.1641 2.5078-1.9727 4.0977-4.8203 4.4648-8l6.3711-54.07c0.76172-6.5273-3.8789-12.5-10.508-13.301l-36.82-4.3281c-6.5703-0.76562-12.203 3.8398-13.219 9.8906h-9.6719c-6.6016 0-11.984 5.3711-11.984 11.973v54.453c-0.003906 6.6055 5.3789 11.973 11.984 11.973zm-9.2461-66.422c0-5.0977 4.1523-9.2344 9.2461-9.2344h37.082c5.0977 0 9.2344 4.1367 9.2344 9.2344v54.453c0 5.0312-4.0938 9.2344-9.2344 9.2344l-37.082-0.003907c-5.0977 0-9.2461-4.1367-9.2461-9.2344z" />
    </svg>
  );
}

// Classic download glyph (arrow into a tray), same stroke idiom as the other
// action icons.
function DownloadIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={ICON_SIZE}
      height={ICON_SIZE}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

// The ring spinner the home screen uses for list loading, sized to the
// button's icon slot (same in-button treatment as DeckRecap's computing state).
function SpinnerRing() {
  return (
    <div
      aria-hidden="true"
      className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}

// filename="..." from Content-Disposition, when the route supplied one.
function parseFilename(disposition: string | null): string {
  const match = /filename="?([^";]+)"?/i.exec(disposition ?? "");
  return match?.[1] || FALLBACK_FILENAME;
}

// The Modal box caps at 85vh with p-8 padding; the image square plus the
// action row (h-10) and its mt-6 gap must fit inside it without scrolling, so
// the column width is capped at 85vh minus those 8rem.
const EXPORT_COLUMN_CLASS_NAME =
  "mx-auto w-full max-w-[max(16rem,calc(85vh-8rem))]";

function RecapShareModal({
  listId,
  lang,
  dictionary,
  blob,
  fileName,
  objectUrl,
  onClose,
}: {
  listId: string;
  lang: string;
  dictionary: Dictionary;
  blob: Blob;
  fileName: string;
  objectUrl: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState<null | "image" | "link">(null);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    },
    [],
  );

  const triggerDownload = useCallback(() => {
    downloadRef.current?.click();
  }, []);

  const markCopied = useCallback((target: "image" | "link") => {
    setCopied(target);
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = setTimeout(() => setCopied(null), COPIED_RESET_MS);
  }, []);

  const handleCopy = useCallback(async () => {
    try {
      // Image-only clipboard write: the paste target receives just the PNG.
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
      markCopied("image");
    } catch {
      // No image clipboard support: fall back to saving the file.
      triggerDownload();
    }
  }, [blob, markCopied, triggerDownload]);

  const handleCopyLink = useCallback(async () => {
    const link = `${window.location.origin}/${lang}/smash-list/${listId}`;
    try {
      await navigator.clipboard.writeText(link);
      markCopied("link");
    } catch (error) {
      console.error(error);
    }
  }, [lang, listId, markCopied]);

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="wide"
      panelClassName={GLASS_PANEL_CLASS_NAME}
      backdropClassName={GLASS_BACKDROP_CLASS_NAME}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={dictionary.deck.share_opinion}
      >
        <div className={EXPORT_COLUMN_CLASS_NAME}>
          <div className="relative aspect-square w-full">
            {/* The modal only opens once the PNG is ready, so the image is
                always present here. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={objectUrl}
              alt={dictionary.deck.share_opinion}
              width={1080}
              height={1080}
              className="absolute inset-0 h-full w-full rounded-lg object-contain"
            />
          </div>

          <div className="relative mt-6 flex h-10 items-center justify-center">
            <button
              type="button"
              onClick={handleCopyLink}
              className={`${ACTION_LINK_CLASS_NAME} left-0 flex items-center gap-1.5`}
            >
              {copied === "link" ? <CheckIcon /> : <CardsIcon />}
              {copied === "link"
                ? dictionary.deck.copied
                : dictionary.deck.copy_playing_link}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className={PILL_BUTTON_CLASS_NAME}
            >
              {copied === "image" ? <CheckIcon /> : <CopyIcon />}
              {copied === "image"
                ? dictionary.deck.copied
                : dictionary.deck.copy_image}
            </button>
            <a
              ref={downloadRef}
              href={objectUrl}
              download={fileName}
              className={`${ACTION_LINK_CLASS_NAME} right-0 flex items-center gap-1.5`}
            >
              <DownloadIcon />
              {dictionary.deck.download_image}
            </a>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default function RecapShareButton({
  reviewId,
  lang,
  dictionary,
  centerInParent = false,
}: {
  reviewId: string;
  lang: string;
  dictionary: Dictionary;
  // When true the button anchors to its nearest positioned ancestor (e.g. the
  // dashboard content column) instead of the viewport, so it centers over that
  // area rather than the whole screen.
  centerInParent?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [exported, setExported] = useState<ExportedRecap | null>(null);
  // listId doubles as the verified-card gate: it stays null until the review
  // probe reports hasVerifiedCards, so the button renders nothing before then.
  const [listId, setListId] = useState<string | null>(null);
  const exportedRef = useRef<ExportedRecap | null>(null);
  const cancelledRef = useRef(false);
  const { showNotification } = useGlobalNotification();

  // The object URL lives as long as the button so reopening the modal reuses
  // the cached PNG instead of regenerating it. The cancelled flag is reset on
  // setup: StrictMode remounts run cleanup once before the real mount.
  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
      if (exportedRef.current)
        URL.revokeObjectURL(exportedRef.current.objectUrl);
    };
  }, []);

  // Probe the review for its list: the button only exists when the recap has
  // at least one verified card, and the listId feeds the modal's copy playing
  // link action.
  useEffect(() => {
    const load = async () => {
      try {
        const res = await optionalAuthFetch(`/api/reviews/${reviewId}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelledRef.current && data.hasVerifiedCards && data.listId)
          setListId(data.listId);
      } catch (error) {
        console.error(error);
      }
    };
    load();
  }, [reviewId]);

  const handleClick = useCallback(() => {
    if (exportedRef.current) {
      setOpen(true);
      return;
    }
    if (generating) return;
    setGenerating(true);
    const load = async () => {
      try {
        const res = await optionalAuthFetch(`/api/reviews/${reviewId}/recap`);
        if (!res.ok) throw new Error(`Recap export failed: ${res.status}`);
        const [image, name] = [
          await res.blob(),
          parseFilename(res.headers.get("Content-Disposition")),
        ];
        if (cancelledRef.current) return;
        const next = {
          blob: image,
          fileName: name,
          objectUrl: URL.createObjectURL(image),
        };
        exportedRef.current = next;
        setExported(next);
        setOpen(true);
      } catch (error) {
        console.error(error);
        // The modal never opens on failure: the toast carries the message.
        if (!cancelledRef.current)
          showNotification(dictionary.deck.recap_load_failed, "error");
      } finally {
        if (!cancelledRef.current) setGenerating(false);
      }
    };
    load();
  }, [generating, reviewId, showNotification, dictionary]);

  if (!listId) return null;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={generating}
        className={`${centerInParent ? "absolute" : "fixed"} bottom-6 left-1/2 z-40 -translate-x-1/2 ${PILL_BUTTON_CLASS_NAME}`}
      >
        {generating ? <SpinnerRing /> : <ShareIcon />}
        {dictionary.deck.share_opinion}
      </button>
      {open && exported && (
        <RecapShareModal
          listId={listId}
          lang={lang}
          dictionary={dictionary}
          blob={exported.blob}
          fileName={exported.fileName}
          objectUrl={exported.objectUrl}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
