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
  { href: "/syllabus", icon: "📖", title: "Syllabus", desc: "Subject, chapter & topic breakdown with search and completion tracking." },
  { href: "/exam-pattern", icon: "📋", title: "Exam Pattern", desc: "Stages, marks, duration, negative marking and selection process." },
  { href: "/calculator", icon: "🧮", title: "Marks Calculator", desc: "Score, negative marks, accuracy and attempt rate — instantly." },
  { href: "/ai-tutor", icon: "🧠", title: "AI Agent", desc: "Step-by-step explanations of concepts and PYQs, in plain language." },
  { href: "/practice", icon: "✍️", title: "Chapter-wise Practice", desc: "Authentic PYQs — exam → subject → chapter → start.", primary: true },
  { href: "/leaderboard", icon: "🏆", title: "Leaderboard", desc: "Server-validated public rankings, all-time, weekly and per exam." },
];

const POPULAR_CHAPTERS = [
  { name: "Percentage", exam: "RRB_TECHNICIAN_III" },
  { name: "Profit, Loss & Discount", exam: "RRB_TECHNICIAN_III" },
  { name: "Time, Speed & Distance", exam: "RRB_NTPC_UG" },
  { name: "Series", exam: "RRB_TECHNICIAN_III" },
  { name: "Coding–Decoding", exam: "RRB_NTPC_UG" },
  { name: "Physics", exam: "RRB_TECHNICIAN_III" },
];

const SECONDARY_TOOLS = [
  { href: "/revision", label: "🔁 Smart Revision" },
  { href: "/analytics", label: "📈 Analytics" },
  { href: "/planner", label: "📅 Study Planner" },
  { href: "/library", label: "🗂️ Bookmarks & Notes" },
  { href: "/challenge", label: "⚡ Daily Challenge" },
  { href: "/questions", label: "📚 Question Bank" },
  { href: "/dashboard", label: "🏠 Dashboard" },
];

export default function HomePage() {
  const announcements = getAnnouncements();
  const bank = getBankCounts();
  const tech = EXAMS.RRB_TECHNICIAN_III;
  const ntpc = EXAMS.RRB_NTPC_UG;

  return (
    <div className="space-y-10 sm:space-y-14">
      {/* ── Hero: the one decision a new student makes ─────────────────────── */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white shadow-float">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-sky-500/25 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-28 left-1/4 h-64 w-64 rounded-full bg-sky-400/15 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-sky-400/40 to-transparent" aria-hidden="true" />

        <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.05fr_1fr] lg:items-center">
          <div>
            <p className="eyebrow !text-sky-300">
              {bank.records.toLocaleString()} official PYQ records · {bank.verified.toLocaleString()} verified for practice
            </p>
            <h1 className="mt-3 text-3xl font-black leading-[1.1] tracking-tightest sm:text-4xl lg:text-[2.75rem]">
              Prepare Smart.
              <br />
              <span className="text-sky-400">Practice Better.</span>
            </h1>
            <p className="mt-4 max-w-lg text-base text-slate-300 sm:text-lg">
              Your simple companion for RRB Technician and NTPC UG preparation.
            </p>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-400">
              Every question comes from official RRB answer keys, with the official answer and its source page. No
              sign-up, no payment — pick your exam and start solving.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href="/practice" className="btn-primary btn-lg">
                Start practising →
              </Link>
              <Link
                href="/start"
                className="btn-lg inline-flex min-h-[48px] items-center rounded-lg border border-white/20 px-6 text-base font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                New here? Start here
              </Link>
            </div>
            <dl className="mt-8 grid max-w-md grid-cols-3 gap-3">
              {[
                { k: "Exams covered", v: "2" },
                { k: "Verified PYQs", v: bank.verified.toLocaleString() },
                { k: "Cost", v: "Free" },
              ].map((s) => (
                <div key={s.k} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur">
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{s.k}</dt>
                  <dd className="tnum mt-0.5 text-lg font-black text-white">{s.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Exam selection lives inside the hero: one screen, one decision. */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {[tech, ntpc].map((exam) => {
              const cbt1 = exam.stages[0];
              return (
                <Link
                  key={exam.code}
                  href={`/practice?exam=${exam.code}`}
                  className="group flex flex-col rounded-2xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur transition duration-200 hover:-translate-y-0.5 hover:border-sky-400/60 hover:bg-white/[0.12] hover:shadow-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-sky-300">{exam.notification}</p>
                      <h2 className="mt-1 text-lg font-black leading-snug text-white">{exam.name}</h2>
                    </div>
                    <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-sky-400/20 text-lg" aria-hidden="true">
                      🚂
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {cbt1.sections.slice(0, 4).map((sec) => (
                      <span
                        key={sec.name}
                        className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-200"
                      >
                        {sec.name.replace("General Intelligence and Reasoning", "Reasoning")} · {sec.questions}Q
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3">
                    <span className="text-xs text-slate-300">
                      {cbt1.questions} questions · {cbt1.durationMin} min
                    </span>
                    <span className="text-sm font-bold text-sky-300 transition group-hover:translate-x-0.5">
                      Start practice →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Six essential sections ─────────────────────────────────────────── */}
      <section aria-labelledby="six-sections">
        <div className="mb-4">
          <p className="eyebrow">Core sections</p>
          <h2 id="six-sections" className="mt-1 text-2xl font-black tracking-tight text-navy-800 dark:text-slate-100">
            Everything you need, in six sections
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Start with practice — the other five support your journey whenever you need them.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SIX_SECTIONS.map((s, i) => (
            <Link
              key={s.href + s.title}
              href={s.href}
              className={`card card-hover group flex items-start gap-3 p-4 ${
                s.primary ? "border-sky-300 bg-gradient-to-br from-sky-50 to-white dark:border-sky-500/40 dark:from-sky-500/10 dark:to-surface-dark" : ""
              }`}
            >
              <span
                className={`flex h-11 w-11 flex-none items-center justify-center rounded-xl text-xl ${
                  s.primary
                    ? "bg-gradient-to-br from-sky-400 to-navy-600 text-white shadow-soft"
                    : "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"
                }`}
                aria-hidden="true"
              >
                {s.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="tnum text-[10px] font-black uppercase tracking-widest text-slate-300 dark:text-slate-600">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="block truncate font-bold text-slate-800 group-hover:text-sky-700 dark:text-slate-100 dark:group-hover:text-sky-300">
                    {s.title}
                  </span>
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-slate-500 dark:text-slate-400">{s.desc}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Personal: continue / progress / recently practised ─────────────── */}
      <HomePersonal />

      {/* ── Quick jumps ────────────────────────────────────────────────────── */}
      <section aria-labelledby="popular" className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <p className="eyebrow">Jump in</p>
          <h2 id="popular" className="mt-1 text-lg font-bold text-navy-800 dark:text-slate-100">
            Popular chapters
          </h2>
          <p className="mt-1 text-xs text-slate-400">High-yield chapters, straight into the question bank.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {POPULAR_CHAPTERS.map((c) => (
              <Link
                key={c.name + c.exam}
                href={`/practice?exam=${c.exam}&chapter=${encodeURIComponent(c.name)}`}
                className="focusable rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 transition hover:border-sky-400 hover:text-sky-700 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300"
              >
                {c.name} →
              </Link>
            ))}
          </div>
        </div>
        <div className="card flex flex-col justify-between p-5">
          <div>
            <p className="eyebrow">Exam simulation</p>
            <h2 className="mt-1 text-lg font-bold text-navy-800 dark:text-slate-100">⏱️ Mock tests</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Full 90-minute CBT simulation with timer, question palette, mark-for-review and −1/3 negative marking.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/mock" className="btn-primary">Take a mock test →</Link>
            <Link href="/exam-pattern" className="btn-secondary">View exam pattern</Link>
          </div>
        </div>
      </section>

      {/* ── Notifications ──────────────────────────────────────────────────── */}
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
              <article key={a.id} className="card card-hover p-4">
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

      {/* ── Secondary tools: present, but visually quiet ───────────────────── */}
      <section aria-labelledby="more-power" className="surface-muted p-5 sm:p-6">
        <p id="more-power" className="eyebrow !text-slate-400 dark:!text-slate-500">
          More tools when you&apos;re ready — all optional
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Progress tracking, mistake review, bookmarks and mocks live here. Nothing here is required to practise.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {SECONDARY_TOOLS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="focusable rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 transition hover:border-sky-400 hover:text-sky-700 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300"
            >
              {l.label}
            </Link>
          ))}
          <Link
            href="/more"
            className="focusable rounded-full border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300"
          >
            All sections →
          </Link>
        </div>
      </section>
    </div>
  );
}
