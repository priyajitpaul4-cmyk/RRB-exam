"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge, SectionHeading, Spinner } from "@/components/ui";

type Dash = {
  user: { name: string | null; role: string; targetExam: string | null; dailyTarget: number };
  stats: {
    bankTotal: number;
    attempted: number;
    remaining: number;
    accuracy: number;
    streak: number;
    totalTimeSec: number;
    todayAttempted: number;
    todayCorrect: number;
    bookmarked: number;
    dueRevision: number;
    openMistakes: number;
  };
  weekly: { date: string; attempted: number; correct: number }[];
  recentAttempts: { id: number; title: string; score: number; total: number; accuracy: number; finished_at: string; mode: string }[];
  subjectPerf?: { section: string; attempted: number; correct: number }[];
  openAttempt?: { id: number } | null;
  weak?: { chapter: string; attempted: number; correct: number }[];
  papers?: { session_index: number; test_date: string; test_time: string; count: number }[];
  counts?: { exam_code: string; exam_name: string; count: number }[];
};

export default function DashboardPage() {
  const [d, setD] = useState<Dash | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then(setD)
      .catch(() => {});
  }, []);

  if (!d)
    return (
      <div className="flex justify-center py-24 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );

  const s = d.stats;
  const target = d.user.dailyTarget || 20;
  const todayPct = Math.min(100, Math.round((s.todayAttempted / target) * 100));

  return (
    <div className="space-y-6">
      <SectionHeading
        title={`Welcome${d.user.name ? `, ${d.user.name.split(" ")[0]}` : ""} 👋`}
        sub={d.user.targetExam ? `Target: ${d.user.targetExam.replace("_", " ")}` : "Your preparation dashboard"}
        right={
          <div className="flex gap-2">
            <Link href="/practice" className="btn-secondary">
              Quick practice
            </Link>
            <Link href="/mock" className="btn-primary">
              Start mock
            </Link>
          </div>
        }
      />

      {/* Today goal */}
      <div className="card flex flex-wrap items-center gap-5 p-5">
        <div className="relative h-20 w-20 flex-none">
          <svg viewBox="0 0 36 36" className="h-20 w-20 -rotate-90">
            <circle cx="18" cy="18" r="15.9" fill="none" strokeWidth="3" className="stroke-slate-200 dark:stroke-navy-800" />
            <circle
              cx="18"
              cy="18"
              r="15.9"
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
              className="stroke-sky-500 transition-all"
              strokeDasharray={`${todayPct} ${100 - todayPct}`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-black text-navy-800 dark:text-sky-300">{s.todayAttempted}</span>
            <span className="text-[10px] text-slate-400">of {target}</span>
          </div>
        </div>
        <div className="min-w-[180px] flex-1">
          <p className="font-semibold text-slate-700 dark:text-slate-200">Today&apos;s goal</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {s.todayAttempted} attempted · {s.todayCorrect} correct today. Keep the {s.streak}-day streak alive!
          </p>
        </div>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="text-xl font-black text-navy-800 dark:text-sky-300">{s.streak}🔥</div>
            <div className="text-[11px] text-slate-400">Day streak</div>
          </div>
          <div>
            <div className="text-xl font-black text-navy-800 dark:text-sky-300">{s.dueRevision}</div>
            <div className="text-[11px] text-slate-400">Due revision</div>
          </div>
          <div>
            <div className="text-xl font-black text-navy-800 dark:text-sky-300">{s.openMistakes}</div>
            <div className="text-[11px] text-slate-400">Open mistakes</div>
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Questions attempted", value: s.attempted, sub: `of ${s.bankTotal} in bank`, href: "/analytics" },
          { label: "Overall accuracy", value: `${s.accuracy}%`, sub: "across all practice", href: "/analytics" },
          { label: "Remaining untouched", value: s.remaining, sub: "fresh questions left", href: "/questions" },
          { label: "Bookmarks", value: s.bookmarked, sub: "saved questions", href: "/library?tab=bookmarks" },
        ].map((c) => (
          <Link key={c.label} href={c.href} className="card p-4 transition hover:border-sky-300">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{c.label}</div>
            <div className="mt-1 text-2xl font-black text-navy-800 dark:text-sky-300">{c.value}</div>
            <div className="text-[11px] text-slate-400">{c.sub}</div>
          </Link>
        ))}
      </div>

      {/* Weekly chart */}
      <div className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold text-slate-700 dark:text-slate-200">Last 7 days</h3>
          <Link href="/analytics" className="text-sm font-semibold text-sky-600 hover:underline">
            Full analytics →
          </Link>
        </div>
        <div className="flex h-36 items-end gap-2">
          {Array.from({ length: 7 }).map((_, i) => {
            const day = d.weekly[i];
            const max = Math.max(10, ...d.weekly.map((w) => w.attempted));
            const h = day ? Math.max(6, (day.attempted / max) * 100) : 4;
            const acc = day && day.attempted ? Math.round((day.correct / day.attempted) * 100) : 0;
            return (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex w-full flex-1 items-end">
                  <div
                    className={`w-full rounded-t-md ${day ? "bg-sky-500" : "bg-slate-200 dark:bg-navy-800"}`}
                    style={{ height: `${h}%` }}
                    title={day ? `${day.attempted} attempted, ${acc}% accurate` : "No activity"}
                  />
                </div>
                <span className="text-[10px] text-slate-400">
                  {day ? day.date.slice(8) : "·"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Recent attempts */}
        <div className="card p-5">
          <h3 className="mb-3 font-semibold text-slate-700 dark:text-slate-200">Recent tests</h3>
          {d.recentAttempts.length === 0 ? (
            <p className="text-sm text-slate-400">
              No completed tests yet — <Link href="/mock" className="text-sky-600 underline">take your first mock</Link>.
            </p>
          ) : (
            <ul className="space-y-2">
              {d.recentAttempts.map((a) => (
                <li key={a.id}>
                  <Link
                    href={`/mock/${a.id}`}
                    className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2.5 text-sm transition hover:border-sky-300 dark:border-navy-800"
                  >
                    <span className="truncate font-medium">{a.title}</span>
                    <Badge kind={a.accuracy >= 60 ? "correct" : a.accuracy >= 40 ? "warn" : "wrong"}>
                      {a.score}/{a.total}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {d.openAttempt && (
            <Link href="/practice/session" className="mt-3 block text-sm font-semibold text-sky-600 hover:underline">
              ▶ Continue unfinished practice session →
            </Link>
          )}
        </div>

        {/* Weak areas */}
        <div className="card p-5">
          <h3 className="mb-3 font-semibold text-slate-700 dark:text-slate-200">Needs work</h3>
          {!d.weak?.length ? (
            <p className="text-sm text-slate-400">
              Attempt a few chapter tests and your weakest chapters will show up here with targeted practice links.
            </p>
          ) : (
            <ul className="space-y-2">
              {d.weak.map((w) => {
                const acc = Math.round((w.correct / w.attempted) * 100);
                return (
                  <li key={w.chapter} className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate">{w.chapter}</span>
                    <span className="flex items-center gap-2">
                      <span className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
                        <span className="block h-full rounded-full bg-rose-500" style={{ width: `${acc}%` }} />
                      </span>
                      <span className="w-10 text-right font-semibold text-rose-500">{acc}%</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <button onClick={() => router.push("/revision")} className="btn-primary mt-4 w-full">
            Practice weak topics →
          </button>
        </div>
      </div>

      {/* New papers */}
      {d.papers && d.papers.length > 0 && (
        <div className="card p-5">
          <h3 className="mb-3 font-semibold text-slate-700 dark:text-slate-200">Recently added PYQ papers</h3>
          <div className="flex flex-wrap gap-2">
            {d.papers.map((p) => (
              <Link
                key={p.session_index}
                href="/mock"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-sky-400 dark:border-navy-700"
              >
                {p.test_date} · {p.test_time} <span className="text-slate-400">({p.count} Q)</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
