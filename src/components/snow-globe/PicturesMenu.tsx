"use client";

import { useRef } from "react";
import type { Generation } from "@/lib/generations";

const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** A drop-down of the pelican and every saved picture; choosing one puts it in the globe. */
export function PicturesMenu({
  generations,
  selected,
  error,
  onSelect,
}: {
  generations: Generation[];
  /** The id of the picture in the globe, or null for the pelican. */
  selected: string | null;
  error: string;
  onSelect: (id: string | null) => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  const item = (id: string | null, thumb: string, title: string, detail: string) => (
    <li key={id ?? "pelican"}>
      <button
        type="button"
        aria-current={selected === id}
        onClick={() => {
          onSelect(id);
          menuRef.current?.hidePopover();
        }}
        className="flex w-full cursor-pointer items-center gap-3 rounded p-1.5 text-left hover:bg-[#1b3c5d] aria-[current=true]:bg-[#1b3c5d] aria-[current=true]:text-[#ffc061]"
      >
        {/* Already sized by the server, so next/image has nothing to add. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumb} alt="" loading="lazy" className="h-12 w-12 shrink-0 object-contain" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold">{title}</span>
          <span className="block text-xs text-[#c0d9ea]">{detail}</span>
        </span>
      </button>
    </li>
  );

  return (
    <>
      <button
        type="button"
        popoverTarget="pictures-menu"
        className="absolute left-4 top-4 flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-[#5b7d9c] bg-[#0c2038] px-3 text-sm font-bold hover:bg-[#1b3c5d] sm:left-6 sm:top-6"
      >
        <span className="max-[36rem]:sr-only">Pictures</span>
        <span aria-hidden="true">▾</span>
      </button>
      <div
        ref={menuRef}
        id="pictures-menu"
        popover="auto"
        className="fixed left-4 top-16 m-0 max-h-[min(26rem,calc(100dvh-6rem))] w-[min(18rem,calc(100vw-2rem))] overflow-y-auto rounded-md border border-[#5b7d9c] bg-[#0c2038] p-1.5 text-foreground shadow-[0_12px_30px_#030d1c] sm:left-6 sm:top-[4.5rem]"
      >
        <ul>
          {item(null, "/scene/pelican.png", "Pelican on a bicycle", "The original")}
          {generations.map((generation) =>
            item(
              generation.id,
              `/api/generations/${generation.id}?thumb`,
              generation.subject || "From a photo",
              date.format(new Date(generation.createdAt)),
            ),
          )}
        </ul>
        {error && <p className="p-1.5 text-sm text-[#ffc061]">{error}</p>}
      </div>
    </>
  );
}
