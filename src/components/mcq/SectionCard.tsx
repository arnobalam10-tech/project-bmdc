import Link from "next/link";
import { ProgressRing } from "./ProgressRing";

/** One MCQ section, in the same style as the Home tiles, with the student's progress in the corner. */
export function SectionCard({
  href,
  title,
  sub,
  icon,
  tone,
  progress,
}: {
  href: string;
  title: string;
  sub: string;
  /** name of a Fluent 3D icon in /public/icons/fluent */
  icon: string;
  tone: string;
  progress?: { done: number; total: number };
}) {
  return (
    <Link
      href={href}
      // phones: a flat row (icon, name, ring); wider screens: a tile like on Home
      className="group grid grid-cols-[auto_1fr_auto] content-start items-center gap-3 rounded-[20px] border border-b2-border bg-b2-dark p-4 transition-colors hover:border-b2-caribbean/50 active:scale-[0.99] sm:grid-cols-[1fr_auto] sm:items-start sm:p-5"
    >
      <span className={`grid size-14 place-items-center justify-self-start rounded-2xl ${tone}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/icons/fluent/${icon}_3d.png`} alt="" width={40} height={40} className="size-10" />
      </span>
      <span className="min-w-0 sm:order-last sm:col-span-2">
        <span className="block text-[15px] font-semibold leading-tight sm:text-base">{title}</span>
        <span className="mt-1 block text-[12.5px] leading-snug text-b2-pistachio sm:text-[13px]">{sub}</span>
      </span>
      {progress && <ProgressRing done={progress.done} total={progress.total} />}
    </Link>
  );
}
