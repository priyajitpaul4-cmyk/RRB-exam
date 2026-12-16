"use client";

import React, { useCallback, useEffect, useState } from "react";
import { SectionHeading, Spinner, Badge, Modal, Toast, EmptyState } from "@/components/ui";

type Ann = {
  id: number;
  title: string;
  body: string;
  kind: string;
  source_name: string | null;
  source_url: string | null;
  event_date: string | null;
  pinned: boolean;
  published_at: string;
};

export default function AdminAnnouncementsPage() {
  const [rows, setRows] = useState<Ann[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    body: "",
    kind: "notification",
    sourceName: "",
    sourceUrl: "",
    eventDate: "",
    pinned: false,
  });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetch("/api/admin/announcements")
      .then((r) => r.json())
      .then((d) => setRows(d.announcements || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  async function publish() {
    setBusy(true);
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await res.json();
    setBusy(false);
    setToast(res.ok ? "Published ✓" : d.error || "Failed");
    if (res.ok) {
      setOpen(false);
      setForm({ title: "", body: "", kind: "notification", sourceName: "", sourceUrl: "", eventDate: "", pinned: false });
      load();
    }
  }

  async function del(id: number) {
    if (!confirm("Delete this announcement?")) return;
    const res = await fetch(`/api/admin/announcements?id=${id}`, { method: "DELETE" });
    setToast(res.ok ? "Deleted" : "Failed");
    if (res.ok) load();
  }

  return (
    <div className="space-y-4">
      <SectionHeading title="Announcements" sub="Notifications shown on the home page — cite official sources." />
      <button onClick={() => setOpen(true)} className="btn-primary">
        + New announcement
      </button>

      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <Spinner className="h-6 w-6" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title="No announcements yet" />
      ) : (
        <div className="space-y-3">
          {rows.map((a) => (
            <div key={a.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge kind="neutral">{a.kind}</Badge>
                {a.pinned && <Badge kind="warn">pinned</Badge>}
                <span className="text-slate-400">{a.published_at.slice(0, 16).replace("T", " ")}</span>
                <button onClick={() => del(a.id)} className="ml-auto text-xs font-semibold text-rose-500 hover:underline">
                  Delete
                </button>
              </div>
              <p className="mt-1.5 font-semibold text-slate-700 dark:text-slate-200">{a.title}</p>
              <p className="mt-1 line-clamp-2 text-sm text-slate-500">{a.body}</p>
              {a.source_url && (
                <a href={a.source_url} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-600 hover:underline">
                  {a.source_name} ↗
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="New announcement" wide>
        <div className="space-y-3">
          <div>
            <label className="label">Title *</label>
            <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <label className="label">Body *</label>
            <textarea className="input" rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Kind</label>
              <select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                <option value="notice">notice</option>
                <option value="result">result</option>
                <option value="answer_key">answer key</option>
                <option value="admit_card">admit card</option>
                <option value="exam">exam</option>
                <option value="other">other</option>
              </select>
            </div>
            <div>
              <label className="label">Event date</label>
              <input type="date" className="input" value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value })} />
            </div>
            <div>
              <label className="label">Source name</label>
              <input className="input" placeholder="rrbapply.gov.in" value={form.sourceName} onChange={(e) => setForm({ ...form, sourceName: e.target.value })} />
            </div>
            <div>
              <label className="label">Source URL</label>
              <input className="input" placeholder="https://…" value={form.sourceUrl} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} />
            Pin to top
          </label>
          <div className="flex justify-end gap-2">
            <button onClick={() => setOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={publish} disabled={busy || !form.title || !form.body} className="btn-primary">
              {busy ? "Publishing…" : "Publish"}
            </button>
          </div>
        </div>
      </Modal>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
