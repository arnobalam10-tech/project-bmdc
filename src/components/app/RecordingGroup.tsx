"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";

/** One system (e.g. Hepatology): tap to slide its recordings out from under the header. */
export function RecordingGroup({ name, count, children }: { name: string; count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <div
      className={`overflow-hidden rounded-[20px] border bg-b2-dark transition-colors duration-300 ${
        open ? "border-b2-caribbean" : "border-b2-caribbean/40 hover:border-b2-meadow"
      }`}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-16 w-full items-center gap-3 bg-b2-caribbean/15 px-5 py-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold text-b2-meadow">{name}</span>
          <span className="text-xs text-b2-pistachio">
            {count} {count === 1 ? "class" : "classes"}
          </span>
        </span>
        <span
          className={`grid size-9 flex-none place-items-center rounded-full transition-[transform,background-color,color] duration-300 motion-reduce:transition-none ${
            open ? "rotate-180 bg-b2-caribbean text-b2-ink" : "bg-b2-caribbean/20 text-b2-meadow"
          }`}
        >
          <ChevronDown size={18} />
        </span>
      </button>

      {/* 0fr → 1fr animates to the content's own height; inert keeps the hidden links out of tab order */}
      <div
        id={id}
        inert={!open}
        className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="min-h-0 overflow-hidden">
          <ul
            className={`divide-y divide-b2-divider border-t border-b2-divider transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none ${
              open ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
            }`}
          >
            {children}
          </ul>
        </div>
      </div>
    </div>
  );
}
