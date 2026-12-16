"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { SectionHeading, Spinner, EmptyState, Badge, Toast } from "@/components/ui";
import QuestionBody from "@/components/QuestionBody";

type Q = {
  id: string;
  text: string;
  options: Record<string, { text: string; figures?: string[] }>;
  figures?: { question?: string[]; options?: Record<string, string[]> };
  answer: string | null;
  chapter: string | null;
  section: string | null;
  box?: number;
  dueAt?: string;
  wrongCount?: number;
};

type Data = {
  due: Q[];
  mistakes: Q[];
  bookmarks: Q[];
  skipped: Q[];
  weakTopics: { chapter: string; topic: string; attempted: number; correct: number }[];
  boxCounts: { box: number; c: number }[];
};

export default function RevisionPage() {
  const [d, setD] = useState<Data | null>(null);
  const [reviewIdx, setReviewIdx] = useState<number | null>(null);
  const [reveal, setReveal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function load() {
    fetch("/api/revision")
      .then((r) => r.json())
      .then(setD)
      .catch(() => {});
  }
  useEffect(load, []);

  async function review(result: "good" | "again") {
    if (!d || reviewIdx === null) return;
    const q = d.due[reviewIdx];
    const res = await fetch("/api/revision/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: q.id, result }),
    });
    const j = await res.json();
    if (res.ok) {
      setToast(result === "good" ? `Scheduled again in ${j.nextDueDays} day(s) ✓` : "Back to box 1 — no problem!");
    } else setToast(j.error);
    setReveal(false);
    if (reviewIdx + 1 >= d.due.length) {
      setReviewIdx(null);
      load();
    } else setReviewIdx(reviewIdx + 1);
  }

  if (!d)
    return (
      <div className="flex justify-center py-24 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );

  // active review mode
  if (reviewIdx !== null && d.due[reviewIdx]) {
    const q = d.due[reviewIdx];
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <SectionHeading
          title="Revision session"
          sub={`Card ${reviewIdx + 1} of ${d.due.length} · Leitner box ${q.box ?? 1}`}
          right={
            <button onClick={() => setReviewIdx(null)} className="btn-secondary">
              Exit
            </button>
          }
        />
        <div className="card p-5">
          <div className="mb-3 flex gap-2">
            {q.chapter && <Badge kind="neutral">{q.chapter}</Badge>}
            {q.dueAt && <Badge kind="warn">due {q.dueAt.slice(0, 10)}</Badge>}
          </div>
          <QuestionBody text={q.text} options={q.options} figures={q.figures} />
          {reveal ? (
            <>
              <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-600 dark:bg-emerald-500/10">
                <p className="font-bold text-emerald-700 dark:text-emerald-400">Answer: {q.answer}</p>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button onClick={() => review("again")} className="btn-danger py-3">
                  😖 Forgot it
                </button>
                <button onClick={() => review("good")} className="btn-primary py-3">
                  😄 Remembered it
                </button>
              </div>
            </>
          ) : (
            <button onClick={() => setReveal(true)} className="btn-primary mt-4 w-full py-3">
              Show answer
            </button>
          )}
        </div>
      </div>
    );
  }

  const boxLabels = ["", "1 day", "3 days", "7 days", "14 days", "30 days"];

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Smart Revision"
        sub="Spaced repetition (Leitner boxes 1→5): answer honestly and the queue adapts."
        right={
          d.due.length > 0 && (
            <button onClick={() => setReviewIdx(0)} className="btn-primary">
              Review {d.due.length} due →
            </button>
          )
        }
      />

      {/* Boxes */}
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((b) => {
          const c = d.boxCounts.find((x) => x.box === b)?.c || 0;
          return (
            <div key={b} className="card p-3 text-center">
              <div className="text-lg font-black text-navy-800 dark:text-sky-300">{c}</div>
              <div className="text-[10px] text-slate-400">Box {b} · {boxLabels[b]}</div>
            </div>
          );
        })}
      </div>

      {d.due.length === 0 ? (
        <EmptyState
          title="Nothing due right now 🎉"
          hint="Practice more — wrong answers automatically enter the revision queue."
          action={
            <Link href="/practice?mode=revision" className="btn-primary mt-2">
              Practice mistakes instead
            </Link>
          }
        />
      ) : (
        <div className="card divide-y divide-slate-100 dark:divide-navy-800">
          {d.due.slice(0, 20).map((q, i) => (
            <div key={q.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                  {q.text || "(untitled)"}
                </p>
                <p className="text-xs text-slate-400">
                  {q.chapter || "General"} · box {q.box} · due {q.dueAt?.slice(0, 10)}
                </p>
              </div>
              <button
                onClick={() => {
                  setReviewIdx(i);
                  setReveal(false);
                }}
                className="btn-secondary flex-none"
              >
                Review
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="mb-3 font-semibold text-rose-700 dark:text-rose-400">Open mistakes ({d.mistakes.length})</h3>
          <ul className="space-y-2 text-sm">
            {d.mistakes.slice(0, 8).map((q) => (
              <li key={q.id} className="flex items-center justify-between gap-2">
                <span className="truncate text-slate-600 dark:text-slate-300">{q.text.slice(0, 70)}…</span>
                <Badge kind="wrong">{q.wrongCount}×</Badge>
              </li>
            ))}
            {!d.mistakes.length && <li className="text-slate-400">No open mistakes — nice!</li>}
          </ul>
        </div>
        <div className="card p-5">
          <h3 className="mb-3 font-semibold text-amber-700 dark:text-amber-400">Weak topics (≤50% accuracy)</h3>
          <ul className="space-y-2 text-sm">
            {d.weakTopics.map((t) => (
              <li key={t.topic} className="flex items-center justify-between gap-2">
                <span className="truncate text-slate-600 dark:text-slate-300">
                  {t.chapter} → {t.topic}
                </span>
                <span className="font-semibold text-rose-500">
                  {Math.round((t.correct / t.attempted) * 100)}% ({t.attempted})
                </span>
              </li>
            ))}
            {!d.weakTopics.length && <li className="text-slate-400">Not enough data yet — keep practicing.</li>}
          </ul>
        </div>
      </div>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
