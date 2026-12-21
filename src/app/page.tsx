import Link from "next/link";
import { getDb } from "@/lib/db";
import { EXAMS } from "@/lib/syllabus";
import { examCounts, examCountsAll, reviewPendingCount } from "@/lib/questions";
import HomePersonal from "@/components/HomePersonal";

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

function getBankCounts(): { verified: number; records: number; pending: number } {
  try {
    const verified = examCounts().reduce((n, c) => n + c.count, 0);
    const records = examCountsAll().reduce((n, c) => n + c.count, 0);
    return { verified, records, pending: reviewPendingCount() };
  } catch {
    return { verified: 0, records: 0, pending: 0 };
  }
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

const SIX_SECTIONS = [
  { href: "/syllabus", icon: "📖", title: "Syllabus", desc: "Subject & chapter-wise syllabus for both exams" },
  { href: "/exam-pattern", icon: "📋", title: "Exam Pattern", desc: "Stages, marks, duration & negative marking" },
  { href: "/calculator", icon: "🧮", title: "Marks Calculator", desc: "Calculate your score, accuracy & attempts" },
  { href: "/ai-tutor", icon: "🧠", title: "AI Agent", desc: "Ask doubts, get step-by-step explanations" },
  { href: "/practice", icon: "✍️", title: "Chapter-wise Practice", desc: "Real PYQs — exam → subject → chapter" },
  { href: "/leaderboard", icon: "🏆", title: "Leaderboard", desc: "See top students & your rank" },
];

const POPULAR_CHAPTERS = [
  { name: "Percentage", exam: "RRB_TECHNICIAN_III" },
  { name: "Profit, Loss & Discount", exam: "RRB_TECHNICIAN_III" },
  { name: "Time, Speed & Distance", exam: "RRB_NTPC_UG" },
  { name: "Series", exam: "RRB_TECHNICIAN_III" },
  { name: "Coding–Decoding", exam: "RRB_NTPC_UG" },
  { name: "Physics", exam: "RRB_TECHNICIAN_III" },
];

export default function HomePage() {
  const announcements = getAnnouncements();
  const bank = getBankCounts();
  const tech = EXAMS.RRB_TECHNICIAN_III;
  const ntpc = EXAMS.RRB_NTPC_UG;

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 px-5 py-10 text-white sm:px-8 sm:py-12">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-sky-400/10 blur-3xl" />
        <div className="relative">
          <span className="badge bg-sky-500/20 text-sky-300">
            {bank.records.toLocaleString()} official PYQ records · {bank.verified.toLocaleString()} verified for practice
          </span>
          <h1 className="mt-3 max-w-2xl text-3xl font-black leading-tight sm:text-4xl">
            Prepare Smart. <span className="text-sky-400">Practice Better.</span>
          </h1>
          <p className="mt-3 max-w-xl text-slate-300 sm:text-lg">
            Your simple companion for RRB Technician and NTPC UG preparation.
          </p>
          <p className="mt-2 max-w-xl text-sm text-slate-400">
            Pick your exam and start solving real PYQs instantly — every question from official RRB answer keys, with the official answer and page number. No sign-up needed to begin.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/practice" className="btn-primary">Start practising →</Link>
            <Link href="/start" className="btn-secondary !bg-white/10 !text-white !border-white/20 hover:!bg-white/20">New here? Start here</Link>
          </div>
        </div>
      </section>

      {/* Select your examination */}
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

      {/* Six essential sections */}
      <section aria-labelledby="six-sections">
        <h2 id="six-sections" className="text-xl font-bold text-navy-800 dark:text-slate-100">
          Everything you need, in six sections
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Start with practice — the other sections support your journey whenever you need them.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SIX_SECTIONS.map((s) => (
            <Link key={s.href + s.title} href={s.href} className="card group flex items-start gap-3 p-4 transition hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-md">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-sky-50 text-xl dark:bg-sky-500/10" aria-hidden="true">{s.icon}</span>
              <span>
                <span className="block font-bold text-slate-800 group-hover:text-sky-700 dark:text-slate-100">{s.title}</span>
                <span className="mt-0.5 block text-xs leading-snug text-slate-500 dark:text-slate-400">{s.desc}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Personal sections — Continue / Progress / Recently practised */}
      <HomePersonal />

      {/* Popular chapters + Mock quick access */}
      <section aria-labelledby="popular" className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 id="popular" className="font-bold text-navy-800 dark:text-slate-100">Popular chapters</h2>
          <p className="mt-1 text-xs text-slate-400">Jump straight into high-yield chapters.</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {POPULAR_CHAPTERS.map((c) => (
              <Link
                key={c.name + c.exam}
                href={`/practice?exam=${c.exam}&chapter=${encodeURIComponent(c.name)}`}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-sky-400 hover:text-sky-700 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300"
              >
                {c.name} →
              </Link>
            ))}
          </div>
        </div>
        <div className="card flex flex-col justify-between p-5">
          <div>
            <h2 className="font-bold text-navy-800 dark:text-slate-100">⏱️ Mock tests</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Full 90-minute CBT simulation with timer, question palette, mark-for-review and −1/3 negative marking.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/mock" className="btn-primary text-sm">Take a mock test →</Link>
            <Link href="/exam-pattern" className="btn-secondary text-sm">View exam pattern</Link>
          </div>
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

      {/* Secondary links */}
      <section aria-labelledby="more-power" className="rounded-2xl border border-slate-100 bg-slate-50/60 p-5 dark:border-navy-800 dark:bg-navy-900/40">
        <h2 id="more-power" className="text-xs font-bold uppercase tracking-wider text-slate-400">
          More tools when you&apos;re ready — all optional
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { href: "/revision", label: "🔁 Smart Revision" },
            { href: "/analytics", label: "📈 Analytics" },
            { href: "/planner", label: "📅 Study Planner" },
            { href: "/library", label: "🗂️ Bookmarks & Notes" },
            { href: "/challenge", label: "⚡ Daily Challenge" },
            { href: "/questions", label: "📚 Question Bank" },
            { href: "/dashboard", label: "🏠 Dashboard" },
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
