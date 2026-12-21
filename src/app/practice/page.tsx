"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Spinner } from "@/components/ui";

type Exam = { code: string; name: string; shortName: string; tagline: string; notification: string; count: number };
type Meta = {
  exams: Exam[];
  chapters: { section: string; chapter: string; count: number }[];
  topics: { topic: string; count: number }[];
  years: { year: string; count: number; dates: number }[];
  sections: { name: string; count: number }[];
};

const SUBJECT_LABEL: Record<string, string> = {
  Mathematics: "Mathematics",
  "General Intelligence and Reasoning": "Reasoning",
  "General Science": "General Science",
  "General Awareness": "General Awareness",
};
const SUBJECT_ICON: Record<string, string> = {
  Mathematics: "➗",
  "General Intelligence and Reasoning": "🧩",
  "General Science": "🔬",
  "General Awareness": "🌍",
};

/**
 * The primary practice flow — deliberately the whole page:
 * Select examination → Select subject → Select topic → Start practice → View solution.
 * Everything else (advanced modes) is tucked away below, collapsed by default.
 */
function PracticeWizard() {
  const router = useRouter();
  const params = useSearchParams();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [exam, setExam] = useState(params.get("exam") || "");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(20);
  const [practiceMode, setPracticeMode] = useState<"practice" | "test">("practice");
  const [topics, setTopics] = useState<{ topic: string; count: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Deep links: /practice?exam= & ?section= & ?chapter= & ?topic=
  useEffect(() => {
    const examParam = params.get("exam");
    if (examParam && ["RRB_TECHNICIAN_III", "RRB_NTPC_UG"].includes(examParam)) setExam(examParam);
    const sec = params.get("section");
    if (sec) setSubject(sec);
    const ch = params.get("chapter");
    if (ch) setChapter(ch);
    const tp = params.get("topic");
    if (tp) setTopic(tp);
  }, [params]);

  useEffect(() => {
    if (!exam) return;
    let cancelled = false;
    fetch(`/api/meta?exam=${exam}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setMeta(d);
      })
      .catch(() => {
        if (!cancelled) setMeta(null);
      });
    return () => {
      cancelled = true;
    };
  }, [exam]);

  useEffect(() => {
    if (!exam || !chapter) {
      setTopics([]);
      if (!chapter) setTopic("");
      return;
    }
    fetch(`/api/meta?exam=${exam}&chapter=${encodeURIComponent(chapter)}`)
      .then((r) => r.json())
      .then((d) => setTopics(d.topics || []))
      .catch(() => setTopics([]));
  }, [exam, chapter]);

  const chapters = (meta?.chapters || []).filter((c) => !subject || c.section === subject);
  const subjectsForExam = [...new Set((meta?.chapters || []).map((c) => c.section))];
  const questionCount = chapter
    ? chapters.find((c) => c.chapter === chapter)?.count
    : subject
      ? (meta?.sections || []).find((s) => s.name === subject)?.count
      : meta?.exams?.find((e) => e.code === exam)?.count;

  async function start() {
    if (!exam) return;
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        mode: chapter ? (topic ? "topic" : "chapter") : subject ? "subject" : "exam",
        examCode: exam,
        count,
      };
      if (subject) body.section = subject;
      if (chapter) body.chapter = chapter;
      if (topic) body.topic = topic;
      const res = await fetch("/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start session");
      sessionStorage.setItem(
        "rn_practice",
        JSON.stringify({
          attemptId: data.attemptId,
          questions: data.questions,
          startedAt: Date.now(),
          practiceMode,
        })
      );
      router.push("/practice/session");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  }

  const step = !exam ? 1 : !subject ? 2 : 3;

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-36 sm:pb-6">
      <div>
        <p className="eyebrow">Section 05</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-navy-800 dark:text-slate-100">Chapter-wise Practice</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          Real previous-year questions — pick your path and go. Instant answer with the official solution after every
          question.
        </p>
      </div>

      {/* Stepper */}
      <ol className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-400 sm:text-[11px]" aria-label="Practice steps">
        {[
          { n: 1, label: "Examination" },
          { n: 2, label: "Subject" },
          { n: 3, label: "Topic" },
        ].map((s, i) => (
          <li key={s.n} className="flex items-center gap-1 sm:gap-2">
            <span
              aria-current={step === s.n ? "step" : undefined}
              className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${
                step > s.n
                  ? "bg-emerald-500 text-white"
                  : step === s.n
                    ? "bg-sky-500 text-white"
                    : "bg-slate-200 text-slate-500 dark:bg-navy-800"
              }`}
            >
              {step > s.n ? "✓" : s.n}
            </span>
            <span className={step >= s.n ? "text-sky-700 dark:text-sky-300" : ""}>{s.label}</span>
            {i < 2 && <span className="mx-0.5 text-slate-300 dark:text-navy-700" aria-hidden="true">—</span>}
          </li>
        ))}
      </ol>

      {/* Step 1 — Examination */}
      <section aria-labelledby="step-exam">
        <p id="step-exam" className="label">① Select examination</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(meta?.exams?.length
            ? meta.exams
            : [
                { code: "RRB_TECHNICIAN_III", name: "RRB Technician Grade III", shortName: "Technician III", tagline: "", notification: "", count: 900 },
                { code: "RRB_NTPC_UG", name: "RRB NTPC Undergraduate", shortName: "NTPC UG", tagline: "", notification: "", count: 3200 },
              ]
          ).map((e) => (
            <button
              key={e.code}
              onClick={() => {
                setExam(e.code);
                setSubject("");
                setChapter("");
                setTopic("");
              }}
              aria-pressed={exam === e.code}
              className={`rounded-2xl border p-4 text-left transition ${
                exam === e.code
                  ? "border-sky-500 bg-sky-50 ring-2 ring-sky-400/50 dark:bg-sky-500/10"
                  : "border-slate-200 bg-white hover:border-sky-300 dark:border-navy-700 dark:bg-navy-900"
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="font-bold leading-snug text-slate-800 dark:text-slate-100">
                  {exam === e.code ? "✓ " : ""}
                  {e.name}
                </span>
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-sky-100 text-lg dark:bg-sky-500/15" aria-hidden="true">
                  🚂
                </span>
              </span>
              <span className="mt-2 block text-[11px] text-slate-400">
                {e.count.toLocaleString()} verified PYQs ready to practise
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Step 2 — Subject */}
      {exam && (
        <section aria-labelledby="step-subject">
          <p id="step-subject" className="label">② Select subject <span className="font-normal normal-case text-slate-400">— optional, &quot;All&quot; works too</span></p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                setSubject("");
                setChapter("");
                setTopic("");
              }}
              aria-pressed={subject === ""}
              className={`rounded-xl px-4 py-3 text-left text-sm font-bold transition ${
                subject === ""
                  ? "bg-navy-800 text-white dark:bg-sky-500"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-sky-400 dark:bg-navy-900 dark:text-slate-300 dark:ring-navy-700"
              }`}
            >
              📚 All subjects
            </button>
            {subjectsForExam.map((sec) => (
              <button
                key={sec}
                onClick={() => {
                  setSubject(sec);
                  setChapter("");
                  setTopic("");
                }}
                aria-pressed={subject === sec}
                className={`rounded-xl px-4 py-3 text-left text-sm font-bold transition ${
                  subject === sec
                    ? "bg-navy-800 text-white dark:bg-sky-500"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-sky-400 dark:bg-navy-900 dark:text-slate-300 dark:ring-navy-700"
                }`}
              >
                {SUBJECT_ICON[sec] || "📘"} {SUBJECT_LABEL[sec] || sec}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Step 3 — Topic (chapter → optional sub-topic) */}
      {exam && (
        <section aria-labelledby="step-topic">
          <p id="step-topic" className="label">③ Select topic <span className="font-normal normal-case text-slate-400">— optional</span></p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <button
              onClick={() => {
                setChapter("");
                setTopic("");
              }}
              aria-pressed={chapter === ""}
              className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                chapter === ""
                  ? "border-sky-500 bg-sky-50 text-sky-800 ring-2 ring-sky-400/40 dark:bg-sky-500/10 dark:text-sky-300"
                  : "border-slate-200 bg-white text-slate-600 hover:border-sky-300 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300"
              }`}
            >
              All chapters
            </button>
            {chapters.map((c) => (
              <button
                key={`${c.section}-${c.chapter}`}
                onClick={() => {
                  setChapter(c.chapter);
                  setTopic("");
                }}
                aria-pressed={chapter === c.chapter}
                className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                  chapter === c.chapter
                    ? "border-sky-500 bg-sky-50 text-sky-800 ring-2 ring-sky-400/40 dark:bg-sky-500/10 dark:text-sky-300"
                    : "border-slate-200 bg-white text-slate-600 hover:border-sky-300 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300"
                }`}
              >
                <span className="line-clamp-2 leading-snug">{c.chapter}</span>
                <span className="mt-0.5 block text-[10px] font-normal text-slate-400">{c.count} Qs</span>
              </button>
            ))}
          </div>

          {chapter && topics.length > 0 && (
            <div className="mt-3">
              <label className="label" htmlFor="topic-select">Narrow to a sub-topic (optional)</label>
              <select id="topic-select" className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>
                <option value="">All topics in {chapter}</option>
                {topics.map((t) => (
                  <option key={t.topic} value={t.topic}>
                    {t.topic} ({t.count})
                  </option>
                ))}
              </select>
            </div>
          )}
        </section>
      )}

      {/* Start bar — sticky on mobile so the CTA is always one thumb-tap away */}
      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>
      )}
      <div className="fixed inset-x-3 bottom-24 z-30 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-float backdrop-blur sm:static sm:inset-auto sm:z-auto sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none dark:border-navy-800 dark:bg-navy-950/95 sm:dark:bg-transparent">
        <div className="mx-auto flex max-w-3xl items-center gap-3 sm:max-w-none">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Questions</span>
            <div className="flex gap-1" role="radiogroup" aria-label="Number of questions">
              {[10, 20, 30].map((n) => (
                <button
                  key={n}
                  role="radio"
                  aria-checked={count === n}
                  onClick={() => setCount(n)}
                  className={`h-8 w-9 rounded-lg text-xs font-bold transition ${
                    count === n ? "bg-sky-500 text-white" : "bg-slate-100 text-slate-500 dark:bg-navy-800"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Mode</span>
            <div className="flex gap-1" role="radiogroup" aria-label="Practice mode">
              <button
                role="radio"
                aria-checked={practiceMode === "practice"}
                onClick={() => setPracticeMode("practice")}
                title="See the official answer after every question"
                className={`h-8 rounded-lg px-2.5 text-xs font-bold transition ${practiceMode === "practice" ? "bg-navy-800 text-white dark:bg-sky-500" : "bg-slate-100 text-slate-500 dark:bg-navy-800"}`}
              >
                Practice
              </button>
              <button
                role="radio"
                aria-checked={practiceMode === "test"}
                onClick={() => setPracticeMode("test")}
                title="Answer all questions first, see the result at the end"
                className={`h-8 rounded-lg px-2.5 text-xs font-bold transition ${practiceMode === "test" ? "bg-navy-800 text-white dark:bg-sky-500" : "bg-slate-100 text-slate-500 dark:bg-navy-800"}`}
              >
                Test
              </button>
            </div>
          </div>
          <button onClick={start} disabled={!exam || busy} className="btn-primary flex-1 py-3.5 text-base">
            {busy ? <Spinner /> : `Start ${practiceMode === "test" ? "Test" : "Practice"}${questionCount ? ` · ${Math.min(count, questionCount)} Qs` : ""} →`}
          </button>
        </div>
      </div>

      <p className="text-[11px] text-slate-400">
        After you answer each question you&apos;ll see the official solution with its source page. Practising as a guest is fully supported —
        your progress stays on this device until you register.
      </p>
    </div>
  );
}

function AdvancedModes() {
  const router = useRouter();
  const params = useSearchParams();
  const [examCode, setExamCode] = useState(params.get("exam") || "RRB_TECHNICIAN_III");
  const [meta, setMeta] = useState<Meta | null>(null);
  const [mode, setMode] = useState("exam");
  const [section, setSection] = useState("");
  const [chapter, setChapter] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [year, setYear] = useState("");
  const [count, setCount] = useState(20);
  const [practiceMode, setPracticeMode] = useState<"practice" | "test">("practice");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const m = params.get("mode");
    if (m && ["exam", "subject", "chapter", "topic", "year", "difficulty", "revision", "mistakes", "bookmarks", "custom"].includes(m)) {
      setMode(m);
    }
    const ch = params.get("chapter");
    if (ch) {
      setChapter(ch);
      setMode("chapter");
    }
    const sec = params.get("section");
    if (sec) {
      setSection(sec);
      setMode("subject");
    }
  }, [params]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/meta?exam=${examCode}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setMeta(d);
      })
      .catch(() => {
        if (!cancelled) setMeta({ exams: [], chapters: [], topics: [], years: [], sections: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [examCode]);

  const chapters = (meta?.chapters || []).filter((c) => !section || c.section === section);
  const yearsForExam = meta?.years || [];

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, unknown> = { mode, count };
      if (["exam", "year", "custom", "difficulty", "topic"].includes(mode)) body.examCode = examCode;
      if (mode === "year") body.year = year;
      if (mode === "subject" || mode === "custom") body.section = section;
      if (mode === "chapter" || mode === "custom" || mode === "topic") {
        if (chapter) body.chapter = chapter;
        if (section) body.section = section;
      }
      if (mode === "topic" && params.get("topic")) body.topic = params.get("topic");
      if (mode === "difficulty") body.difficulty = difficulty;
      if (mode === "custom" && difficulty) body.difficulty = difficulty;
      const res = await fetch("/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start session");
      sessionStorage.setItem(
        "rn_practice",
        JSON.stringify({
          attemptId: data.attemptId,
          questions: data.questions,
          startedAt: Date.now(),
          practiceMode,
        })
      );
      router.push("/practice/session");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  }

  const MODES = [
    { id: "exam", label: "Full bank", hint: "Random across the whole exam" },
    { id: "subject", label: "Subject-wise", hint: "One subject at a time" },
    { id: "chapter", label: "Chapter-wise", hint: "Target a chapter" },
    { id: "topic", label: "Topic-wise", hint: "Deep-dive one topic" },
    { id: "year", label: "Year / shift", hint: "Questions from one date" },
    { id: "difficulty", label: "Difficulty", hint: "Easy / moderate / difficult" },
    { id: "revision", label: "Due revision", hint: "Spaced-repetition queue" },
    { id: "mistakes", label: "Weak topics", hint: "Questions you got wrong" },
    { id: "bookmarks", label: "Bookmarks", hint: "Questions you saved" },
    { id: "custom", label: "Custom mix", hint: "Combine filters" },
  ];

  return (
    <details className="card group max-w-3xl p-5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-bold text-slate-700 dark:text-slate-200 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="mr-1 text-sky-500">⚙</span> More ways to practise
          <span className="ml-2 text-xs font-normal text-slate-400">advanced — weak topics, revision, year-wise, custom mixes</span>
        </span>
        <span className="text-slate-400 transition group-open:rotate-45">＋</span>
      </summary>

      <div className="mt-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`rounded-xl border px-3 py-2.5 text-left transition ${
                mode === m.id
                  ? "border-sky-400 bg-sky-50 dark:border-sky-500/60 dark:bg-sky-500/10"
                  : "border-slate-200 bg-white hover:border-slate-300 dark:border-navy-700 dark:bg-navy-900"
              }`}
            >
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{m.label}</div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500">{m.hint}</div>
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {["exam", "year", "custom", "difficulty", "chapter", "subject", "topic"].includes(mode) && (
            <div>
              <label className="label">Exam</label>
              <select className="input" value={examCode} onChange={(e) => setExamCode(e.target.value)}>
                {(meta?.exams?.length
                  ? meta.exams
                  : [{ code: "RRB_TECHNICIAN_III", name: "RRB Technician Grade III", count: 0 }]
                ).map((x) => (
                  <option key={x.code} value={x.code}>
                    {x.name} ({x.count})
                  </option>
                ))}
              </select>
            </div>
          )}
          {["subject", "chapter", "topic", "custom"].includes(mode) && (
            <div>
              <label className="label">Subject</label>
              <select className="input" value={section} onChange={(e) => setSection(e.target.value)}>
                <option value="">All subjects</option>
                {[...new Set((meta?.chapters || []).map((c) => c.section))].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}
          {["chapter", "topic", "custom"].includes(mode) && (
            <div>
              <label className="label">Chapter</label>
              <select className="input" value={chapter} onChange={(e) => setChapter(e.target.value)}>
                <option value="">All chapters</option>
                {chapters.map((c) => (
                  <option key={c.chapter} value={c.chapter}>
                    {c.chapter} ({c.count})
                  </option>
                ))}
              </select>
            </div>
          )}
          {mode === "topic" && (
            <div>
              <label className="label">Topic (from URL)</label>
              <input className="input" value={params.get("topic") || ""} placeholder="Use the topic picker above" readOnly />
            </div>
          )}
          {mode === "year" && (
            <div>
              <label className="label">Test date</label>
              <select className="input" value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">Select date…</option>
                {yearsForExam.map((y) => (
                  <option key={y.year} value={y.year}>
                    {y.year} ({y.count})
                  </option>
                ))}
              </select>
            </div>
          )}
          {["difficulty", "custom"].includes(mode) && (
            <div>
              <label className="label">Difficulty</label>
              <select className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                <option value="">Any</option>
                <option value="easy">Easy</option>
                <option value="moderate">Moderate</option>
                <option value="difficult">Difficult</option>
              </select>
            </div>
          )}
          <div>
            <label className="label">Number of questions</label>
            <input
              type="number"
              min={5}
              max={100}
              className="input"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}

        <button onClick={start} disabled={busy} className="btn-primary mt-5 w-full py-3">
          {busy ? "Preparing questions…" : `Start ${count}-question session →`}
        </button>
      </div>
    </details>
  );
}

export default function PracticeSetupPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20 text-slate-400">
          <Spinner className="h-6 w-6" />
        </div>
      }
    >
      <PracticeWizard />
      <div className="mx-auto max-w-3xl">
        <AdvancedModes />
      </div>
    </Suspense>
  );
}
