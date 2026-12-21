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
              <div>
                <p className="eyebrow">Jump back in</p>
                <h2 id="continue" className="mt-1 font-bold text-navy-800 dark:text-slate-100">
                  Continue practising
                </h2>
              </div>
              <Link href="/dashboard" className="text-xs font-semibold text-sky-600 hover:underline">
                Dashboard →
              </Link>
            </div>
            <div className="mt-4 space-y-2">
              {s.dueRevision > 0 && (
                <Link
                  href="/revision"
                  className="flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-800 transition hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300"
                >
                  <span>🔁 Revise {s.dueRevision} due question{s.dueRevision === 1 ? "" : "s"}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              )}
              {s.openMistakes > 0 && (
                <Link
                  href="/library?tab=mistakes"
                  className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                >
                  <span>🩹 Fix {s.openMistakes} mistake{s.openMistakes === 1 ? "" : "s"} in Mistake Book</span>
                  <span aria-hidden="true">→</span>
                </Link>
              )}
              <Link
                href="/practice"
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-sky-300 hover:text-sky-700 dark:border-navy-800 dark:bg-navy-900 dark:text-slate-200"
              >
                <span>🎯 Practise more PYQs</span>
                <span aria-hidden="true">→</span>
              </Link>
              <Link
                href="/mock"
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-sky-300 hover:text-sky-700 dark:border-navy-800 dark:bg-navy-900 dark:text-slate-200"
              >
                <span>⏱️ Take a mock test</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Your numbers</p>
                <h2 className="mt-1 font-bold text-navy-800 dark:text-slate-100">Your progress</h2>
              </div>
              <Link href="/analytics" className="text-xs font-semibold text-sky-600 hover:underline">
                Analytics →
              </Link>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="stat-tile">
                <div className="tnum text-xl font-black text-navy-700 dark:text-sky-300">{s.attempted}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Attempted</div>
              </div>
              <div className="stat-tile">
                <div className="tnum text-xl font-black text-navy-700 dark:text-sky-300">{Math.round(s.accuracy)}%</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Accuracy</div>
              </div>
              <div className="stat-tile">
                <div className="tnum text-xl font-black text-navy-700 dark:text-sky-300">{s.streak}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Day streak 🔥</div>
              </div>
            </div>
            <div className="mt-4">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  Today&apos;s target: {s.todayAttempted}/{target} questions
                </span>
                <span className="tnum font-bold text-sky-600">{todayPct}%</span>
              </div>
              <div className="track">
                <div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${todayPct}%` }} />
              </div>
            </div>
            {d.recommendations && d.recommendations.length > 0 && (
              <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Focus next</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {d.recommendations.slice(0, 3).map((r) => (
                    <Link
                      key={r.chapter}
                      href={`/practice?exam=${r.examCode}&chapter=${encodeURIComponent(r.chapter)}`}
                      className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 transition hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
                    >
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
            <div>
              <p className="eyebrow">History</p>
              <h2 id="recent" className="mt-1 text-lg font-bold text-navy-800 dark:text-slate-100">
                Recently practised
              </h2>
            </div>
            <Link href="/dashboard" className="text-xs font-semibold text-sky-600 hover:underline">
              View history →
            </Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {d.recentAttempts.slice(0, 3).map((a) => (
              <Link
                key={a.id}
                href={a.mode === "mock" || a.mode === "pyq-sim" ? `/mock/${a.id}` : "/analytics"}
                className="card card-hover p-4"
              >
                <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{a.title}</p>
                <p className="tnum mt-1 text-xs text-slate-400">
                  {a.score} / {a.total} · {Math.round(a.accuracy)}% ·{" "}
                  {new Date(a.finished_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
