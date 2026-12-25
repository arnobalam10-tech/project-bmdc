import { Flame, TrendingUp, Trophy, Wrench } from "lucide-react";
import { Ring } from "@/components/app/CourseProgress";
import { SectionTitle } from "@/components/ui/primitives";

// Made-up numbers: this is a picture of the profile page, not a real student's record.
const SUBJECTS = [
  { name: "Gynecology", pct: 48 },
  { name: "Surgery", pct: 59 },
  { name: "Cardiology", pct: 68 },
  { name: "Basic Sciences", pct: 74 },
  { name: "Hepatology", pct: 86 },
];
const MOCKS = [38, 45, 43, 56, 61, 70, 78];

const tone = (p: number) => (p < 60 ? "bg-[#FF8A65]" : p < 75 ? "bg-[#4f8cff]" : "bg-b2-caribbean");
const card = "rounded-[20px] border border-b2-border bg-b2-dark p-4 sm:p-5";

function Tag({ icon, children, className }: { icon: React.ReactNode; children: React.ReactNode; className: string }) {
  return (
    <span className={`flex items-center gap-2 rounded-full border border-b2-border bg-b2-dark px-3.5 py-2 text-[13px] font-semibold shadow-lg sm:text-sm ${className}`}>
      {icon}
      {children}
    </span>
  );
}

/** Landing page: what a student sees about their own studying. */
export function ProgressShowcase() {
  return (
    <section id="progress" className="px-4 py-8 sm:px-6 sm:py-16 md:py-24">
      <div className="mx-auto max-w-[1000px]">
        <SectionTitle
          center
          eyebrow="Your progress, tracked"
          title={
            <>
              See how far you&apos;ve come, <em className="hl">and what to fix next.</em>
            </>
          }
          sub="Every class you watch and every MCQ you answer is counted on your profile, so you always know where to study."
        />

        <div className="mt-6 flex flex-wrap justify-center gap-2 sm:mt-10">
          <Tag className="-rotate-2" icon={<Flame size={16} className="text-[#FF8A65]" />}>12-day study streak</Tag>
          <Tag className="rotate-1" icon={<Trophy size={16} className="text-[#4f8cff]" />}>Mock leaderboard</Tag>
          <Tag className="-rotate-1" icon={<Wrench size={16} className="text-b2-meadow" />}>Fix your mistakes</Tag>
        </div>

        {/* the picture itself */}
        <figure className="mt-4 rounded-[28px] border border-b2-border bg-b2-black p-2.5 shadow-[0_30px_80px_-20px_rgba(79,140,255,.35)] sm:rounded-[36px] sm:p-4">
          <div role="img" aria-label="Example profile page with progress rings, subject-wise accuracy and mock exam scores">
            <div className="flex items-center gap-3 px-2 py-2 sm:px-3">
              <span className="grid size-10 flex-none place-items-center rounded-full bg-b2-pine font-semibold text-b2-meadow">Dr</span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="font-semibold">Your profile</p>
                <p className="text-[13px] text-b2-pistachio">April 2027 batch</p>
              </div>
              <span className="rounded-full border border-b2-border px-3 py-1 text-xs text-b2-pistachio">Example</span>
            </div>

            <div className="mt-2 grid gap-2.5 sm:gap-3 md:grid-cols-2">
              <div className={`${card} grid grid-cols-2 gap-2 text-center md:col-span-2`}>
                <div className="flex flex-col items-center">
                  <Ring id="show-video" done={64} total={100} from="var(--color-b2-frog)" to="var(--color-b2-caribbean)" label="Classes watched" compact />
                  <p className="mt-3 text-sm font-semibold sm:text-base">Classes watched</p>
                  <p className="tabular text-[13px] text-b2-pistachio">58h 20m</p>
                </div>
                <div className="flex flex-col items-center">
                  <Ring id="show-mcq" done={72} total={100} from="#4f7dff" to="#38cfe8" label="MCQs completed" compact />
                  <p className="mt-3 text-sm font-semibold sm:text-base">MCQs completed</p>
                  <p className="tabular text-[13px] text-b2-pistachio">76% accuracy</p>
                </div>
              </div>

              <div className={card}>
                <p className="font-semibold">Subject-wise accuracy</p>
                <p className="text-[13px] text-b2-pistachio">Weakest first</p>
                <ul className="mt-4 space-y-3">
                  {SUBJECTS.map((s) => (
                    <li key={s.name}>
                      <div className="mb-1 flex justify-between text-[13px] sm:text-sm">
                        <span>{s.name}</span>
                        <span className="tabular text-b2-pistachio">{s.pct}%</span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-b2-pine">
                        <div className={`h-full rounded-full ${tone(s.pct)}`} style={{ width: `${s.pct}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={`${card} flex flex-col`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">Mock score history</p>
                    <p className="text-[13px] text-b2-pistachio">Real exam marking</p>
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-b2-pine px-2.5 py-1 text-xs font-semibold text-b2-meadow">
                    <TrendingUp size={14} /> 78%
                  </span>
                </div>
                <div className="mt-4 flex min-h-36 flex-1 items-end gap-2 border-b border-b2-divider">
                  {MOCKS.map((m, i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded-t-lg bg-gradient-to-t from-[#4f7dff] to-[#38cfe8] ${i === MOCKS.length - 1 ? "" : "opacity-50"}`}
                      style={{ height: `${m}%` }}
                    />
                  ))}
                </div>
                <p className="mt-2 text-center text-xs text-b2-stone">Mock 1 → Mock {MOCKS.length}</p>
              </div>
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}
