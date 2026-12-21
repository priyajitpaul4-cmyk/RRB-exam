"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Spinner, Toast } from "@/components/ui";

type Profile = {
  id: number;
  name: string;
  initial: string;
  joinedAt: string;
  targetExam: string | null;
  rank: number | null;
  sets: number;
  attempted: number;
  correct: number;
  accuracy: number;
  timeSec: number;
  totalScore: number;
  bestScore: number;
};

type ExamStat = { examCode: string; examName: string; sets: number; attempted: number; correct: number; accuracy: number };
type Recent = {
  id: number;
  mode: string;
  examCode: string | null;
  examName: string | null;
  total: number;
  correct: number;
  score: number;
  accuracy: number;
  finishedAt: string;
};

const MODE_LABEL: Record<string, string> = {
  practice: "Practice",
  mock: "Mock test",
  "pyq-sim": "PYQ simulation",
  challenge: "Daily challenge",
  revision: "Revision",
  custom: "Custom set",
};

export default function LeaderboardProfilePage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<{ profile: Profile; byExam: ExamStat[]; recent: Recent[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/leaderboard/${params.id}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Profile not found");
        setData(d);
      })
      .catch((e) => setError(e.message));
  }, [params.id]);

  if (error) {
    return (
      <div className="mx-auto max-w-lg card p-8 text-center">
        <div className="text-4xl">🔒</div>
        <h1 className="mt-2 font-bold text-slate-800 dark:text-slate-100">Profile not available</h1>
        <p className="mt-1 text-sm text-slate-500">{error}</p>
        <Link href="/leaderboard" className="btn-secondary mt-4 inline-block text-xs">← Back to leaderboard</Link>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex justify-center py-24 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  const p = data.profile;
  const hours = Math.floor(p.timeSec / 3600);
  const mins = Math.floor((p.timeSec % 3600) / 60);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/leaderboard" className="inline-block text-xs font-semibold text-sky-600 hover:underline">
        ← Back to leaderboard
      </Link>

      {/* Profile header */}
      <div className="card p-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex h-16 w-16 flex-none items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-navy-600 text-2xl font-black text-white">
            {p.initial}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-black text-navy-800 dark:text-slate-100">{p.name}</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {p.targetExam ? `Preparing for ${p.targetExam}` : "RRB aspirant"} · joined{" "}
              {new Date(p.joinedAt).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.rank ? (
                <span className="badge bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">🏆 All-time rank #{p.rank}</span>
              ) : (
                <span className="badge bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-300">Not ranked yet (needs 10+ attempts)</span>
              )}
              <span className="badge bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">Public profile</span>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-navy-900">
            <div className="text-xl font-black text-navy-700 dark:text-sky-300">{p.attempted}</div>
            <div className="text-[11px] text-slate-400">Questions attempted</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-navy-900">
            <div className="text-xl font-black text-navy-700 dark:text-sky-300">{p.accuracy}%</div>
            <div className="text-[11px] text-slate-400">Accuracy</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-navy-900">
            <div className="text-xl font-black text-navy-700 dark:text-sky-300">{p.sets}</div>
            <div className="text-[11px] text-slate-400">Sets completed</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-navy-900">
            <div className="text-xl font-black text-navy-700 dark:text-sky-300">{p.totalScore}</div>
            <div className="text-[11px] text-slate-400">Total score</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-navy-900">
            <div className="text-xl font-black text-navy-700 dark:text-sky-300">{hours > 0 ? `${hours}h ${mins}m` : `${mins}m`}</div>
            <div className="text-[11px] text-slate-400">Time practised</div>
          </div>
        </div>
      </div>

      {/* Per-exam performance */}
      {data.byExam.length > 0 && (
        <div className="card p-5">
          <h2 className="font-bold text-navy-800 dark:text-slate-100">Performance by examination</h2>
          <div className="mt-3 space-y-3">
            {data.byExam.map((e) => (
              <div key={e.examCode}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{e.examName}</span>
                  <span className="text-xs text-slate-400">
                    {e.correct}/{e.attempted} correct · {e.accuracy}% · {e.sets} sets
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
                  <div className="h-full rounded-full bg-sky-500" style={{ width: `${e.accuracy}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent activity */}
      <div className="card p-5">
        <h2 className="font-bold text-navy-800 dark:text-slate-100">Recent practice</h2>
        {data.recent.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">No completed sessions yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 dark:divide-navy-800">
            {data.recent.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-700 dark:text-slate-200">
                    {MODE_LABEL[r.mode] || r.mode}
                    {r.examName && <span className="ml-2 text-xs font-normal text-slate-400">{r.examName}</span>}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {new Date(r.finishedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {r.correct}/{r.total} correct
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-black text-navy-700 dark:text-sky-300">{r.score}</p>
                  <p className="text-[10px] text-slate-400">{r.accuracy}%</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-center text-[11px] text-slate-400">
        Public profiles show only leaderboard statistics. Email addresses and other private details are never shown.
      </p>
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
