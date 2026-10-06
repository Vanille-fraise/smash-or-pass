"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { notFound } from "next/navigation";
import Modal from "../../../../components/Modal";
import { RECAP_DESIGNS } from "../../../../lib/recap/designs";
import { EXAMPLE_SIZES } from "../../../../lib/recap/types";

// Dev-only review gallery: renders every recap design across every example deck
// size so a winning layout can be picked before anything is wired into the live
// recap. Images are produced on demand by /api/preview/recap (server-side PNG);
// the first render of a size may take a few seconds while card art is fetched.

const CELL_PX = 220;

function imageUrl(design: number, size: number): string {
  return `/api/preview/recap?design=${design}&size=${size}`;
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`cursor-pointer rounded-full border-2 px-4 py-1.5 text-sm font-semibold transition-colors ${
        active
          ? "border-zinc-100 bg-zinc-100 text-zinc-900"
          : "border-zinc-700 bg-transparent text-zinc-300 hover:border-zinc-500"
      }`}
    >
      {children}
    </button>
  );
}

type ViewerSelection = {
  designIndex: number;
  sizeIndex: number;
};

const VIEWER_BUTTON_CLASS =
  "cursor-pointer rounded-lg border border-zinc-700 px-3 py-2 text-sm font-semibold text-zinc-200 hover:border-zinc-500 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 disabled:cursor-not-allowed disabled:opacity-40";

function ViewerImage({ src, alt }: { src: string; alt: string }) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    "loading",
  );
  const checkCachedImage = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete) {
      setStatus(image.naturalWidth > 0 ? "loaded" : "error");
    }
  }, []);

  return (
    <div className="relative min-h-0 flex-1" aria-busy={status === "loading"}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={checkCachedImage}
        src={src}
        alt={alt}
        width={1080}
        height={1080}
        decoding="async"
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
        className={`absolute inset-0 h-full w-full object-contain ${
          status === "loaded" ? "visible" : "invisible"
        }`}
      />
      {status !== "loaded" && (
        <div
          role={status === "error" ? "alert" : "status"}
          className="absolute inset-0 flex items-center justify-center overflow-auto text-center text-sm text-zinc-400"
        >
          {status === "error"
            ? "Could not load this preview. Choose another image or reopen it to retry."
            : "Loading preview…"}
        </div>
      )}
    </div>
  );
}

function RecapViewer({
  selection,
  trigger,
  onClose,
}: {
  selection: ViewerSelection;
  trigger: HTMLButtonElement;
  onClose: () => void;
}) {
  const [current, setCurrent] = useState(selection);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const design = RECAP_DESIGNS[current.designIndex];
  const size = EXAMPLE_SIZES[current.sizeIndex];
  const src = imageUrl(design.id, size);

  const navigate = useCallback((designDelta: number, sizeDelta: number) => {
    setCurrent((previous) => ({
      // Both axes cycle, so browsing never dead-ends at the first/last
      // design or size.
      designIndex:
        (previous.designIndex + designDelta + RECAP_DESIGNS.length) %
        RECAP_DESIGNS.length,
      sizeIndex:
        (previous.sizeIndex + sizeDelta + EXAMPLE_SIZES.length) %
        EXAMPLE_SIZES.length,
    }));
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      const directions: Record<string, [number, number]> = {
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
      };
      const direction = directions[event.key];
      if (direction) {
        event.preventDefault();
        navigate(...direction);
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], [tabindex="0"]',
        ) ?? [],
      );
      event.preventDefault();
      const activeIndex = focusable.indexOf(
        document.activeElement as HTMLElement,
      );
      const nextIndex = event.shiftKey
        ? activeIndex <= 0
          ? focusable.length - 1
          : activeIndex - 1
        : (activeIndex + 1) % focusable.length;
      focusable[nextIndex]?.focus({ preventScroll: true });
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [navigate, trigger]);

  return (
    <Modal isOpen onClose={onClose} size="wide">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex h-[calc(85vh-4rem)] min-h-0 min-w-0 flex-col gap-3 text-zinc-100"
      >
        <header className="flex shrink-0 items-start justify-between gap-3">
          <h2
            id={titleId}
            aria-live="polite"
            aria-atomic="true"
            className="min-w-0 text-base font-bold break-words text-white"
          >
            {design.id}. {design.label} — {size} items
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className={`${VIEWER_BUTTON_CLASS} shrink-0`}
            aria-label="Close recap viewer"
          >
            Close
          </button>
        </header>

        <ViewerImage
          key={src}
          src={src}
          alt={`${design.label} — ${size} items`}
        />

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Size navigation"
            className="flex items-center gap-2"
          >
            <button
              type="button"
              aria-label="Previous size"
              title="Previous size (Left arrow)"
              onClick={() => navigate(0, -1)}
              className={VIEWER_BUTTON_CLASS}
            >
              ←
            </button>
            <span className="text-xs text-zinc-400">Size</span>
            <button
              type="button"
              aria-label="Next size"
              title="Next size (Right arrow)"
              onClick={() => navigate(0, 1)}
              className={VIEWER_BUTTON_CLASS}
            >
              →
            </button>
          </div>
          <div
            role="group"
            aria-label="Design navigation"
            className="flex items-center gap-2"
          >
            <button
              type="button"
              aria-label="Previous design"
              title="Previous design (Up arrow)"
              onClick={() => navigate(-1, 0)}
              className={VIEWER_BUTTON_CLASS}
            >
              ↑
            </button>
            <span className="text-xs text-zinc-400">Design</span>
            <button
              type="button"
              aria-label="Next design"
              title="Next design (Down arrow)"
              onClick={() => navigate(1, 0)}
              className={VIEWER_BUTTON_CLASS}
            >
              ↓
            </button>
          </div>
          <a
            href={src}
            download={`smashmaker-recap-${design.id}-${size}.png`}
            className="cursor-pointer text-sm font-semibold text-zinc-200 underline decoration-zinc-600 hover:text-white"
          >
            Download PNG
          </a>
        </div>
      </div>
    </Modal>
  );
}

export default function RecapGalleryPage() {
  const [designFilter, setDesignFilter] = useState<number | "all">("all");
  const [sizeFilter, setSizeFilter] = useState<number | "all">("all");
  const [viewer, setViewer] = useState<{
    selection: ViewerSelection;
    trigger: HTMLButtonElement;
  } | null>(null);
  const closeViewer = useCallback(() => setViewer(null), []);

  if (process.env.NODE_ENV !== "development") notFound();

  const designs = RECAP_DESIGNS.filter(
    (d) => designFilter === "all" || d.id === designFilter,
  );
  const sizes = EXAMPLE_SIZES.filter(
    (s) => sizeFilter === "all" || s === sizeFilter,
  );

  return (
    <div className="min-h-screen w-full bg-black px-6 py-10 font-sans text-zinc-100">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Recap image — design gallery
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            Six square (1080×1080) export designs rendered across example decks
            of 3, 10, 30, 60 and 120 items — 30 examples. Pick a winner; it gets
            wired into the live recap next. Open any preview, then use
            left/right arrows for sizes and up/down arrows for designs. First
            load of each size can take a few seconds while card art is fetched
            and normalized.
          </p>
        </header>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Design
          </span>
          <FilterButton
            active={designFilter === "all"}
            onClick={() => setDesignFilter("all")}
          >
            All
          </FilterButton>
          {RECAP_DESIGNS.map((d) => (
            <FilterButton
              key={d.id}
              active={designFilter === d.id}
              onClick={() => setDesignFilter(d.id)}
            >
              {d.id}. {d.label}
            </FilterButton>
          ))}
        </div>

        <div className="mb-10 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Size
          </span>
          <FilterButton
            active={sizeFilter === "all"}
            onClick={() => setSizeFilter("all")}
          >
            All
          </FilterButton>
          {EXAMPLE_SIZES.map((s) => (
            <FilterButton
              key={s}
              active={sizeFilter === s}
              onClick={() => setSizeFilter(s)}
            >
              {s}
            </FilterButton>
          ))}
        </div>

        <div className="flex flex-col gap-12 overflow-x-auto pb-4">
          {designs.map((design) => (
            <section key={design.id}>
              <h2 className="mb-4 text-lg font-bold text-white">
                <span className="text-zinc-500">{design.id}.</span>{" "}
                {design.label}
              </h2>
              <div className="flex w-max gap-6">
                {sizes.map((size) => {
                  const src = imageUrl(design.id, size);
                  return (
                    <figure key={size} className="flex flex-col gap-2">
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        aria-label={`View ${design.label}, ${size} items at full size`}
                        className="cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100"
                        onClick={(event) =>
                          setViewer({
                            selection: {
                              designIndex: RECAP_DESIGNS.indexOf(design),
                              sizeIndex: EXAMPLE_SIZES.indexOf(size),
                            },
                            trigger: event.currentTarget,
                          })
                        }
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`${design.label} — ${size} items`}
                          loading="lazy"
                          decoding="async"
                          width={CELL_PX}
                          height={CELL_PX}
                          className="rounded-xl border border-zinc-800 bg-zinc-900 object-cover"
                          style={{ width: CELL_PX, height: CELL_PX }}
                        />
                      </button>
                      <figcaption className="flex items-center justify-between gap-3 text-xs text-zinc-400">
                        <span>{size} items</span>
                        <a
                          href={src}
                          download={`smashmaker-recap-${design.id}-${size}.png`}
                          className="cursor-pointer font-semibold text-zinc-200 underline decoration-zinc-600 hover:text-white"
                        >
                          Download
                        </a>
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
      {viewer && (
        <RecapViewer
          selection={viewer.selection}
          trigger={viewer.trigger}
          onClose={closeViewer}
        />
      )}
    </div>
  );
}
