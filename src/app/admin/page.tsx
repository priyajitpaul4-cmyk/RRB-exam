"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { SectionHeading, Spinner, Badge } from "@/components/ui";

type Stats = {
  questions: {
    total: number;
    published: number;
    unpublished: number;
    needsReview: number;
    withFigures: number;
    byExam: { exam_code: string; count: number }[];
    bySection: { section: string | null; count: number }[];
  };
  users: { total: number; students: number; guests: number; active7d: number };
  activity: { attempts: number; completed: number; answers: number; reportsOpen: number; aiCalls: number };
  imports: { id: number; filename: string; mode: string; status: string; counts: string; created_at: string }[];
  announcements: number;
};

export default function AdminHome() {
  const [s, setS] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/admin/stats")
      .then((r) => r.json())
      .then(setS)
      .catch(() => {});
  }, []);

  if (!s)
    return (
      <div className="flex justify-center py-20 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );

  return (
    <div className="space-y-6">
      <SectionHeading title="Admin Overview" sub="Live numbers from the database — no fabricated metrics." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { l: "Questions", v: s.questions.total, sub: `${s.questions.published} published` },
          { l: "Needs review", v: s.questions.needsReview, sub: "flagged at extraction" },
          { l: "Learners", v: s.users.students, sub: `${s.users.guests} guests · ${s.users.active7d} active 7d` },
          { l: "Attempts", v: s.activity.attempts, sub: `${s.activity.completed} completed` },
          { l: "Answers recorded", v: s.activity.answers, sub: "attempt_answers rows" },
          { l: "Open reports", v: s.activity.reportsOpen, sub: "from learners" },
          { l: "Figure files", v: s.questions.withFigures, sub: "questions with images" },
          { l: "AI calls", v: s.activity.aiCalls, sub: "rate-limited usage" },
        ].map((c) => (
          <div key={c.l} className="card p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{c.l}</div>
            <div className="mt-1 text-2xl font-black text-navy-800 dark:text-sky-300">{c.v}</div>
            <div className="text-[11px] text-slate-400">{c.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="mb-3 font-semibold text-slate-700 dark:text-slate-200">Bank by exam</h3>
          <ul className="space-y-2 text-sm">
            {s.questions.byExam.map((e) => (
              <li key={e.exam_code} className="flex items-center justify-between">
                <span>{e.exam_code}</span>
                <Badge kind="neutral">{e.count}</Badge>
              </li>
            ))}
          </ul>
          <h3 className="mb-2 mt-4 font-semibold text-slate-700 dark:text-slate-200">By section</h3>
          <ul className="space-y-2 text-sm">
            {s.questions.bySection.map((e) => (
              <li key={e.section || "none"} className="flex items-center justify-between">
                <span>{e.section || "(none)"}</span>
                <Badge kind="neutral">{e.count}</Badge>
              </li>
            ))}
          </ul>
        </div>

        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-slate-700 dark:text-slate-200">Recent imports</h3>
            <Link href="/admin/upload" className="text-sm font-semibold text-sky-600 hover:underline">
              Import →
            </Link>
          </div>
          {s.imports.length === 0 ? (
            <p className="text-sm text-slate-400">No imports yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {s.imports.slice(0, 8).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 dark:border-navy-800">
                  <span className="truncate">{i.filename}</span>
                  <span className="flex-none text-xs text-slate-400">
                    {i.mode} · {i.created_at.slice(0, 16).replace("T", " ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex gap-2">
            <Link href="/admin/questions" className="btn-primary flex-1">
              Review queue ({s.questions.needsReview})
            </Link>
            <Link href="/admin/reports" className="btn-secondary flex-1">
              Reports ({s.activity.reportsOpen})
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
