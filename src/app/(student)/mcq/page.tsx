import type { Metadata } from "next";
import { requireUser } from "@/lib/access";
import { freeQuestionCount, loadSets } from "@/lib/mcq";
import { getSettings } from "@/lib/settings";
import { FreeNote } from "@/components/mcq/FreeNote";
import { SectionCard } from "@/components/mcq/SectionCard";
import { Alert, PageHeader } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "MCQ" };

export default async function McqHub({ searchParams }: { searchParams: Promise<{ locked?: string }> }) {
  const { locked } = await searchParams;
  const { supabase, profile, full } = await requireUser();
  const [sets, { data: progress }] = await Promise.all([loadSets(supabase), supabase.rpc("get_mcq_progress")]);
  const progressOf = new Map(((progress ?? []) as { kind: string; total: number; done: number }[]).map((p) => [p.kind, p]));
  const [s, freeQ, { count: totalQ }] = full
    ? [null, 0, { count: 0 }]
    : await Promise.all([
        getSettings(),
        freeQuestionCount(supabase, sets),
        supabase.from("questions").select("id", { count: "exact", head: true }).not("ext_id", "like", "mock-%"),
      ]);
  const count = (k: string) => sets.filter((s) => s.kind === k);
  const qCount = (k: string) => count(k).reduce((n, s) => n + s.count, 0);

  // same icons and tints as the Home tiles
  const sections = [
    {
      key: "pyq",
      title: "Previous-year questions",
      sub: `${count("pyq").length} papers · ${qCount("pyq")} questions`,
      icon: "clipboard",
      tone: "bg-[#2CC295]/12",
    },
    {
      key: "topic",
      title: "Topic-wise MCQs",
      sub: "Practise chapter by chapter",
      icon: "open_book",
      tone: "bg-[#5B9BFF]/12",
    },
    {
      key: "model",
      title: "Model tests",
      sub: count("model").length ? "100 questions · 100 minutes" : "Coming soon",
      icon: "stopwatch",
      tone: "bg-[#F5B13D]/14",
    },
  ];

  return (
    <>
      <PageHeader title="MCQ practice" sub="RQE format: 4 True/False statements per question. +0.25 right, −0.06 wrong, 0 blank." />
      {!full && s && <FreeNote freeQuestions={freeQ} totalQuestions={totalQ ?? 0} s={s} email={profile.email ?? ""} />}
      {locked && (
        <div className="mb-5">
          <Alert tone="warning">That set is for enrolled students. Join the batch to unlock every MCQ.</Alert>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {sections.map(({ key, ...card }) => (
          <SectionCard key={key} href={`/mcq/${key}`} progress={progressOf.get(key)} {...card} />
        ))}
      </div>
    </>
  );
}
