import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Lock, PlayCircle, Video } from "lucide-react";
import { btn } from "@/components/ui/Button";
import { requireUser } from "@/lib/access";
import { getSettings } from "@/lib/settings";
import { numberedSchedule } from "@/lib/schedule";
import { fmtDate, fmtDateTime, fmtTime, isPast } from "@/lib/format";
import { LiveSessionCard, type LiveSession } from "@/components/app/LiveSessionCard";
import { EnrollButton } from "@/components/enroll/Enroll";
import { RecordingGroup } from "@/components/app/RecordingGroup";
import { Card, EmptyState, PageHeader, Pill } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Classes" };

type Rec = { id: string; title: string; duration_sec: number; class_code: string | null; is_free_sample: boolean; sort: number; chapter_id: string | null };
type Chapter = { id: string; name: string; sort: number; subjects: { name: string; sort: number } | null };

/** The class numbers a recording covers: "C3" → [3], "C5-6" → [5, 6], old style "W2C1" → [4]. */
function classNumbers(code: string | null) {
  const m = code?.match(/^(?:W(\d+))?C(\d+)(?:-(\d+))?$/);
  if (!m) return [];
  const offset = m[1] ? (Number(m[1]) - 1) * 3 : 0;
  const first = offset + Number(m[2]);
  const last = m[3] ? offset + Number(m[3]) : first;
  return Array.from({ length: Math.max(last - first + 1, 1) }, (_, i) => first + i);
}

function classLabel(code: string | null) {
  const n = classNumbers(code);
  return n.length ? `Class ${n.length > 1 ? `${n[0]}–${n[n.length - 1]}` : n[0]} · ` : "";
}

export default async function ClassesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "next" } = await searchParams;
  const { supabase, profile, full } = await requireUser();
  const s = await getSettings();

  const tabs = (
    <div className="sticky top-14 z-20 -mx-4 mb-6 border-b border-b2-border bg-b2-black/90 px-4 backdrop-blur-md md:top-0 md:mx-0 md:px-0">
      <div className="flex gap-6">
        {[
          ["next", "Next class"],
          ["recorded", "Recorded classes"],
          ["schedule", "Schedule"],
        ].map(([key, label]) => (
          <Link
            key={key}
            href={`/classes?tab=${key}`}
            className={`-mb-px flex min-h-12 items-center border-b-2 font-medium ${
              tab === key ? "border-b2-caribbean text-b2-flash" : "border-transparent text-b2-pistachio hover:text-b2-flash"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  );

  if (tab === "schedule") {
    const [{ data: sData }, { data: rData }] = await Promise.all([
      supabase.rpc("get_live_sessions", { p_include_past: true }),
      supabase.from("recordings").select("id,class_code"),
    ]);
    const dated = ((sData ?? []) as LiveSession[])
      .filter((s) => s.class_no)
      .sort((a, b) => (a.class_no ?? 0) - (b.class_no ?? 0));
    const recByClass = new Map((rData ?? []).flatMap((r) => classNumbers(r.class_code).map((no) => [no, r.id as string] as const)));
    // Topics already given a date. "GIT" on the poster is the curriculum's Gastroenterology class.
    const datedTopics = new Set(dated.flatMap((s) => (s.title.startsWith("GIT") ? [s.title, "Gastroenterology"] : [s.title])));
    // Classes that have no date yet: the rest of the curriculum, numbered after the dated ones.
    let n = dated.reduce((m, s) => Math.max(m, s.class_no ?? 0), 0);
    const later = numberedSchedule()
      .map((g) => ({ subject: g.subject, classes: g.classes.filter((c) => !datedTopics.has(c.topic)).map((c) => ({ ...c, n: ++n })) }))
      .filter((g) => g.classes.length);
    const datedRow = (s: LiveSession) => {
      const no = s.class_no ?? 0;
      const done = isPast(s.starts_at, s.duration_min * 60_000);
      const recId = recByClass.get(no);
      const day = new Date(s.starts_at);
      return (
        <li key={s.id} className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
          <span className="grid size-12 flex-none place-items-center rounded-2xl bg-b2-pine text-center leading-none text-b2-caribbean">
            <span>
              <span className="tabular block text-lg font-semibold">{fmtDate(day, { day: "numeric", month: undefined, year: undefined })}</span>
              <span className="block text-[10px] font-semibold uppercase tracking-wider">{fmtDate(day, { day: undefined, month: "short", year: undefined })}</span>
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{s.title}</span>
            <span className="text-xs text-b2-pistachio">
              {fmtDate(day, { weekday: "long", day: undefined, month: undefined, year: undefined })} · {fmtTime(s.starts_at)}
              {s.teacher ? ` · ${s.teacher}` : ""} · Class {no}
            </span>
          </span>
          {done ? (
            full && recId ? (
              <Link href={`/classes/${recId}`} className={btn("secondary", "sm")}>
                <PlayCircle size={16} /> Watch recording
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-b2-caribbean">
                <CheckCircle2 size={18} /> Done
              </span>
            )
          ) : full && s.meet_url ? (
            <a href={s.meet_url} target="_blank" rel="noopener noreferrer" className={btn("primary", "sm")}>
              <Video size={16} /> Google Meet
            </a>
          ) : (
            <Pill tone="stone">
              {!full && <Lock size={12} className="mr-1 inline" />}Upcoming
            </Pill>
          )}
        </li>
      );
    };

    return (
      <>
        <PageHeader
          title="Course schedule"
          sub={`${n} live online classes, 3 a week on Google Meet, 8–10 PM Bangladesh time. April 2027 batch, ${isPast("2026-12-01") ? "started" : "starting"} 1 December.`}
        />
        {tabs}
        <div className="space-y-6">
          {!full && (
            <div className="flex flex-wrap items-center gap-3 rounded-[20px] border border-b2-border bg-b2-dark p-4">
              <Lock size={18} className="text-b2-pistachio" />
              <p className="flex-1 text-sm">Class links and recordings are for enrolled students.</p>
              <EnrollButton s={s} email={profile.email ?? ""} />
            </div>
          )}
          {dated.length > 0 && (
            <ol className="divide-y divide-b2-divider overflow-hidden rounded-[20px] border border-b2-border bg-b2-dark">{dated.map(datedRow)}</ol>
          )}
          {later.length > 0 && (
            <h2 className="pt-2 text-lg font-semibold">Upcoming classes</h2>
          )}
          {later.map((g) => (
            <section key={g.subject}>
              <h3 className="mb-3 flex items-baseline justify-between text-sm font-semibold uppercase tracking-[0.14em] text-b2-caribbean">
                {g.subject}
                <span className="text-xs font-medium normal-case tracking-normal text-b2-pistachio">{g.classes.length} classes</span>
              </h3>
              <ol className="divide-y divide-b2-divider overflow-hidden rounded-[20px] border border-b2-border bg-b2-dark">
                {g.classes.map((c) => (
                  <li key={c.n} className="flex min-h-14 items-center gap-4 px-4 py-3 sm:px-5">
                    <span className="tabular grid size-12 flex-none place-items-center rounded-2xl bg-b2-pine text-sm font-semibold text-b2-caribbean">
                      {c.n}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block">{c.topic}</span>
                      <span className="text-xs text-b2-pistachio">Class {c.n}</span>
                    </span>
                    <Pill tone="stone">Upcoming</Pill>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </>
    );
  }

  if (tab !== "recorded") {
    const { data } = await supabase.rpc("get_live_sessions", { p_include_past: false });
    // full is false for unpaid students and for an admin previewing the free view: never show them a paid link
    const sessions = ((data ?? []) as LiveSession[]).map((x) =>
      !full && x.audience !== "all" ? { ...x, locked: true, meet_url: null } : x
    );
    const [next, ...upcoming] = sessions;
    return (
      <>
        <PageHeader title="Live classes" sub="3 classes a week on Google Meet. Times are Bangladesh time." />
        {tabs}
        <div className="space-y-6">
          {next ? (
            <LiveSessionCard s={next} lockedCta={<EnrollButton s={s} email={profile.email ?? ""} />} />
          ) : (
            <EmptyState title="No class scheduled yet." sub="The next class will appear here with its Google Meet link." />
          )}
          {upcoming.length > 0 && (
            <Card>
              <p className="mb-3 font-semibold">Coming up</p>
              <ul className="divide-y divide-b2-divider">
                {upcoming.map((u) => (
                  <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                    <span className="tabular w-full text-sm text-b2-caribbean sm:w-44">{fmtDateTime(u.starts_at)}</span>
                    <span className="flex-1">{u.title}</span>
                    {u.audience === "all" ? <Pill>Free</Pill> : u.locked ? <Lock size={16} className="text-b2-stone" /> : null}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </>
    );
  }

  const [recRes, chRes, progRes] = await Promise.all([
    supabase.from("recordings").select("id,title,duration_sec,class_code,is_free_sample,sort,chapter_id").order("sort"),
    supabase.from("chapters").select("id,name,sort,subjects(name,sort)").order("sort"),
    supabase.from("watch_progress").select("recording_id,completed,last_position"),
  ]);
  // class order, so Part 1 comes before Part 2
  const recs = ((recRes.data ?? []) as Rec[]).sort((a, b) => (classNumbers(a.class_code)[0] ?? 0) - (classNumbers(b.class_code)[0] ?? 0));
  const chapters = (chRes.data ?? []) as unknown as Chapter[];
  const progress = new Map((progRes.data ?? []).map((p) => [p.recording_id, p]));
  const withRecs = chapters.filter((c) => recs.some((r) => r.chapter_id === c.id));
  const bySubject = new Map<string, Chapter[]>();
  for (const c of withRecs) {
    const k = c.subjects?.name ?? "Other";
    bySubject.set(k, [...(bySubject.get(k) ?? []), c]);
  }

  const intro = recs.filter((r) => !r.chapter_id);
  const item = (r: Rec) => {
    const open = full || r.is_free_sample;
    const p = progress.get(r.id);
    return (
      <li key={r.id}>
        <Link
          href={`/classes/${r.id}`}
          className="flex min-h-16 items-center gap-4 px-5 py-3 hover:bg-white/[.03]"
        >
          {open ? (
            p?.completed ? (
              <CheckCircle2 className="flex-none text-b2-caribbean" size={24} />
            ) : (
              <PlayCircle className="flex-none text-b2-meadow" size={24} />
            )
          ) : (
            <Lock className="flex-none text-b2-stone" size={22} />
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate">{r.title}</span>
            <span className="text-xs text-b2-pistachio">
              {classLabel(r.class_code)}
              {r.duration_sec ? `${Math.round(r.duration_sec / 60)} min` : ""}
            </span>
          </span>
          {r.is_free_sample && !full && <Pill>Free</Pill>}
        </Link>
      </li>
    );
  };

  return (
    <>
      <PageHeader title="Recorded classes" sub="Every class, chapter by chapter. Rewatch any time." />
      {tabs}
      {recs.length === 0 ? (
        <EmptyState title="Recordings will appear here after each class." sub={`The batch ${isPast("2026-12-01") ? "started" : "starts"} on 1 December. Your first class recording lands right after the first live class.`} />
      ) : (
        <div className="space-y-8">
          {intro.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-b2-caribbean">Start here</h2>
              <ul className="divide-y divide-b2-divider overflow-hidden rounded-[20px] border border-b2-border bg-b2-dark">
                {intro.map(item)}
              </ul>
            </section>
          )}
          {[...bySubject.entries()].map(([subject, chs]) => (
            <section key={subject}>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-b2-caribbean">{subject}</h2>
              <div className="space-y-3">
                {chs.map((c) => {
                  const list = recs.filter((r) => r.chapter_id === c.id);
                  return (
                    <RecordingGroup key={c.id} name={c.name} count={list.reduce((n, r) => n + Math.max(classNumbers(r.class_code).length, 1), 0)}>
                      {list.map(item)}
                    </RecordingGroup>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
