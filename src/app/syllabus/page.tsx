import Link from "next/link";
import { EXAMS, EXAM_LIST } from "@/lib/syllabus";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Official Syllabus & Exam Pattern",
  description:
    "Verified RRB Technician Grade III (CEN 02/2025) and RRB NTPC Undergraduate (CEN 07/2025) CBT pattern, marking scheme, qualifying marks and complete chapter-wise syllabus with sources.",
};

export default async function SyllabusPage({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string }>;
}) {
  const { exam } = await searchParams;
  const active = EXAMS[exam || ""] || EXAM_LIST[0];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-navy-100 bg-navy-50 px-5 py-4 text-sm text-navy-900 dark:border-navy-800 dark:bg-navy-900/60 dark:text-slate-200">
        <p className="font-bold">📖 How to use this page (especially if you&apos;re new)</p>
        <ol className="mt-1.5 list-inside list-decimal space-y-0.5 text-[13px] text-slate-600 dark:text-slate-300">
          <li><b>First</b>, understand your exam&apos;s pattern and marking scheme — that&apos;s 2 minutes and tells you where marks come from.</li>
          <li><b>Then</b>, scan the syllabus section by section — heavier sections (like General Science, 40 questions) deserve more daily time.</li>
          <li><b>Finally</b>, start practising PYQs chapter by chapter — every chapter card links straight into the question bank.</li>
        </ol>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-800 dark:text-slate-100">Syllabus &amp; Exam Pattern</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Cross-checked against official notifications — sources cited on every block.
          </p>
        </div>
        <div className="flex gap-2">
          {EXAM_LIST.map((e) => (
            <Link
              key={e.code}
              href={`/syllabus?exam=${e.code}`}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                e.code === active.code
                  ? "bg-sky-500 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-navy-900 dark:text-slate-300"
              }`}
            >
              {e.shortName}
            </Link>
          ))}
        </div>
      </div>

      {/* Pattern card */}
      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
              {active.notification}
            </p>
            <h2 className="mt-1 text-lg font-bold text-navy-800 dark:text-slate-100">{active.name}</h2>
            <p className="text-sm text-slate-500">{active.tagline}</p>
          </div>
          <Link href="/mock" className="btn-primary">
            Take a mock →
          </Link>
        </div>

        {active.stages.map((stage) => (
          <div key={stage.key} className="mt-5">
            <h3 className="mb-2 font-semibold text-slate-700 dark:text-slate-200">{stage.title}</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400 dark:border-navy-800">
                    <th className="py-2 pr-3">Section</th>
                    <th className="py-2 pr-3 text-right">Questions</th>
                    <th className="py-2 pr-3 text-right">Marks</th>
                  </tr>
                </thead>
                <tbody>
                  {stage.sections.map((s) => (
                    <tr key={s.name} className="border-b border-slate-100 dark:border-navy-900">
                      <td className="py-2 pr-3 font-medium">{s.name}</td>
                      <td className="py-2 pr-3 text-right">{s.questions}</td>
                      <td className="py-2 pr-3 text-right">{s.marks}</td>
                    </tr>
                  ))}
                  <tr className="font-bold text-navy-700 dark:text-sky-300">
                    <td className="py-2 pr-3">Total</td>
                    <td className="py-2 pr-3 text-right">{stage.questions}</td>
                    <td className="py-2 pr-3 text-right">{stage.marks}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-3 text-center dark:bg-navy-900">
                <div className="text-lg font-black text-navy-700 dark:text-sky-300">{stage.durationMin} min</div>
                <div className="text-[11px] text-slate-400">Duration</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 text-center dark:bg-navy-900">
                <div className="text-lg font-black text-navy-700 dark:text-sky-300">−{stage.negativeMark}</div>
                <div className="text-[11px] text-slate-400">Per wrong answer</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 text-center dark:bg-navy-900">
                <div className="text-lg font-black text-navy-700 dark:text-sky-300">1 / correct</div>
                <div className="text-[11px] text-slate-400">Marking</div>
              </div>
            </div>
            <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-slate-500 dark:text-slate-400">
              {stage.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>
        ))}

        <div className="mt-5 rounded-lg bg-sky-50 p-4 dark:bg-sky-500/10">
          <p className="text-sm font-semibold text-sky-800 dark:text-sky-300">Qualifying marks</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {active.qualifying.map((q) => (
              <span key={q.category} className="badge bg-white text-navy-700 dark:bg-navy-900 dark:text-sky-300">
                {q.category}: {q.pct}%
              </span>
            ))}
          </div>
        </div>

        {active.statusNote && (
          <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            ⚠️ {active.statusNote}
          </p>
        )}
        <p className="mt-3 text-xs text-slate-400">Empirical check: {active.empirical}</p>
      </section>

      {/* Syllabus */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">Complete syllabus</h2>
        {active.syllabus.map((sec) => (
          <div key={sec.key} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-bold text-navy-700 dark:text-sky-300">{sec.title}</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{sec.guidance}</p>
              </div>
              <Link href={`/practice?exam=${active.code}&mode=subject&section=${encodeURIComponent(sec.title)}`} className="btn-secondary flex-none text-xs">
                Practise {sec.title.split(" ")[0]} PYQs →
              </Link>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sec.chapters.map((ch) => (
                <div
                  key={ch.name}
                  className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 dark:border-navy-800 dark:bg-navy-900/60"
                >
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{ch.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {ch.topics.join(" · ")}
                  </p>
                  <Link
                    href={`/questions?chapter=${encodeURIComponent(ch.name)}`}
                    className="mt-2 inline-block text-xs font-semibold text-sky-600 hover:underline"
                  >
                    Practice this chapter →
                  </Link>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Sources */}
      <section className="card p-5">
        <h3 className="font-semibold text-slate-700 dark:text-slate-200">Sources</h3>
        <ul className="mt-2 space-y-1.5 text-sm">
          {active.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sky-600 hover:underline">
                {s.label} ↗
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-400">
          Always confirm the latest notification on rrbapply.gov.in — patterns can change between cycles.
        </p>
      </section>
    </div>
  );
}
