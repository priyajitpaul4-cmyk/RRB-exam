import Link from "next/link";
import { getDb } from "@/lib/db";
import { EXAMS } from "@/lib/syllabus";

export const dynamic = "force-dynamic";

interface Announcement {
  id: number;
  title: string;
  body: string;
  kind: string;
  event_date: string | null;
  pinned: number;
  published_at: string;
}

function getAnnouncements(): Announcement[] {
  try {
    return getDb()
      .prepare(
        `SELECT id, title, body, kind, event_date, pinned, published_at
         FROM announcements ORDER BY pinned DESC, published_at DESC LIMIT 3`
      )
      .all() as Announcement[];
  } catch {
    return [];
  }
}

const STEPS = [
  { n: "1", label: "Select examination" },
  { n: "2", label: "Select subject" },
  { n: "3", label: "Select topic" },
  { n: "4", label: "Start practice" },
  { n: "5", label: "View solution" },
];

export default function HomePage() {
  const announcements = getAnnouncements();
  const tech = EXAMS.RRB_TECHNICIAN_III;
  const ntpc = EXAMS.RRB_NTPC_UG;

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* Hero — one decision: pick your exam */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 px-5 py-10 text-white sm:px-8 sm:py-12">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-sky-400/10 blur-3xl" />
        <div className="relative">
          <span className="badge bg-sky-500/20 text-sky-300">4,100 real previous-year questions · Official answer keys</span>
          <h1 className="mt-3 max-w-2xl text-3xl font-black leading-tight sm:text-4xl">
            Practise real RRB <span className="text-sky-400">PYQs</span> — right now
          </h1>
          <p className="mt-3 max-w-xl text-slate-300 sm:text-lg">
            Pick your exam and start instantly. Every question comes from the official RRB answer keys, with the
            official answer and page number — nothing invented.
          </p>

          {/* Step strip — the entire journey in one line */}
          <ol className="mt-5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-300 sm:text-xs" aria-label="How it works">
            {STEPS.map((s, i) => (
              <li key={s.n} className="flex items-center gap-1.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/25 text-[10px] font-black text-sky-300">
                  {s.n}
                </span>
                <span className="whitespace-nowrap">{s.label}</span>
                {i < STEPS.length - 1 && <span className="ml-1 text-slate-500" aria-hidden="true">→</span>}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Select your examination — the only choice that matters */}
      <section aria-labelledby="choose-exam">
        <h2 id="choose-exam" className="text-xl font-bold text-navy-800 dark:text-slate-100">
          Select your examination
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Two taps to your first question — no sign-up, no payment, no syllabus lectures first.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {[tech, ntpc].map((exam) => {
            const cbt1 = exam.stages[0];
            return (
              <Link
                key={exam.code}
                href={`/practice?exam=${exam.code}`}
                className="card group flex flex-col p-5 transition hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                      {exam.notification}
                    </p>
                    <h3 className="mt-1 text-lg font-black leading-snug text-navy-800 group-hover:text-sky-700 dark:text-slate-100">
                      {exam.name}
                    </h3>
                  </div>
                  <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-sky-50 text-xl dark:bg-sky-500/10" aria-hidden="true">
                    🚂
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {cbt1.sections.slice(0, 4).map((sec) => (
                    <span
                      key={sec.name}
                      className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-navy-800 dark:text-slate-300"
                    >
                      {sec.name.replace("General Intelligence and Reasoning", "Reasoning")} · {sec.questions}Q
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-navy-800">
                  <span className="text-xs text-slate-400">
                    {cbt1.questions} questions · {cbt1.durationMin} min · {cbt1.negativeMark} marking
                  </span>
                  <span className="text-sm font-bold text-sky-600 transition group-hover:translate-x-0.5 dark:text-sky-400">
                    Start practice →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Notifications — only when something is published */}
      {announcements.length > 0 && (
        <section aria-labelledby="news">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="news" className="text-lg font-bold text-navy-800 dark:text-slate-100">
              Notifications &amp; updates
            </h2>
            <Link href="/announcements" className="text-xs font-semibold text-sky-600 hover:underline">
              View all →
            </Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {announcements.map((a) => (
              <article key={a.id} className="card p-4">
                <div className="flex items-center gap-2">
                  <span className="badge bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                    {a.kind.replace("_", " ")}
                  </span>
                  {a.event_date && <span className="text-[11px] font-medium text-slate-400">📅 {a.event_date}</span>}
                </div>
                <h3 className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-100">{a.title}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{a.body}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Everything else is optional — one quiet row, not a wall of features */}
      <section aria-labelledby="more-power" className="rounded-2xl border border-slate-100 bg-slate-50/60 p-5 dark:border-navy-800 dark:bg-navy-900/40">
        <h2 id="more-power" className="text-xs font-bold uppercase tracking-wider text-slate-400">
          More power when you&apos;re ready — all optional
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { href: "/mock", label: "⏱️ Mock Tests" },
            { href: "/ai-tutor", label: "🧠 AI Tutor" },
            { href: "/revision", label: "🔁 Smart Revision" },
            { href: "/analytics", label: "📈 Analytics" },
            { href: "/planner", label: "📅 Study Planner" },
            { href: "/library", label: "🗂️ Bookmarks & Notes" },
            { href: "/challenge", label: "⚡ Daily Challenge" },
            { href: "/leaderboard", label: "🏆 Leaderboard" },
          ].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-sky-400 hover:text-sky-700 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300"
            >
              {l.label}
            </Link>
          ))}
          <Link
            href="/more"
            className="rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300"
          >
            All sections →
          </Link>
        </div>
      </section>
    </div>
  );
}
