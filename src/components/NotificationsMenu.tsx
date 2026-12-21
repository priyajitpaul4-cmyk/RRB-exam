"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

type Announcement = {
  id: number;
  title: string;
  body: string;
  kind: string;
  event_date: string | null;
  pinned: number;
  published_at: string;
};

const READ_KEY = "rn_read_announcements";

function loadRead(): Set<number> {
  try {
    const raw = localStorage.getItem(READ_KEY);
    return new Set(raw ? (JSON.parse(raw) as number[]) : []);
  } catch {
    return new Set();
  }
}

/**
 * In-app notifications — the published announcements, with an unread badge.
 * Read state is stored on this device (works for guests too).
 */
export default function NotificationsMenu() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [read, setRead] = useState<Set<number>>(new Set());
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    setRead(loadRead());
    fetch("/api/announcements")
      .then((r) => r.json())
      .then((d) => setItems(d.announcements || []))
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const unread = items.filter((a) => !read.has(a.id)).length;

  function markRead(a: Announcement) {
    setRead((prev) => {
      const next = new Set(prev);
      next.add(a.id);
      try {
        localStorage.setItem(READ_KEY, JSON.stringify([...next]));
      } catch {}
      return next;
    });
    setOpen(false);
    router.push(`/announcements#ann-${a.id}`);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-900"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[88vw] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-navy-800 dark:bg-navy-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 dark:border-navy-800">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Notifications</p>
            <Link href="/announcements" onClick={() => setOpen(false)} className="text-xs font-semibold text-sky-600 hover:underline">
              View all
            </Link>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-400">
                No notifications right now. Platform updates and new practice material will appear here.
              </p>
            ) : (
              items.slice(0, 10).map((a) => (
                <button
                  key={a.id}
                  onClick={() => markRead(a)}
                  className={`block w-full border-b border-slate-50 px-4 py-3 text-left transition hover:bg-slate-50 dark:border-navy-800 dark:hover:bg-navy-800 ${
                    read.has(a.id) ? "opacity-60" : ""
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="badge bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                      {a.kind.replace("_", " ")}
                    </span>
                    {!read.has(a.id) && <span className="h-1.5 w-1.5 flex-none rounded-full bg-rose-500" aria-label="unread" />}
                    {a.event_date && <span className="text-[10px] text-slate-400">📅 {a.event_date}</span>}
                  </span>
                  <span className="mt-1 block text-sm font-semibold text-slate-800 dark:text-slate-100">{a.title}</span>
                  <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500 dark:text-slate-400">{a.body}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
