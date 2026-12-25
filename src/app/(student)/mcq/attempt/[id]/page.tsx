import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { requireUser } from "@/lib/access";
import { PracticeRunner } from "@/components/mcq/PracticeRunner";
import { ExamRunner } from "@/components/mcq/ExamRunner";
import { listHref, type AttemptData } from "@/components/mcq/types";
import { B2Mark } from "@/components/brand/B2";
import { BackLink } from "@/components/app/BackLink";
import { LockedQuestions } from "@/components/mcq/LockedQuestions";
import { getSettings } from "@/lib/settings";
import { btn } from "@/components/ui/Button";
import { analysisGroup, fmtMcq, mcqWord, STATEMENTS_PER_MCQ } from "@/lib/analysis";
import { startAttempt } from "../../actions";
import { SubmitButton } from "@/components/ui/client";

export const metadata: Metadata = { title: "MCQ" };

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireUser();
  const { data, error } = await supabase.rpc("get_attempt", { p_attempt_id: id });
  if (error || !data) notFound();
  const d = data as AttemptData;

  // a custom mock can be taken without negative marking
  const negative =
    d.set.kind !== "custom" || ((await supabase.from("question_sets").select("negative_marking").eq("id", d.set.id).maybeSingle()).data?.negative_marking ?? true);

  if (!d.attempt.submitted_at) {
    const locked =
      d.locked_count > 0 ? (
        <LockedQuestions lockedCount={d.locked_count} total={d.set.total_questions} s={await getSettings()} email={profile.email ?? ""} />
      ) : null;
    return d.attempt.mode === "exam" ? <ExamRunner data={d} locked={locked} negative={negative} /> : <PracticeRunner data={d} locked={locked} />;
  }

  // ───── mock with results not yet published ─────
  // ───── result (for a mock whose answers aren't revealed yet: score + leaderboard only) ─────
  const answersHidden = !!d.results_hidden;
  const a = d.attempt;
  const board = d.set.hide_results
    ? (((await supabase.rpc("get_set_leaderboard", { p_set_id: d.set.id, p_limit: 20 })).data ?? []) as {
        rank: number;
        display_name: string;
        score: number;
        pct: number;
        is_me: boolean;
        total: number;
        is_dummy?: boolean;
      }[])
    : [];
  const me = board.find((r) => r.is_me);
  const max = a.n_questions;
  const score = Number(a.score ?? 0);
  const pct = max ? Math.round((1000 * score) / max) / 10 : 0;
  // accuracy counted in MCQs; grouping rules live in lib/analysis
  type Agg = { c: number; t: number };
  const groups = new Map<string, Agg>();
  for (const q of d.questions) {
    const graded = q.options.filter((o) => o.is_true !== null);
    if (!graded.length) continue;
    const key = analysisGroup(q.subject, q.chapter);
    const g = groups.get(key) ?? { c: 0, t: 0 };
    g.t += 1;
    g.c += graded.filter((o) => o.is_correct).length / graded.length;
    groups.set(key, g);
  }
  const pctOf = (v: Agg) => (v.t ? Math.round((100 * v.c) / v.t) : 0);
  const analysis = [...groups.entries()].sort((x, y) => pctOf(x[1]) - pctOf(y[1]) || y[1].t - x[1].t);
  const weakest = analysis.filter(([, v]) => pctOf(v) < 70).slice(0, 3);
  const mistakeQs = d.questions.filter((q) => q.options.some((o) => o.is_true !== null && !o.is_correct)).length;
  const started = new Date(a.started_at).getTime();
  const used = Math.max(0, Math.round((new Date(a.submitted_at!).getTime() - started) / 60000));

  const sectionLabel = { pyq: "Previous-year questions", model: "Model tests", topic: "Topic-wise", custom: "Custom mock" }[d.set.kind];
  return (
    <div className="space-y-6">
      <BackLink href={listHref(d.set.kind)} label={sectionLabel} />
      <div className="b2-film spring rounded-[32px] p-6 text-center sm:p-10">
        <B2Mark className="is-heartbeat mx-auto" size={64} decorative />
        <p className="mt-4 text-sm font-semibold uppercase tracking-[0.16em]">
          {a.mode === "exam" ? "Exam submitted" : "Practice complete"} · {d.set.title}
        </p>
        <p className="tabular mt-3 text-6xl font-semibold tracking-[-0.03em] sm:text-7xl">
          {score.toFixed(2)}
          <span className="text-2xl font-normal text-b2-flash/70"> / {max}</span>
        </p>
        <p className="mt-2 text-lg">{pct}% · {negative ? "RQE marking" : "no negative marking"}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2 text-sm">
          <span className="rounded-full bg-b2-black/50 px-3 py-1.5">✓ {fmtMcq((a.n_correct ?? 0) / STATEMENTS_PER_MCQ)} {mcqWord((a.n_correct ?? 0) / STATEMENTS_PER_MCQ)} correct</span>
          <span className="rounded-full bg-b2-black/50 px-3 py-1.5">✗ {fmtMcq((a.n_wrong ?? 0) / STATEMENTS_PER_MCQ)} wrong</span>
          <span className="rounded-full bg-b2-black/50 px-3 py-1.5">○ {fmtMcq((a.n_blank ?? 0) / STATEMENTS_PER_MCQ)} blank</span>
          {a.mode === "exam" && <span className="rounded-full bg-b2-black/50 px-3 py-1.5">{used} min used</span>}
        </div>
      </div>

      {answersHidden && (
        <div className="flex items-start gap-3 rounded-[20px] border border-b2-border bg-b2-dark p-4 sm:p-5">
          <Lock size={20} className="mt-0.5 flex-none text-b2-caribbean" />
          <p className="text-[15px]">
            <span className="font-semibold">Correct answers will be revealed later.</span>{" "}
            <span className="text-b2-pistachio">
              The full answer key, explanations and your subject-wise analysis open here once we publish them.
            </span>
          </p>
        </div>
      )}

      {board.length > 0 && (
        <div className="rounded-[20px] border border-b2-border bg-b2-dark p-5 sm:p-6">
          {me && (
            <p className="mb-4 text-center">
              <span className="block text-sm text-b2-pistachio">Your rank</span>
              <span className="tabular text-4xl font-semibold">
                #{me.rank} <span className="text-lg font-normal text-b2-pistachio">of {me.total}</span>
              </span>
            </p>
          )}
          <p className="mb-3 font-semibold">Leaderboard · {d.set.title}</p>
          <ol className="divide-y divide-b2-border">
            {board.map((r) => (
              <li key={`${r.rank}-${r.display_name}-${r.is_me}`} className={`flex items-center gap-3 py-2 text-sm ${r.is_me ? "font-semibold text-b2-caribbean" : ""}`}>
                <span className="tabular w-8 text-b2-pistachio">#{r.rank}</span>
                <span className="flex-1 truncate">
                  {r.is_me ? `${r.display_name} (you)` : r.display_name}
                  {r.is_dummy && <span className="ml-2 rounded-full border border-b2-warning/60 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-b2-warning">Dummy</span>}
                </span>
                <span className="tabular">{Number(r.score).toFixed(2)}</span>
                <span className="tabular w-14 text-right text-b2-pistachio">{r.pct}%</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {d.locked_count > 0 && (
        <LockedQuestions
          compact
          lockedCount={d.locked_count}
          total={d.set.total_questions}
          s={await getSettings()}
          email={profile.email ?? ""}
        />
      )}

      {!answersHidden && analysis.length > 0 && (
        <>
          {weakest.length > 0 && (
            <div className="rounded-[20px] border border-b2-warning/40 bg-b2-dark p-5 sm:p-6">
              <p className="font-semibold">Where you are weakest</p>
              <p className="mt-1 text-sm text-b2-pistachio">Revise these first. Scores are counted in MCQs (4 statements = 1 MCQ).</p>
              <ol className="mt-4 grid gap-3 sm:grid-cols-3">
                {weakest.map(([k, v], i) => (
                  <li key={k} className="rounded-2xl border border-b2-border bg-b2-black/40 p-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-b2-stone">#{i + 1}</p>
                    <p className="mt-1 font-medium leading-snug">{k}</p>
                    <p className="tabular mt-2 text-2xl font-semibold text-b2-warning">{pctOf(v)}%</p>
                    <p className="tabular text-xs text-b2-pistachio">
                      {fmtMcq(v.c)} of {fmtMcq(v.t)} {mcqWord(v.t)} right
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <AnalysisCard title="Subject analysis" rows={analysis.map(([k, v]) => ({ k, v, p: pctOf(v) }))} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Link href={`/mcq/attempt/${a.id}/review?show=mistakes`} className={btn("secondary", "lg")}>
              Only my mistakes ({mistakeQs} questions)
            </Link>
            <Link href="/mistakes" className={btn("ghost", "lg")}>
              Practise them in My mistakes
            </Link>
          </div>
        </>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        {answersHidden ? (
          <Link href="/dashboard" className={btn("primary", "lg", "flex-1")}>
            Back to Home
          </Link>
        ) : (
          <Link href={`/mcq/attempt/${a.id}/review`} className={btn("primary", "lg", "flex-1")}>
            Review answers & explanations
          </Link>
        )}
        {!d.set.hide_results && (
          <form action={startAttempt} className="flex-1">
            <input type="hidden" name="set_id" value={d.set.id} />
            <SubmitButton name="mode" value={a.mode} variant="secondary" size="lg" className="w-full" pending="Starting">
              Try again
            </SubmitButton>
          </form>
        )}
        <Link href={listHref(d.set.kind)} className={btn("ghost", "lg", "flex-1")}>
          Back to {sectionLabel}
        </Link>
      </div>
    </div>
  );
}

function AnalysisCard({
  title,
  rows,
}: {
  title: string;
  rows: { k: string; v: { c: number; t: number }; p: number }[];
}) {
  return (
    <div className="rounded-[20px] border border-b2-border bg-b2-dark p-5 sm:p-6">
      <p className="font-semibold">{title}</p>
      <p className="mb-4 text-xs text-b2-pistachio">Weakest first · MCQs right / total</p>
      <ul className="space-y-3">
        {rows.map(({ k, v, p }) => (
          <li key={k}>
            <div className="mb-1 flex justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">{k}</span>
              <span className="tabular flex-none text-b2-pistachio">
                {fmtMcq(v.c)}/{fmtMcq(v.t)} ·{" "}
                <span className={p < 50 ? "text-b2-warning" : p < 70 ? "text-b2-flash" : "text-b2-caribbean"}>{p}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-b2-pine">
              <div className={`h-full ${p < 50 ? "bg-b2-warning" : p < 70 ? "bg-b2-meadow" : "bg-b2-caribbean"}`} style={{ width: `${p}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
