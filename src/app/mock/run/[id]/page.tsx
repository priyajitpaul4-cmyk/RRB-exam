"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import QuestionBody from "@/components/QuestionBody";
import { Modal, Spinner } from "@/components/ui";

type Q = {
  id: string;
  text: string;
  options: Record<string, { text: string; figures?: string[] }>;
  figures?: { question?: string[]; options?: Record<string, string[]> };
  section?: string | null;
  qNo?: number | null;
};

type Paper = {
  attemptId: number;
  title: string;
  examName: string;
  durationSec: number;
  marking: { correct: number; negative: number };
  questions: Q[];
};

type PalState = "not_visited" | "not_answered" | "answered" | "marked" | "answered_marked";

export default function MockRunPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [paper, setPaper] = useState<Paper | null>(null);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const [left, setLeft] = useState(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const startedRef = useRef(Date.now());
  const submittedRef = useRef(false);

  useEffect(() => {
    const raw = sessionStorage.getItem("rn_mock_paper");
    if (!raw) {
      router.replace("/mock");
      return;
    }
    try {
      const p: Paper = JSON.parse(raw);
      if (String(p.attemptId) !== String(id)) throw new Error();
      setPaper(p);
      setLeft(p.durationSec);
      setVisited(new Set([p.questions[0]?.id].filter(Boolean)));
    } catch {
      router.replace("/mock");
    }
  }, [id, router]);

  const submit = useCallback(
    async (auto = false) => {
      if (!paper || submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      try {
        const res = await fetch("/api/mock/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attemptId: paper.attemptId,
            answers,
            marked: [...marked],
            timeTakenSec: Math.round((Date.now() - startedRef.current) / 1000),
            autoSubmitted: auto,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Submit failed");
        sessionStorage.removeItem("rn_mock_paper");
        router.push(`/mock/${paper.attemptId}`);
      } catch (e: any) {
        submittedRef.current = false;
        setSubmitting(false);
        alert(e.message);
      }
    },
    [paper, answers, marked, router]
  );

  // countdown + auto submit
  useEffect(() => {
    if (!paper) return;
    const t = setInterval(() => {
      const elapsed = Math.round((Date.now() - startedRef.current) / 1000);
      const remaining = paper.durationSec - elapsed;
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) {
        clearInterval(t);
        void submit(true);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [paper, submit]);

  const q = paper?.questions[idx];

  function go(i: number) {
    if (!paper) return;
    const n = Math.max(0, Math.min(i, paper.questions.length - 1));
    setIdx(n);
    setVisited((v) => new Set(v).add(paper.questions[n].id));
    setPaletteOpen(false);
  }

  function select(letter: string | null) {
    if (!q) return;
    setAnswers((a) => ({ ...a, [q.id]: letter }));
  }

  function toggleMark() {
    if (!q) return;
    setMarked((m) => {
      const n = new Set(m);
      n.has(q.id) ? n.delete(q.id) : n.add(q.id);
      return n;
    });
  }

  const state = useCallback(
    (question: Q): PalState => {
      const ans = answers[question.id];
      const isMarked = marked.has(question.id);
      if (ans && isMarked) return "answered_marked";
      if (isMarked) return "marked";
      if (ans) return "answered";
      if (visited.has(question.id)) return "not_answered";
      return "not_visited";
    },
    [answers, marked, visited]
  );

  const counts = useMemo(() => {
    const c = { answered: 0, marked: 0, not_answered: 0, not_visited: 0, answered_marked: 0 };
    for (const p of paper?.questions || []) c[state(p)]++;
    return c;
  }, [paper, state]);

  if (!paper) {
    return (
      <div className="flex justify-center py-24 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const low = left <= 300;

  const palSkin: Record<PalState, string> = {
    not_visited: "bg-white text-slate-500 border-slate-200 dark:bg-navy-900 dark:text-slate-400 dark:border-navy-700",
    not_answered: "bg-rose-500 text-white border-rose-500",
    answered: "bg-emerald-500 text-white border-emerald-500",
    marked: "bg-violet-500 text-white border-violet-500",
    answered_marked: "bg-violet-500 text-white border-violet-500 ring-2 ring-emerald-400",
  };

  const Palette = (
    <div className="space-y-3">
      <div className="grid grid-cols-5 gap-1.5">
        {paper.questions.map((p, i) => (
          <button
            key={p.id}
            onClick={() => go(i)}
            className={`flex h-9 w-full items-center justify-center rounded-md border text-xs font-bold transition ${
              i === idx ? "ring-2 ring-sky-400 ring-offset-1 dark:ring-offset-navy-950" : ""
            } ${palSkin[state(p)]}`}
            title={`Q ${i + 1}`}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-white border border-slate-300 inline-block" /> Not visited ({counts.not_visited})</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-rose-500 inline-block" /> Not answered ({counts.not_answered})</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-emerald-500 inline-block" /> Answered ({counts.answered})</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-violet-500 inline-block" /> Marked ({counts.marked + counts.answered_marked})</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl">
      {/* Top bar */}
      <div className="sticky top-14 z-30 -mx-4 mb-4 border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur dark:border-navy-800 dark:bg-navy-950/95">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-navy-800 dark:text-slate-100">{paper.title}</p>
            <p className="text-xs text-slate-400">
              {paper.examName} · +{paper.marking.correct} correct · {paper.marking.negative} wrong
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`rounded-lg px-3 py-1.5 font-mono text-sm font-bold ${
                low ? "animate-pulseRing bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300" : "bg-navy-50 text-navy-700 dark:bg-navy-900 dark:text-sky-300"
              }`}
              aria-label="Time remaining"
            >
              ⏱ {mm}:{ss}
            </span>
            <button onClick={() => setPaletteOpen(true)} className="btn-secondary lg:hidden">
              Palette
            </button>
            <button onClick={() => setConfirmSubmit(true)} className="btn-primary">
              Submit
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        {/* Question */}
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              Question {idx + 1} {q?.section ? `· ${q.section}` : ""}
            </span>
            <button
              onClick={toggleMark}
              className={`text-xs font-semibold ${
                marked.has(q?.id || "") ? "text-violet-600 dark:text-violet-400" : "text-slate-400 hover:text-violet-500"
              }`}
            >
              {marked.has(q?.id || "") ? "✓ Marked for review" : "⚑ Mark for review"}
            </button>
          </div>

          {q && (
            <QuestionBody
              text={q.text}
              options={q.options}
              figures={q.figures}
              value={answers[q.id] ?? null}
              onChange={select}
              optionState={(l) => (answers[q.id] === l ? "selected" : undefined)}
            />
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-navy-800">
            <button onClick={() => answers[q!.id] && select(null)} disabled={!answers[q!.id]} className="btn-secondary">
              Clear response
            </button>
            <div className="flex-1" />
            <button onClick={() => go(idx - 1)} disabled={idx === 0} className="btn-secondary">
              ← Previous
            </button>
            <button onClick={() => go(idx + 1)} disabled={idx === paper.questions.length - 1} className="btn-primary">
              Save &amp; Next →
            </button>
          </div>
        </div>

        {/* Palette sidebar */}
        <aside className="hidden lg:block">
          <div className="card p-4">{Palette}</div>
        </aside>
      </div>

      {/* Mobile palette drawer */}
      <Modal open={paletteOpen} onClose={() => setPaletteOpen(false)} title="Question palette" wide>
        {Palette}
      </Modal>

      {/* Submit confirm */}
      <Modal open={confirmSubmit} onClose={() => setConfirmSubmit(false)} title="Submit test?">
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-emerald-50 p-3 text-center dark:bg-emerald-500/10">
              <div className="text-xl font-black text-emerald-600">{counts.answered + counts.answered_marked}</div>
              <div className="text-xs text-slate-500">Answered</div>
            </div>
            <div className="rounded-lg bg-rose-50 p-3 text-center dark:bg-rose-500/10">
              <div className="text-xl font-black text-rose-600">
                {paper.questions.length - counts.answered - counts.answered_marked}
              </div>
              <div className="text-xs text-slate-500">Unanswered</div>
            </div>
          </div>
          <p className="text-slate-500 dark:text-slate-400">
            Marking: <b>+{paper.marking.correct}</b> correct, <b>{paper.marking.negative}</b> for each wrong answer.
            Time left: <b>{mm}:{ss}</b>.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setConfirmSubmit(false)} className="btn-secondary">
              Keep going
            </button>
            <button onClick={() => submit(false)} disabled={submitting} className="btn-primary">
              {submitting ? <Spinner /> : "Submit now"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
