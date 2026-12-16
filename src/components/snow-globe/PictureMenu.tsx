"use client";

import { useEffect, useRef, useState } from "react";

/** One saved picture, as the list route returns it. */
type Saved = {
  id: string;
  description: string;
  imageUrl: string;
  createdAt: string;
};

/**
 * A toolbar button that opens a list of every picture made so far. Picking
 * one stands it in the globe; the first entry puts the original cabin back.
 */
export function PictureMenu({
  originalSrc,
  onPick,
}: {
  originalSrc: string;
  onPick: (src: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pictures, setPictures] = useState<Saved[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wrapper = useRef<HTMLDivElement>(null);

  // Load the list each time the menu opens, so new pictures appear.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/objects")
      .then(async (response) => {
        const body = (await response.json()) as { objects: Saved[]; error?: string };
        if (!response.ok) throw new Error(body.error ?? "Your pictures could not be loaded.");
        if (!cancelled) setPictures(body.objects);
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setError(reason instanceof Error ? reason.message : "Your pictures could not be loaded.");
        setPictures([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Close when clicking elsewhere or pressing Escape.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(src: string) {
    onPick(src);
    setOpen(false);
  }

  return (
    <div ref={wrapper} className="relative flex shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setPictures(null);
          setError(null);
          setOpen((value) => !value);
        }}
        className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded px-2.5 text-sm font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#ffc061] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07182e] sm:gap-2.5 sm:px-4 ${
          open ? "bg-[#1b3c5d] text-[#ffc061] hover:bg-[#244a70]" : "hover:bg-[#1b3c5d]"
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="h-[18px] w-[18px] fill-none stroke-current"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3.5" y="4.5" width="7" height="7" rx="1" />
          <rect x="13.5" y="4.5" width="7" height="7" rx="1" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1" />
        </svg>
        My pictures
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={`h-3.5 w-3.5 fill-none stroke-current transition-transform ${open ? "rotate-180" : ""}`}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="My pictures"
          className="absolute bottom-full right-0 mb-3 flex max-h-[60vh] w-72 max-w-[calc(100vw-1.5rem)] flex-col overflow-y-auto rounded-md border border-[#5b7d9c] bg-[#0c2038] p-1.5 shadow-[0_3px_0_#050f1e,0_12px_30px_#030d1c]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => pick(originalSrc)}
            className="flex items-center gap-3 rounded p-2 text-left text-sm font-bold text-[#f4f8fb] hover:bg-[#1b3c5d] focus-visible:ring-2 focus-visible:ring-[#ffc061] outline-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a small thumbnail of a bundled file */}
            <img
              src={originalSrc}
              alt=""
              className="h-10 w-10 shrink-0 rounded object-contain"
            />
            The original cabin
          </button>

          {pictures === null && (
            <p className="p-2 text-xs text-[#c0d9ea]">Loading your pictures…</p>
          )}
          {error && <p className="p-2 text-xs text-[#ffb4a8]">{error}</p>}
          {pictures?.length === 0 && !error && (
            <p className="p-2 text-xs text-[#c0d9ea]">No pictures yet. Make one with “Make your own”.</p>
          )}
          {pictures?.map((picture) => (
            <button
              key={picture.id}
              type="button"
              role="menuitem"
              onClick={() => pick(picture.imageUrl)}
              className="flex items-center gap-3 rounded p-2 text-left text-sm text-[#f4f8fb] hover:bg-[#1b3c5d] focus-visible:ring-2 focus-visible:ring-[#ffc061] outline-none"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a remote picture thumbnail */}
              <img
                src={picture.imageUrl}
                alt=""
                className="h-10 w-10 shrink-0 rounded bg-[#07182e] object-contain"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{picture.description}</span>
                <span className="block text-xs text-[#9fbcd3]">
                  {new Date(picture.createdAt).toLocaleString()}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
