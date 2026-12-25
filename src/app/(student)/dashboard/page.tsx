import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, Lock, SlidersHorizontal } from "lucide-react";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { requireUser } from "@/lib/access";
import { requestMeta, sendMetaEvent } from "@/lib/meta";
import { PixelEvent } from "@/components/app/MetaPixel";
import { getSettings } from "@/lib/settings";
import { firstName, greeting, taka, fmtDate, isPast } from "@/lib/format";
import { StatusBanner } from "@/components/app/StatusBanner";
import { LiveSessionCard, type LiveSession } from "@/components/app/LiveSessionCard";
import { btn } from "@/components/ui/Button";
import { WhatsAppIcon } from "@/components/brand/WhatsAppIcon";
import { EnrollButton } from "@/components/enroll/Enroll";
import { Alert } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Home" };

type Tile = { href: string; title: string; sub: string; icon: string; tone: string };

/** Microsoft Fluent Emoji 3D (MIT, github.com/microsoft/fluentui-emoji), one soft tint per tile. */
const TILES: Tile[] = [
  { href: "/mcq/pyq", title: "Past papers", sub: "BMDC questions 2017–2026", icon: "clipboard", tone: "bg-[#2CC295]/12" },
  { href: "/mcq/topic", title: "Topic-wise MCQs", sub: "Practise chapter by chapter", icon: "open_book", tone: "bg-[#5B9BFF]/12" },
  { href: "/mcq/model", title: "Mock exams", sub: "100 questions · 100 minutes", icon: "stopwatch", tone: "bg-[#F5B13D]/14" },
  { href: "/custom-test", title: "Build your own BMDC mock test", sub: "Your topics, time and marking", icon: "", tone: "bg-[#00DF81]/15" },
  { href: "/mistakes", title: "My mistakes", sub: "Re-try what you got wrong", icon: "bullseye", tone: "bg-[#FF6B6B]/12" },
  { href: "/flashcards", title: "Flashcards", sub: "Quick revision by topic", icon: "card_index", tone: "bg-[#7C9CFF]/12" },
  { href: "/classes?tab=recorded", title: "Recorded classes", sub: "Rewatch any class", icon: "clapper_board", tone: "bg-[#FF7A90]/12" },
  { href: "/notes", title: "Notes", sub: "Chapter-wise PDF notes", icon: "memo", tone: "bg-[#A98BFF]/12" },
  { href: "/classes", title: "Live classes", sub: "Google Meet links", icon: "video_camera", tone: "bg-[#00DF81]/12" },
  { href: "/classes?tab=schedule", title: "Course schedule", sub: "48 classes, week by week", icon: "spiral_calendar", tone: "bg-[#4FD1C5]/12" },
  { href: "/leaderboard", title: "Leaderboard", sub: "See where you stand", icon: "trophy", tone: "bg-[#FFB86B]/14" },
];

function Icon3D({ name, size = 40 }: { name: string; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/icons/fluent/${name}_3d.png`} alt="" width={size} height={size} style={{ width: size, height: size }} />;
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const { supabase, user, profile, status, full } = await requireUser();
  // new account (email or Google): CompleteRegistration, sent from the browser and the server with one event id
  const regId = `reg-${user.id}`;
  if (welcome) {
    const jar = await cookies();
    const { ip, ua } = requestMeta(await headers());
    after(() =>
      sendMetaEvent({
        name: "CompleteRegistration",
        eventId: regId,
        path: "/dashboard",
        user: { email: profile.email, phone: profile.phone, name: profile.full_name, externalId: user.id, fbp: jar.get("_fbp")?.value, fbc: jar.get("_fbc")?.value, ip, ua },
        extra: { content_name: welcome === "workshop" ? "Free workshop" : "Free account", status: true },
      })
    );
  }
  const [s, sessionsRes, lastAttemptRes, lastWatchRes, pendingRes, mistakesRes] = await Promise.all([
    getSettings(),
    supabase.rpc("get_live_sessions", { p_include_past: false }),
    supabase
      .from("attempts")
      .select("id, mode, submitted_at, question_sets(title)")
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("watch_progress")
      .select("recording_id, completed, recordings(title)")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    full
      ? Promise.resolve({ data: null })
      : supabase.from("orders").select("number,bkash_number").eq("status", "pending").limit(1).maybeSingle(),
    supabase.from("mistakes").select("question_id", { count: "exact", head: true }).eq("user_id", user.id).is("resolved_at", null),
  ]);
  const openMistakes = mistakesRes.count ?? 0;
  const pendingOrder = pendingRes.data as { number: number; bkash_number: string } | null;
  // the next class (or the one live now); paid links stay hidden from free users and from an admin previewing the free view
  const next = ((sessionsRes.data ?? []) as LiveSession[])
    .map((x) => (!full && x.audience !== "all" ? { ...x, locked: true, meet_url: null } : x))[0];
  const lastAttempt = lastAttemptRes.data as { id: string; mode: string; submitted_at: string | null; question_sets: { title: string } | null } | null;
  const lastWatch = lastWatchRes.data as { recording_id: string; recordings: { title: string } | null } | null;
  const resumeMcq = lastAttempt && !lastAttempt.submitted_at && lastAttempt.question_sets;
  const resumeVideo = lastWatch?.recordings;

  return (
    <div className="space-y-7">
      {welcome && <PixelEvent event="CompleteRegistration" params={{ content_name: welcome === "workshop" ? "Free workshop" : "Free account", status: true }} eventId={regId} />}

      {/* Welcome */}
      <div>
        <p className="text-b2-pistachio">{greeting()},</p>
        <h1 className="text-[28px] font-semibold tracking-[-0.02em] md:text-[34px]">Dr. {firstName(profile.full_name)} 👋</h1>
        <p className="mt-1 text-[15px] text-b2-pistachio">What would you like to study today?</p>
      </div>

      {welcome === "workshop" && (
        <Alert tone="success">You&apos;re registered for the free workshop. The Google Meet link is in the class card below.</Alert>
      )}

      {/* Hero: the next live class with a direct Google Meet link (paid), or a quiet default */}
      {next ? (
        <LiveSessionCard s={next} alwaysJoin lockedCta={<EnrollButton s={s} email={profile.email ?? ""} />} />
      ) : (
        <section className="b2-film rounded-[28px] p-5 sm:p-7">
          <span className="rounded-full bg-b2-black/40 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em]">Live classes</span>
          <h2 className="mt-3 text-[22px] font-semibold leading-snug tracking-[-0.01em] sm:text-2xl">No class scheduled right now</h2>
          <p className="mt-1.5 text-[15px] text-b2-flash/85">The next class date and its Google Meet link will appear here as soon as it&apos;s set.</p>
          <Link href="/classes?tab=schedule" className={btn("white", "lg", "mt-5 w-full sm:w-auto")}>
            <CalendarDays size={18} /> Course schedule
          </Link>
        </section>
      )}

      {/* Only shown when something needs attention: a pending order or ended access */}
      {(pendingOrder || status === "expired") && (
        <StatusBanner status={status} expires={profile.access_expires_at} s={s} email={profile.email ?? ""} pendingOrder={pendingOrder} />
      )}

      {/* Quick links */}
      <section>
        <h2 className="mb-3 text-lg font-semibold">Start studying</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {TILES.map(({ href, title, sub, icon, tone }) => (
            <Link
              key={href}
              href={href}
              className="group relative flex flex-col gap-3 rounded-[20px] border border-b2-border bg-b2-dark p-4 transition-colors hover:border-b2-caribbean/50 active:scale-[0.99] sm:p-5"
            >
              {(href === "/flashcards" || href === "/custom-test") && !full && (
                <span className="absolute right-3 top-3 grid size-7 place-items-center rounded-full bg-b2-pine text-b2-pistachio" aria-label="Locked">
                  <Lock size={14} />
                </span>
              )}
              {href === "/mistakes" && openMistakes > 0 && (
                <span className="tabular absolute right-3 top-3 rounded-full bg-[#FF6B6B] px-2.5 py-0.5 text-xs font-semibold text-white">
                  {openMistakes}
                </span>
              )}
              <span className={`grid size-14 place-items-center rounded-2xl ${tone}`}>
                {icon ? <Icon3D name={icon} /> : <SlidersHorizontal size={30} strokeWidth={2.25} className="text-b2-caribbean" />}
              </span>
              <span>
                <span className="block text-[15px] font-semibold leading-tight sm:text-base">{title}</span>
                <span className="mt-1 block text-[12.5px] leading-snug text-b2-pistachio sm:text-[13px]">{sub}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Pick up where you left off */}
      {(resumeMcq || resumeVideo) && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Continue where you left off</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {resumeMcq && (
              <Link href={`/mcq/attempt/${lastAttempt!.id}`} className="flex items-center gap-3 rounded-[20px] border border-b2-border bg-b2-dark p-3.5 hover:border-b2-caribbean/50 sm:p-4">
                <span className="grid size-11 flex-none place-items-center rounded-2xl bg-[#5B9BFF]/12">
                  <Icon3D name="open_book" size={30} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-b2-pistachio">Unfinished MCQ set</span>
                  <span className="block truncate font-medium">{lastAttempt!.question_sets!.title}</span>
                </span>
                <ArrowRight size={18} className="flex-none text-b2-caribbean" />
              </Link>
            )}
            {resumeVideo && (
              <Link href={`/classes/${lastWatch!.recording_id}`} className="flex items-center gap-3 rounded-[20px] border border-b2-border bg-b2-dark p-3.5 hover:border-b2-caribbean/50 sm:p-4">
                <span className="grid size-11 flex-none place-items-center rounded-2xl bg-[#FF7A90]/12">
                  <Icon3D name="clapper_board" size={30} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-b2-pistachio">Last watched</span>
                  <span className="block truncate font-medium">{lastWatch!.recordings!.title}</span>
                </span>
                <ArrowRight size={18} className="flex-none text-b2-caribbean" />
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Community */}
      <a
        href="/group"
        className="flex items-center gap-3 rounded-[20px] border border-[#25D366]/40 bg-[#25D366]/10 p-4 hover:bg-[#25D366]/15"
      >
        <span className="grid size-11 flex-none place-items-center rounded-2xl bg-[#25D366] text-white">
          <WhatsAppIcon size={24} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Join our WhatsApp group</span>
          <span className="block text-[13px] text-b2-pistachio">Class updates, Meet links and tips from your mentors</span>
        </span>
        <ArrowRight size={18} className="flex-none text-[#25D366]" />
      </a>

      {/* Free users: one gentle nudge at the bottom, no badge */}
      {!full && !pendingOrder && status !== "expired" && status !== "admin" && (
        <div className="flex flex-col gap-3 rounded-[20px] border border-b2-border bg-b2-dark p-4 sm:flex-row sm:items-center sm:p-5">
          <p className="flex-1 text-[15px] text-b2-pistachio">
            Unlock every class, MCQ and note with the April 2027 batch · {taka(s.offer_price)} · {isPast(s.batch_start) ? "started" : "starts"}{" "}
            {fmtDate(s.batch_start, { year: undefined })}.
          </p>
          <EnrollButton s={s} email={profile.email ?? ""} />
        </div>
      )}
    </div>
  );
}
