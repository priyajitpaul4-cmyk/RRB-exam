"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import QuestionBody from "@/components/QuestionBody";
import { approachFor } from "@/lib/approach";
import { subjectKey } from "@/lib/syllabus";
import { Badge, Modal, SectionHeading, Spinner, Toast } from "@/components/ui";

type Detail = {
  id: string;
  text: string;
  section: string | null;
  chapter: string | null;
  topic: string | null;
  qNo: number | null;
  testDate: string | null;
  sessionIndex: number | null;
  page: number | null;
  sourcePdf: string | null;
  difficulty: string;
  flags: string[];
  needsReview: boolean;
  answer: string | null;
  answerSource: string | null;
  options: Record<string, { text: string; figures?: string[] }>;
  figures?: { question?: string[]; options?: Record<string, string[]> };
};

export default function QuestionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [q, setQ] = useState<Detail | null>(null);
  const [bookmarked, setBookmarked] = useState(false);
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportMsg, setReportMsg] = useState("");
  const [reportCat, setReportCat] = useState("wrong_answer");
  const [toast, setToast] = useState<string | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);

  useEffect(() => {
    fetch(`/api/questions/${encodeURIComponent(String(id))}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Not found");
        setQ(d.question);
        setBookmarked(Boolean(d.bookmarked));
        setNote(d.note || "");
      })
      .catch((e) => setToast(e.message));
  }, [id]);

  async function toggleBookmark() {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: id }),
    });
    const d = await res.json();
    if (res.ok) {
      setBookmarked(Boolean(d.bookmarked));
      setToast(d.bookmarked ? "📌 Bookmarked" : "Bookmark removed");
    } else setToast(d.error);
  }

  async function saveNote() {
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: id, body: note }),
    });
    const d = await res.json();
    setToast(res.ok ? "Note saved ✓" : d.error);
    if (res.ok) setNoteOpen(false);
  }

  async function sendReport() {
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: id, category: reportCat, message: reportMsg }),
    });
    const d = await res.json();
    setToast(res.ok ? "Report submitted — thank you!" : d.error);
    if (res.ok) {
      setReportOpen(false);
      setReportMsg("");
    }
  }

  if (!q)
    return (
      <div className="flex justify-center py-24 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <SectionHeading
        title={`${q.section || "Question"}${q.qNo ? ` · Q${q.qNo}` : ""}`}
        sub={`Session ${q.sessionIndex ?? "—"} · ${q.testDate || "date n/a"} · ${q.chapter || "unclassified"}`}
        right={
          <button onClick={() => router.back()} className="btn-secondary">
            ← Back
          </button>
        }
      />

      <div className="flex flex-wrap gap-2">
        <button onClick={toggleBookmark} className={bookmarked ? "btn-primary" : "btn-secondary"}>
          {bookmarked ? "📌 Bookmarked" : "📌 Bookmark"}
        </button>
        <button onClick={() => setNoteOpen(true)} className="btn-secondary">
          📝 {note ? "Edit note" : "Add note"}
        </button>
        <button onClick={() => setReportOpen(true)} className="btn-secondary">
          🚩 Report issue
        </button>
        <button onClick={() => setShowAnswer((v) => !v)} className="btn-secondary">
          {showAnswer ? "Hide answer" : "👁 Reveal answer"}
        </button>
      </div>

      <div className="card p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap gap-1.5 text-[11px]">
          {q.topic && <Badge kind="neutral">{q.topic}</Badge>}
          <Badge kind={q.difficulty === "easy" ? "correct" : q.difficulty === "difficult" ? "wrong" : "warn"}>
            {q.difficulty}
          </Badge>
          {q.flags?.map((f) => (
            <Badge key={f} kind="warn">
              {f}
            </Badge>
          ))}
        </div>

        <QuestionBody
          text={q.text || "(text missing — flagged for verification)"}
          options={q.options}
          figures={q.figures}
          optionState={showAnswer && q.answer ? (l) => (l === q.answer ? "correct" : undefined) : undefined}
        />

        {showAnswer && (
          <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-600 dark:bg-emerald-500/10">
            <p className="font-bold text-emerald-700 dark:text-emerald-400">Official answer: {q.answer || "—"}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Source: {q.answerSource?.startsWith("official") ? "official answer key (highlighted option)" : q.answerSource || "unverified"}
            </p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-400 dark:border-navy-800">
          <span>📄 {q.sourcePdf || "—"}</span>
          <span>Page {q.page ?? "—"}</span>
          <span>ID: {q.id}</span>
        </div>

        <div className="mt-4 border-t border-slate-100 pt-4 dark:border-navy-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200">💡 {approachFor(subjectKey(q.section)).title}</h2>
            <Link
              href={`/ai-tutor?questionId=${encodeURIComponent(q.id)}&prompt=${encodeURIComponent("Explain this question step by step in simple language.")}`}
              className="btn-secondary text-xs"
            >
              🧠 Ask AI Agent
            </Link>
          </div>
          <ul className="mt-2 list-inside list-disc space-y-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {approachFor(subjectKey(q.section)).points.slice(0, 4).map((pt, i) => (
              <li key={i}>{pt}</li>
            ))}
          </ul>
          {approachFor(subjectKey(q.section)).formulas && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400">
                Show key formulas →
              </summary>
              <div className="mt-2 overflow-hidden rounded-lg border border-slate-100 dark:border-navy-800">
                {approachFor(subjectKey(q.section)).formulas!.map((f) => (
                  <div key={f.name} className="grid grid-cols-[auto_1fr] gap-3 border-b border-slate-50 px-3 py-1.5 text-[11px] last:border-0 dark:border-navy-900">
                    <span className="font-bold text-slate-500 dark:text-slate-400">{f.name}</span>
                    <span className="text-slate-600 dark:text-slate-300">{f.formula}</span>
                  </div>
                ))}
              </div>
            </details>
          )}
          <p className="mt-2 text-[10px] text-slate-400">
            General study strategy and formulas — not a substitute for the official answer key. AI-generated explanations must always be verified.
          </p>
        </div>
      </div>

      {note && !noteOpen && (
        <div className="card p-4">
          <p className="label">My note</p>
          <p className="whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{note}</p>
        </div>
      )}

      <Modal open={noteOpen} onClose={() => setNoteOpen(false)} title="My note">
        <textarea
          className="input min-h-32"
          rows={5}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Mnemonic, short trick, common trap…"
        />
        <div className="mt-3 flex justify-end gap-2">
          <button onClick={() => setNoteOpen(false)} className="btn-secondary">
            Cancel
          </button>
          <button onClick={saveNote} className="btn-primary">
            Save note
          </button>
        </div>
      </Modal>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report an issue">
        <label className="label">Category</label>
        <select className="input" value={reportCat} onChange={(e) => setReportCat(e.target.value)}>
          <option value="wrong_answer">Answer looks wrong</option>
          <option value="wrong_question">Question text seems wrong</option>
          <option value="typo">Typo / formatting</option>
          <option value="duplicate">Duplicate question</option>
          <option value="other">Other</option>
        </select>
        <label className="label mt-3">Details</label>
        <textarea
          className="input"
          rows={4}
          value={reportMsg}
          onChange={(e) => setReportMsg(e.target.value)}
          placeholder="What looks wrong? If you know the correct answer, mention it."
        />
        <div className="mt-3 flex justify-end gap-2">
          <button onClick={() => setReportOpen(false)} className="btn-secondary">
            Cancel
          </button>
          <button onClick={sendReport} disabled={reportMsg.trim().length < 5} className="btn-primary">
            Submit report
          </button>
        </div>
      </Modal>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
