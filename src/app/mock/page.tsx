"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SectionHeading, Badge, EmptyState, Spinner } from "@/components/ui";

type Attempt = {
  id: number;
  title: string;
  mode: string;
  status: string;
  total: number;
  attempted: number | null;
  correct: number | null;
  score: number | null;
  accuracy: number | null;
  started_at: string;
  finished_at: string | null;
};

type Meta = {
  exams: { code: string; name: string; shortName: string; count: number }[];
  sessions: { session_index: number; test_date: string; test_time: string; count: number }[];
  sections: { name: string; count: number }[];
  chapters: { section: string; chapter: string; count: number }[];
};

export default function MockHomePage() {
  const router = useRouter();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [examCode, setExamCode] = useState("RRB_TECHNICIAN_III");
  const [type, setType] = useState<"full" | "pyq" | "section" | "chapter">("full");
  const [sessionIndex, setSessionIndex] = useState<number | "">("");
  const [section, setSection] = useState("");
  const [chapter, setChapter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/meta?exam=${examCode}`)
      .then((r) => r.json())
      .then(setMeta)
      .catch(() => {});
    fetch("/api/attempts?mode=mock")
      .then((r) => r.json())
      .then((d) => setAttempts(d.attempts || []))
      .catch(() => {});
    fetch("/api/attempts?mode=pyq-sim")
      .then((r) => r.json())
      .then((d) => setAttempts((a) => [...a, ...(d.attempts || [])].sort((x, y) => y.id - x.id)))
      .catch(() => {});
  }, [examCode]);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, unknown> = { examCode, type };
      if (type === "pyq") {
        if (!sessionIndex) throw new Error("Select a previous-year paper first.");
        body.sessionIndex = sessionIndex;
      }
      if (type === "section") body.section = section;
      if (type === "chapter") body.chapter = chapter;
      const res = await fetch("/api/mock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create test");
      sessionStorage.setItem(
        "rn_mock_paper",
        JSON.stringify({ attemptId: data.attemptId, title: data.title, durationSec: data.durationSec, marking: data.marking, questions: data.questions, examName: data.examName })
      );
      router.push(`/mock/run/${data.attemptId}`);
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }

  const exam = meta?.exams.find((e) => e.code === examCode);

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Mock Tests"
        sub="Official pattern · 90-minute timer · −1/3 negative marking · auto-submit"
      />

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Creator */}
        <div className="card p-5 lg:col-span-3">
          <h3 className="font-semibold text-slate-800 dark:text-slate-100">Start a new test</h3>

          <div className="mt-4">
            <label className="label">Exam</label>
            <select className="input" value={examCode} onChange={(e) => setExamCode(e.target.value)}>
              {(meta?.exams || []).map((x) => (
                <option key={x.code} value={x.code}>
                  {x.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                { id: "full", label: "Full Mock", hint: "All sections, official split" },
                { id: "pyq", label: "PYQ Paper", hint: "Real shift, real order" },
                { id: "section", label: "Sectional", hint: "One subject" },
                { id: "chapter", label: "Chapter", hint: "One topic" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setType(t.id)}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  type === t.id
                    ? "border-sky-400 bg-sky-50 dark:border-sky-500/60 dark:bg-sky-500/10"
                    : "border-slate-200 bg-white dark:border-navy-700 dark:bg-navy-900"
                }`}
              >
                <div className="text-sm font-semibold">{t.label}</div>
                <div className="text-[11px] text-slate-400">{t.hint}</div>
              </button>
            ))}
          </div>

          {type === "pyq" && (
            <div className="mt-4">
              <label className="label">Previous-year paper (from official answer keys)</label>
              <select
                className="input"
                value={sessionIndex}
                onChange={(e) => setSessionIndex(e.target.value ? Number(e.target.value) : "")}
              >
                <option value="">Select a shift…</option>
                {(meta?.sessions || []).map((s) => (
                  <option key={s.session_index} value={s.session_index}>
                    #{s.session_index} — {s.test_date} {s.test_time} ({s.count} Q)
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-slate-400">
                Runs the exact question order of that shift, straight from the official answer key.
              </p>
            </div>
          )}
          {type === "section" && (
            <div className="mt-4">
              <label className="label">Section</label>
              <select className="input" value={section} onChange={(e) => setSection(e.target.value)}>
                <option value="">Select section…</option>
                {(meta?.sections || []).map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name} ({s.count})
                  </option>
                ))}
              </select>
            </div>
          )}
          {type === "chapter" && (
            <div className="mt-4">
              <label className="label">Chapter</label>
              <select className="input" value={chapter} onChange={(e) => setChapter(e.target.value)}>
                <option value="">Select chapter…</option>
                {(meta?.chapters || []).map((c) => (
                  <option key={c.chapter} value={c.chapter}>
                    {c.chapter} ({c.count})
                  </option>
                ))}
              </select>
            </div>
          )}

          {type === "full" && exam && (
            <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-navy-900 dark:text-slate-400">
              Mirrors the official paper: {exam.code === "RRB_NTPC_UG" ? "GA 40 · Math 30 · Reasoning 30" : "Math 25 · Reasoning 25 · GS 40 · GA 10"} ·
              90 minutes · qualifying marks apply per category.
            </p>
          )}

          {error && (
            <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </p>
          )}

          <button onClick={start} disabled={busy} className="btn-primary mt-5 w-full py-3">
            {busy ? <Spinner /> : "Start Test →"}
          </button>
        </div>

        {/* Recent */}
        <div className="lg:col-span-2">
          <h3 className="mb-3 font-semibold text-slate-800 dark:text-slate-100">Recent tests</h3>
          {attempts.length === 0 ? (
            <EmptyState title="No tests yet" hint="Your completed mocks will appear here with scores and review links." />
          ) : (
            <div className="space-y-2">
              {attempts.slice(0, 12).map((a) => (
                <button
                  key={a.id}
                  onClick={() => router.push(`/mock/${a.id}`)}
                  className="card flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:border-sky-300"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-700 dark:text-slate-200">{a.title}</p>
                    <p className="text-xs text-slate-400">
                      {a.started_at?.slice(0, 16).replace("T", " ")} · {a.total} Q
                    </p>
                  </div>
                  {a.status === "completed" ? (
                    <Badge kind={a.accuracy !== null && a.accuracy >= 60 ? "correct" : a.accuracy !== null && a.accuracy >= 40 ? "warn" : "wrong"}>
                      {a.score ?? 0} marks
                    </Badge>
                  ) : (
                    <Badge kind="neutral">In progress</Badge>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
