"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { SectionHeading, Spinner, EmptyState, Badge } from "@/components/ui";

type Data = {
  attempted: number;
  correct: number;
  incorrect: number;
  accuracy: number;
  totalTimeSec: number;
  avgTimePerQ: number;
  bySubject: { section: string; attempted: number; correct: number; accuracy: number }[];
  byChapter: { chapter: string; attempted: number; correct: number; accuracy: number }[];
  daily: { date: string; attempted: number; correct: number; time_sec: number }[];
  strongest: { chapter: string; attempted: number; accuracy: number }[];
  weakest: { chapter: string; attempted: number; accuracy: number }[];
  mockHistory: { id: number; score: number; total: number; accuracy: number; finished_at: string; mode: string }[];
  streak: number;
  comparisonAvailable: boolean;
  note: string;
};

function Bars({
  rows,
  color = "#0ea5e9",
}: {
  rows: { label: string; value: number; sub?: string }[];
  color?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="space-y-2.5">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="truncate font-medium text-slate-600 dark:text-slate-300">{r.label}</span>
            <span className="flex-none pl-2 font-semibold text-slate-500 dark:text-slate-400">
              {r.sub ?? `${r.value}%`}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${(r.value / max) * 100}%`, background: color }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/analytics")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Failed");
        setD(j);
      })
      .catch((e) => setErr(e.message));
  }, []);

  if (err) return <EmptyState title="Analytics unavailable" hint={err} />;
  if (!d)
    return (
      <div className="flex justify-center py-24 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );

  const hasData = d.attempted > 0;

  // daily sparkline
  const last14 = d.daily.slice(-14);
  const maxDaily = Math.max(1, ...last14.map((x) => x.attempted));

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Performance Analytics"
        sub="Every number below is computed from your actual attempts."
        right={
          <Link href="/revision" className="btn-primary">
            Smart revision →
          </Link>
        }
      />

      {!hasData ? (
        <EmptyState
          title="No activity yet"
          hint="Complete a practice session or mock test and your analytics will appear here."
          action={
            <Link href="/practice" className="btn-primary mt-2">
              Start practicing
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            {[
              { l: "Attempted", v: d.attempted },
              { l: "Correct", v: d.correct },
              { l: "Accuracy", v: `${d.accuracy}%` },
              { l: "Wrong", v: d.incorrect },
              { l: "Avg / question", v: `${d.avgTimePerQ}s` },
              { l: "Streak", v: `${d.streak}🔥` },
            ].map((c) => (
              <div key={c.l} className="card p-4 text-center">
                <div className="text-xl font-black text-navy-800 dark:text-sky-300">{c.v}</div>
                <div className="text-[11px] text-slate-400">{c.l}</div>
              </div>
            ))}
          </div>

          {/* Daily activity */}
          <div className="card p-5">
            <h3 className="mb-4 font-semibold text-slate-700 dark:text-slate-200">Daily attempts (last 14 active days)</h3>
            <div className="flex h-40 items-end gap-1.5">
              {last14.map((row) => (
                <div key={row.date} className="group relative flex flex-1 flex-col items-center gap-1">
                  <div className="flex w-full flex-1 flex-col justify-end gap-0.5">
                    <div
                      className="w-full rounded-t bg-emerald-400"
                      style={{ height: `${((row.correct / maxDaily) * 100) || 2}%` }}
                    />
                    <div
                      className="w-full rounded-b bg-rose-300 dark:bg-rose-500/60"
                      style={{ height: `${(((row.attempted - row.correct) / maxDaily) * 100) || 0}%` }}
                    />
                  </div>
                  <span className="text-[9px] text-slate-400">{row.date.slice(8)}</span>
                  <span className="pointer-events-none absolute -top-1 hidden group-hover:block rounded bg-navy-900 px-2 py-1 text-[10px] text-white">
                    {row.date}: {row.correct}/{row.attempted}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-4 text-[11px] text-slate-400">
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded bg-emerald-400 inline-block" /> correct</span>
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded bg-rose-300 inline-block" /> wrong</span>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card p-5">
              <h3 className="mb-4 font-semibold text-slate-700 dark:text-slate-200">Subject accuracy</h3>
              <Bars
                rows={d.bySubject
                  .filter((s) => s.attempted >= 1)
                  .map((s) => ({ label: `${s.section} (${s.attempted})`, value: s.accuracy }))}
              />
            </div>
            <div className="card p-5">
              <h3 className="mb-4 font-semibold text-slate-700 dark:text-slate-200">Mock history</h3>
              {d.mockHistory.length === 0 ? (
                <p className="text-sm text-slate-400">No mocks completed yet.</p>
              ) : (
                <ul className="space-y-2">
                  {d.mockHistory.slice(0, 8).map((m) => (
                    <li key={m.id}>
                      <Link
                        href={`/mock/${m.id}`}
                        className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm hover:border-sky-300 dark:border-navy-800"
                      >
                        <span className="text-slate-500">{m.finished_at?.slice(0, 10)}</span>
                        <span className="font-semibold">
                          {m.score}/{m.total}
                        </span>
                        <Badge kind={m.accuracy >= 60 ? "correct" : m.accuracy >= 40 ? "warn" : "wrong"}>
                          {m.accuracy}%
                        </Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card p-5">
              <h3 className="mb-4 font-semibold text-emerald-700 dark:text-emerald-400">💪 Strongest chapters</h3>
              {d.strongest.length ? (
                <Bars
                  color="#10b981"
                  rows={d.strongest.map((c) => ({ label: `${c.chapter} (${c.attempted})`, value: c.accuracy }))}
                />
              ) : (
                <p className="text-sm text-slate-400">Need at least 3 attempts per chapter.</p>
              )}
            </div>
            <div className="card p-5">
              <h3 className="mb-4 font-semibold text-rose-700 dark:text-rose-400">🎯 Weakest chapters</h3>
              {d.weakest.length ? (
                <div className="space-y-3">
                  <Bars
                    color="#f43f5e"
                    rows={d.weakest.map((c) => ({ label: `${c.chapter} (${c.attempted})`, value: c.accuracy }))}
                  />
                  <Link href="/practice" className="btn-primary mt-1 w-full">
                    Practice these topics →
                  </Link>
                </div>
              ) : (
                <p className="text-sm text-slate-400">Need at least 3 attempts per chapter.</p>
              )}
            </div>
          </div>

          {!d.comparisonAvailable && (
            <p className="rounded-lg bg-slate-100 px-4 py-3 text-xs text-slate-500 dark:bg-navy-900 dark:text-slate-400">
              ℹ️ {d.note}
            </p>
          )}
        </>
      )}
    </div>
  );
}
