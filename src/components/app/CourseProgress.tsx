import Link from "next/link";
import { CirclePlay, ListChecks, Wrench } from "lucide-react";
import { btn } from "@/components/ui/Button";

export type CourseStats = {
  video_total_sec: number;
  video_watched_sec: number;
  classes_total: number;
  classes_completed: number;
  mcq_total: number;
  mcq_done: number;
  options_correct: number;
  options_answered: number;
};

/** Never shows 100% until every bit is done, nor 0% once something is. */
function percent(done: number, total: number) {
  if (!total || done <= 0) return "0%";
  if (done >= total) return "100%";
  const p = (100 * done) / total;
  return p < 1 ? "<1%" : `${Math.floor(p)}%`;
}

const hrs = (sec: number) => {
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (m === 60) return `${h + 1}h`;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
};

export function Ring({ id, done, total, from, to, label, compact = false }: { id: string; done: number; total: number; from: string; to: string; label: string; compact?: boolean }) {
  const r = 62;
  const c = 2 * Math.PI * r;
  const share = total ? Math.min(done / total, 1) : 0;
  return (
    <div className={`relative grid place-items-center ${compact ? "size-32 sm:size-44" : "size-40 sm:size-44"}`} role="img" aria-label={`${label}: ${percent(done, total)}`}>
      <svg viewBox="0 0 160 160" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: from }} />
            <stop offset="100%" style={{ stopColor: to }} />
          </linearGradient>
        </defs>
        {/* dial ticks around the track */}
        <circle cx="80" cy="80" r="75" fill="none" strokeWidth="3" strokeDasharray="1.5 6.35" className="stroke-b2-basil" />
        <circle cx="80" cy="80" r={r} fill="none" strokeWidth="13" className="stroke-b2-pine" />
        {share > 0 && (
          <circle
            cx="80"
            cy="80"
            r={r}
            fill="none"
            strokeWidth="13"
            strokeLinecap="round"
            stroke={`url(#${id})`}
            className="ring-fill"
            style={{ strokeDasharray: c, strokeDashoffset: c * (1 - Math.max(share, 0.015)), ["--ring-len" as string]: c, filter: `drop-shadow(0 0 5px ${from})` }}
          />
        )}
      </svg>
      <span className={`tabular font-semibold tracking-[-0.03em] ${compact ? "text-[28px] sm:text-4xl" : "text-4xl"}`}>{percent(done, total)}</span>
    </div>
  );
}

function Panel({ icon, title, ring, main, action }: { icon: React.ReactNode; title: string; ring: React.ReactNode; main: string | null; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-b2-border bg-b2-black/40 p-5 text-center">
      <p className="mb-4 flex items-center gap-2 font-medium">
        {icon}
        {title}
      </p>
      {ring}
      {main && <p className="tabular mt-4 text-lg font-semibold">{main}</p>}
      {action && <div className="mt-4 w-full">{action}</div>}
    </div>
  );
}

/** The two course-wide rings: on a student's profile, and (read only) on their page in the admin panel. */
export function CourseProgress({ stats, admin = false }: { stats: CourseStats; admin?: boolean }) {
  const accuracy = stats.options_answered ? Math.round((100 * stats.options_correct) / stats.options_answered) : null;
  const { video_total_sec: vt, video_watched_sec: vw, mcq_total: qt, mcq_done: qd } = stats;
  return (
    <section className="rounded-[20px] border border-b2-border bg-b2-dark p-4 sm:p-6">
      <p className="font-semibold">{admin ? "Course progress" : "Your course progress"}</p>
      {!admin && <p className="mt-1 text-sm text-b2-pistachio">Fill both rings before exam day.</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Panel
          icon={<CirclePlay size={18} className="text-b2-caribbean" />}
          title="Classes watched"
          ring={<Ring id="ring-video" done={vw} total={vt} from="var(--color-b2-frog)" to="var(--color-b2-caribbean)" label="Class hours watched" />}
          main={`${hrs(vw)} watched`}
        />
        <Panel
          icon={<ListChecks size={18} className="text-[#4f8cff]" />}
          title="MCQs completed"
          ring={<Ring id="ring-mcq" done={qd} total={qt} from="#4f7dff" to="#38cfe8" label="MCQs completed" />}
          main={accuracy !== null ? `${accuracy}% accuracy` : null}
          action={
            !admin && (
              <Link href="/mistakes" className={btn("secondary", "md", "w-full")}>
                <Wrench size={16} /> Fix my mistakes
              </Link>
            )
          }
        />
      </div>
    </section>
  );
}
