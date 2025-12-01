"use client";

import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";

export default function TopNav() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between px-4 py-3 sm:px-6">
      <div className="pointer-events-auto text-sm font-semibold text-foreground">Smash or Pass</div>
      <button
        aria-label="Open menu"
        onClick={() => setOpen((v) => !v)}
        className="pointer-events-auto relative h-10 w-10 rounded-full bg-white/30 text-foreground shadow-lg backdrop-blur-md transition hover:bg-white/40 dark:bg-black/30 dark:hover:bg-black/40"
      >
        <span className="absolute left-1/2 top-1/2 block h-0.5 w-5 -translate-x-1/2 -translate-y-2 bg-current transition" />
        <span className="absolute left-1/2 top-1/2 block h-0.5 w-5 -translate-x-1/2 -translate-y-1/2 bg-current transition" />
        <span className="absolute left-1/2 top-1/2 block h-0.5 w-5 -translate-x-1/2 translate-y-2 bg-current transition" />
      </button>

      {/* Overlay */}
      {open ? (
        <div
          className="pointer-events-auto fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />
      ) : null}

      {/* Panel */}
      <div
        ref={panelRef}
        className={`pointer-events-auto fixed right-4 top-16 z-50 w-64 overflow-hidden rounded-2xl border border-white/20 bg-white/30 p-3 text-foreground shadow-2xl backdrop-blur-xl transition-all dark:border-white/10 dark:bg-black/30 ${
          open ? "opacity-100 translate-y-0" : "pointer-events-none -translate-y-2 opacity-0"
        }`}
      >
        <div className="mb-2 px-2 text-xs uppercase tracking-wide text-foreground/70">Menu</div>
        <nav className="flex flex-col">
          <Link href="/" className="rounded-md px-2 py-2 hover:bg-white/30 dark:hover:bg-white/10" onClick={() => setOpen(false)}>
            Smash
          </Link>
          <Link href="/edit" className="rounded-md px-2 py-2 hover:bg-white/30 dark:hover:bg-white/10" onClick={() => setOpen(false)}>
            Edit Smash Lists
          </Link>
        </nav>
      </div>
    </div>
  );
}


