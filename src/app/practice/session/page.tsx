"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import QuestionBody, { OptionState } from "@/components/QuestionBody";
import { Badge, Toast } from "@/components/ui";

type Q = {
  id: string;
  text: string;
  options: Record<string, { text: string; figures?: string[] }>;
  figures?: { question?: string[]; options?: Record<string, string[]> };
  section?: string | null;
  chapter?: string | null;
  topic?: string | null;
  qNo?: number | null;
  sourcePdf?: string | null;
  page?: number | null;
  testDate?: string | null;
};

type Reveal = {
  answer: string;
  answerSource: string | null;
  correct: boolean;
  options: Record<string, { text: string; isCorrect: boolean; isSelected: boolean }>;
  chapter: string | null;
  topic: string | null;
  sourcePdf: string | null;
  page: number | null;
};

export default function PracticeSessionPage() {
  const router = useRouter();
  const [state, setState] = useState<{ attemptId: number; questions: Q[]; startedAt: number } | null>(null);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [summary, setSummary] = useState<Record<string, number> | null>(null);
  const qStartedAt = useRef(Date.now());
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const raw = sessionStorage.getItem("rn_practice");
    if (!raw) {
      router.replace("/practice");
      return;
    }
    try {
      const s = JSON.parse(raw);
      if (!s.attemptId || !s.questions?.length) throw new Error();
      setState(s);
    } catch {
      router.replace("/practice");
    }
  }, [router]);

  useEffect(() => {
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - (state?.startedAt || Date.now())) / 1000)), 1000);
    return () => clearInterval(t);
  }, [state]);

  const q = state?.questions[idx];

  async function submitAnswer() {
    if (!state || !q || !selected || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/practice/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId: state.attemptId,
          questionId: q.id,
          selected,
          timeSpentSec: Math.round((Date.now() - qStartedAt.current) / 1000),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record answer");
      setReveal(data);
      setToast(data.correct ? "✅ Correct!" : data.answer ? `Incorrect — correct answer: ${data.answer}` : "Recorded");
    } catch (e: any) {
      setToast(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function next() {
    if (!state) return;
    if (idx + 1 >= state.questions.length) {
      const res = await fetch("/api/practice/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId: state.attemptId }),
      });
      const data = await res.json();
      setSummary(data);
      sessionStorage.removeItem("rn_practice");
      return;
    }
    setIdx((i) => i + 1);
    setSelected(null);
    setReveal(null);
    qStartedAt.current = Date.now();
  }

  function skip() {
    setSelected(null);
    setReveal(null);
    void next();
  }

  const optionState = (letter: string): OptionState => {
    if (!reveal) return selected === letter ? "selected" : undefined;
    if (reveal.options[letter]?.isCorrect) return "correct";
    if (reveal.options[letter]?.isSelected) return "wrong";
    return undefined;
  };

  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  if (!state) {
    return (
      <div className="flex justify-center py-24 text-slate-400">Loading session…</div>
    );
  }

  if (summary) {
    const acc = summary.attempted ? Math.round((summary.correct / summary.attempted) * 100) : 0;
    return (
      <div className="mx-auto max-w-lg animate-fade-up text-center">
        <div className="card p-8">
          <div className="text-5xl">🎉</div>
          <h1 className="mt-3 text-xl font-bold text-navy-800 dark:text-slate-100">Session complete!</h1>
          <div className="mt-6 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-500/10">
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{summary.correct}</div>
              <div className="text-xs text-slate-500">Correct</div>
            </div>
            <div className="rounded-xl bg-rose-50 p-3 dark:bg-rose-500/10">
              <div className="text-2xl font-black text-rose-600 dark:text-rose-400">{summary.incorrect}</div>
              <div className="text-xs text-slate-500">Wrong</div>
            </div>
            <div className="rounded-xl bg-slate-100 p-3 dark:bg-navy-800">
              <div className="text-2xl font-black text-slate-600 dark:text-slate-300">{summary.unattempted}</div>
              <div className="text-xs text-slate-500">Skipped</div>
            </div>
          </div>
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            Score <b className="text-navy-700 dark:text-sky-300">{summary.score}</b> · Accuracy{" "}
            <b className="text-navy-700 dark:text-sky-300">{acc}%</b> · {summary.total} questions
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button onClick={() => router.push("/practice")} className="btn-primary">
              New session
            </button>
            <button onClick={() => router.push("/analytics")} className="btn-secondary">
              View analytics
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Badge kind="neutral">Practice</Badge>
          <span>
            Q {idx + 1} / {state.questions.length}
          </span>
          {q?.section && <span className="hidden sm:inline">· {q.section}</span>}
        </div>
        <div className="flex items-center gap-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
          <span>⏱ {mm}:{ss}</span>
          <button onClick={skip} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            Skip →
          </button>
        </div>
      </div>

      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-navy-800">
        <div
          className="h-full rounded-full bg-sky-500 transition-all"
          style={{ width: `${((idx + (reveal ? 1 : 0)) / state.questions.length) * 100}%` }}
        />
      </div>

      {q && (
        <div className="card p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            {q.chapter && <Badge kind="neutral">{q.chapter}</Badge>}
            {q.topic && <Badge kind="neutral">{q.topic}</Badge>}
            {q.sourcePdf && (
              <span title={q.sourcePdf}>
                📄 {q.sourcePdf.replace(/\.pdf$/i, "").slice(0, 34)}… p.{q.page}
              </span>
            )}
          </div>
          <QuestionBody
            text={q.text}
            options={q.options}
            figures={q.figures}
            value={selected}
            onChange={reveal ? undefined : setSelected}
            optionState={optionState}
          />

          {reveal ? (
            <div
              className={`mt-5 rounded-xl border p-4 ${
                reveal.correct
                  ? "border-emerald-300 bg-emerald-50 dark:border-emerald-600 dark:bg-emerald-500/10"
                  : "border-rose-300 bg-rose-50 dark:border-rose-600 dark:bg-rose-500/10"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  <span className="mr-1 text-xs font-bold uppercase tracking-wide text-slate-400">Solution</span>
                  {reveal.correct ? "✅ Correct!" : selected ? `❌ Wrong — answer is ${reveal.answer}` : `Answer: ${reveal.answer}`}
                </p>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Source: {reveal.answerSource === "official_key_green" ? "official answer key (green)" : "official key"}
                </span>
              </div>
              {(reveal.chapter || reveal.topic) && (
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  📚 {reveal.chapter}
                  {reveal.topic ? ` → ${reveal.topic}` : ""}
                </p>
              )}
              {!selected && <p className="mt-1 text-sm text-slate-500">You skipped this question.</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link
                  href={`/ai-tutor?questionId=${encodeURIComponent(q!.id)}&prompt=${encodeURIComponent(`Explain this question step by step${reveal.correct ? "" : " — why is the official answer correct and why is my choice wrong"}?`)}`}
                  className="btn-secondary text-xs"
                >
                  🧠 Ask AI Tutor to explain
                </Link>
                <Link href={`/questions/${encodeURIComponent(q!.id)}`} className="text-xs font-semibold text-sky-600 hover:underline">
                  Details & notes →
                </Link>
              </div>
              <button onClick={next} className="btn-primary mt-3 w-full sm:w-auto">
                {idx + 1 >= state.questions.length ? "Finish session →" : "Next question →"}
              </button>
            </div>
          ) : (
            <div className="mt-5 flex gap-2">
              <button onClick={submitAnswer} disabled={!selected || busy} className="btn-primary flex-1">
                {busy ? "Checking…" : "Submit & view solution →"}
              </button>
              <button onClick={skip} className="btn-secondary">
                Skip
              </button>
            </div>
          )}
        </div>
      )}

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
