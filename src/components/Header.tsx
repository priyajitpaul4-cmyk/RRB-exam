"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

interface Me {
  user?: {
    id: string | number;
    name: string | null;
    email: string | null;
    role: string;
    guest: boolean;
    target_exam?: string | null;
    onboarded?: number;
  };
}

const PRIMARY = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/practice", label: "Practice PYQs" },
  { href: "/mock", label: "Mock Tests" },
  { href: "/syllabus", label: "Exams & Syllabus" },
  { href: "/ai-tutor", label: "AI Tutor" },
];

const MORE: { href: string; label: string; desc: string }[] = [
  { href: "/planner", label: "Study Planner", desc: "Daily targets & tasks" },
  { href: "/revision", label: "Smart Revision", desc: "Spaced-repetition queue & Mistake Book" },
  { href: "/leaderboard", label: "Leaderboard & Challenges", desc: "Weekly rankings & daily 10-question challenge" },
  { href: "/challenge", label: "Daily Challenge", desc: "Today's 10 questions — same for everyone" },
  { href: "/analytics", label: "Analytics", desc: "Accuracy, weak topics & trends" },
  { href: "/community", label: "Discussions", desc: "Ask doubts, help juniors — moderated" },
  { href: "/questions", label: "Question Bank", desc: "4,100 official PYQs with full-text search" },
  { href: "/library", label: "My Library", desc: "Bookmarks, notes & mistakes" },
  { href: "/start", label: "Start Here (Beginner's Guide)", desc: "The 8-step path from zero to exam-ready" },
  { href: "/announcements", label: "Notifications", desc: "Exam news & updates" },
];

export default function Header() {
  const [me, setMe] = useState<Me>({});
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then(setMe)
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    setOpen(false);
    setMenu(false);
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const user = me.user;
  const isAdmin = user?.role === "admin";
  const needsOnboarding = user && user.onboarded === 0;

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const linkClass = (href: string) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      pathname.startsWith(href)
        ? "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
        : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-900"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-navy-800 dark:bg-navy-950/90">
      {needsOnboarding && (
        <Link
          href="/onboarding"
          className="block bg-sky-600 px-4 py-1.5 text-center text-xs font-semibold text-white hover:bg-sky-500"
        >
          👋 New here? Let&apos;s set up your preparation in 2 minutes →
        </Link>
      )}
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 font-bold text-navy-800 dark:text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-navy-600 text-sm font-black text-white">
            RP
          </span>
          <span className="hidden sm:inline">
            RailPrep <span className="text-sky-500">Nexus</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {PRIMARY.map((n) => (
            <Link key={n.href} href={n.href} className={linkClass(n.href)}>
              {n.label}
            </Link>
          ))}
          <div className="relative" ref={moreRef}>
            <button
              onClick={() => setMoreOpen((v) => !v)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                MORE.some((m) => pathname.startsWith(m.href))
                  ? "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-900"
              }`}
              aria-expanded={moreOpen}
              aria-haspopup="true"
            >
              More <span aria-hidden="true">▾</span>
            </button>
            {moreOpen && (
              <div className="absolute left-0 z-50 mt-2 w-[34rem] overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-navy-800 dark:bg-navy-900">
                <div className="grid grid-cols-2 gap-1">
                  {MORE.map((m) => (
                    <Link
                      key={m.href}
                      href={m.href}
                      className="rounded-xl px-3 py-2 transition hover:bg-slate-50 dark:hover:bg-navy-800"
                    >
                      <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{m.label}</div>
                      <div className="text-[11px] leading-snug text-slate-400">{m.desc}</div>
                    </Link>
                  ))}
                </div>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="mt-2 block rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
                  >
                    🛠️ Admin Console — review queue, imports &amp; moderation
                  </Link>
                )}
              </div>
            )}
          </div>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <div className="relative">
              <button
                onClick={() => setMenu((v) => !v)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500 text-sm font-bold text-white"
                aria-label="Account menu"
              >
                {(user.name || user.email || "G")[0].toUpperCase()}
              </button>
              {menu && (
                <div className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-navy-800 dark:bg-navy-900">
                  <div className="border-b border-slate-100 px-4 py-3 dark:border-navy-800">
                    <p className="truncate text-sm font-semibold">{user.guest ? "Guest" : user.name || user.email}</p>
                    <p className="text-xs text-slate-400">
                      {user.guest ? "Progress saved on this device" : user.email}
                    </p>
                  </div>
                  <Link href="/dashboard" className="block px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-navy-800">
                    Dashboard
                  </Link>
                  <Link href="/library" className="block px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-navy-800">
                    My Library
                  </Link>
                  <Link href="/settings" className="block px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-navy-800">
                    Profile &amp; Settings
                  </Link>
                  {isAdmin && (
                    <Link href="/admin" className="block px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-navy-800">
                      Admin Console
                    </Link>
                  )}
                  {!user.guest && (
                    <button
                      onClick={logout}
                      className="block w-full px-4 py-2 text-left text-sm text-rose-600 hover:bg-slate-50 dark:hover:bg-navy-800"
                    >
                      Log out
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <Link href="/login" className="btn-secondary hidden sm:inline-flex">
              Log in
            </Link>
          )}
          <button
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-900 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Open menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {open ? <path d="M18 6 6 18M6 6l12 12" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile slide-down menu — everything, grouped */}
      {open && (
        <nav
          className="max-h-[75vh] overflow-y-auto border-t border-slate-200 bg-white px-4 py-3 dark:border-navy-800 dark:bg-navy-950 lg:hidden"
          aria-label="Full menu"
        >
          <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Study</p>
          {[
            ...PRIMARY,
            { href: "/planner", label: "Study Planner" },
            { href: "/revision", label: "Smart Revision" },
          ].map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`block rounded-lg px-3 py-2 text-sm font-medium ${
                pathname.startsWith(n.href) ? "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {n.label}
            </Link>
          ))}
          <p className="mt-2 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Track &amp; compete</p>
          {[
            { href: "/analytics", label: "Analytics" },
            { href: "/leaderboard", label: "Leaderboard & Challenges" },
            { href: "/challenge", label: "Daily Challenge" },
            { href: "/questions", label: "Question Bank" },
            { href: "/library", label: "My Library" },
            { href: "/community", label: "Discussions" },
            { href: "/start", label: "Start Here (Beginner's Guide)" },
            { href: "/announcements", label: "Notifications" },
          ].map((n) => (
            <Link key={n.href} href={n.href} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300">
              {n.label}
            </Link>
          ))}
          <p className="mt-2 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Account</p>
          <Link href="/settings" className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300">
            Profile &amp; Settings
          </Link>
          {isAdmin && (
            <Link href="/admin" className="block rounded-lg px-3 py-2 text-sm font-medium text-amber-700 dark:text-amber-300">
              Admin Console
            </Link>
          )}
          {!user && (
            <Link href="/login" className="mt-1 block rounded-lg px-3 py-2 text-sm font-semibold text-sky-600">
              Log in / Register
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("rn_theme", next ? "dark" : "light");
  }
  return (
    <button
      onClick={toggle}
      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-900"
      aria-label="Toggle dark mode"
    >
      {dark ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      )}
    </button>
  );
}
