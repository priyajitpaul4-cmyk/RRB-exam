"use client";

import React, { useState } from "react";
import { SectionHeading, Spinner, Toast } from "@/components/ui";

export default function AdminUploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [slug, setSlug] = useState("");
  const [examCode, setExamCode] = useState("");
  const [examName, setExamName] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isPdf = !!file && file.name.toLowerCase().endsWith(".pdf");

  async function upload() {
    if (!file) return;
    setBusy(true);
    setResult(null);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (isPdf) {
        fd.append("slug", slug);
        fd.append("examCode", examCode);
        fd.append("examName", examName);
      }
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Upload failed");
      const c = d.counts || {};
      setResult(
        `Imported ${c.inserted} of ${c.questions} question(s)` +
          (c.skipped ? ` (${c.skipped} already present)` : "") +
          (c.figuresWritten ? ` · ${c.figuresWritten} figure(s) written` : "") +
          (c.needsReview ? ` · ${c.needsReview} flagged for review` : "")
      );
      setToast("Import complete ✓");
      setFile(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <SectionHeading
        title="Import Question Package"
        sub="Official answer-key PDF (parsed in-app) or a pre-extracted JSON package."
      />

      <div className="card p-5">
        <label className="label">File (.pdf or .json)</label>
        <input
          type="file"
          accept=".pdf,.json"
          className="input"
          onChange={(e) => {
            setFile(e.target.files?.[0] || null);
            setResult(null);
            setError(null);
          }}
        />
        {file && <p className="mt-2 text-sm text-slate-500">Selected: {file.name} ({Math.round(file.size / 1024)} KB)</p>}

        {isPdf && (
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label">Slug *</label>
              <input className="input" placeholder="rrb-technician-iii" value={slug} onChange={(e) => setSlug(e.target.value)} />
            </div>
            <div>
              <label className="label">Exam code *</label>
              <input className="input" placeholder="RRB_TECHNICIAN_III" value={examCode} onChange={(e) => setExamCode(e.target.value)} />
            </div>
            <div>
              <label className="label">Exam name *</label>
              <input className="input" placeholder="RRB Technician Grade III" value={examName} onChange={(e) => setExamName(e.target.value)} />
            </div>
          </div>
        )}

        <button onClick={upload} disabled={busy || !file || (isPdf && (!slug || !examCode || !examName))} className="btn-primary mt-5">
          {busy ? (
            <span className="flex items-center gap-2">
              <Spinner className="h-4 w-4" /> Importing…
            </span>
          ) : (
            "Upload & import"
          )}
        </button>

        {result && <p className="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{result}</p>}
        {error && <p className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      </div>

      <div className="card p-5 text-sm text-slate-500 dark:text-slate-400">
        <h3 className="mb-2 font-semibold text-slate-700 dark:text-slate-200">How it works</h3>
        <ul className="list-inside list-disc space-y-1.5">
          <li>
            <b>PDF</b> — parsed in-app by the same extractor used for the seed bank: answers from green text + ✓ tick,
            sessions from headers, figures cropped &amp; hashed. Dedup by file SHA-256.
          </li>
          <li>
            <b>JSON</b> — pre-extracted package (<code>meta.slug</code> + <code>questions[]</code>); figures must already
            exist under <code>data/raw/figures/&lt;slug&gt;/</code>.
          </li>
          <li>
            Imported questions land <b>unpublished</b>-or-flagged per extraction validation; review them in the queue
            before learners see them. Nothing is silently overwritten (inserts skip existing ids).
          </li>
          <li>Every import writes an <code>imports</code> row + audit log entry.</li>
        </ul>
      </div>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
