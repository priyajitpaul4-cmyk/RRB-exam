"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { SectionHeading, Spinner, Toast } from "@/components/ui";

type Entry = { rank: number; name: string; userId: number; attempted: number; correct: number; accuracy: number; you: boolean };
type You = { rank: number; attempted: number; correct: number; accuracy: number; qualified: boolean } | null;
type Ach = { code: string; title: string; desc: string; icon: string; earned: boolean };

const PERIODS = [
  { id: "all", label: "All-time" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "challenges", label: "Daily Challenge" },
] as const;

const EXAMS = [
  { code: "", label: "Both exams" },
  { code: "RRB_TECHNICIAN_III", label: "Technician III" },
  { code: "RRB_NTPC_UG", label: "NTPC UG" },
];

export default function LeaderboardPage() {
  const [period, setPeriod] = useState<"all" | "week" | "month" | "challenges">("all");
  const [exam, setExam] = useState("");
  const [data, setData] = useState<{ entries: Entry[]; you: You; guest: boolean; optedOut: boolean; note: string } | null>(null);
  const [achievements, setAchievements] = useState<Ach[] | null>(null);
  const [earnedCount, setEarnedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/leaderboard?period=${period}&exam=${encodeURIComponent(exam)}`)
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [period, exam]);

  useEffect(() => {
    fetch("/api/achievements")
      .then((r) => r.json())
      .then((d) => {
        setAchievements(d.achievements || []);
        setEarnedCount(d.earnedCount || 0);
        if (d.newlyEarned?.length) setToast(`🏅 New badge: ${d.newlyEarned.length} achievement unlocked!`);
      })
      .catch(() => {});
  }, []);

  const periodLabel = PERIODS.find((p) => p.id === period)?.label || "All-time";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SectionHeading
        eyebrow="Section 06"
        title="Leaderboard"
        sub="Optional, anonymous, and friendly. Rankings never affect your exam — practice at your own pace."
        right={
          <Link href="/challenge" className="btn-primary text-xs">
            ⚡ Daily Challenge →
          </Link>
        }
      />

      {/* Daily challenge promo */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-orange-200 bg-gradient-to-r from-amber-50 to-orange-50 p-5 sm:flex-row sm:items-center dark:border-orange-500/30 dark:from-amber-500/10 dark:to-orange-500/10">
        <div>
          <p className="font-bold text-amber-900 dark:text-amber-300">⚡ Today&apos;s Daily Challenge is live</p>
          <p className="text-xs text-amber-800/80 dark:text-amber-200/80">
            10 questions, the same for every student today — a quick, friendly competition without pressure.
          </p>
        </div>
        <Link href="/challenge" className="btn bg-orange-500 text-xs font-bold text-white hover:bg-orange-400">
          Take today&apos;s challenge →
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1.5" role="tablist" aria-label="Leaderboard period">
          {PERIODS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={period === t.id}
              onClick={() => setPeriod(t.id)}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                period === t.id ? "bg-sky-500 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-navy-900 dark:text-slate-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <select
          className="input ml-auto !w-auto text-sm"
          value={exam}
          onChange={(e) => setExam(e.target.value)}
          aria-label="Filter by examination"
        >
          {EXAMS.map((e) => (
            <option key={e.code} value={e.code}>
              {e.label}
            </option>
          ))}
        </select>
      </div>

      {/* Your rank card */}
      {data?.you && (
        <div className="card flex flex-wrap items-center justify-between gap-4 border-sky-200 bg-sky-50/50 p-4 dark:border-sky-500/30 dark:bg-sky-500/5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-400">You · {periodLabel}</p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {data.you.qualified ? (
                <>Rank <b className="text-navy-800 dark:text-sky-300">#{data.you.rank}</b> · {data.you.correct} correct of {data.you.attempted} attempted · {data.you.accuracy}% accuracy</>
              ) : (
                <>Attempt at least <b>10 questions</b> {period === "challenges" ? "in challenges" : "in this view"} to qualify — you have <b>{data.you.attempted}</b> so far. Keep going!</>
              )}
            </p>
          </div>
          {data.optedOut && (
            <Link href="/settings" className="badge bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              You&apos;re hidden — manage in Settings
            </Link>
          )}
        </div>
      )}
      {data?.guest && (
        <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 dark:border-navy-700 dark:text-slate-400">
          Guests don&apos;t appear on leaderboards — <Link href="/register" className="font-semibold text-sky-600 underline">create a free account</Link> to join (takes 20 seconds, guest progress merges automatically).
        </div>
      )}

      {/* Rankings */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16 text-slate-400"><Spinner className="h-6 w-6" /></div>
        ) : !data || data.entries.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="text-4xl">🌱</div>
            <h3 className="mt-2 font-bold text-slate-700 dark:text-slate-200">No one has qualified yet</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              Be the first — attempt 10+ questions {period === "challenges" ? "in daily challenges" : "with a free account in this view"} and take the top spot.
            </p>
            <Link href="/practice" className="btn-primary mt-4 inline-flex text-xs">Start practising →</Link>
          </div>
        ) : (
          <>
          {data.entries.length >= 3 && (
            <div className="grid grid-cols-3 items-end gap-2 px-4 pb-5 pt-2 sm:gap-3">
              {[data.entries[1], data.entries[0], data.entries[2]].map((e, i) => {
                if (!e) return <div key={i} />;
                const heights = ["h-20", "h-28", "h-16"];
                const medals = ["🥈", "🥇", "🥉"];
                return (
                  <Link
                    key={e.userId}
                    href={`/leaderboard/${e.userId}`}
                    className="group flex flex-col items-center gap-2 text-center"
                  >
                    <span className="text-2xl" aria-hidden="true">{medals[i]}</span>
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-100 text-sm font-bold text-navy-700 dark:bg-navy-800 dark:text-sky-300">
                      {e.name[0]?.toUpperCase()}
                    </span>
                    <span className="block w-full truncate text-sm font-semibold text-slate-800 group-hover:text-sky-700 dark:text-slate-100 dark:group-hover:text-sky-300">
                      {e.name}
                    </span>
                    <span className="tnum -mt-1 text-xs text-slate-400">{e.correct} correct</span>
                    <span
                      className={`w-full ${heights[i]} rounded-t-xl bg-gradient-to-b from-sky-400/80 to-sky-600/30 dark:from-sky-400/40 dark:to-sky-600/10 ${
                        i === 1 ? "ring-1 ring-sky-300 dark:ring-sky-500/40" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          )}
          <ol className="divide-y divide-slate-100 dark:divide-navy-800">
            {(data.entries.length >= 3 ? data.entries.slice(3) : data.entries).map((e) => (
              <li key={e.userId} className={`flex items-center gap-3 px-4 py-3 ${e.you ? "bg-sky-50 dark:bg-sky-500/10" : ""}`}>
                <span className={`w-8 text-center text-lg font-black ${
                  e.rank === 1 ? "text-amber-500" : e.rank === 2 ? "text-slate-400" : e.rank === 3 ? "text-amber-700" : "text-slate-400"
                }`}>
                  {e.rank <= 3 ? ["🥇", "🥈", "🥉"][e.rank - 1] : e.rank}
                </span>
                <Link
                  href={`/leaderboard/${e.userId}`}
                  className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-navy-100 text-sm font-bold text-navy-700 transition hover:bg-sky-100 dark:bg-navy-800 dark:text-sky-300"
                  title={`View ${e.name}'s public profile`}
                >
                  {e.name[0]?.toUpperCase()}
                </Link>
                <span className="min-w-0 flex-1">
                  <Link href={`/leaderboard/${e.userId}`} className="block truncate text-sm font-semibold text-slate-800 hover:text-sky-700 dark:text-slate-100 dark:hover:text-sky-300">
                    {e.name}{e.you && <span className="ml-2 badge bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">you</span>}
                  </Link>
                  <span className="text-[11px] text-slate-400">{e.attempted} attempted · {e.accuracy}% accuracy</span>
                </span>
                <span className="text-right">
                  <span className="block text-base font-black text-navy-800 dark:text-sky-300">{e.correct}</span>
                  <span className="text-[10px] uppercase text-slate-400">correct</span>
                </span>
              </li>
            ))}
          </ol>
          </>
        )}
      </div>
      {data?.note && <p className="text-center text-[11px] text-slate-400">{data.note}</p>}

      {/* Achievements */}
      <section>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">Achievements</h2>
            <p className="text-xs text-slate-500">{earnedCount} of {achievements?.length ?? "…"} unlocked — practice earns them, not payments.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {(achievements || []).map((a) => (
            <div
              key={a.code}
              title={a.desc}
              className={`card flex flex-col items-center gap-1 p-3 text-center transition ${
                a.earned ? "border-amber-300 bg-amber-50/60 dark:border-amber-500/40 dark:bg-amber-500/5" : "opacity-55 grayscale"
              }`}
            >
              <span className="text-3xl" aria-hidden="true">{a.earned ? a.icon : "🔒"}</span>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{a.title}</span>
              <span className="text-[10px] leading-snug text-slate-400">{a.desc}</span>
            </div>
          ))}
        </div>
      </section>
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
