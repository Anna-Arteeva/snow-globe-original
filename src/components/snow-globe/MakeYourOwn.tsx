"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const MAX_LENGTH = 300;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"];

type Status =
  | { kind: "idle" }
  | { kind: "working" }
  | { kind: "notice"; message: string }
  | { kind: "error"; message: string };

/**
 * The "Make your own" panel: describe something or add a photo of it, and the
 * server paints it and it stands in the globe. Your words and photo stay put
 * if painting fails.
 */
export function MakeYourOwn({
  open,
  onClose,
  onPicture,
  onFlurry,
}: {
  open: boolean;
  onClose: () => void;
  onPicture: (url: string) => void;
  onFlurry: (on: boolean) => void;
}) {
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [seconds, setSeconds] = useState(0);
  const working = status.kind === "working";
  const startedAt = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);

  // A thumbnail of the chosen photo; freed when the photo changes.
  const photoUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => {
    if (!photoUrl) return;
    return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  // Count the seconds while painting, so the wait is visibly moving.
  useEffect(() => {
    if (!working) return;
    const timer = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt.current) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [working]);

  function choosePhoto(file: File | undefined) {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      setStatus({ kind: "error", message: "Choose a PNG, JPEG or WebP photo." });
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setStatus({ kind: "error", message: "That photo is larger than 8 MB. Try a smaller one." });
      return;
    }
    setStatus({ kind: "idle" });
    setPhoto(file);
  }

  async function make() {
    const description = text.trim();
    if ((!description && !photo) || working) return;
    startedAt.current = Date.now();
    setSeconds(0);
    setStatus({ kind: "working" });
    onFlurry(true);
    try {
      const form = new FormData();
      if (description) form.append("description", description);
      if (photo) form.append("photo", photo);
      const response = await fetch("/api/object", { method: "POST", body: form });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          body?.error ?? `The picture could not be made (error ${response.status}).`,
        );
      }
      const result = (await response.json()) as { imageUrl: string; warning?: string };
      onPicture(result.imageUrl);
      setText("");
      setPhoto(null);
      setStatus(
        result.warning ? { kind: "notice", message: result.warning } : { kind: "idle" },
      );
    } catch (error) {
      const message =
        error instanceof TypeError
          ? "Could not reach the painter. Check your connection and try again."
          : error instanceof Error
            ? error.message
            : "The picture could not be made. Try again.";
      setStatus({ kind: "error", message });
    } finally {
      onFlurry(false);
    }
  }

  const canMake = (text.trim().length > 0 || photo !== null) && !working;

  const progress =
    seconds < 5
      ? "Sending your words to the painter…"
      : seconds < 60
        ? "Painting your object. This can take a minute."
        : "Still painting. Thanks for waiting.";

  return (
    <section
      aria-label="Make your own"
      className={`pointer-events-auto absolute inset-x-3 bottom-[9.5rem] mx-auto max-w-md rounded-md border border-[#5b7d9c] bg-[#0c2038] p-3 shadow-[0_3px_0_#050f1e,0_12px_30px_#030d1c] sm:bottom-[8.5rem] ${
        open ? "" : "hidden"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="make-your-own" className="text-sm font-bold text-[#c0d9ea]">
          Put something in your globe
        </label>
        <button
          type="button"
          onClick={onClose}
          className="rounded px-2 py-1 text-xs font-bold text-[#c0d9ea] hover:bg-[#1b3c5d]"
        >
          Close
        </button>
      </div>

      <textarea
        id="make-your-own"
        rows={2}
        maxLength={MAX_LENGTH}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            void make();
          }
        }}
        placeholder="My first bike, my grandmother's teapot…"
        className="mt-2 w-full resize-none rounded border border-[#5b7d9c] bg-[#07182e] p-2 text-sm text-[#f4f8fb] outline-none placeholder:text-[#7f9db6] focus-visible:ring-2 focus-visible:ring-[#ffc061]"
      />

      <div className="mt-2 flex items-center gap-2">
        <input
          ref={fileInput}
          id="make-your-own-photo"
          type="file"
          accept={PHOTO_TYPES.join(",")}
          className="sr-only"
          onChange={(event) => {
            choosePhoto(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {photo && photoUrl ? (
          <div className="flex min-w-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local blob preview */}
            <img
              src={photoUrl}
              alt="Your photo"
              className="h-10 w-10 shrink-0 rounded border border-[#5b7d9c] object-cover"
            />
            <span className="truncate text-xs text-[#c0d9ea]">{photo.name}</span>
            <button
              type="button"
              onClick={() => setPhoto(null)}
              disabled={working}
              className="shrink-0 rounded px-2 py-1 text-xs font-bold text-[#c0d9ea] hover:bg-[#1b3c5d] disabled:opacity-50"
            >
              Remove
            </button>
          </div>
        ) : (
          <label
            htmlFor="make-your-own-photo"
            className={`cursor-pointer rounded border border-dashed border-[#5b7d9c] px-3 py-1.5 text-xs font-bold text-[#c0d9ea] hover:bg-[#1b3c5d] focus-within:ring-2 focus-within:ring-[#ffc061] ${
              working ? "pointer-events-none opacity-50" : ""
            }`}
          >
            Add a photo
          </label>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <p
          role="status"
          aria-live="polite"
          className={`min-h-[2.5rem] flex-1 text-xs leading-snug ${
            status.kind === "error" ? "text-[#ffb4a8]" : "text-[#c0d9ea]"
          }`}
        >
          {status.kind === "working" && progress}
          {status.kind === "notice" && status.message}
          {status.kind === "error" &&
            `${status.message} Your words and photo are still here, so you can try again.`}
          {status.kind === "idle" && `${text.length}/${MAX_LENGTH}`}
        </p>
        <button
          type="button"
          onClick={() => void make()}
          disabled={!canMake}
          className="shrink-0 rounded bg-[#ffc061] px-4 py-2 text-sm font-bold text-[#07182e] outline-none transition-colors hover:bg-[#ffd48f] focus-visible:ring-2 focus-visible:ring-[#ffc061] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c2038] disabled:opacity-50"
        >
          {working ? "Painting…" : "Make it"}
        </button>
      </div>
    </section>
  );
}
