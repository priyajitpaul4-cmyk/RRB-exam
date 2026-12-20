"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SectionHeading, Spinner, Badge, Toast } from "@/components/ui";
import QuestionBody from "@/components/QuestionBody";

type Q = {
  id: string;
  text: string;
  options: Record<string, { text: string; figures?: string[] }>;
  figures?: { question?: string[]; options?: Record<string, string[]> };
  section?: string | null;
  chapter?: string | null;
  testDate?: string | null;
  qNo?: number | null;
  page?: number | null;
  sourcePdf?: string | null;
};

type Status = {
  date: string;
  examCode: string;
  examName: string;
  questionCount: number;
  streak: number;
  already: { attempted: number; correct: number; total: number; score: number } | null;
  questions: Q[] | null;
};

export default function DailyChallengePage() {
  const router = useRouter();
  const [exam, setExam] = useState<string>("");
  const [st, setSt] = useState<Status | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [idx, setIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ correct: number; attempted: number; total: number; score: number; accuracy: number; streak: number; newAchievements?: string[] } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [revealAll, setRevealAll] = useState(false);

  const load = (examCode?: string) => {
    setSt(null);
    setResult(null);
    setAnswers({});
    setIdx(0);
    setRevealAll(false);
    const q = examCode ? `?exam=${examCode}` : "";
    fetch(`/api/challenge${q}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Could not load the challenge");
        setSt(d);
        setExam(d.examCode);
      })
      .catch((e) => setToast(e.message));
  };

  useEffect(() => {
    load();
  }, []);

  const q = st?.questions?.[idx];
  const answeredCount = useMemo(
    () => Object.values(answers).filter((a) => a).length,
    [answers]
  );

  async function submit() {
    if (!st?.questions) return;
    setBusy(true);
    try {
      const res = await fetch("/api/challenge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examCode: st.examCode, answers }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Submission failed");
      setResult(d);
      setRevealAll(true);
    } catch (e: unknown) {
      setToast(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  if (!st && !toast)
    return (
      <div className="flex justify-center py-24 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );

  /* ── Already completed / just submitted ───────────────────────────── */
  const done = result ?? (st?.already
    ? {
        correct: st.already.correct,
        attempted: st.already.attempted,
        total: st.already.total,
        score: st.already.score,
        accuracy: st.already.attempted ? Math.round((st.already.correct / st.already.attempted) * 1000) / 10 : 0,
        streak: st.streak,
        newAchievements: undefined as string[] | undefined,
      }
    : null);

  if (st && done) {
    return (
      <div className="mx-auto max-w-lg space-y-5 text-center">
        <div className="card p-8">
          <div className="text-6xl">{done.correct >= 7 ? "🏆" : done.correct >= 5 ? "🎉" : "💪"}</div>
          <h1 className="mt-3 text-2xl font-black text-navy-800 dark:text-slate-100">
            {result ? "Challenge complete!" : "Today's challenge — done ✓"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{st.examName} · {st.date}</p>
          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-emerald-50 p-4 dark:bg-emerald-500/10">
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{done.correct}</div>
              <div className="text-[11px] text-slate-500">Correct</div>
            </div>
            <div className="rounded-xl bg-slate-100 p-4 dark:bg-navy-800">
              <div className="text-2xl font-black text-slate-600 dark:text-slate-300">{done.attempted}</div>
              <div className="text-[11px] text-slate-500">Attempted</div>
            </div>
            <div className="rounded-xl bg-sky-50 p-4 dark:bg-sky-500/10">
              <div className="text-2xl font-black text-sky-700 dark:text-sky-300">{done.score}</div>
              <div className="text-[11px] text-slate-500">Marks (−1/3)</div>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-orange-600 dark:text-orange-400">
            🔥 {done.streak}-day challenge streak
          </div>
          {result?.newAchievements && result.newAchievements.length > 0 && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
              🏅 New badge earned — see the Leaderboard page!
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/analytics" className="btn-primary text-xs">See my analytics →</Link>
            <Link href="/practice" className="btn-secondary text-xs">Practice more PYQs</Link>
            <Link href="/leaderboard" className="btn-secondary text-xs">Leaderboard →</Link>
          </div>
          <p className="mt-4 text-xs text-slate-400">A fresh set of 10 questions arrives tomorrow (UTC midnight).</p>
        </div>
      </div>
    );
  }

  /* ── Active paper ─────────────────────────────────────────────────── */
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <SectionHeading
        title="⚡ Daily Challenge"
        sub="The same 10 questions for every student — fresh every day at 00:00 UTC. One official attempt."
        right={
          <div className="flex items-center gap-2">
            <select className="input w-48 text-xs" value={exam} onChange={(e) => load(e.target.value)} aria-label="Exam">
              <option value="RRB_NTPC_UG">RRB NTPC Undergraduate</option>
              <option value="RRB_TECHNICIAN_III">RRB Technician Grade III</option>
            </select>
            <span className="badge bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300">🔥 {st?.streak ?? 0}</span>
          </div>
        }
      />

      <div className="card flex flex-wrap items-center justify-between gap-2 p-4 text-xs text-slate-500 dark:text-slate-400">
        <span><b>{st?.examName}</b> · {st?.date} · 10 questions · <b>+1</b> correct · <b>−1/3</b> wrong · no timer pressure</span>
        <span>{answeredCount}/10 answered</span>
      </div>

      {q && st?.questions && (
        <div className="card p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-400">Question {idx + 1} of 10 {q.chapter ? `· ${q.chapter}` : ""}</span>
            <div className="flex gap-1">
              {st.questions.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setIdx(i)}
                  aria-label={`Go to question ${i + 1}`}
                  className={`h-2.5 w-2.5 rounded-full transition ${
                    i === idx ? "bg-sky-500 scale-125" : answers[st.questions![i].id] ? "bg-emerald-400" : "bg-slate-200 dark:bg-navy-800"
                  }`}
                />
              ))}
            </div>
          </div>
          <QuestionBody
            text={q.text}
            options={q.options}
            figures={q.figures}
            value={answers[q.id] ?? null}
            onChange={(letter) => setAnswers((a) => ({ ...a, [q.id]: letter }))}
          />
          <div className="mt-4 flex items-center justify-between">
            <button onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0} className="btn-secondary text-xs">← Previous</button>
            {idx < 9 ? (
              <button onClick={() => setIdx((i) => Math.min(9, i + 1))} className="btn-primary text-xs">Save &amp; next →</button>
            ) : (
              <button onClick={submit} disabled={busy} className="btn-primary px-6">
                {busy ? <Spinner /> : "Submit challenge ✓"}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-[11px] text-slate-400">Not an exam — skip anything you don&apos;t know. −1/3 applies only to wrong answers.</p>
        <button onClick={submit} disabled={busy} className="btn-secondary text-xs">Skip to submit</button>
      </div>
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
