"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SectionHeading, Spinner } from "@/components/ui";

type Meta = {
  exams: { code: string; name: string; count: number }[];
  chapters: { section: string; chapter: string; count: number }[];
  topics: { topic: string; count: number }[];
  years: { year: string; count: number; dates: number }[];
};

const SUBJECTS = [
  { id: "", label: "All subjects" },
  { id: "Mathematics", label: "Mathematics" },
  { id: "General Intelligence and Reasoning", label: "Reasoning" },
  { id: "General Science", label: "General Science" },
  { id: "General Awareness", label: "General Awareness" },
];

function GuidedDrill({ metaExams }: { metaExams: { code: string; name: string; count: number }[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const [exam, setExam] = useState(params.get("exam") || "RRB_NTPC_UG");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [chapters, setChapters] = useState<{ section: string; chapter: string; count: number }[]>([]);
  const [topics, setTopics] = useState<{ topic: string; count: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/meta?exam=${exam}`)
      .then((r) => r.json())
      .then((d) => setChapters(d.chapters || []))
      .catch(() => setChapters([]));
    setSubject("");
    setChapter("");
    setTopic("");
  }, [exam]);

  useEffect(() => {
    if (!chapter) {
      setTopics([]);
      setTopic("");
      return;
    }
    fetch(`/api/meta?exam=${exam}&chapter=${encodeURIComponent(chapter)}`)
      .then((r) => r.json())
      .then((d) => setTopics(d.topics || []))
      .catch(() => setTopics([]));
  }, [chapter, exam]);

  const filteredChapters = subject ? chapters.filter((c) => c.section === subject) : chapters;

  async function start(count = 20) {
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, unknown> = { mode: chapter ? (topic ? "topic" : "chapter") : subject ? "subject" : "exam", examCode: exam, count };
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
        JSON.stringify({ attemptId: data.attemptId, questions: data.questions, startedAt: Date.now() })
      );
      router.push("/practice/session");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  }

  const stepState = [true, Boolean(exam), true, true]; // exam always chosen; deeper steps optional

  return (
    <section className="card border-sky-200 bg-gradient-to-br from-sky-50/60 to-white p-5 dark:border-sky-500/30 dark:from-sky-500/5 dark:to-surface-dark">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-sky-700 dark:text-sky-400">🧭 Guided PYQ path</p>
          <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">Exam → Subject → Chapter → Topic</h2>
        </div>
        <span className="badge bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300">Recommended for beginners</span>
      </div>

      {/* Step 1: exam */}
      <div className="mt-4">
        <p className="label">Step 1 · Choose your exam</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(metaExams.length ? metaExams : [
            { code: "RRB_TECHNICIAN_III", name: "RRB Technician Grade III", count: 0 },
            { code: "RRB_NTPC_UG", name: "RRB NTPC Undergraduate", count: 0 },
          ]).map((e) => (
            <button
              key={e.code}
              onClick={() => setExam(e.code)}
              aria-pressed={exam === e.code}
              className={`rounded-xl border px-4 py-3 text-left transition ${
                exam === e.code
                  ? "border-sky-500 bg-white ring-2 ring-sky-400/40 dark:bg-navy-900"
                  : "border-slate-200 bg-white/60 hover:border-sky-300 dark:border-navy-700 dark:bg-navy-900/60"
              }`}
            >
              <span className="block text-sm font-bold text-slate-800 dark:text-slate-100">
                {exam === e.code ? "✓ " : ""}{e.name}
              </span>
              <span className="text-[11px] text-slate-400">{e.count.toLocaleString()} questions in bank</span>
            </button>
          ))}
        </div>
      </div>

      {/* Step 2: subject */}
      <div className="mt-4">
        <p className="label">Step 2 · Pick a subject <span className="normal-case text-slate-400">(optional — skip for all)</span></p>
        <div className="flex flex-wrap gap-2">
          {SUBJECTS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSubject(s.id)}
              aria-pressed={subject === s.id}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                subject === s.id ? "bg-navy-800 text-white dark:bg-sky-500" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-sky-400 dark:bg-navy-900 dark:text-slate-300 dark:ring-navy-700"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Step 3: chapter */}
      <div className="mt-4">
        <label className="label" htmlFor="guided-chapter">Step 3 · Choose a chapter <span className="normal-case text-slate-400">(optional)</span></label>
        <select
          id="guided-chapter"
          className="input"
          value={chapter}
          onChange={(e) => setChapter(e.target.value)}
        >
          <option value="">All chapters{subject ? ` in ${subject === "General Intelligence and Reasoning" ? "Reasoning" : subject}` : ""}</option>
          {filteredChapters.map((c) => (
            <option key={`${c.section}-${c.chapter}`} value={c.chapter}>
              {c.chapter} ({c.count})
            </option>
          ))}
        </select>
      </div>

      {/* Step 4: topic */}
      <div className="mt-4">
        <label className="label" htmlFor="guided-topic">Step 4 · Narrow to a topic <span className="normal-case text-slate-400">(optional)</span></label>
        <select id="guided-topic" className="input" value={topic} onChange={(e) => setTopic(e.target.value)} disabled={!chapter || topics.length === 0}>
          <option value="">{chapter ? (topics.length ? "All topics in this chapter" : "No topics recorded for this chapter yet") : "Select a chapter first"}</option>
          {topics.map((t) => (
            <option key={t.topic} value={t.topic}>
              {t.topic} ({t.count})
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button onClick={() => start(20)} disabled={busy} className="btn-primary px-6 py-3 text-base">
          {busy ? <Spinner /> : "Practise 20 PYQs →"}
        </button>
        <button onClick={() => start(10)} disabled={busy} className="btn-secondary">
          Just 10
        </button>
        <span className="text-[10px] text-slate-400">Real previous-year questions, instant feedback, −1/3 marking respected everywhere else.</span>
      </div>
      <p className="sr-only" aria-live="polite">Steps completed: {stepState.filter(Boolean).length} of 4</p>
    </section>
  );
}

function PracticeSetupInner() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [mode, setMode] = useState("exam");
  const [examCode, setExamCode] = useState("RRB_TECHNICIAN_III");
  const [section, setSection] = useState("");
  const [chapter, setChapter] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [year, setYear] = useState("");
  const [count, setCount] = useState(20);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const params = useSearchParams();

  // Deep links: /practice?exam=CODE and /practice?mode=bookmarks|mistakes|revision|chapter|topic
  useEffect(() => {
    const exam = params.get("exam");
    if (exam && ["RRB_TECHNICIAN_III", "RRB_NTPC_UG"].includes(exam)) setExamCode(exam);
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
        if (!cancelled) setMeta({ exams: [], chapters: [], topics: [], years: [] });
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
        JSON.stringify({ attemptId: data.attemptId, questions: data.questions, startedAt: Date.now() })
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
    <div className="mx-auto max-w-3xl space-y-5">
      <SectionHeading
        title="Practice PYQs"
        sub="Real previous-year questions. Instant feedback with official answers after every question."
      />

      {/* Beginner-first guided drill */}
      <GuidedDrill metaExams={meta?.exams || []} />

      {/* Advanced modes — progressive disclosure */}
      <details className="card group p-5">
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
                <input className="input" value={params.get("topic") || ""} placeholder="Use the guided path above to pick a topic" readOnly />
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
    </div>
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
      <PracticeSetupInner />
    </Suspense>
  );
}
