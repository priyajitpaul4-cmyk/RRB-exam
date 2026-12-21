import Link from "next/link";
import { EXAMS, EXAM_LIST } from "@/lib/syllabus";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Exam Pattern & Marks Distribution",
  description:
    "Verified RRB Technician Grade III (CEN 02/2025) and RRB NTPC Undergraduate (CEN 07/2025) examination pattern — stages, subjects, questions, marks, duration, negative marking and selection process.",
};

export default async function ExamPatternPage({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string }>;
}) {
  const { exam } = await searchParams;
  const active = EXAMS[exam || ""] || EXAM_LIST[0];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-navy-800 dark:text-slate-100">Exam Pattern &amp; Marks Distribution</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Verified official information for both examinations. Always confirm the latest notification on{" "}
          <a href="https://www.rrbapply.gov.in" target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-600 hover:underline">
            rrbapply.gov.in ↗
          </a>
          .
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {EXAM_LIST.map((e) => (
          <Link
            key={e.code}
            href={`/exam-pattern?exam=${e.code}`}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              e.code === active.code
                ? "bg-sky-500 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-navy-900 dark:text-slate-300"
            }`}
          >
            {e.name}
          </Link>
        ))}
      </div>

      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">{active.notification}</p>
            <h2 className="mt-1 text-lg font-bold text-navy-800 dark:text-slate-100">{active.name}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{active.tagline}</p>
          </div>
          <div className="flex gap-2">
            <Link href="/calculator" className="btn-secondary text-xs">🧮 Marks Calculator</Link>
            <Link href="/mock" className="btn-primary text-xs">Take a mock →</Link>
          </div>
        </div>

        {active.stages.map((stage) => (
          <div key={stage.key} className="mt-6">
            <h3 className="font-semibold text-slate-700 dark:text-slate-200">{stage.title}</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400 dark:border-navy-800">
                    <th className="py-2 pr-3">Subject</th>
                    <th className="py-2 pr-3 text-right">Questions</th>
                    <th className="py-2 pr-3 text-right">Marks</th>
                    <th className="py-2 pr-3 text-right">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {stage.sections.map((s) => (
                    <tr key={s.name} className="border-b border-slate-100 dark:border-navy-900">
                      <td className="py-2 pr-3 font-medium">{s.name}</td>
                      <td className="py-2 pr-3 text-right">{s.questions}</td>
                      <td className="py-2 pr-3 text-right">{s.marks}</td>
                      <td className="py-2 pr-3 text-right text-slate-400">{Math.round((s.marks / stage.marks) * 100)}%</td>
                    </tr>
                  ))}
                  <tr className="font-bold text-navy-700 dark:text-sky-300">
                    <td className="py-2 pr-3">Total</td>
                    <td className="py-2 pr-3 text-right">{stage.questions}</td>
                    <td className="py-2 pr-3 text-right">{stage.marks}</td>
                    <td className="py-2 pr-3 text-right">100%</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Visual marks distribution */}
            <div className="mt-4">
              <p className="label">Marks distribution</p>
              <div className="mt-2 flex h-5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800" role="img" aria-label="Marks distribution by subject">
                {stage.sections.map((s, i) => {
                  const colors = ["bg-sky-500", "bg-emerald-500", "bg-amber-500", "bg-violet-500"];
                  return <div key={s.name} className={colors[i % colors.length]} style={{ width: `${(s.marks / stage.marks) * 100}%` }} title={`${s.name}: ${s.marks} marks`} />;
                })}
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                {stage.sections.map((s, i) => {
                  const colors = ["bg-sky-500", "bg-emerald-500", "bg-amber-500", "bg-violet-500"];
                  return (
                    <span key={s.name}>
                      <span className={`mr-1 inline-block h-2 w-2 rounded-full ${colors[i % colors.length]}`} />
                      {s.name} — {s.marks} marks
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-navy-900">
                <div className="text-2xl font-black text-navy-700 dark:text-sky-300">{stage.durationMin} min</div>
                <div className="text-[11px] text-slate-400">Duration</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-navy-900">
                <div className="text-2xl font-black text-navy-700 dark:text-sky-300">−{stage.negativeMark}</div>
                <div className="text-[11px] text-slate-400">Per wrong answer</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-navy-900">
                <div className="text-2xl font-black text-navy-700 dark:text-sky-300">+1</div>
                <div className="text-[11px] text-slate-400">Per correct answer</div>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-slate-100 p-4 dark:border-navy-800">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Selection process &amp; rules</p>
              <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-500 dark:text-slate-400">
                {stage.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          </div>
        ))}

        <div className="mt-6 rounded-xl bg-sky-50 p-4 dark:bg-sky-500/10">
          <p className="text-sm font-semibold text-sky-800 dark:text-sky-300">Qualifying marks</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {active.qualifying.map((q) => (
              <span key={q.category} className="badge bg-white text-navy-700 dark:bg-navy-900 dark:text-sky-300">
                {q.category}: {q.pct}%
              </span>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-sky-700/70 dark:text-sky-300/70">Qualifying marks are the minimum to be considered — final selection depends on merit and vacancies.</p>
        </div>

        {active.statusNote && (
          <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            ⚠️ {active.statusNote}
          </p>
        )}
        <p className="mt-3 text-xs text-slate-400">{active.empirical}</p>
      </section>

      <section className="card p-5">
        <h3 className="font-semibold text-slate-700 dark:text-slate-200">Sources</h3>
        <ul className="mt-2 space-y-1.5 text-sm">
          {active.sources.map((s) =>
            s.url ? (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sky-600 hover:underline">
                  {s.label} ↗
                </a>
              </li>
            ) : (
              <li key={s.label} className="text-slate-500 dark:text-slate-400">{s.label}</li>
            )
          )}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/syllabus?exam=${active.code}`} className="btn-secondary text-xs">📖 Full syllabus →</Link>
          <Link href={`/practice?exam=${active.code}`} className="btn-primary text-xs">Start practice →</Link>
        </div>
      </section>
    </div>
  );
}
