"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { signalNavStart } from "@/components/app/NavigationProgress";
import { btn } from "@/components/ui/Button";

export type PickSubject = { name: string; topics: { id: string; title: string; count: number }[] };

const MAX = 150;
const MAX_MINUTES = 300;

/** Choose how many questions from each topic, the time and the marking, then start the exam. */
export function CustomTestBuilder({ subjects }: { subjects: PickSubject[] }) {
  const router = useRouter();
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<string | null>(subjects[0]?.name ?? null);
  const [minutes, setMinutes] = useState<string | null>(null); // null = follow the question count
  const [negative, setNegative] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const total = useMemo(() => Object.values(picks).reduce((a, b) => a + b, 0), [picks]);
  const time = minutes === null ? String(total || "") : minutes;
  const timeOk = Number(time) >= 1 && Number(time) <= MAX_MINUTES;

  // never more than the topic holds, and never past 150 in all
  const set = (id: string, want: number, available: number) =>
    setPicks((p) => {
      const others = Object.entries(p).reduce((a, [k, v]) => (k === id ? a : a + v), 0);
      const n = Math.max(0, Math.min(Math.floor(want) || 0, available, MAX - others));
      return { ...p, [id]: n };
    });

  async function start() {
    setBusy(true);
    setError("");
    const { data, error } = await createClient().rpc("create_custom_test", {
      p_picks: Object.fromEntries(Object.entries(picks).filter(([, n]) => n > 0)),
      p_minutes: Number(time),
      p_negative: negative,
    });
    if (error || !data) {
      setBusy(false);
      return setError("Your test didn't start. Check your connection and try again.");
    }
    signalNavStart();
    router.push(`/mcq/attempt/${data}`);
  }

  const step = "pressable grid size-10 flex-none place-items-center rounded-full border border-b2-border text-b2-meadow disabled:opacity-35";

  return (
    <div className="space-y-3">
      {subjects.map((s) => {
        const chosen = s.topics.reduce((a, t) => a + (picks[t.id] ?? 0), 0);
        const isOpen = open === s.name;
        return (
          <div key={s.name} className={`overflow-hidden rounded-[20px] border bg-b2-dark ${isOpen ? "border-b2-caribbean" : "border-b2-border"}`}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : s.name)}
              className="flex min-h-16 w-full items-center gap-3 bg-b2-caribbean/15 px-4 py-3 text-left sm:px-5"
            >
              <span className="min-w-0 flex-1 text-[17px] font-semibold text-b2-meadow">{s.name}</span>
              {chosen > 0 && <span className="tabular rounded-full bg-b2-caribbean px-2.5 py-0.5 text-sm font-semibold text-b2-ink">{chosen}</span>}
              <ChevronDown size={18} className={`flex-none text-b2-meadow transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </button>
            {isOpen && (
              <ul className="divide-y divide-b2-divider border-t border-b2-divider">
                {s.topics.map((t) => {
                  const n = picks[t.id] ?? 0;
                  return (
                    <li key={t.id} className="flex items-center gap-2 px-4 py-3 sm:px-5">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium leading-snug">{t.title}</span>
                        <span className="text-xs text-b2-pistachio">{t.count} available</span>
                      </span>
                      <button type="button" aria-label={`Fewer from ${t.title}`} disabled={n === 0} onClick={() => set(t.id, n - 5, t.count)} className={step}>
                        <Minus size={16} />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={t.count}
                        aria-label={`Questions from ${t.title}`}
                        value={n || ""}
                        placeholder="0"
                        onChange={(e) => set(t.id, Number(e.target.value), t.count)}
                        className="tabular h-10 w-14 rounded-xl border border-b2-border bg-b2-black text-center font-semibold"
                      />
                      <button type="button" aria-label={`More from ${t.title}`} disabled={n >= t.count || total >= MAX} onClick={() => set(t.id, n + 5, t.count)} className={step}>
                        <Plus size={16} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}

      <div className="space-y-4 rounded-[20px] border border-b2-border bg-b2-dark p-4 sm:p-5">
        <label className="flex items-center justify-between gap-3">
          <span>
            <span className="block font-medium">Time (minutes)</span>
            <span className="text-xs text-b2-pistachio">1 minute per question unless you change it</span>
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_MINUTES}
            value={time}
            placeholder="0"
            onChange={(e) => setMinutes(e.target.value)}
            className="tabular h-11 w-20 rounded-xl border border-b2-border bg-b2-black text-center text-lg font-semibold"
          />
        </label>
        <button type="button" role="switch" aria-checked={negative} onClick={() => setNegative((v) => !v)} className="flex w-full items-center justify-between gap-3 text-left">
          <span>
            <span className="block font-medium">Negative marking</span>
            <span className="text-xs text-b2-pistachio">{negative ? "BMDC style: +0.25 right, −0.06 wrong" : "Off: +0.25 right, nothing lost for wrong"}</span>
          </span>
          <span className={`flex h-8 w-14 flex-none items-center rounded-full p-1 transition-colors ${negative ? "bg-b2-caribbean" : "bg-b2-basil"}`}>
            <span className={`size-6 rounded-full bg-white shadow transition-transform ${negative ? "translate-x-6" : ""}`} />
          </span>
        </button>
      </div>

      {/* stays in reach above the phone's tab bar */}
      <div className="sticky bottom-16 z-20 -mx-4 border-t border-b2-border bg-b2-black/95 px-4 py-3 backdrop-blur-md md:bottom-0 md:mx-0 md:rounded-2xl md:border">
        {error && <p className="mb-2 text-sm text-b2-error">{error}</p>}
        <div className="flex items-center gap-3">
          <p className="tabular flex-1">
            <span className="text-2xl font-semibold">{total}</span>
            <span className="text-b2-pistachio"> question{total === 1 ? "" : "s"}</span>
          </p>
          <button type="button" onClick={start} disabled={busy || total === 0 || !timeOk} aria-busy={busy || undefined} className={btn("primary", "md")}>
            {busy ? "Building…" : "Start test"}
          </button>
        </div>
        {total >= MAX && <p className="mt-2 text-sm text-b2-pistachio">That&apos;s the most one test can hold.</p>}
        {total > 0 && !timeOk && <p className="mt-2 text-sm text-b2-warning">Set a time between 1 and {MAX_MINUTES} minutes.</p>}
      </div>
    </div>
  );
}
