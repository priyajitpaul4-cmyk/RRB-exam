"use client";

import React, { useCallback, useEffect, useState } from "react";
import { SectionHeading, Spinner, Badge, Toast, EmptyState } from "@/components/ui";

type Report = {
  id: number;
  question_id: string;
  category: string;
  message: string;
  status: string;
  created_at: string;
  user_name: string | null;
  question_text: string | null;
  source_pdf: string | null;
  page: number | null;
};

export default function AdminReportsPage() {
  const [rows, setRows] = useState<Report[]>([]);
  const [status, setStatus] = useState("open");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetch(`/api/admin/reports?status=${status}`)
      .then((r) => r.json())
      .then((d) => setRows(d.reports || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [status]);
  useEffect(load, [load]);

  async function setReportStatus(id: number, next: string) {
    const res = await fetch("/api/admin/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: next }),
    });
    setToast(res.ok ? "Updated ✓" : "Failed");
    if (res.ok) load();
  }

  return (
    <div className="space-y-4">
      <SectionHeading title="Learner Reports" sub="Answer/question issues flagged by students." />

      <div className="flex gap-2">
        {["open", "resolved", "dismissed"].map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize ${
              status === s ? "bg-sky-500 text-white" : "bg-slate-100 text-slate-600 dark:bg-navy-900 dark:text-slate-300"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <Spinner className="h-6 w-6" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title={`No ${status} reports`} />
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge kind={r.category === "wrong_answer" ? "wrong" : "warn"}>{r.category.replace("_", " ")}</Badge>
                <span className="text-slate-400">
                  by {r.user_name || "guest"} · {r.created_at.slice(0, 16).replace("T", " ")}
                </span>
                <a
                  href={`/questions/${encodeURIComponent(r.question_id)}`}
                  className="ml-auto font-semibold text-sky-600 hover:underline"
                >
                  Open question →
                </a>
              </div>
              <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                {r.question_text?.slice(0, 140) || r.question_id}
              </p>
              <p className="mt-1.5 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-navy-900 dark:text-slate-300">
                {r.message}
              </p>
              <p className="mt-1.5 text-[11px] text-slate-400">
                📄 {r.source_pdf} · page {r.page}
              </p>
              {r.status === "open" && (
                <div className="mt-3 flex gap-2">
                  <button onClick={() => setReportStatus(r.id, "resolved")} className="btn-primary px-3 py-1.5 text-xs">
                    Mark resolved
                  </button>
                  <button onClick={() => setReportStatus(r.id, "dismissed")} className="btn-secondary px-3 py-1.5 text-xs">
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
