"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Eye, EyeOff, Lightbulb, RotateCcw, Shuffle, Undo2, X } from "lucide-react";
import { btn } from "@/components/ui/Button";
import { B2Mark } from "@/components/brand/B2";

/** A topic revision card: the points to recall and a few extra notes (no MCQ options). */
export type Card = {
  id: string;
  title: string;
  points: string[];
  notes: string[];
  years: number[];
};

function shuffled<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const EXIT_MS = 360;
const SWIPE_PX = 90;
const GREEN = "#22C55E";
const RED = "#EF4444";

/**
 * Topic flashcards: front = a topic ("Causes of exudative ascites"), back = the points to know + extra notes.
 * "Got it" throws the card off to the right (green border) and removes it from this round;
 * "Show again" throws it off to the left (red border) and sends it to the back of the pile.
 * The next card then rises from the stack, front side up. Tap / Space flips; swipe or ← / → answers.
 */
export function FlashcardDeck({
  deckKey,
  title,
  subject,
  cards,
  locked,
}: {
  deckKey: string;
  title: string;
  subject: string;
  cards: Card[];
  locked?: React.ReactNode;
}) {
  const [queue, setQueue] = useState<number[]>(() => cards.map((_, i) => i));
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(0);
  const [againIds, setAgainIds] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<{ queue: number[]; known: number; again: Set<string> }[]>([]);
  const [drag, setDrag] = useState(0);
  const [exit, setExit] = useState<null | "right" | "left">(null);
  const [seq, setSeq] = useState(0); // bumps on every new card, so the card element remounts unflipped
  const startX = useRef<number | null>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const enterAnim = useRef<Animation | null>(null);

  const card = queue.length ? cards[queue[0]] : null;
  const total = cards.length;
  const firstTry = total - againIds.size; // read only once the deck is finished

  useEffect(() => () => {
    if (exitTimer.current) clearTimeout(exitTimer.current);
  }, []);

  // each new card rises gently out of the stack instead of flipping into place
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el || seq === 0 || typeof el.animate !== "function") return;
    enterAnim.current = el.animate(
      [
        { transform: "translateY(14px) scale(0.94)", opacity: 0.4 },
        { transform: "translateY(0) scale(1)", opacity: 1 },
      ],
      { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" }
    );
  }, [seq]);

  const commit = useCallback(
    (gotIt: boolean) => {
      if (!card) return;
      setHistory((h) => [...h.slice(-30), { queue, known, again: againIds }]);
      setFlipped(false);
      setDrag(0);
      setExit(null);
      setSeq((s) => s + 1);
      if (gotIt) {
        setKnown((k) => k + 1);
        setQueue((q) => q.slice(1));
      } else {
        setAgainIds((s) => new Set(s).add(card.id));
        setQueue((q) => [...q.slice(1), q[0]]);
      }
    },
    [card, queue, known, againIds]
  );

  const answer = useCallback(
    (gotIt: boolean) => {
      if (!card || exit) return;
      enterAnim.current?.cancel(); // never let the rise-in animation hold the card in place
      setExit(gotIt ? "right" : "left");
      exitTimer.current = setTimeout(() => commit(gotIt), EXIT_MS);
    },
    [card, exit, commit]
  );

  function undo() {
    const prev = history[history.length - 1];
    if (!prev || exit) return;
    setHistory((h) => h.slice(0, -1));
    setQueue(prev.queue);
    setKnown(prev.known);
    setAgainIds(prev.again);
    setFlipped(false);
    setSeq((s) => s + 1);
  }

  function restart(mix: boolean) {
    if (exitTimer.current) clearTimeout(exitTimer.current);
    const order = cards.map((_, i) => i);
    setQueue(mix ? shuffled(order) : order);
    setKnown(0);
    setAgainIds(new Set());
    setHistory([]);
    setFlipped(false);
    setExit(null);
    setDrag(0);
    setSeq((s) => s + 1);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement && e.target.closest("input,textarea")) return;
      if (exit) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === "ArrowRight") answer(true);
      else if (e.key === "ArrowLeft") answer(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exit, answer]);

  // ───── deck finished ─────
  if (!card) {
    return (
      <div>
        <div className="b2-film spring rounded-[32px] p-6 text-center sm:p-10">
          <B2Mark className="is-heartbeat mx-auto" size={64} decorative />
          <p className="mt-4 text-sm font-semibold uppercase tracking-[0.16em]">Deck complete · {title}</p>
          <p className="tabular mt-3 text-6xl font-semibold tracking-[-0.03em]">
            {Math.max(0, firstTry)}
            <span className="text-2xl font-normal text-b2-flash/70"> / {total}</span>
          </p>
          <p className="mt-2 text-b2-flash/80">known on the first try</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => restart(true)} className={btn("primary", "md")}>
              <Shuffle size={18} /> Shuffle and go again
            </button>
            <Link href="/flashcards" className={btn("secondary", "md")}>
              All decks
            </Link>
          </div>
        </div>
        {locked}
      </div>
    );
  }

  const asked = card.years.length ? `Asked in BMDC ${card.years.join(", ")}` : null;
  const n = card.points.length;
  const done = total - queue.length;

  // green while heading right, red while heading left (on a button press or a swipe past the threshold)
  const tone = exit === "right" || drag > SWIPE_PX / 2 ? GREEN : exit === "left" || drag < -SWIPE_PX / 2 ? RED : null;
  const faceRing = tone ? { borderColor: tone, borderWidth: 3, boxShadow: `0 0 0 4px ${tone}33, 0 20px 40px -12px ${tone}66` } : undefined;
  const dx = exit === "right" ? "130vw" : exit === "left" ? "-130vw" : `${drag}px`;
  const tilt = exit === "right" ? 18 : exit === "left" ? -18 : drag / 30;

  return (
    <div key={deckKey} className="mx-auto max-w-2xl overflow-x-clip">
      {/* header */}
      <div className="mb-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-b2-pistachio">{subject}</p>
          <h1 className="truncate text-[24px] font-semibold tracking-[-0.02em] md:text-[28px]">{title}</h1>
        </div>
        <div className="flex flex-none gap-2">
          <button type="button" onClick={undo} disabled={!history.length} className={btn("ghost", "sm", "px-3")} aria-label="Undo last card">
            <Undo2 size={18} />
          </button>
          <button type="button" onClick={() => restart(true)} className={btn("ghost", "sm", "px-3")} aria-label="Shuffle deck">
            <Shuffle size={18} />
          </button>
        </div>
      </div>

      {/* progress */}
      <div className="mb-2 flex justify-between text-xs text-b2-pistachio">
        <span className="tabular">
          {done} of {total} done
        </span>
        <span className="tabular">
          <span className="text-b2-caribbean">{known} got it</span> · <span className="text-[#EF4444]">{againIds.size} to review</span>
        </span>
      </div>
      <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-b2-pine">
        <div className="h-full bg-[#7C9CFF] transition-all" style={{ width: `${(done / total) * 100}%` }} />
      </div>

      {/* the card (both faces stacked in one grid cell so the taller face sets the height) */}
      <div className="relative" style={{ perspective: "1400px" }}>
        {queue.length > 2 && (
          <div className="absolute inset-x-8 -bottom-4 top-4 rounded-[28px] border border-b2-border bg-b2-pine/40" aria-hidden />
        )}
        {queue.length > 1 && (
          <div className="absolute inset-x-4 -bottom-2 top-2 rounded-[28px] border border-b2-border bg-b2-pine/60" aria-hidden />
        )}
        <button
          key={`${card.id}-${seq}`}
          ref={cardRef}
          type="button"
          onClick={() => !exit && Math.abs(drag) < 6 && setFlipped((f) => !f)}
          onTouchStart={(e) => {
            if (exit) return;
            enterAnim.current?.cancel();
            startX.current = e.touches[0].clientX;
          }}
          onTouchMove={(e) => startX.current !== null && setDrag(e.touches[0].clientX - startX.current)}
          onTouchEnd={() => {
            if (drag > SWIPE_PX) answer(true);
            else if (drag < -SWIPE_PX) answer(false);
            else setDrag(0);
            startX.current = null;
          }}
          aria-label={flipped ? "Show question" : "Show answer"}
          className="relative grid w-full text-left [transform-style:preserve-3d]"
          style={{
            transform: `translateX(${dx}) rotate(${tilt}deg) rotateY(${flipped ? 180 : 0}deg)`,
            opacity: exit ? 0 : 1,
            transition: exit
              ? `transform ${EXIT_MS}ms cubic-bezier(.4,0,.9,.6), opacity ${EXIT_MS}ms ease-in`
              : drag
                ? "none"
                : "transform 500ms cubic-bezier(.2,.8,.2,1)",
          }}
        >
          {/* front */}
          <div
            className="col-start-1 row-start-1 flex min-h-[340px] flex-col rounded-[28px] border border-b2-border bg-b2-dark p-6 shadow-xl transition-[border-color,box-shadow] duration-150 [backface-visibility:hidden] sm:min-h-[380px] sm:p-8"
            style={faceRing}
          >
            <div className="flex items-center justify-between gap-2 text-xs text-b2-pistachio">
              <span className="rounded-full bg-[#7C9CFF]/15 px-2.5 py-1 font-semibold text-[#5B7BE0]">Topic</span>
              {asked && <span className="text-right">{asked}</span>}
            </div>
            <p className="my-auto py-6 text-center text-[26px] font-semibold leading-snug tracking-[-0.01em] sm:text-[30px]">{card.title}</p>
            <p className="text-center text-sm text-b2-stone">
              {n > 0 ? `Recall ${n} key point${n > 1 ? "s" : ""}, then tap` : "Recall what you know, then tap"}
            </p>
          </div>

          {/* back */}
          <div
            className="col-start-1 row-start-1 flex min-h-[340px] flex-col rounded-[28px] border border-b2-caribbean/40 bg-b2-dark p-5 shadow-xl transition-[border-color,box-shadow] duration-150 [backface-visibility:hidden] [transform:rotateY(180deg)] sm:min-h-[380px] sm:p-7"
            style={faceRing}
          >
            <p className="text-[17px] font-semibold leading-snug">{card.title}</p>
            {n > 0 && (
              <ul className="mt-3 space-y-1.5">
                {card.points.map((p, k) => (
                  <li key={k} className="flex items-start gap-2.5 text-[15.5px] leading-snug">
                    <span className="mt-0.5 grid size-5 flex-none place-items-center rounded-full bg-b2-caribbean text-b2-ink">
                      <Check size={13} strokeWidth={3} />
                    </span>
                    <span className="flex-1">{p}</span>
                  </li>
                ))}
              </ul>
            )}
            {card.notes.length > 0 && (
              <div className="mt-4 rounded-2xl bg-[#F5B13D]/10 p-3.5">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#C98A12]">
                  <Lightbulb size={14} /> Also remember
                </p>
                <ul className="space-y-1.5 text-[14px] leading-snug">
                  {card.notes.map((t, k) => (
                    <li key={k} className="flex gap-2">
                      <span className="mt-[7px] size-1.5 flex-none rounded-full bg-[#F5B13D]" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </button>
      </div>

      {/* actions: Show again (left, red) · Got it (right, green) · Show answer below */}
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => answer(false)}
          disabled={!!exit}
          className="pressable flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-[#EF4444] bg-[#EF4444]/10 font-semibold text-[#DC2626] disabled:opacity-60"
        >
          <span className="grid size-6 place-items-center rounded-full bg-[#EF4444] text-white">
            <X size={15} strokeWidth={3} />
          </span>
          Show again
          <RotateCcw size={18} />
        </button>
        <button
          type="button"
          onClick={() => answer(true)}
          disabled={!!exit}
          className="pressable flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-[#22C55E] bg-[#22C55E] font-semibold text-white disabled:opacity-60"
        >
          <Check size={20} strokeWidth={2.5} /> Got it
        </button>
        <button
          type="button"
          onClick={() => !exit && setFlipped((f) => !f)}
          disabled={!!exit}
          className={btn("secondary", "lg", "col-span-2 min-h-14")}
        >
          {flipped ? <EyeOff size={18} /> : <Eye size={18} />} {flipped ? "Hide answer" : "Show answer"}
        </button>
      </div>
      <p className="mt-3 hidden text-center text-xs text-b2-stone md:block">Space to flip · ← show again · → got it</p>
      <p className="mt-3 text-center text-xs text-b2-stone md:hidden">Tap to flip · swipe right if you got it, left to see it again</p>
      {locked}
    </div>
  );
}
