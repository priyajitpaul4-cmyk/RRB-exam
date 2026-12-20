"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { SectionHeading, Spinner, Toast } from "@/components/ui";

type PlannerData = {
  date: string;
  tasks: { id: number; title: string; done: boolean; kind: string }[];
  week: { date: string; done: number; total: number; attempted: number; correct: number }[];
  dailyTarget: number;
  streak: number;
  prepLevel: string | null;
  targetExam: string | null;
  examName: string | null;
};

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function PlannerPage() {
  const [d, setD] = useState<PlannerData | null>(null);
  const [task, setTask] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    fetch("/api/planner")
      .then((r) => r.json())
      .then(setD)
      .catch(() => {});

  useEffect(() => {
    load();
  }, []);

  async function act(body: Record<string, unknown>, okMsg?: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await res.json();
      if (!res.ok) setToast(j.error || "Something went wrong");
      else if (okMsg) setToast(okMsg);
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (!d)
    return (
      <div className="flex justify-center py-24 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );

  const done = d.tasks.filter((t) => t.done).length;
  const total = d.tasks.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SectionHeading
        title="Study Planner"
        sub="Optional and flexible — plan as much or as little as you want. Everything here is free-form."
        right={
          <div className="flex items-center gap-2 rounded-xl bg-sky-50 px-3 py-1.5 text-sm font-bold text-sky-800 dark:bg-sky-500/15 dark:text-sky-300">
            🔥 {d.streak}-day streak
          </div>
        }
      />

      {/* Daily target */}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Today&apos;s question target</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Your current target is <b>{d.dailyTarget} questions/day</b>.
            {d.examName ? <> Preparing for <b>{d.examName}</b>.</> : <> Set your exam in <Link href="/settings" className="text-sky-600 underline">Settings</Link>.</>}
          </p>
        </div>
        <Link href="/settings" className="btn-secondary text-xs">Change target →</Link>
      </div>

      {/* Today's tasks */}
      <div className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-800 dark:text-slate-100">
            Today — {new Date(d.date + "T00:00:00Z").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
          </h3>
          {total > 0 && (
            <span className="text-xs font-semibold text-slate-500">
              {done}/{total} done
            </span>
          )}
        </div>

        {total > 0 && (
          <div className="mb-4 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Task completion">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (task.trim().length >= 3) {
              void act({ action: "add", title: task.trim() });
              setTask("");
            }
          }}
          className="flex gap-2"
        >
          <input
            className="input flex-1"
            placeholder="Add a task — e.g. ‘30 percentage PYQs’…"
            value={task}
            onChange={(e) => setTask(e.target.value)}
            aria-label="New task"
          />
          <button type="submit" className="btn-primary" disabled={busy || task.trim().length < 3}>
            Add
          </button>
        </form>

        {total === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-5 text-center dark:border-navy-700">
            <p className="text-sm text-slate-500 dark:text-slate-400">Nothing planned for today — and that&apos;s okay.</p>
            <p className="mt-1 text-xs text-slate-400">Want a sensible starting point? We&apos;ll write one for you based on your level.</p>
            <button onClick={() => act({ action: "seed-defaults" }, "Starter plan added ✓")} disabled={busy} className="btn-primary mt-3 text-xs">
              ✨ Give me a starter plan
            </button>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {d.tasks.map((t) => (
              <li
                key={t.id}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition ${
                  t.done ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/30 dark:bg-emerald-500/5" : "border-slate-100 dark:border-navy-800"
                }`}
              >
                <button
                  onClick={() => act({ action: "toggle", id: t.id })}
                  className={`flex h-6 w-6 flex-none items-center justify-center rounded-md border text-sm font-bold transition ${
                    t.done
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-slate-300 text-transparent hover:border-emerald-500 dark:border-navy-700"
                  }`}
                  aria-label={t.done ? "Mark not done" : "Mark done"}
                  aria-pressed={t.done}
                >
                  ✓
                </button>
                <span className={`flex-1 text-sm ${t.done ? "text-slate-400 line-through" : "text-slate-700 dark:text-slate-200"}`}>
                  {t.title}
                  {t.kind === "default" && <span className="ml-2 badge bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">suggested</span>}
                </span>
                <button
                  onClick={() => act({ action: "delete", id: t.id })}
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-rose-50 hover:text-rose-500 dark:text-slate-600 dark:hover:bg-rose-500/10"
                  aria-label="Delete task"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Week at a glance */}
      <div className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold text-slate-800 dark:text-slate-100">Last 7 days</h3>
          <Link href="/analytics" className="text-xs font-semibold text-sky-600 hover:underline">Full analytics →</Link>
        </div>
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {d.week.map((day) => {
            const dateObj = new Date(day.date + "T00:00:00Z");
            const isToday = day.date === d.date;
            const hit = day.attempted >= d.dailyTarget;
            return (
              <div
                key={day.date}
                title={`${day.date} — ${day.attempted} attempted (${day.correct} correct)${day.total ? `, ${day.done}/${day.total} tasks done` : ""}`}
                className={`flex flex-col items-center rounded-xl border px-1 py-2 ${
                  isToday ? "border-sky-400 bg-sky-50 dark:border-sky-500/50 dark:bg-sky-500/10" : "border-slate-100 dark:border-navy-800"
                }`}
              >
                <span className="text-[10px] font-semibold uppercase text-slate-400">{WEEKDAY[dateObj.getUTCDay()]}</span>
                <span className="mt-0.5 text-sm font-black text-navy-800 dark:text-sky-300">{day.attempted}</span>
                <span className={`mt-0.5 h-1.5 w-full rounded-full ${day.attempted === 0 ? "bg-slate-100 dark:bg-navy-800" : hit ? "bg-emerald-500" : "bg-sky-400"}`} />
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          Green bar = daily target met · blueprint shows questions attempted each day · consistency beats intensity.
        </p>
      </div>

      <p className="text-center text-xs text-slate-400">
        The planner is optional — closing it never affects your streaks. Planning is a tool, not a treadmill.
      </p>
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
