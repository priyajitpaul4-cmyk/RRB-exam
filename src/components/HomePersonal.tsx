"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

type Dash = {
  stats: {
    attempted: number;
    accuracy: number;
    streak: number;
    todayAttempted: number;
    dueRevision: number;
    openMistakes: number;
    bookmarked: number;
  };
  recentAttempts: { id: number; title: string; score: number; total: number; accuracy: number; finished_at: string; mode: string }[];
  recommendations?: { chapter: string; examCode: string; accuracy: number; attempted: number }[];
  user: { dailyTarget: number; targetExam: string | null };
};

export default function HomePersonal() {
  const [d, setD] = useState<Dash | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then(setD)
      .catch(() => {});
  }, []);

  if (!d) return null;
  const s = d.stats;
  const target = d.user.dailyTarget || 20;
  const todayPct = Math.min(100, Math.round((s.todayAttempted / target) * 100));
  const hasActivity = s.attempted > 0;

  return (
    <>
      {/* Continue practising + Your progress */}
      {hasActivity && (
        <section aria-labelledby="continue" className="grid gap-4 lg:grid-cols-2">
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h2 id="continue" className="font-bold text-navy-800 dark:text-slate-100">Continue practising</h2>
              <Link href="/dashboard" className="text-xs font-semibold text-sky-600 hover:underline">Dashboard →</Link>
            </div>
            <div className="mt-3 space-y-2">
              {s.dueRevision > 0 && (
                <Link href="/revision" className="flex items-center justify-between rounded-xl bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-800 hover:bg-sky-100 dark:bg-sky-500/10 dark:text-sky-300">
                  <span>🔁 Revise {s.dueRevision} due question{s.dueRevision === 1 ? "" : "s"}</span><span>→</span>
                </Link>
              )}
              {s.openMistakes > 0 && (
                <Link href="/library?tab=mistakes" className="flex items-center justify-between rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-300">
                  <span>🩹 Fix {s.openMistakes} mistake{s.openMistakes === 1 ? "" : "s"} in Mistake Book</span><span>→</span>
                </Link>
              )}
              <Link href="/practice" className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:bg-navy-900 dark:text-slate-200">
                <span>🎯 Practise more PYQs</span><span>→</span>
              </Link>
              <Link href="/mock" className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:bg-navy-900 dark:text-slate-200">
                <span>⏱️ Take a mock test</span><span>→</span>
              </Link>
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-navy-800 dark:text-slate-100">Your progress</h2>
              <Link href="/analytics" className="text-xs font-semibold text-sky-600 hover:underline">Analytics →</Link>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-900">
                <div className="text-xl font-black text-navy-700 dark:text-sky-300">{s.attempted}</div>
                <div className="text-[11px] text-slate-400">Attempted</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-900">
                <div className="text-xl font-black text-navy-700 dark:text-sky-300">{Math.round(s.accuracy)}%</div>
                <div className="text-[11px] text-slate-400">Accuracy</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-900">
                <div className="text-xl font-black text-navy-700 dark:text-sky-300">{s.streak}🔥</div>
                <div className="text-[11px] text-slate-400">Day streak</div>
              </div>
            </div>
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-500 dark:text-slate-400">Today&apos;s target: {s.todayAttempted}/{target} questions</span>
                <span className="font-bold text-sky-600">{todayPct}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
                <div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${todayPct}%` }} />
              </div>
            </div>
            {d.recommendations && d.recommendations.length > 0 && (
              <div className="mt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Focus next</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {d.recommendations.slice(0, 3).map((r) => (
                    <Link key={r.chapter} href={`/practice?exam=${r.examCode}&chapter=${encodeURIComponent(r.chapter)}`} className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-300">
                      {r.chapter} · {Math.round(r.accuracy)}%
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Recently practised */}
      {d.recentAttempts.length > 0 && (
        <section aria-labelledby="recent">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="recent" className="text-lg font-bold text-navy-800 dark:text-slate-100">Recently practised</h2>
            <Link href="/dashboard" className="text-xs font-semibold text-sky-600 hover:underline">View history →</Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {d.recentAttempts.slice(0, 3).map((a) => (
              <Link key={a.id} href={a.mode === "mock" || a.mode === "pyq-sim" ? `/mock/${a.id}` : "/analytics"} className="card p-4 transition hover:border-sky-400">
                <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{a.title}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {a.score} / {a.total} · {Math.round(a.accuracy)}% · {new Date(a.finished_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
