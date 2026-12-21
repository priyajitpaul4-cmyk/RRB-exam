"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type Question = {
  id: string;
  text: string;
  options: Record<string, { text: string }>;
  answer: string | null;
  answerSource: string | null;
  chapter: string | null;
  topic: string | null;
  section: string | null;
  sourcePdf: string | null;
  page: number | null;
  selected: string | null;
  isCorrect: boolean | null;
};

type ReviewData = {
  attempt: {
    id: number;
    total: number;
    attempted: number;
    correct: number;
    incorrect: number;
    unattempted: number;
    score: number;
    accuracy: number;
    durationSec: number;
  };
  questions: Question[];
};

function ReviewInner() {
  const params = useSearchParams();
  const attemptId = params.get("attemptId");
  const [data, setData] = useState<ReviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "correct" | "incorrect" | "unattempted">("all");
  const [open, setOpen] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!attemptId) {
      setError("Missing attemptId.");
      return;
    }
    fetch(`/api/practice/review?attemptId=${encodeURIComponent(attemptId)}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Could not load review");
        setData(d);
        const firstWrong = d.questions.find((q: Question) => q.isCorrect === false || q.selected === null);
        if (firstWrong) setOpen(new Set([firstWrong.id]));
      })
      .catch((e) => setError(e.message));
  }, [attemptId]);

  const filtered = useMemo(() => {
    if (!data) return [];
    if (filter === "all") return data.questions;
    if (filter === "correct") return data.questions.filter((q) => q.isCorrect === true);
    if (filter === "incorrect") return data.questions.filter((q) => q.selected && q.isCorrect === false);
    return data.questions.filter((q) => !q.selected);
  }, [data, filter]);

  if (error) {
    return (
      <div className="mx-auto max-w-lg card p-8 text-center">
        <p className="text-sm text-slate-500">{error}</p>
        <Link href="/practice" className="btn-primary mt-4 inline-block">Back to practice</Link>
      </div>
    );
  }
  if (!data) return <div className="flex justify-center py-24 text-slate-400">Loading review…</div>;

  const a = data.attempt;
  const acc = a.attempted ? Math.round((a.correct / a.attempted) * 100) : 0;
  const counts = {
    all: data.questions.length,
    correct: data.questions.filter((q) => q.isCorrect === true).length,
    incorrect: data.questions.filter((q) => q.selected && q.isCorrect === false).length,
    unattempted: data.questions.filter((q) => !q.selected).length,
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-navy-800 dark:text-slate-100">Answer review</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Score <b className="text-navy-700 dark:text-sky-300">{a.score}</b> · Accuracy{" "}
            <b className="text-navy-700 dark:text-sky-300">{acc}%</b> · {a.correct} correct, {a.incorrect} wrong,{" "}
            {a.unattempted} unattempted
          </p>
        </div>
        <Link href="/practice" className="btn-secondary text-xs">New session</Link>
      </div>

      <div className="card p-4">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter questions">
          {(
            [
              ["all", "All"],
              ["correct", "Correct"],
              ["incorrect", "Wrong"],
              ["unattempted", "Skipped"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filter === key
                  ? "bg-navy-800 text-white dark:bg-sky-500"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-navy-900 dark:text-slate-300"
              }`}
            >
              {label} ({counts[key]})
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 && (
        <div className="card p-6 text-center text-sm text-slate-400">No questions in this category.</div>
      )}

      {filtered.map((q, i) => {
        const isOpen = open.has(q.id);
        const status = !q.selected ? "skipped" : q.isCorrect ? "correct" : "wrong";
        return (
          <div key={q.id} className="card overflow-hidden">
            <button
              onClick={() =>
                setOpen((prev) => {
                  const next = new Set(prev);
                  if (next.has(q.id)) next.delete(q.id);
                  else next.add(q.id);
                  return next;
                })
              }
              aria-expanded={isOpen}
              className="flex w-full items-start justify-between gap-3 p-4 text-left"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                  <span className="font-bold text-slate-500">Q{i + 1}</span>
                  {q.chapter && <span className="badge bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-300">{q.chapter}</span>}
                  {status === "correct" && <span className="badge bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">✓ Correct</span>}
                  {status === "wrong" && <span className="badge bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">✗ Wrong</span>}
                  {status === "skipped" && <span className="badge bg-slate-200 text-slate-600 dark:bg-navy-700 dark:text-slate-300">Skipped</span>}
                </div>
                <p className="mt-1.5 line-clamp-2 text-sm font-medium text-slate-800 dark:text-slate-100">{q.text}</p>
              </div>
              <span className="flex-none text-slate-400">{isOpen ? "−" : "+"}</span>
            </button>

            {isOpen && (
              <div className="border-t border-slate-100 p-4 dark:border-navy-800">
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{q.text}</p>
                <div className="mt-3 space-y-2">
                  {Object.entries(q.options).map(([letter, opt]) => {
                    const isAnswer = letter === q.answer;
                    const isSelected = letter === q.selected;
                    return (
                      <div
                        key={letter}
                        className={`rounded-lg border px-3 py-2 text-sm ${
                          isAnswer
                            ? "border-emerald-300 bg-emerald-50 font-semibold text-emerald-800 dark:border-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300"
                            : isSelected
                              ? "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-600 dark:bg-rose-500/10 dark:text-rose-300"
                              : "border-slate-200 text-slate-600 dark:border-navy-800 dark:text-slate-300"
                        }`}
                      >
                        <b className="mr-1">{letter}.</b>
                        {opt.text}
                        {isAnswer && <span className="ml-2 text-xs font-bold">✓ Official answer</span>}
                        {isSelected && !isAnswer && <span className="ml-2 text-xs font-bold">✗ Your answer</span>}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  {q.answerSource && <span>Source: official answer key</span>}
                  {q.sourcePdf && <span>📄 {q.sourcePdf.replace(/\.pdf$/i, "")} · p.{q.page}</span>}
                  {q.topic && <span>📚 {q.chapter} → {q.topic}</span>}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={`/ai-tutor?questionId=${encodeURIComponent(q.id)}&prompt=${encodeURIComponent("Explain this question step by step and why the official answer is correct.")}`}
                    className="btn-secondary text-xs"
                  >
                    🧠 Ask AI Agent
                  </Link>
                  <Link href={`/questions/${encodeURIComponent(q.id)}`} className="text-xs font-semibold text-sky-600 hover:underline">
                    Details & notes →
                  </Link>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function ReviewPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-24 text-slate-400">Loading review…</div>}>
      <ReviewInner />
    </Suspense>
  );
}
