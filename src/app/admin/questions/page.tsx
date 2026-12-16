"use client";

import React, { useCallback, useEffect, useState } from "react";
import { SectionHeading, Spinner, Badge, Modal, Toast, EmptyState } from "@/components/ui";
import QuestionBody from "@/components/QuestionBody";

type AQ = {
  id: string;
  text: string;
  section: string | null;
  chapter: string | null;
  topic: string | null;
  qNo: number | null;
  answer: string | null;
  answerSource: string | null;
  needsReview: boolean;
  published: boolean;
  flags: string[];
  page: number | null;
  sourcePdf: string | null;
  options: Record<string, { text: string; figures?: string[] }>;
  figures?: { question?: string[]; options?: Record<string, string[]> };
};

export default function AdminQuestionsPage() {
  const [rows, setRows] = useState<AQ[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<"needs_review" | "published" | "all">("needs_review");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<AQ | null>(null);
  const [editAnswer, setEditAnswer] = useState("");
  const [editText, setEditText] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    const q = new URLSearchParams();
    q.set("status", status);
    q.set("limit", "25");
    q.set("offset", String(offset));
    if (search) q.set("search", search);
    fetch(`/api/admin/questions?${q}`)
      .then((r) => r.json())
      .then((d) => {
        setRows(d.questions || []);
        setTotal(d.total || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [status, search, offset]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  async function save() {
    if (!editing) return;
    setBusy(true);
    const res = await fetch(`/api/admin/questions/${encodeURIComponent(editing.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answer: editAnswer || undefined,
        text: editText !== editing.text ? editText : undefined,
        topicSource: "manual",
      }),
    });
    const d = await res.json();
    setBusy(false);
    setToast(res.ok ? "Question updated ✓" : d.error || "Failed");
    if (res.ok) {
      setEditing(null);
      load();
    }
  }

  async function togglePublish(q: AQ) {
    const res = await fetch(`/api/admin/questions/${encodeURIComponent(q.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !q.published }),
    });
    setToast(res.ok ? (q.published ? "Unpublished" : "Published") : "Failed");
    if (res.ok) load();
  }

  return (
    <div className="space-y-4">
      <SectionHeading
        title="Question Review Queue"
        sub={`${total} questions · fix answers, verify text, publish/unpublish`}
      />

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div className="flex gap-2">
          {(
            [
              { id: "needs_review", label: "Needs review" },
              { id: "published", label: "Published" },
              { id: "all", label: "All" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setStatus(t.id);
                setOffset(0);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                status === t.id ? "bg-sky-500 text-white" : "bg-slate-100 text-slate-600 dark:bg-navy-900 dark:text-slate-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input
          className="input max-w-xs"
          placeholder="Search id / text / chapter…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setOffset(0);
          }}
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <Spinner className="h-6 w-6" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title="Queue empty" hint="Nothing matches this filter." />
      ) : (
        <div className="space-y-3">
          {rows.map((q) => (
            <div key={q.id} className="card p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px]">
                <Badge kind={q.needsReview ? "warn" : "correct"}>{q.needsReview ? "needs review" : "verified"}</Badge>
                <Badge kind={q.published ? "neutral" : "wrong"}>{q.published ? "published" : "unpublished"}</Badge>
                <Badge kind="neutral">{q.section || "—"}</Badge>
                {q.chapter && <Badge kind="neutral">{q.chapter}</Badge>}
                <span className="text-slate-400">
                  {q.id} · p.{q.page} · answer: <b>{q.answer || "—"}</b>
                </span>
                <span className="ml-auto flex gap-2">
                  <button
                    onClick={() => {
                      setEditing(q);
                      setEditAnswer(q.answer || "");
                      setEditText(q.text);
                    }}
                    className="btn-secondary px-3 py-1 text-xs"
                  >
                    Edit
                  </button>
                  <button onClick={() => togglePublish(q)} className="btn-secondary px-3 py-1 text-xs">
                    {q.published ? "Unpublish" : "Publish"}
                  </button>
                </span>
              </div>
              <p className="q-text line-clamp-3 text-slate-600 dark:text-slate-300">{q.text || "(empty text)"}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {["A", "B", "C", "D"].map((l) => (
                  <span
                    key={l}
                    className={`badge ${q.answer === l ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500 dark:bg-navy-800"}`}
                  >
                    {l}: {q.options[l]?.text?.slice(0, 40) || "(image)"}
                  </span>
                ))}
              </div>
              {q.flags.length > 0 && (
                <p className="mt-2 text-[11px] text-amber-600 dark:text-amber-400">flags: {q.flags.join(", ")}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {total > 25 && (
        <div className="flex items-center justify-center gap-3">
          <button disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 25))} className="btn-secondary disabled:opacity-40">
            ← Prev
          </button>
          <span className="text-sm text-slate-500">
            {offset + 1}–{Math.min(offset + 25, total)} of {total}
          </span>
          <button disabled={offset + 25 >= total} onClick={() => setOffset(offset + 25)} className="btn-secondary disabled:opacity-40">
            Next →
          </button>
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={`Edit ${editing?.id || ""}`} wide>
        {editing && (
          <div className="space-y-4">
            <div>
              <label className="label">Question text</label>
              <textarea className="input" rows={4} value={editText} onChange={(e) => setEditText(e.target.value)} />
            </div>
            <div>
              <label className="label">Official answer</label>
              <div className="flex gap-2">
                {["A", "B", "C", "D", ""].map((l) => (
                  <button
                    key={l || "none"}
                    onClick={() => setEditAnswer(l)}
                    className={`rounded-lg px-4 py-2 text-sm font-bold ${
                      editAnswer === l ? "bg-sky-500 text-white" : "bg-slate-100 dark:bg-navy-800"
                    }`}
                  >
                    {l || "None"}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                Saving an answer marks the question verified (answer_source → manual_verification).
              </p>
            </div>
            <QuestionBody text={editing.text} options={editing.options} figures={editing.figures} />
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditing(null)} className="btn-secondary">
                Cancel
              </button>
              <button onClick={save} disabled={busy} className="btn-primary">
                {busy ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
