"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import QuestionBody from "@/components/QuestionBody";
import { Badge, SectionHeading, Spinner, EmptyState } from "@/components/ui";

type ResultQ = {
  id: string;
  text: string;
  options: Record<string, { text: string; figures?: string[] }>;
  figures?: { question?: string[]; options?: Record<string, string[]> };
  answer: string | null;
  selected: string | null;
  isCorrect: number | null;
  timeSpentSec: number;
  section?: string | null;
  chapter?: string | null;
  sourcePdf?: string | null;
  page?: number | null;
};

type Data = {
  attempt: {
    id: number;
    mode: string;
    status: string;
    examCode: string;
    type: string | null;
    section: string | null;
    total: number;
    attempted: number | null;
    correct: number | null;
    incorrect: number | null;
    unattempted: number | null;
    score: number | null;
    accuracy: number | null;
    startedAt: string;
    finishedAt: string | null;
    durationSec: number | null;
    marking: { correct: number; negative: number };
  };
  rank: { rank: number; participants: number; percentile: number } | null;
  questions: ResultQ[];
};

export default function MockResultPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "wrong" | "skipped">("all");

  useEffect(() => {
    fetch(`/api/mock/${id}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Failed to load");
        setData(d);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error)
    return <EmptyState title="Could not load result" hint={error} action={<button onClick={() => router.push("/mock")} className="btn-primary mt-2">Back to mocks</button>} />;
  if (!data)
    return (
      <div className="flex justify-center py-24 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );

  const a = data.attempt;
  const inProgress = a.status !== "completed";
  const attempted = a.attempted ?? 0;
  const acc = a.accuracy ?? 0;
  const perQ = a.total ? Math.round(((a.score ?? 0) / a.total) * 1000) / 10 : 0;

  const shown = data.questions.filter((q) =>
    filter === "all" ? true : filter === "wrong" ? q.isCorrect === 0 : q.isCorrect === null && !q.selected
  );

  return (
    <div className="space-y-6">
      <SectionHeading
        title={inProgress ? "Test in progress" : "Test result"}
        sub={`${a.type === "full" ? "Full mock" : a.type === "pyq" ? "PYQ simulation" : a.type === "section" ? "Sectional" : "Mock"} · ${a.section || data.questions.length + " questions"}`}
        right={
          <div className="flex gap-2">
            <button onClick={() => router.push("/mock")} className="btn-secondary">
              All tests
            </button>
            {!inProgress && (
              <button onClick={() => router.push("/mock")} className="btn-primary">
                Take another
              </button>
            )}
          </div>
        }
      />

      {/* Score cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        <div className="card p-4 text-center">
          <div className="text-2xl font-black text-navy-800 dark:text-sky-300">{a.score ?? "—"}</div>
          <div className="text-xs text-slate-500">Score / {a.total}</div>
        </div>
        <div className="card p-4 text-center">
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{a.correct ?? "—"}</div>
          <div className="text-xs text-slate-500">Correct</div>
        </div>
        <div className="card p-4 text-center">
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400">{a.incorrect ?? "—"}</div>
          <div className="text-xs text-slate-500">Wrong ({a.marking.negative} each)</div>
        </div>
        <div className="card p-4 text-center">
          <div className="text-2xl font-black text-slate-500">{a.unattempted ?? "—"}</div>
          <div className="text-xs text-slate-500">Skipped</div>
        </div>
        <div className="card p-4 text-center">
          <div className="text-2xl font-black text-navy-800 dark:text-sky-300">{acc}%</div>
          <div className="text-xs text-slate-500">Accuracy</div>
        </div>
        <div className="card p-4 text-center">
          <div className="text-2xl font-black text-navy-800 dark:text-sky-300">
            {data.rank?.percentile !== null && data.rank !== null ? `${data.rank.percentile}%` : "—"}
          </div>
          <div className="text-xs text-slate-500">
            {data.rank ? `Rank ${data.rank.rank}/${data.rank.participants}` : "Percentile (n/a)"}
          </div>
        </div>
      </div>

      {data.rank === null && !inProgress && (
        <p className="text-xs text-slate-400">
          Percentile unlocks once at least 10 learners and 20 completed tests exist for this test type — we never show
          made-up ranks.
        </p>
      )}

      {/* Review */}
      {!inProgress && (
        <>
          <div className="flex items-center gap-2">
            {(["all", "wrong", "skipped"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold capitalize ${
                  filter === f
                    ? "bg-sky-500 text-white"
                    : "bg-slate-100 text-slate-600 dark:bg-navy-900 dark:text-slate-300"
                }`}
              >
                {f} ({f === "all" ? data.questions.length : f === "wrong" ? data.questions.filter((q) => q.isCorrect === 0).length : data.questions.filter((q) => q.isCorrect === null && !q.selected).length})
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {shown.map((q, i) => (
              <div key={q.id} className="card p-5">
                <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                  <Badge kind={q.isCorrect === 1 ? "correct" : q.isCorrect === 0 ? "wrong" : "neutral"}>
                    #{i + 1} {q.isCorrect === 1 ? "Correct" : q.isCorrect === 0 ? "Wrong" : q.selected ? "Partial" : "Skipped"}
                  </Badge>
                  {q.chapter && <Badge kind="neutral">{q.chapter}</Badge>}
                  {q.selected && q.isCorrect !== 1 && <span className="text-slate-400">Your answer: {q.selected}</span>}
                  <span className="text-slate-400">⏱ {q.timeSpentSec}s</span>
                </div>
                <QuestionBody
                  text={q.text}
                  options={q.options}
                  figures={q.figures}
                  value={q.selected}
                  optionState={(l) =>
                    q.answer === l ? "correct" : q.selected === l ? "wrong" : undefined
                  }
                />
                <p className="mt-3 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  Official answer: {q.answer || "—"}
                </p>
                {q.sourcePdf && (
                  <p className="mt-1 text-xs text-slate-400">
                    📄 {q.sourcePdf} · page {q.page}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
