import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { requireUser } from "@/lib/access";
import { getSettings } from "@/lib/settings";
import { loadSets } from "@/lib/mcq";
import { fmtDate } from "@/lib/format";
import { BackLink } from "@/components/app/BackLink";
import { EnrollButton } from "@/components/enroll/Enroll";
import { CustomTestBuilder, type PickSubject } from "@/components/mcq/CustomTestBuilder";
import { PageHeader } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Build your own BMDC mock test" };

type Past = { id: string; started_at: string; submitted_at: string | null; score: number | null; n_questions: number; question_sets: { title: string } };

export default async function CustomTestPage() {
  const { supabase, user, profile, full } = await requireUser();
  const header = (
    <>
      <BackLink href="/dashboard" label="Home" />
      <PageHeader title="Build your own BMDC mock test" sub="Pick topics or past papers, how many questions, your time and your marking." />
    </>
  );

  if (!full) {
    return (
      <>
        {header}
        <div className="b2-film deep rounded-[28px] p-8 text-center">
          <Lock className="mx-auto text-b2-pistachio" size={32} />
          <p className="mt-3 text-b2-pistachio">Custom mock tests are for enrolled students.</p>
          <div className="mt-6">
            <EnrollButton s={await getSettings()} email={profile.email ?? ""} />
          </div>
        </div>
      </>
    );
  }

  const [sets, { data: pool }, { data: chapters }, { data: past }] = await Promise.all([
    loadSets(supabase),
    supabase.rpc("custom_pool_counts"),
    supabase.from("chapters").select("id,sort,subjects(name,sort)").order("sort"),
    supabase
      .from("attempts")
      .select("id,started_at,submitted_at,score,n_questions,question_sets!inner(title,kind)")
      .eq("user_id", user.id)
      .eq("question_sets.kind", "custom")
      .order("started_at", { ascending: false })
      .limit(8),
  ]);
  const subjOf = new Map((chapters ?? []).map((c) => [c.id, (c.subjects as unknown as { name: string } | null)?.name ?? "Other"]));
  const available = new Map(((pool ?? []) as { topic_id: string; n: number }[]).map((r) => [r.topic_id, r.n]));
  const groups = new Map<string, PickSubject["topics"]>();
  // past papers first, then the topics under their subjects
  for (const st of [...sets.filter((x) => x.kind === "pyq"), ...sets.filter((x) => x.kind === "topic")]) {
    const count = available.get(st.id) ?? 0;
    if (!count) continue;
    const k = st.kind === "pyq" ? "Previous year questions" : (subjOf.get(st.chapter_id ?? "") ?? "Other");
    groups.set(k, [...(groups.get(k) ?? []), { id: st.id, title: st.title, count }]);
  }
  const mine = (past ?? []) as unknown as Past[];

  return (
    <>
      {header}
      <CustomTestBuilder subjects={[...groups.entries()].map(([name, topics]) => ({ name, topics }))} />
      {mine.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Your recent mocks</h2>
          <ul className="divide-y divide-b2-divider overflow-hidden rounded-[20px] border border-b2-border bg-b2-dark">
            {mine.map((a) => (
              <li key={a.id}>
                <Link href={`/mcq/attempt/${a.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 sm:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{a.question_sets.title}</span>
                    <span className="text-xs text-b2-pistachio">{fmtDate(a.started_at)}</span>
                  </span>
                  <span className="tabular text-sm font-semibold text-b2-caribbean">
                    {a.submitted_at ? `${Number(a.score ?? 0).toFixed(2)} / ${a.n_questions}` : "Continue"}
                  </span>
                  <ArrowRight size={16} className="flex-none text-b2-caribbean" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
