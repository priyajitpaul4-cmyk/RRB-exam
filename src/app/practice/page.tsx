"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SectionHeading, Spinner } from "@/components/ui";

type Meta = {
  exams: { code: string; name: string; count: number }[];
  chapters: { section: string; chapter: string; count: number }[];
  years: { year: string; count: number; dates: number }[];
};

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

  // Deep links: /practice?exam=CODE and /practice?mode=bookmarks|mistakes|revision
  useEffect(() => {
    const exam = params.get("exam");
    if (exam && ["RRB_TECHNICIAN_III", "RRB_NTPC_UG"].includes(exam)) setExamCode(exam);
    const m = params.get("mode");
    if (m && ["exam", "subject", "chapter", "year", "difficulty", "revision", "mistakes", "bookmarks", "custom"].includes(m)) {
      setMode(m);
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
        if (!cancelled) setMeta({ exams: [], chapters: [], years: [] });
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
      if (["exam", "year", "custom", "difficulty"].includes(mode)) body.examCode = examCode;
      if (mode === "year") body.year = year;
      if (mode === "subject" || mode === "custom") body.section = section;
      if (mode === "chapter" || mode === "custom") {
        body.chapter = chapter;
        if (section) body.section = section;
      }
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
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }

  const MODES = [
    { id: "exam", label: "By exam", hint: "Random questions across sections" },
    { id: "subject", label: "By subject", hint: "One subject at a time" },
    { id: "chapter", label: "By chapter", hint: "Target a specific chapter" },
    { id: "year", label: "By year/shift", hint: "Questions from a test date" },
    { id: "difficulty", label: "By difficulty", hint: "Easy / moderate / difficult" },
    { id: "revision", label: "Due revision", hint: "Spaced-repetition queue" },
    { id: "mistakes", label: "My mistakes", hint: "Questions you got wrong" },
    { id: "bookmarks", label: "Bookmarks", hint: "Saved questions" },
    { id: "custom", label: "Custom mix", hint: "Combine filters" },
  ];

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <SectionHeading
        title="Practice Session"
        sub="Instant feedback with official answers after every question."
      />

      <div className="card p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
              <div className="text-[11px] text-slate-400 dark:text-slate-500">{m.hint}</div>
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {["exam", "year", "custom", "difficulty", "chapter", "subject"].includes(mode) && (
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
          {["subject", "chapter", "custom"].includes(mode) && (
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
          {["chapter", "custom"].includes(mode) && (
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
