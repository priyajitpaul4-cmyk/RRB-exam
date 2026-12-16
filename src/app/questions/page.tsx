"use client";

import React, { useCallback, useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Badge, EmptyState, SectionHeading, Spinner } from "@/components/ui";
import QuestionBody from "@/components/QuestionBody";

type Q = {
  id: string;
  text: string;
  section: string | null;
  chapter: string | null;
  topic: string | null;
  qNo: number | null;
  testDate: string | null;
  sessionIndex: number | null;
  difficulty: string;
  needsReview: boolean;
  page?: number | null;
  sourcePdf?: string | null;
  options: Record<string, { text: string; figures?: string[] }>;
  figures?: { question?: string[]; options?: Record<string, string[]> };
};

type Meta = {
  exams: { code: string; name: string; count: number }[];
  chapters: { section: string; chapter: string; count: number }[];
  years: { year: string; count: number }[];
};

function QuestionBankInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [rows, setRows] = useState<Q[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  const [examCode, setExamCode] = useState(params.get("examCode") || "RRB_TECHNICIAN_III");
  const [section, setSection] = useState(params.get("section") || "");
  const [chapter, setChapter] = useState(params.get("chapter") || "");
  const [difficulty, setDifficulty] = useState(params.get("difficulty") || "");
  const [search, setSearch] = useState(params.get("search") || "");
  const [offset, setOffset] = useState(0);
  const limit = 20;

  useEffect(() => {
    fetch(`/api/meta?exam=${examCode}`)
      .then((r) => r.json())
      .then(setMeta)
      .catch(() => {});
  }, [examCode]);

  const load = useCallback(() => {
    setLoading(true);
    const q = new URLSearchParams();
    q.set("examCode", examCode);
    q.set("limit", String(limit));
    q.set("offset", String(offset));
    if (section) q.set("section", section);
    if (chapter) q.set("chapter", chapter);
    if (difficulty) q.set("difficulty", difficulty);
    if (search.trim()) q.set("search", search.trim());
    fetch(`/api/questions?${q}`)
      .then((r) => r.json())
      .then((d) => {
        setRows(d.questions || []);
        setTotal(d.total || 0);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [examCode, section, chapter, difficulty, search, offset]);

  useEffect(() => {
    const t = setTimeout(load, search ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  const chapters = (meta?.chapters || []).filter((c) => !section || c.section === section);

  return (
    <div className="space-y-5">
      <SectionHeading
        title="Question Bank"
        sub={`${total.toLocaleString()} published PYQs · click a question to reveal the official answer`}
        right={
          <Link href={`/practice?exam=${examCode}`} className="btn-primary">
            Practice these →
          </Link>
        }
      />

      <div className="card p-4">
        <div className="grid gap-3 md:grid-cols-5">
          <div className="md:col-span-2">
            <label className="label">Search (FTS)</label>
            <input
              className="input"
              placeholder="e.g. compound interest, HCF, voltage…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setOffset(0);
              }}
            />
          </div>
          <div>
            <label className="label">Exam</label>
            <select
              className="input"
              value={examCode}
              onChange={(e) => {
                setExamCode(e.target.value);
                setChapter("");
                setOffset(0);
              }}
            >
              {(meta?.exams || []).map((x) => (
                <option key={x.code} value={x.code}>
                  {x.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Subject</label>
            <select
              className="input"
              value={section}
              onChange={(e) => {
                setSection(e.target.value);
                setChapter("");
                setOffset(0);
              }}
            >
              <option value="">All</option>
              {[...new Set((meta?.chapters || []).map((c) => c.section))].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Chapter</label>
              <select
                className="input"
                value={chapter}
                onChange={(e) => {
                  setChapter(e.target.value);
                  setOffset(0);
                }}
              >
                <option value="">All</option>
                {chapters.map((c) => (
                  <option key={c.chapter} value={c.chapter}>
                    {c.chapter}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Level</label>
              <select
                className="input"
                value={difficulty}
                onChange={(e) => {
                  setDifficulty(e.target.value);
                  setOffset(0);
                }}
              >
                <option value="">All</option>
                <option value="easy">Easy</option>
                <option value="moderate">Moderate</option>
                <option value="difficult">Difficult</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <Spinner className="h-6 w-6" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title="No questions match" hint="Try clearing filters or using different search words." />
      ) : (
        <div className="space-y-3">
          {rows.map((q) => {
            const isOpen = expanded === q.id;
            const isRevealed = revealed[q.id];
            return (
              <article key={q.id} className="card p-4">
                <button
                  className="flex w-full items-start justify-between gap-3 text-left"
                  onClick={() => setExpanded(isOpen ? null : q.id)}
                >
                  <div className="min-w-0">
                    <div className="mb-1.5 flex flex-wrap gap-1.5 text-[11px]">
                      <Badge kind="neutral">{q.section || "General"}</Badge>
                      {q.chapter && <Badge kind="neutral">{q.chapter}</Badge>}
                      <Badge kind={q.difficulty === "easy" ? "correct" : q.difficulty === "difficult" ? "wrong" : "warn"}>
                        {q.difficulty}
                      </Badge>
                      {q.testDate && <Badge kind="neutral">{q.testDate}</Badge>}
                      {q.needsReview && <Badge kind="warn">needs review</Badge>}
                    </div>
                    {!isOpen && (
                      <p className="line-clamp-2 q-text text-slate-600 dark:text-slate-300">
                        {q.qNo ? `Q${q.qNo}. ` : ""}
                        {q.text || "(question text pending verification)"}
                      </p>
                    )}
                  </div>
                  <span className="text-slate-400">{isOpen ? "▲" : "▼"}</span>
                </button>

                {isOpen && (
                  <div className="mt-3 border-t border-slate-100 pt-3 dark:border-navy-800">
                    <QuestionBody
                      text={q.text || "(missing text — flagged for review)"}
                      options={q.options}
                      figures={q.figures}
                      optionState={
                        isRevealed
                          ? (l) =>
                              (q as any)._answer === l
                                ? "correct"
                                : undefined
                          : undefined
                      }
                    />
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {!isRevealed ? (
                        <button
                          onClick={async () => {
                            const res = await fetch(`/api/questions/${encodeURIComponent(q.id)}`);
                            const d = await res.json();
                            if (res.ok) {
                              setRevealed((r) => ({ ...r, [q.id]: true }));
                              setRows((rs) =>
                                rs.map((x) => (x.id === q.id ? ({ ...x, _answer: d.question.answer } as any) : x))
                              );
                            }
                          }}
                          className="btn-secondary"
                        >
                          Show official answer
                        </button>
                      ) : (
                        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          ✓ Answer: {(q as any)._answer}
                        </span>
                      )}
                      <Link
                        href={`/questions/${encodeURIComponent(q.id)}`}
                        className="text-sm font-semibold text-sky-600 hover:underline"
                      >
                        Open full page →
                      </Link>
                      <span className="ml-auto text-xs text-slate-400">
                        📄 p.{q.page} · {q.sourcePdf}
                      </span>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {total > limit && (
        <div className="flex items-center justify-center gap-3">
          <button
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - limit))}
            className="btn-secondary disabled:opacity-40"
          >
            ← Prev
          </button>
          <span className="text-sm text-slate-500">
            {offset + 1}–{Math.min(offset + limit, total)} of {total}
          </span>
          <button
            disabled={offset + limit >= total}
            onClick={() => setOffset(offset + limit)}
            className="btn-secondary disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

export default function QuestionBankPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-20 text-slate-400"><Spinner className="h-6 w-6" /></div>}>
      <QuestionBankInner />
    </Suspense>
  );
}
