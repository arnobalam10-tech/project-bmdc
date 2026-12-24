import type { createClient } from "@/lib/supabase/server";
import type { SetSummary } from "@/components/mcq/SetRow";

type Sb = Awaited<ReturnType<typeof createClient>>;

/** Sets of a kind with question counts and the student's best exam %. */
export async function loadSets(supabase: Sb, kind?: "pyq" | "model" | "topic") {
  let q = supabase
    .from("question_sets")
    .select(
      "id,title,kind,duration_min,is_free_sample,free_count,sort,pyq_year,subject_id,chapter_id,opens_at,hide_results,results_published_at,question_set_items(count)"
    )
    // the database lets an admin read hidden sets too; student pages must not list them
    .eq("published", true)
    .order("sort")
    .order("title");
  // students' own custom mocks never belong in the shared lists
  q = kind ? q.eq("kind", kind) : q.neq("kind", "custom");
  const [{ data: sets }, { data: attempts }] = await Promise.all([
    q,
    supabase.from("attempts").select("set_id,score,n_questions").eq("mode", "exam").not("submitted_at", "is", null),
  ]);
  const best = new Map<string, number>();
  const submitted = new Set((attempts ?? []).map((a) => a.set_id));
  for (const a of attempts ?? []) {
    if (a.score === null) continue; // mock with unpublished results
    const pct = a.n_questions ? Math.round((1000 * Number(a.score)) / a.n_questions) / 10 : 0;
    best.set(a.set_id, Math.max(best.get(a.set_id) ?? -Infinity, pct));
  }
  return (sets ?? []).map((s) => ({
    id: s.id,
    title: s.title,
    kind: s.kind,
    duration_min: s.duration_min,
    is_free_sample: s.is_free_sample,
    free_count: (s.free_count as number) ?? 0,
    count: (s.question_set_items as unknown as { count: number }[])[0]?.count ?? 0,
    best: best.get(s.id) ?? null,
    opens_at: (s.opens_at as string | null) ?? null,
    hide_results: !!s.hide_results,
    results_published: !!s.results_published_at,
    submitted: submitted.has(s.id),
    subject_id: s.subject_id as string | null,
    chapter_id: s.chapter_id as string | null,
    sort: s.sort as number,
  })) as (SetSummary & { subject_id: string | null; chapter_id: string | null; sort: number })[];
}

/** Distinct questions a free account can open across all sets (sets overlap: papers vs chapters). */
export async function freeQuestionCount(
  supabase: Sb,
  allSets: { id: string; free_count: number; is_free_sample: boolean; count: number; hide_results?: boolean }[]
) {
  const sets = allSets.filter((s) => !s.hide_results); // scheduled mocks don't count as practice questions
  const maxFree = Math.max(0, ...sets.map((s) => (s.is_free_sample ? s.count : s.free_count)));
  if (!maxFree) return 0;
  const { data } = await supabase.from("question_set_items").select("set_id,question_id,position").lte("position", maxFree);
  const limit = new Map(sets.map((s) => [s.id, s.is_free_sample ? s.count : s.free_count]));
  const ids = new Set<string>();
  for (const r of data ?? []) if (r.position <= (limit.get(r.set_id) ?? 0)) ids.add(r.question_id);
  return ids.size;
}
