"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Badge, SectionHeading, Spinner } from "@/components/ui";

type Dash = {
  user: {
    name: string | null;
    role: string;
    targetExam: string | null;
    dailyTarget: number;
    prepLevel: string | null;
    onboarded: boolean;
  };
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
  recommendations?: { chapter: string; examCode: string; accuracy: number; attempted: number }[];
  continueSession?: { attemptId: number; count: number } | null;
  challenge?: { date: string; completed: boolean; result: { correct: number; total: number; score: number } | null; streak: number };
};

const LEVEL_LABEL: Record<string, string> = {
  beginner: "🌱 Beginner",
  intermediate: "🌿 Intermediate",
  advanced: "🌳 Advanced",
};

export default function DashboardPage() {
  const [d, setD] = useState<Dash | null>(null);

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
  const firstName = d.user.name ? d.user.name.split(" ")[0] : "Aspirant";
  const examLabel = d.user.targetExam === "RRB_TECHNICIAN_III" ? "Technician Grade III" : d.user.targetExam === "RRB_NTPC_UG" ? "NTPC Undergraduate" : null;
  const todayPct = Math.min(100, Math.round((s.todayAttempted / target) * 100));

  // beginner-friendly "what to do next" — max 3, progressive disclosure
  const nextSteps: { emoji: string; text: string; href: string }[] = [];
  if (s.dueRevision > 0) nextSteps.push({ emoji: "🔁", text: `Revise ${s.dueRevision} question${s.dueRevision === 1 ? "" : "s"} due in Smart Revision`, href: "/revision" });
  if (s.todayAttempted < target) nextSteps.push({ emoji: "🎯", text: `Answer ${target - s.todayAttempted} more question${target - s.todayAttempted === 1 ? "" : "s"} to hit today's target`, href: "/practice" });
  if (s.openMistakes > 0) nextSteps.push({ emoji: "🩹", text: `Fix ${s.openMistakes} mistake${s.openMistakes === 1 ? "" : "s"} from your Mistake Book`, href: "/library?tab=mistakes" });
  if (nextSteps.length === 0) nextSteps.push({ emoji: "⏱️", text: "Daily target met! Take a full mock to test yourself", href: "/mock" });
  if (nextSteps.length < 3) nextSteps.push({ emoji: "⚡", text: "Complete today's 10-question Daily Challenge", href: "/challenge" });

  return (
    <div className="space-y-6">
      {/* Onboarding banner for fresh students */}
      {!d.user.onboarded && (
        <Link href="/onboarding" className="flex items-center justify-between gap-4 rounded-2xl border border-sky-300 bg-sky-50 px-5 py-4 transition hover:bg-sky-100 dark:border-sky-500/40 dark:bg-sky-500/10 dark:hover:bg-sky-500/15">
          <span>
            <span className="block font-bold text-sky-900 dark:text-sky-200">👋 Welcome to RailPrep Nexus — let&apos;s personalize your path</span>
            <span className="text-xs text-sky-800/80 dark:text-sky-300/80">Pick your exam and level — it takes 2 minutes and unlocks your starter plan.</span>
          </span>
          <span className="flex-none rounded-lg bg-sky-600 px-4 py-2 text-xs font-bold text-white">Set up →</span>
        </Link>
      )}

      <SectionHeading
        title={`Welcome, ${firstName} 👋`}
        sub={examLabel ? `Preparing for RRB ${examLabel}` : "Your preparation at a glance"}
        right={<Link href="/ai-tutor" className="btn-secondary text-xs">🧠 Ask the AI Agent →</Link>}
      />

      {/* Chips row */}
      <div className="flex flex-wrap gap-2">
        {examLabel && <span className="badge bg-navy-50 px-3 py-1 text-[11px] text-navy-700 dark:bg-navy-800 dark:text-sky-300">🎓 RRB {examLabel}</span>}
        {d.user.prepLevel && <span className="badge bg-emerald-50 px-3 py-1 text-[11px] text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">{LEVEL_LABEL[d.user.prepLevel] || d.user.prepLevel}</span>}
        <span className="badge bg-slate-100 px-3 py-1 text-[11px] text-slate-500 dark:bg-navy-800 dark:text-slate-400">Target: {target} questions/day</span>
        {!examLabel && (
          <Link href="/settings" className="badge bg-amber-100 px-3 py-1 text-[11px] text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
            + Set your exam in Settings
          </Link>
        )}
      </div>

      {/* Continue learning + Today's plan + Challenge */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Continue learning */}
        <div className="card flex flex-col p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Continue learning</p>
          {d.continueSession ? (
            <>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                You have an unfinished practice session with <b>{d.continueSession.count} questions</b>. Pick up right where you stopped.
              </p>
              <Link href="/practice/session" className="btn-primary mt-auto pt-0 text-center text-xs" style={{ marginTop: "auto" }}>
                ▶ Resume session
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Fresh start — pick any subject and solve 10 real previous-year questions.
              </p>
              <Link href="/practice" className="btn-primary mt-3 text-xs">Start practicing PYQs →</Link>
            </>
          )}
        </div>

        {/* Today's plan */}
        <div className="card flex items-center gap-4 p-5">
          <div className="relative h-20 w-20 flex-none">
            <svg viewBox="0 0 36 36" className="h-20 w-20 -rotate-90" aria-hidden="true">
              <circle cx="18" cy="18" r="15.9" fill="none" strokeWidth="3" className="stroke-slate-200 dark:stroke-navy-800" />
              <circle cx="18" cy="18" r="15.9" fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-sky-500 transition-all" strokeDasharray={`${todayPct} ${100 - todayPct}`} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-base font-black text-navy-800 dark:text-sky-300">{s.todayAttempted}</span>
              <span className="text-[9px] text-slate-400">of {target}</span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Today&apos;s plan</p>
            <ul className="mt-1.5 space-y-1">
              {nextSteps.slice(0, 3).map((n, i) => (
                <li key={i}>
                  <Link href={n.href} className="block text-[11px] leading-snug text-slate-600 hover:text-sky-700 dark:text-slate-300 dark:hover:text-sky-300">
                    {n.emoji} {n.text} →
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/planner" className="mt-1.5 inline-block text-[10px] font-semibold text-sky-600 hover:underline">
              Open Study Planner →
            </Link>
          </div>
        </div>

        {/* Daily challenge */}
        <div className="card flex flex-col border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-5 dark:border-amber-500/30 dark:from-amber-500/10 dark:to-orange-500/10">
          <p className="text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">⚡ Daily Challenge</p>
          {d.challenge?.completed ? (
            <>
              <p className="mt-2 text-sm text-amber-900 dark:text-amber-200">
                Completed today — <b>{d.challenge.result?.correct}/{d.challenge.result?.total}</b> correct. See you tomorrow!
              </p>
              <div className="mt-2 text-xs font-semibold text-orange-700 dark:text-orange-300">🔥 {d.challenge.streak}-day challenge streak</div>
              <Link href="/challenge" className="btn-secondary mt-3 text-xs">Review today&apos;s result →</Link>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-amber-900 dark:text-amber-200">
                10 fresh questions — the same for every student today. One shot, no timer pressure.
              </p>
              <div className="mt-2 text-xs font-semibold text-orange-700 dark:text-orange-300">🔥 {d.challenge?.streak ?? 0}-day challenge streak</div>
              <Link href="/challenge" className="btn mt-3 bg-orange-500 px-4 py-2 text-center text-xs font-bold text-white hover:bg-orange-400">
                Take today&apos;s challenge →
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Key numbers — only four, big text */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Questions done", value: s.attempted.toLocaleString(), sub: `of ${s.bankTotal.toLocaleString()} in the bank`, href: "/analytics" },
          { label: "Accuracy", value: `${s.accuracy}%`, sub: "across everything you solved", href: "/analytics" },
          { label: "Day streak", value: `${s.streak}🔥`, sub: "practising daily pays off", href: "/planner" },
          { label: "Due for revision", value: s.dueRevision, sub: "spaced repetition, ready to review", href: "/revision" },
        ].map((c) => (
          <Link key={c.label} href={c.href} className="card p-4 transition hover:border-sky-300">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{c.label}</div>
            <div className="mt-1 text-2xl font-black text-navy-800 dark:text-sky-300">{c.value}</div>
            <div className="text-[10px] leading-snug text-slate-400">{c.sub}</div>
          </Link>
        ))}
      </div>

      {/* What you can do today — mocks & tests */}
      <div className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold text-slate-800 dark:text-slate-100">Ready to test yourself?</h3>
          <Link href="/mock" className="text-xs font-semibold text-sky-600 hover:underline">All mock tests →</Link>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { href: "/mock", emoji: "🏟️", label: "Full mock", sub: "Official pattern" },
            { href: "/mock", emoji: "📄", label: "PYQ paper", sub: "Real shift paper" },
            { href: "/practice?mode=chapter", emoji: "🧩", label: "Chapter drill", sub: "One chapter only" },
            { href: "/revision", emoji: "🔁", label: "Revision drill", sub: `${s.dueRevision} due now` },
          ].map((m) => (
            <Link key={m.label} href={m.href} className="rounded-xl border border-slate-100 p-3 text-center transition hover:border-sky-300 hover:bg-sky-50/40 dark:border-navy-800 dark:hover:bg-navy-900">
              <div className="text-2xl">{m.emoji}</div>
              <div className="mt-1 text-xs font-bold text-slate-700 dark:text-slate-200">{m.label}</div>
              <div className="text-[10px] text-slate-400">{m.sub}</div>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Last 7 days */}
        <div className="card p-5 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold text-slate-800 dark:text-slate-100">Last 7 days</h3>
            <Link href="/analytics" className="text-xs font-semibold text-sky-600 hover:underline">Analytics →</Link>
          </div>
          <div className="flex h-32 items-end gap-2">
            {Array.from({ length: 7 }).map((_, i) => {
              const day = d.weekly[i];
              const max = Math.max(10, ...d.weekly.map((w) => w.attempted));
              const h = day ? Math.max(6, (day.attempted / max) * 100) : 4;
              return (
                <div key={i} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-full w-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t-md ${day && day.attempted > 0 ? "bg-sky-500" : "bg-slate-200 dark:bg-navy-800"}`}
                      style={{ height: `${h}%` }}
                      title={day ? `${day.attempted} attempted, ${day.attempted ? Math.round((day.correct / day.attempted) * 100) : 0}% accurate` : "No activity"}
                    />
                  </div>
                  <span className="text-[10px] text-slate-400">{day ? day.date.slice(8) : "·"}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent tests */}
        <div className="card p-5 lg:col-span-2">
          <h3 className="mb-3 font-bold text-slate-800 dark:text-slate-100">Recent tests</h3>
          {d.recentAttempts.length === 0 ? (
            <p className="text-sm text-slate-400">
              No tests yet — <Link href="/mock" className="text-sky-600 underline">take your first mock</Link>. It&apos;s free and the timer doesn&apos;t judge you.
            </p>
          ) : (
            <ul className="space-y-2">
              {d.recentAttempts.map((a) => (
                <li key={a.id}>
                  <Link href={`/mock/${a.id}`} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2 text-sm transition hover:border-sky-300 dark:border-navy-800">
                    <span className="min-w-0 truncate font-medium text-slate-700 dark:text-slate-200">{a.title}</span>
                    <Badge kind={a.accuracy >= 60 ? "correct" : a.accuracy >= 40 ? "warn" : "wrong"}>
                      {a.score}/{a.total}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Weak topics with friendly recommendations */}
      {d.recommendations && d.recommendations.length > 0 && (
        <div className="card p-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-bold text-slate-800 dark:text-slate-100">Focus here next</h3>
            <span className="text-[10px] uppercase tracking-wide text-slate-400">based on your attempts</span>
          </div>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            These chapters gave you trouble. Revising them before your next mock is the highest-return move you can make.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {d.recommendations.map((w) => {
              const acc = Math.round(w.accuracy);
              const msg =
                acc >= 60
                  ? `Your ${w.chapter} is improving — keep the rhythm.`
                  : acc >= 40
                    ? `Revise ${w.chapter} once more, then attempt 20 PYQs.`
                    : `Revise ${w.chapter} before another mock — NCERT/notes first, then practice.`;
              return (
                <Link
                  key={w.chapter}
                  href={`/questions?chapter=${encodeURIComponent(w.chapter)}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-4 py-3 transition hover:border-rose-300 dark:border-navy-800"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-700 dark:text-slate-200">{w.chapter}</span>
                    <span className="text-[10px] text-slate-400">{msg}</span>
                  </span>
                  <span className={`flex-none text-sm font-black ${acc >= 60 ? "text-emerald-600" : "text-rose-500"}`}>{acc}%</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* First-time help */}
      <p className="text-center text-xs text-slate-400">
        New to RailPrep Nexus? <Link href="/start" className="font-semibold text-sky-600 hover:underline">Read the 2-minute beginner&apos;s guide →</Link>
      </p>
    </div>
  );
}
