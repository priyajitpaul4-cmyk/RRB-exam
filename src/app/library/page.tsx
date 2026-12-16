"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SectionHeading, Spinner, EmptyState, Badge } from "@/components/ui";

type Bookmarked = { id: string; text: string; section: string | null; chapter: string | null };
type Note = { question_id: string; body: string; updated_at: string };
type Mistake = {
  id: string;
  text: string;
  wrongCount: number;
  resolved: boolean;
  lastWrongAt: string;
  section: string | null;
};

function LibraryInner() {
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get("tab") || "bookmarks");
  const [bookmarks, setBookmarks] = useState<Bookmarked[] | null>(null);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [mistakes, setMistakes] = useState<Mistake[] | null>(null);

  useEffect(() => {
    if (tab === "bookmarks" && bookmarks === null)
      fetch("/api/bookmarks").then((r) => r.json()).then((d) => setBookmarks(d.bookmarks || []));
    if (tab === "notes" && notes === null)
      fetch("/api/notes").then((r) => r.json()).then((d) => setNotes(d.notes || []));
    if (tab === "mistakes" && mistakes === null)
      fetch("/api/mistakes").then((r) => r.json()).then((d) => setMistakes(d.mistakes || []));
  }, [tab, bookmarks, notes, mistakes]);

  const TABS = [
    { id: "bookmarks", label: `📌 Bookmarks (${bookmarks?.length ?? "…"})` },
    { id: "notes", label: `📝 Notes (${notes?.length ?? "…"})` },
    { id: "mistakes", label: `❌ Mistakes (${mistakes?.length ?? "…"})` },
  ];

  return (
    <div className="space-y-5">
      <SectionHeading
        title="My Library"
        sub="Everything you saved — synced across devices when logged in."
        right={
          <Link href="/practice?mode=bookmarks" className="btn-secondary">
            Practice bookmarks
          </Link>
        }
      />

      <div className="flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              tab === t.id
                ? "bg-sky-500 text-white"
                : "bg-slate-100 text-slate-600 dark:bg-navy-900 dark:text-slate-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "bookmarks" &&
        (bookmarks === null ? (
          <Spinner className="h-6 w-6" />
        ) : bookmarks.length === 0 ? (
          <EmptyState title="No bookmarks yet" hint="Tap 📑 Bookmark on any question to save it here." />
        ) : (
          <div className="space-y-2">
            {bookmarks.map((b) => (
              <Link key={b.id} href={`/questions/${encodeURIComponent(b.id)}`} className="card block p-4 hover:border-sky-300">
                <p className="line-clamp-2 text-sm text-slate-700 dark:text-slate-200">{b.text}</p>
                <div className="mt-2 flex gap-1.5 text-[11px]">
                  <Badge kind="neutral">{b.section || "General"}</Badge>
                  {b.chapter && <Badge kind="neutral">{b.chapter}</Badge>}
                </div>
              </Link>
            ))}
          </div>
        ))}

      {tab === "notes" &&
        (notes === null ? (
          <Spinner className="h-6 w-6" />
        ) : notes.length === 0 ? (
          <EmptyState title="No notes yet" hint="Add a note from any question page — mnemonics, tricks, traps." />
        ) : (
          <div className="space-y-2">
            {notes.map((n) => (
              <Link key={n.question_id} href={`/questions/${encodeURIComponent(n.question_id)}`} className="card block p-4 hover:border-sky-300">
                <p className="line-clamp-3 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">{n.body}</p>
                <p className="mt-1.5 text-[11px] text-slate-400">updated {n.updated_at.slice(0, 16).replace("T", " ")}</p>
              </Link>
            ))}
          </div>
        ))}

      {tab === "mistakes" &&
        (mistakes === null ? (
          <Spinner className="h-6 w-6" />
        ) : mistakes.length === 0 ? (
          <EmptyState title="No open mistakes" hint="Wrong answers from practice and mocks appear here automatically." />
        ) : (
          <div className="space-y-2">
            {mistakes.map((m) => (
              <Link key={m.id} href={`/questions/${encodeURIComponent(m.id)}`} className="card block p-4 hover:border-sky-300">
                <div className="flex items-start justify-between gap-3">
                  <p className="line-clamp-2 text-sm text-slate-700 dark:text-slate-200">{m.text}</p>
                  <span className="flex flex-none gap-1.5">
                    {m.resolved && <Badge kind="correct">resolved</Badge>}
                    <Badge kind="wrong">{m.wrongCount}×</Badge>
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">last wrong: {m.lastWrongAt.slice(0, 16).replace("T", " ")}</p>
              </Link>
            ))}
            <Link href="/practice?mode=mistakes" className="btn-primary mt-2 block text-center">
              Practice all mistakes →
            </Link>
          </div>
        ))}
    </div>
  );
}

export default function LibraryPage() {
  return (
    <Suspense fallback={<Spinner className="h-6 w-6" />}>
      <LibraryInner />
    </Suspense>
  );
}
