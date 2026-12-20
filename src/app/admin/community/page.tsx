"use client";

import React, { useEffect, useState } from "react";
import { SectionHeading, Spinner, EmptyState, Toast, Badge } from "@/components/ui";

type Report = {
  report_id: number;
  reason: string;
  reported_at: string;
  discussion_id: number | null;
  reply_id: number | null;
  subject: string;
  content: string;
  status: string;
};
type Post = { id: number; title: string; status: string; created_at: string; author: string; replies: number };

export default function AdminCommunityPage() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const load = () =>
    fetch("/api/admin/discussions")
      .then((r) => r.json())
      .then((d) => {
        setReports(d.reports || []);
        setPosts(d.posts || []);
      })
      .catch(() => setReports([]));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function act(kind: "discussion" | "reply" | "report", id: number, action: string) {
    const res = await fetch("/api/admin/discussions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id, action }),
    });
    const d = await res.json();
    setToast(res.ok ? "Done ✓" : d.error || "Failed");
    load();
  }

  if (!reports)
    return (
      <div className="flex justify-center py-20 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Community moderation"
        sub="Review reported discussions and replies. Hidden content stays in the database but is invisible to students."
      />

      <section>
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">🚩 Open reports ({reports.length})</h2>
        {reports.length === 0 ? (
          <EmptyState title="No open reports" hint="The community is behaving — or nobody has complained yet. Either way, well done." />
        ) : (
          <div className="space-y-3">
            {reports.map((r) => (
              <div key={r.report_id} className="card border-amber-200 p-4 dark:border-amber-500/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge kind="warn">{r.reason}</Badge>
                    <span className="text-[11px] text-slate-400">{r.reported_at}</span>
                    <Badge kind={r.status === "open" ? "correct" : "neutral"}>{r.status}</Badge>
                  </div>
                  <button onClick={() => act("report", r.report_id, "dismiss-report")} className="text-xs font-semibold text-sky-600 hover:underline">
                    Dismiss report
                  </button>
                </div>
                <p className="mt-2 font-semibold text-slate-800 dark:text-slate-100">{r.subject}</p>
                <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm text-slate-500 dark:text-slate-400">{r.content}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={() => act(r.reply_id ? "reply" : "discussion", (r.reply_id || r.discussion_id) as number, "hide")} className="btn-danger text-xs">
                    🙈 Hide content
                  </button>
                  <button onClick={() => act(r.reply_id ? "reply" : "discussion", (r.reply_id || r.discussion_id) as number, "delete")} className="btn-secondary text-xs text-rose-600">
                    🗑 Delete content
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Recent discussions ({posts.length})</h2>
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-400 dark:bg-navy-900">
              <tr>
                <th className="px-4 py-2">Title</th>
                <th className="px-4 py-2">Author</th>
                <th className="px-4 py-2">Replies</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              {posts.map((p) => (
                <tr key={p.id}>
                  <td className="max-w-[16rem] truncate px-4 py-2 font-medium">{p.title}</td>
                  <td className="px-4 py-2 text-slate-500">{p.author}</td>
                  <td className="px-4 py-2 text-slate-500">{p.replies}</td>
                  <td className="px-4 py-2">
                    <Badge kind={p.status === "open" ? "correct" : "warn"}>{p.status}</Badge>
                  </td>
                  <td className="px-4 py-2 text-right">
                    {p.status === "open" ? (
                      <button onClick={() => act("discussion", p.id, "hide")} className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-300">Hide</button>
                    ) : (
                      <button onClick={() => act("discussion", p.id, "unhide")} className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Unhide</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
