"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { SectionHeading, Spinner, Toast, Badge } from "@/components/ui";

type Post = {
  id: number;
  title: string;
  body: string;
  examCode: string | null;
  examName: string | null;
  createdAt: string;
  author: string;
};
type Reply = { id: number; body: string; createdAt: string; author: string };

export default function DiscussionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [post, setPost] = useState<Post | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [guest, setGuest] = useState<boolean | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState<"post" | number | null>(null);
  const [reportReason, setReportReason] = useState("Spam or advertising");

  const load = useCallback(() => {
    fetch(`/api/discussions/${encodeURIComponent(String(id))}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Not found");
        setPost(d.post);
        setReplies(d.replies || []);
      })
      .catch((e) => setToast(e.message));
  }, [id]);

  useEffect(() => {
    load();
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setGuest(d?.user?.guest === true))
      .catch(() => {});
  }, [load]);

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (reply.trim().length < 2) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/discussions/${encodeURIComponent(String(id))}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: reply.trim() }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not reply");
      setReply("");
      load();
    } catch (err: unknown) {
      setToast(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function sendReport() {
    const body =
      reportOpen === "post"
        ? { discussionId: post?.id, reason: reportReason }
        : { replyId: reportOpen, reason: reportReason };
    const res = await fetch("/api/discussions/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await res.json();
    setToast(res.ok ? "Reported — a moderator will review it." : d.error || "Could not report");
    setReportOpen(null);
  }

  if (!post && !toast)
    return (
      <div className="flex justify-center py-24 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );

  if (!post)
    return (
      <div className="mx-auto max-w-lg text-center">
        <p className="text-slate-500">{toast || "Discussion not found."}</p>
        <Link href="/community" className="btn-secondary mt-4 inline-flex">← Back to discussions</Link>
      </div>
    );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <SectionHeading
        title="Discussion"
        sub={post.examName ? `About ${post.examName}` : "General discussion"}
        right={
          <button onClick={() => router.push("/community")} className="btn-secondary text-xs">
            ← All discussions
          </button>
        }
      />

      {/* Original post */}
      <article className="card p-5">
        <div className="flex items-center gap-2">
          {post.examName && <Badge kind="neutral">{post.examName}</Badge>}
          <span className="text-[11px] text-slate-400">
            {post.author} · {new Date(post.createdAt.replace(" ", "T") + "Z").toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
        <h1 className="mt-3 text-xl font-bold text-navy-800 dark:text-slate-100">{post.title}</h1>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">{post.body}</p>
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-navy-800">
          <span className="text-[11px] text-slate-400">{replies.length} repl{replies.length === 1 ? "y" : "ies"}</span>
          <button onClick={() => setReportOpen("post")} className="text-[11px] font-semibold text-slate-400 hover:text-rose-500">
            🚩 Report
          </button>
        </div>
      </article>

      {/* Report form */}
      {reportOpen !== null && (
        <div className="card border-amber-300 bg-amber-50 p-4 dark:border-amber-500/40 dark:bg-amber-500/10">
          <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">Report this {reportOpen === "post" ? "post" : "reply"}</p>
          <select className="input mt-2 text-xs" value={reportReason} onChange={(e) => setReportReason(e.target.value)}>
            {["Spam or advertising", "Leaked / unofficial answer key", "Harassment or abuse", "Personal information", "Misinformation", "Other"].map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <div className="mt-2 flex gap-2">
            <button onClick={sendReport} className="btn-primary text-xs">Submit report</button>
            <button onClick={() => setReportOpen(null)} className="btn-secondary text-xs">Cancel</button>
          </div>
        </div>
      )}

      {/* Replies */}
      <div className="space-y-2">
        {replies.map((r) => (
          <div key={r.id} className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500">
                {r.author} · {new Date(r.createdAt.replace(" ", "T") + "Z").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
              </span>
              <button onClick={() => setReportOpen(r.id)} className="text-[10px] font-semibold text-slate-300 hover:text-rose-500">
                🚩 Report
              </button>
            </div>
            <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">{r.body}</p>
          </div>
        ))}
        {replies.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400 dark:border-navy-700">
            No replies yet — be the first to help!
          </p>
        )}
      </div>

      {/* Reply box */}
      {guest === false ? (
        <form onSubmit={sendReply} className="card flex gap-2 p-3">
          <textarea
            className="input min-h-[48px] flex-1"
            placeholder="Write a helpful reply…"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            aria-label="Your reply"
          />
          <button type="submit" disabled={busy || reply.trim().length < 2} className="btn-primary">
            {busy ? <Spinner /> : "Reply"}
          </button>
        </form>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 dark:border-navy-700">
          <Link href="/register" className="font-semibold text-sky-600 underline">Create a free account</Link> to join the discussion.
        </p>
      )}
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
