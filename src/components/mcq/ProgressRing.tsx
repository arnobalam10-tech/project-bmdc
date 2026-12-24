import { Check } from "lucide-react";

/** How much of a section the student has answered correctly: a ring that fills up, with a tick at 100%. */
export function ProgressRing({ done, total }: { done: number; total: number }) {
  const complete = total > 0 && done >= total;
  // rounded down so 100% only ever means every single one
  const pct = total ? Math.floor((100 * done) / total) : 0;
  const label = done > 0 && pct === 0 ? "<1%" : `${pct}%`;
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <span className="flex flex-col items-center gap-1" role="img" aria-label={`${label} complete: ${done} of ${total} questions answered correctly`}>
      <span className="relative grid size-16 place-items-center">
        <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" className="stroke-b2-pine" />
          {done > 0 && (
            <circle
              cx="32"
              cy="32"
              r={r}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              className="ring-fill stroke-b2-caribbean"
              // always a visible sliver once something is done
              style={{ strokeDasharray: c, strokeDashoffset: c * (1 - Math.max(done / total, 0.02)), ["--ring-len" as string]: c }}
            />
          )}
        </svg>
        {complete ? (
          <span className="grid size-10 place-items-center rounded-full bg-b2-caribbean text-b2-ink">
            <Check size={22} strokeWidth={3} />
          </span>
        ) : (
          <span className="tabular text-[15px] font-semibold">{label}</span>
        )}
      </span>
      <span className="tabular text-[11px] text-b2-pistachio">
        {done}/{total}
      </span>
    </span>
  );
}
