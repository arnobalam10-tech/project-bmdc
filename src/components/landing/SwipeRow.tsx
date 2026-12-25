"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const arrow =
  "pressable grid size-11 flex-none place-items-center rounded-full border border-b2-border bg-b2-dark text-b2-flash transition-opacity hover:border-b2-meadow disabled:pointer-events-none disabled:opacity-35";

/** A row of snap-scrolling cards: swipe on phones, arrow buttons for a mouse. */
export function SwipeRow({ label, listLabel, children }: { label: string; listLabel: string; children: React.ReactNode }) {
  const list = useRef<HTMLOListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = list.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  // move by the whole cards that fit on screen (at least one)
  const step = (dir: 1 | -1) => {
    const el = list.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const width = card.offsetWidth + 12; // gap-3
    el.scrollBy({ left: dir * width * Math.max(1, Math.floor(el.clientWidth / width)), behavior: "smooth" });
  };

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3 text-[13px] text-b2-pistachio">
        <span>{label}</span>
        <span className="flex items-center gap-2">
          <button type="button" className={arrow} onClick={() => step(-1)} disabled={edge.start} aria-label="Earlier weeks">
            <ChevronLeft size={20} />
          </button>
          <button type="button" className={arrow} onClick={() => step(1)} disabled={edge.end} aria-label="Later weeks">
            <ChevronRight size={20} />
          </button>
        </span>
      </div>
      <ol
        ref={list}
        onScroll={measure}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-3 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
        aria-label={listLabel}
      >
        {children}
      </ol>
    </>
  );
}
