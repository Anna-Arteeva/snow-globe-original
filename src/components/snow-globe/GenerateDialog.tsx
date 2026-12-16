"use client";

import { useEffect, useRef, useState } from "react";
import type { Generation } from "@/lib/generations";

const MAX_PHOTO_SIDE = 1536;

/**
 * Redraws a photo as a smaller JPEG, so that any format the browser can open is
 * small enough to send. This also drops the photo's location and camera details.
 */
async function shrinkPhoto(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // Transparent areas would otherwise turn black.
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Empty photo"))),
      "image/jpeg",
      0.9,
    ),
  );
}

/** A form in a modal that asks for a new picture to stand inside the globe. */
export function GenerateDialog({
  ref,
  onImage,
  onReset,
}: {
  ref: React.RefObject<HTMLDialogElement | null>;
  onImage: (src: string, generation: Generation | null) => void;
  onReset: () => void;
}) {
  const [subject, setSubject] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestRef = useRef<AbortController | null>(null);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Frees the preview's memory when the photo changes or goes away.
  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  async function choosePhoto(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      const blob = await shrinkPhoto(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      removePhoto();
      setError("That file couldn't be opened. Try a JPEG or PNG.");
    }
  }

  function removePhoto() {
    setPhoto(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  const close = () => ref.current?.close();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.set("subject", subject);
      if (photo) body.set("photo", photo.blob, "photo.jpg");
      const response = await fetch("/api/generate", {
        method: "POST",
        body,
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      onImage(result.image, result.generation);
      close();
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError(cause instanceof Error ? cause.message : "Something went wrong.");
    }
    setBusy(false);
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="generate-title"
      onClose={() => {
        // Closing the form cancels a picture that is still on its way.
        requestRef.current?.abort();
        setBusy(false);
        setError("");
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto rounded-md border border-[#5b7d9c] bg-[#0c2038] p-5 text-foreground shadow-[0_12px_30px_#030d1c] backdrop:bg-[#030d1c]/70"
    >
      <form onSubmit={submit} className="flex flex-col gap-3">
        <h2 id="generate-title" className="globe-title text-2xl">
          New picture
        </h2>
        <label htmlFor="generate-photo" className="text-sm text-[#c0d9ea]">
          Start from a photo (optional)
        </label>
        <input
          ref={fileRef}
          id="generate-photo"
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(event) => choosePhoto(event.target.files?.[0])}
          className="text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded file:border-0 file:bg-[#1b3c5d] file:px-4 file:font-bold file:text-foreground disabled:opacity-60"
        />
        {photo && (
          <div className="flex items-end gap-3">
            {/* A local preview: next/image can't optimise a blob URL. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.url}
              alt="Your chosen photo"
              className="max-h-32 max-w-[60%] rounded border border-[#5b7d9c]"
            />
            <button
              type="button"
              disabled={busy}
              onClick={removePhoto}
              className="min-h-11 cursor-pointer text-sm underline underline-offset-4"
            >
              Remove
            </button>
          </div>
        )}
        <label htmlFor="generate-subject" className="text-sm text-[#c0d9ea]">
          {photo
            ? "Anything to add or change? (optional)"
            : "What should stand inside the globe?"}
        </label>
        <textarea
          id="generate-subject"
          rows={3}
          maxLength={300}
          value={subject}
          disabled={busy}
          onChange={(event) => setSubject(event.target.value)}
          placeholder={photo ? "Give them a woolly hat" : "A baby penguin holding a wrapped present"}
          className="resize-none rounded border border-[#5b7d9c] bg-[#07182e] p-2.5 text-base outline-none placeholder:text-[#60809a] focus-visible:ring-2 focus-visible:ring-[#ffc061] disabled:opacity-60"
        />
        <p role="status" className="min-h-5 text-sm text-[#ffc061]">
          {busy ? "Making your picture. This can take a minute…" : error}
        </p>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              onReset();
              close();
            }}
            className="mr-auto min-h-11 cursor-pointer rounded px-1 text-sm underline underline-offset-4"
          >
            Bring back the pelican
          </button>
          <button
            type="button"
            onClick={close}
            className="min-h-11 cursor-pointer rounded px-4 text-sm font-bold hover:bg-[#1b3c5d]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || (!subject.trim() && !photo)}
            className="min-h-11 cursor-pointer rounded bg-[#ffc061] px-4 text-sm font-bold text-[#07182e] hover:bg-[#ffd48f] disabled:cursor-default disabled:opacity-50"
          >
            {busy ? "Generating…" : "Generate"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
