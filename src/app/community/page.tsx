"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { SectionHeading, Spinner, EmptyState, Toast } from "@/components/ui";

type Post = {
  id: number;
  title: string;
  excerpt: string;
  examCode: string | null;
  createdAt: string;
  author: string;
  replies: number;
};

const EXAM_FILTERS = [
  { id: "", label: "All" },
  { id: "RRB_NTPC_UG", label: "NTPC UG" },
  { id: "RRB_TECHNICIAN_III", label: "Technician III" },
];

export default function CommunityPage() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [exam, setExam] = useState("");
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [postExam, setPostExam] = useState("RRB_NTPC_UG");
  const [guest, setGuest] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (exam) params.set("exam", exam);
    if (q.trim()) params.set("q", q.trim());
    fetch(`/api/discussions?${params}`)
      .then((r) => r.json())
      .then((d) => setPosts(d.posts || []))
      .catch(() => setPosts([]));
  }, [exam, q]);

  useEffect(() => {
    const t = setTimeout(load, q ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setGuest(d?.user?.guest === true))
      .catch(() => setGuest(null));
  }, []);

  async function createPost(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/discussions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, examCode: postExam }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not post");
      setTitle("");
      setBody("");
      setCreating(false);
      setToast("Posted! Your discussion is live.");
      load();
    } catch (err: unknown) {
      setToast(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <SectionHeading
        title="Discussions"
        sub="Ask doubts, share shortcuts, help juniors — names appear anonymised, and moderators keep things civil."
        right={
          guest === false ? (
            <button onClick={() => setCreating((v) => !v)} className="btn-primary text-xs">
              {creating ? "Close ×" : "+ New discussion"}
            </button>
          ) : (
            <Link href="/register" className="btn-secondary text-xs">Register to post →</Link>
          )
        }
      />

      {/* Community guidelines */}
      <div className="rounded-xl border border-sky-100 bg-sky-50/60 px-4 py-2 text-[11px] leading-snug text-sky-900 dark:border-sky-500/20 dark:bg-sky-500/5 dark:text-sky-200">
        <b>House rules:</b> be kind · no spam or links-dumping · no leaked/unofficial answer keys presented as truth · no personal details ·
        disagree with ideas, not people. Spotted a problem? Use the <b>Report</b> button — moderators review every report.
      </div>

      {/* New post form */}
      {creating && (
        <form onSubmit={createPost} className="card animate-fade-up space-y-3 p-5">
          <div className="grid gap-3 sm:grid-cols-4">
            <input
              className="input sm:col-span-3"
              placeholder="What's your doubt or topic? e.g. ‘Fastest method for successive discounts?’"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              minLength={8}
              aria-label="Discussion title"
            />
            <select className="input" value={postExam} onChange={(e) => setPostExam(e.target.value)} aria-label="Exam">
              <option value="RRB_NTPC_UG">NTPC UG</option>
              <option value="RRB_TECHNICIAN_III">Technician III</option>
              <option value="">General</option>
            </select>
          </div>
          <textarea
            className="input min-h-[90px]"
            placeholder="Add context — what you tried, where you're stuck, and what you already know…"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
            minLength={10}
            aria-label="Discussion details"
          />
          <div className="flex items-center justify-between">
            <p className="text-[10px] text-slate-400">Be respectful · max 2 links · anonymised name shown publicly</p>
            <button type="submit" disabled={busy || title.trim().length < 8 || body.trim().length < 10} className="btn-primary text-xs">
              {busy ? <Spinner /> : "Post discussion →"}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {EXAM_FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setExam(f.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              exam === f.id ? "bg-sky-500 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-navy-900 dark:text-slate-300"
            }`}
          >
            {f.label}
          </button>
        ))}
        <input
          className="input ml-auto w-48 text-xs"
          placeholder="Search discussions…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search discussions"
        />
      </div>

      {/* Feed */}
      {posts === null ? (
        <div className="flex justify-center py-16 text-slate-400"><Spinner className="h-6 w-6" /></div>
      ) : posts.length === 0 ? (
        <EmptyState
          title="No discussions yet"
          hint={q ? "Nothing matches that search — try different words." : "Be the first! Ask a doubt about any chapter, exam pattern or preparation strategy."}
        />
      ) : (
        <ul className="space-y-2">
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`/community/${p.id}`} className="card block p-4 transition hover:border-sky-400">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="min-w-0 flex-1 truncate font-bold text-slate-800 dark:text-slate-100">{p.title}</h3>
                  <span className="badge flex-none bg-slate-100 text-slate-500 dark:bg-navy-800 dark:text-slate-400">
                    💬 {p.replies}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{p.excerpt}</p>
                <p className="mt-2 text-[11px] text-slate-400">
                  {p.author} · {p.examCode === "RRB_NTPC_UG" ? "NTPC UG" : p.examCode === "RRB_TECHNICIAN_III" ? "Technician III" : "General"} ·{" "}
                  {new Date(p.createdAt.replace(" ", "T") + "Z").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
