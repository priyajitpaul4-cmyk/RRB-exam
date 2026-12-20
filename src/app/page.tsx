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
         FROM announcements ORDER BY pinned DESC, published_at DESC LIMIT 6`
      )
      .all() as Announcement[];
  } catch {
    return [];
  }
}

const FEATURES = [
  {
    icon: "🧭",
    title: "Start from zero — literally",
    text: "A guided 8-step path onboarding picks your exam and level, then hands you exactly what to do next.",
  },
  {
    icon: "🎯",
    title: "Real PYQs, page-traceable",
    text: "Every question is extracted from official RRB answer keys with source PDF and page number — never fabricated.",
  },
  {
    icon: "⏱️",
    title: "Official-pattern mock tests",
    text: "90-minute timer, question palette, mark-for-review, auto-submit and −1/3 negative marking exactly like the real CBT.",
  },
  {
    icon: "🧠",
    title: "AI Tutor in plain language",
    text: "Step-by-step explanations in beginner or advanced mode. Server-side, honest about its limits, never the answer key.",
  },
  {
    icon: "📈",
    title: "Progress you actually feel",
    text: "Accuracy, streaks and weak topics explained in simple words — with fixes, not just numbers.",
  },
  {
    icon: "🔁",
    title: "Never forget what you learned",
    text: "Spaced revision brings wrong questions back on days 1, 3, 7, 14 and 30 — exactly before you forget.",
  },
];

export default function HomePage() {
  const announcements = getAnnouncements();
  const tech = EXAMS.RRB_TECHNICIAN_III;
  const ntpc = EXAMS.RRB_NTPC_UG;

  return (
    <div className="space-y-14">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 px-6 py-14 text-white sm:px-10">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-sky-400/10 blur-3xl" />
        <div className="relative max-w-3xl">
          <span className="badge bg-sky-500/20 text-sky-300">
            Powered by official answer keys · CBT 2026 cycles
          </span>
          <h1 className="mt-4 text-3xl font-black leading-tight sm:text-5xl">
            From beginner to <span className="text-sky-400">Railway Exam Champion</span>
          </h1>
          <p className="mt-4 max-w-2xl text-slate-300 sm:text-lg">
            RRB Technician Grade III &amp; NTPC UG — learn from zero, practise 4,100+ real previous-year questions,
            take official-pattern mocks and never forget what you studied. No experience needed to start.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/onboarding" className="btn bg-sky-500 px-6 py-3 text-base font-bold text-white hover:bg-sky-400">
              Start free — set up my path →
            </Link>
            <Link
              href="/practice"
              className="btn border border-white/25 bg-white/5 px-6 py-3 text-base font-bold text-white hover:bg-white/10"
            >
              Practise PYQs now
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-6 text-sm text-slate-300">
            <span>✅ 4,100 real PYQs</span>
            <span>✅ Official −1/3 marking</span>
            <span>✅ Works offline (PWA)</span>
            <span>✅ No registration needed to start</span>
          </div>
        </div>
      </section>

      {/* Zero-experience quick start */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-sky-200 bg-sky-50 p-5 sm:flex-row sm:items-center dark:border-sky-500/30 dark:bg-sky-500/10">
        <div>
          <p className="font-bold text-navy-800 dark:text-sky-200">Never prepared for a railway exam before? Start here.</p>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
            8 simple steps — understand the exam → syllabus → subject → topic → PYQs → mock → mistakes → improve.
          </p>
        </div>
        <Link href="/start" className="btn-primary flex-none">Beginner&apos;s guide →</Link>
      </section>

      {/* Exams */}
      <section>
        <h2 className="mb-4 text-xl font-bold text-navy-800 dark:text-slate-100">Choose your exam</h2>
        <div className="grid gap-5 md:grid-cols-2">
          {[tech, ntpc].map((exam) => {
            const cbt1 = exam.stages[0];
            const ur = exam.qualifying.find((q) => q.category.startsWith("UR"))?.pct ?? 40;
            return (
              <Link
                key={exam.code}
                href={`/syllabus?exam=${exam.code}`}
                className="card group p-6 transition hover:-translate-y-0.5 hover:border-sky-400"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
                      {exam.notification}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-navy-800 group-hover:text-sky-700 dark:text-slate-100">
                      {exam.name}
                    </h3>
                  </div>
                  <span className="badge bg-navy-50 text-navy-600 dark:bg-navy-800 dark:text-sky-300">
                    {cbt1.questions} Q · {cbt1.durationMin} min
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                  {cbt1.sections.slice(0, 3).map((s) => (
                    <div key={s.name} className="rounded-lg bg-slate-50 py-2 dark:bg-navy-900">
                      <div className="font-bold text-navy-700 dark:text-sky-300">{s.questions}</div>
                      <div className="mt-0.5 text-slate-500 dark:text-slate-400">{s.name}</div>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                  Negative marking {cbt1.negativeMark} · Qualifying {ur}% (UR/EWS) · {exam.stages.length} stage
                  {exam.stages.length > 1 ? "s" : ""} CBT
                </p>
                <span className="mt-3 inline-block text-sm font-semibold text-sky-600 dark:text-sky-400">
                  View syllabus &amp; pattern →
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Announcements */}
      {announcements.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-navy-800 dark:text-slate-100">Notifications &amp; updates</h2>
            <Link href="/announcements" className="text-sm font-semibold text-sky-600 hover:underline">
              View all →
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {announcements.map((a) => (
              <article key={a.id} className="card p-4">
                <div className="flex items-center gap-2">
                  <span className="badge bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                    {a.kind.replace("_", " ")}
                  </span>
                  {a.event_date && (
                    <span className="text-xs font-medium text-slate-400">📅 {a.event_date}</span>
                  )}
                </div>
                <h3 className="mt-2 font-semibold text-slate-800 dark:text-slate-100">{a.title}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{a.body}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Features */}
      <section>
        <h2 className="mb-4 text-xl font-bold text-navy-800 dark:text-slate-100">Powerful features, beginner-simple experience</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-5">
              <div className="text-2xl">{f.icon}</div>
              <h3 className="mt-2 font-semibold text-slate-800 dark:text-slate-100">{f.title}</h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="rounded-2xl bg-sky-500 px-6 py-10 text-center text-white">
        <h2 className="text-2xl font-black">Ready to test yourself?</h2>
        <p className="mx-auto mt-2 max-w-xl text-sky-100">
          Jump into a full official-pattern mock — complete with timer, palette and negative marking.
        </p>
        <Link
          href="/mock"
          className="btn mt-5 bg-white px-8 py-3 text-base font-bold text-sky-700 hover:bg-sky-50"
        >
          Start Mock Test
        </Link>
      </section>
    </div>
  );
}
