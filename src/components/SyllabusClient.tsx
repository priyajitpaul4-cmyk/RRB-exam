"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { EXAMS, EXAM_LIST } from "@/lib/syllabus";

// High-yield chapters (based on PYQ weightage & official guidance) — marked ⭐
const IMPORTANT_CHAPTERS = new Set([
  "Percentage",
  "Profit, Loss & Discount",
  "Time, Speed & Distance",
  "Time & Work, Pipes & Cisterns",
  "Series",
  "Coding–Decoding",
  "Syllogism",
  "Physics",
  "Chemistry",
  "Life Sciences",
  "Current Events",
  "Number System & Simplification",
  "Interest",
  "Puzzles",
]);

function storageKey(examCode: string) {
  return `rn_syllabus_done_${examCode}`;
}

function ProgressRing({ pct }: { pct: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const off = c - (pct / 100) * c;
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={`Syllabus completion ${pct}%`}>
      <circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" className="stroke-slate-200 dark:stroke-navy-800" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={off}
        className="stroke-emerald-500 transition-all duration-500"
        transform="rotate(-90 32 32)"
      />
      <text x="32" y="37" textAnchor="middle" className="tnum fill-slate-700 text-[13px] font-black dark:fill-slate-100">
        {pct}%
      </text>
    </svg>
  );
}

export default function SyllabusClient({ initialExam }: { initialExam: string }) {
  const examParam = initialExam || "";
  const active = EXAMS[examParam] || EXAM_LIST[0];
  const [search, setSearch] = useState("");
  const [done, setDone] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey(active.code));
      if (raw) setDone(new Set(JSON.parse(raw) as string[]));
      else setDone(new Set());
    } catch {
      setDone(new Set());
    }
    setExpanded(new Set());
    setSearch("");
  }, [active.code]);

  function toggleDone(chapter: string) {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(chapter)) next.delete(chapter);
      else next.add(chapter);
      try {
        localStorage.setItem(storageKey(active.code), JSON.stringify([...next]));
      } catch {}
      return next;
    });
  }

  function toggleExpand(key: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const allChapters = useMemo(() => active.syllabus.flatMap((s) => s.chapters), [active]);
  const total = allChapters.length;
  const pct = total ? Math.round((done.size / total) * 100) : 0;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return active.syllabus;
    return active.syllabus
      .map((sec) => ({
        ...sec,
        chapters: sec.chapters.filter(
          (ch) =>
            ch.name.toLowerCase().includes(q) ||
            ch.topics.some((t) => t.toLowerCase().includes(q)) ||
            sec.title.toLowerCase().includes(q)
        ),
      }))
      .filter((sec) => sec.chapters.length > 0);
  }, [active, search]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-navy-100 bg-navy-50 px-5 py-4 text-sm text-navy-900 dark:border-navy-800 dark:bg-navy-900/60 dark:text-slate-200">
        <p className="font-bold">📖 How to use this page (especially if you&apos;re new)</p>
        <ol className="mt-1.5 list-inside list-decimal space-y-0.5 text-[13px] text-slate-600 dark:text-slate-300">
          <li><b>First</b>, understand your exam&apos;s pattern — <Link href={`/exam-pattern?exam=${active.code}`} className="font-semibold text-sky-600 hover:underline">open Exam Pattern →</Link> (2 minutes, tells you where marks come from).</li>
          <li><b>Then</b>, scan the syllabus below — heavier sections (like General Science, 40 questions) deserve more daily time.</li>
          <li><b>Finally</b>, tick chapters as you finish them and start practising PYQs — every chapter links straight into the question bank.</li>
        </ol>
        <p className="mt-2 text-[12px] text-slate-500 dark:text-slate-400">
          <span className="badge bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">Official syllabus</span>{" "}
          Chapters &amp; topics below follow the official notification. ⭐ = high-yield (based on PYQ weightage). Anything marked “Recommended” is extra practice guidance, not official syllabus.
        </p>
      </div>

      <div>
        <p className="eyebrow">Section 01</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-navy-800 dark:text-slate-100">Syllabus</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Complete chapter-wise syllabus for {active.name} — cross-checked against official notifications.
        </p>
      </div>

      <div className="sticky top-14 z-30 -mx-1 bg-slate-50/90 px-1 py-2 backdrop-blur dark:bg-navy-950/90">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Select examination">
          {EXAM_LIST.map((e) => (
            <Link
              key={e.code}
              href={`/syllabus?exam=${e.code}`}
              role="tab"
              aria-selected={e.code === active.code}
              className={`focusable rounded-lg px-4 py-2 text-sm font-semibold transition ${
                e.code === active.code
                  ? "bg-sky-500 text-white shadow-soft"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:text-sky-700 dark:border-navy-800 dark:bg-navy-900 dark:text-slate-300"
              }`}
            >
              {e.shortName}
            </Link>
          ))}
        </div>
      </div>

      {/* Search + progress */}
      <div className="card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <label className="label" htmlFor="syllabus-search">Search topics</label>
            <input
              id="syllabus-search"
              className="input"
              placeholder="Try “Percentage”, “Physics”, “Series”…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3 sm:text-right">
            <ProgressRing pct={pct} />
            <div>
              <p className="tnum text-sm font-bold text-navy-700 dark:text-sky-300">
                {done.size} / {total} chapters completed ({pct}%)
              </p>
              <div className="track mt-1.5 sm:w-56 sm:ml-auto">
                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Saved on this device. Register to sync across devices.</p>
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/exam-pattern?exam=${active.code}`} className="btn-secondary text-xs">📋 Exam Pattern →</Link>
          <Link href={`/practice?exam=${active.code}`} className="btn-primary text-xs">Start practice →</Link>
          <Link href="/calculator" className="btn-secondary text-xs">🧮 Marks Calculator</Link>
        </div>
      </div>

      {/* Syllabus sections */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">Complete syllabus — {active.name}</h2>
        {filtered.length === 0 && (
          <div className="card p-6 text-center text-sm text-slate-400">
            No chapters match “{search}”. Try a shorter keyword.
          </div>
        )}
        {filtered.map((sec) => {
          const secDone = sec.chapters.filter((c) => done.has(c.name)).length;
          const isOpen = expanded.has(sec.key) || search.trim().length > 0;
          return (
            <div key={sec.key} className="card overflow-hidden">
              <button
                onClick={() => toggleExpand(sec.key)}
                aria-expanded={isOpen}
                className="flex w-full items-start justify-between gap-3 p-5 text-left"
              >
                <div>
                  <h3 className="font-bold text-navy-700 dark:text-sky-300">
                    {sec.title} <span className="ml-1 text-xs font-normal text-slate-400">({secDone}/{sec.chapters.length} done)</span>
                  </h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{sec.guidance}</p>
                </div>
                <span className="flex-none text-slate-400">{isOpen ? "−" : "+"}</span>
              </button>
              {isOpen && (
                <div className="border-t border-slate-100 px-5 pb-5 pt-4 dark:border-navy-800">
                  <div className="flex flex-wrap justify-end gap-2">
                    <Link href={`/practice?exam=${active.code}&mode=subject&section=${encodeURIComponent(sec.title)}`} className="btn-secondary text-xs">
                      Practise {sec.title.split(" ")[0]} PYQs →
                    </Link>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {sec.chapters.map((ch) => {
                      const isDone = done.has(ch.name);
                      const isImportant = IMPORTANT_CHAPTERS.has(ch.name);
                      return (
                        <div
                          key={ch.name}
                          className={`rounded-xl border p-3 ${isDone ? "border-emerald-300 bg-emerald-50/60 dark:border-emerald-600/50 dark:bg-emerald-500/5" : "border-slate-100 bg-slate-50/60 dark:border-navy-800 dark:bg-navy-900/60"}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className={`text-sm font-semibold ${isDone ? "text-emerald-800 dark:text-emerald-300" : "text-slate-700 dark:text-slate-200"}`}>
                              {ch.name} {isImportant && <span title="High-yield chapter">⭐</span>}
                            </p>
                            <button
                              onClick={() => toggleDone(ch.name)}
                              aria-pressed={isDone}
                              aria-label={`Mark ${ch.name} as ${isDone ? "not completed" : "completed"}`}
                              className={`flex h-6 w-6 flex-none items-center justify-center rounded-md text-xs font-black transition ${isDone ? "bg-emerald-500 text-white" : "bg-white text-slate-300 ring-1 ring-slate-200 hover:ring-emerald-400 dark:bg-navy-800 dark:text-slate-500 dark:ring-navy-700"}`}
                            >
                              {isDone ? "✓" : "○"}
                            </button>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                            {ch.topics.join(" · ")}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <Link
                              href={`/practice?exam=${active.code}&chapter=${encodeURIComponent(ch.name)}`}
                              className="text-xs font-semibold text-sky-600 hover:underline"
                            >
                              Practice PYQs →
                            </Link>
                            <Link
                              href={`/questions?chapter=${encodeURIComponent(ch.name)}`}
                              className="text-xs font-medium text-slate-400 hover:underline"
                            >
                              Browse questions
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-[11px] text-slate-400">
                    <span className="badge bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-300">Recommended</span>{" "}
                    Extra practice focus: solve PYQs chapter-wise first, then attempt a subject mock. ⭐ chapters appear most often in recent papers.
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Pattern summary + Sources */}
      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">{active.notification}</p>
            <h2 className="mt-1 font-bold text-navy-800 dark:text-slate-100">Quick pattern summary</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{active.tagline}</p>
          </div>
          <Link href={`/exam-pattern?exam=${active.code}`} className="btn-secondary text-xs">Full pattern →</Link>
        </div>
        {active.stages.map((stage) => (
          <div key={stage.key} className="mt-4">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{stage.title}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {stage.sections.map((s) => (
                <span key={s.name} className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                  {s.name} · {s.questions}Q
                </span>
              ))}
              <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                {stage.questions}Q · {stage.durationMin} min · −{stage.negativeMark}
              </span>
            </div>
          </div>
        ))}
        <div className="mt-4 rounded-lg bg-sky-50 p-3 dark:bg-sky-500/10">
          <p className="text-xs font-semibold text-sky-800 dark:text-sky-300">Qualifying marks</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {active.qualifying.map((q) => (
              <span key={q.category} className="badge bg-white text-navy-700 dark:bg-navy-900 dark:text-sky-300">
                {q.category}: {q.pct}%
              </span>
            ))}
          </div>
        </div>
        {active.statusNote && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            ⚠️ {active.statusNote}
          </p>
        )}
      </section>

      <section className="card p-5">
        <h3 className="font-semibold text-slate-700 dark:text-slate-200">Sources</h3>
        <ul className="mt-2 space-y-1.5 text-sm">
          {active.sources.map((s) =>
            s.url ? (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sky-600 hover:underline">
                  {s.label} ↗
                </a>
              </li>
            ) : (
              <li key={s.label} className="text-slate-500 dark:text-slate-400">{s.label}</li>
            )
          )}
        </ul>
        <p className="mt-3 text-xs text-slate-400">
          Always confirm the latest notification on rrbapply.gov.in — patterns can change between cycles.
        </p>
      </section>
    </div>
  );
}
