import { CircleCheck } from "lucide-react";

/** How many of a set's MCQs this student has got right so far. */
export function SetProgress({ done, total }: { done: number; total: number }) {
  if (!total) return null;
  const complete = done >= total;
  // never round up to 100% while something is left, or down to 0% once something is right
  const pct = complete ? 100 : done ? Math.min(99, Math.max(1, Math.round((100 * done) / total))) : 0;
  return (
    <div className="mt-3">
      <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
        {complete ? (
          <span className="inline-flex items-center gap-1 font-semibold text-b2-caribbean">
            <CircleCheck size={14} /> All {total} correct
          </span>
        ) : (
          <span className="text-b2-pistachio">
            {done} of {total} correct
          </span>
        )}
        <span className={`tabular font-semibold ${done ? "text-b2-caribbean" : "text-b2-stone"}`}>{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="MCQs answered correctly"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.min(done, total)}
        className="h-2 overflow-hidden rounded-full bg-b2-pine"
      >
        {done > 0 && (
          <div
            className={`h-full min-w-2 rounded-full ${complete ? "bg-b2-caribbean" : "bg-gradient-to-r from-b2-frog to-b2-caribbean"}`}
            style={{ width: `${pct}%` }}
          />
        )}
      </div>
    </div>
  );
}
