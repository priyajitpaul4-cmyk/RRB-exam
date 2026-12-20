"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SectionHeading, Spinner, Toast } from "@/components/ui";

type Profile = {
  user: {
    id: number;
    name: string | null;
    email: string | null;
    role: string;
    guest: boolean;
    target_exam: string | null;
    daily_target: number;
    theme: string;
    prep_level: string | null;
    onboarded?: number;
    leaderboard_opt_out?: number;
  };
  stats: { attempted: number; correct: number; time_sec: number };
  counts: { bookmarks: number; notes: number; mistakes: number; mocks: number };
};

export default function SettingsPage() {
  const [p, setP] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [exam, setExam] = useState("");
  const [target, setTarget] = useState(20);
  const [level, setLevel] = useState("intermediate");
  const [optOut, setOptOut] = useState(false);
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/profile")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setP(d);
        setName(d.user.name || "");
        setExam(d.user.target_exam || "");
        setTarget(d.user.daily_target || 20);
        setLevel(d.user.prep_level || "intermediate");
        setOptOut(Boolean(d.user.leaderboard_opt_out));
      })
      .catch((e) => setToast(e.message));
  }, []);

  async function save(extra: Record<string, unknown> = {}) {
    setBusy(true);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, targetExam: exam, dailyTarget: target, prepLevel: level, leaderboardOptOut: optOut, ...extra }),
    });
    const d = await res.json();
    setBusy(false);
    setToast(res.ok ? "Saved ✓" : d.error || "Failed");
    if (res.ok) router.refresh();
  }

  async function changePassword() {
    setBusy(true);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }),
    });
    const d = await res.json();
    setBusy(false);
    setToast(res.ok ? "Password updated ✓" : d.error || "Failed");
    if (res.ok) {
      setCurPw("");
      setNewPw("");
    }
  }

  if (!p)
    return (
      <div className="flex justify-center py-24 text-slate-400">
        <Spinner className="h-6 w-6" />
      </div>
    );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <SectionHeading title="Settings" sub="Profile, targets and security." />

      <div className="card p-5">
        <h3 className="font-semibold text-slate-700 dark:text-slate-200">Profile</h3>
        {p.user.guest && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
            You&apos;re in <b>guest mode</b> — progress lives on this device only.{" "}
            <a href="/register" className="underline">
              Create an account
            </a>{" "}
            to keep it forever (guest data merges automatically).
          </p>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Name</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label">Email</label>
            <input className="input" value={p.user.email || ""} disabled />
          </div>
          <div>
            <label className="label">Target exam</label>
            <select className="input" value={exam} onChange={(e) => setExam(e.target.value)}>
              <option value="">Not set</option>
              <option value="RRB_TECHNICIAN_III">RRB Technician Grade III</option>
              <option value="RRB_NTPC_UG">RRB NTPC Undergraduate</option>
            </select>
          </div>
          <div>
            <label className="label">Daily question target</label>
            <input
              type="number"
              min={5}
              max={200}
              className="input"
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
            />
          </div>
        </div>
        <button onClick={() => save()} disabled={busy} className="btn-primary mt-4">
          Save changes
        </button>
      </div>

      <div className="card p-5">
        <h3 className="font-semibold text-slate-700 dark:text-slate-200">Preparation level</h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Controls your starter plan, AI explanation depth and dashboard suggestions.</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            { id: "beginner", label: "🌱 Beginner", hint: "Starting fresh" },
            { id: "intermediate", label: "🌿 Intermediate", hint: "Know the basics" },
            { id: "advanced", label: "🌳 Advanced", hint: "Serious attempts" },
          ].map((l) => (
            <button
              key={l.id}
              onClick={() => setLevel(l.id)}
              aria-pressed={level === l.id}
              className={`rounded-xl border px-3 py-3 text-center transition ${
                level === l.id ? "border-sky-500 bg-sky-50 ring-2 ring-sky-400/40 dark:bg-sky-500/10" : "border-slate-200 dark:border-navy-700"
              }`}
            >
              <span className="block text-sm font-bold text-slate-800 dark:text-slate-100">{l.label}</span>
              <span className="text-[10px] text-slate-400">{l.hint}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Show me on leaderboards</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Optional and anonymous (first name + initial). Hide yourself anytime — rankings never affect your exam.</p>
          </div>
          <button
            role="switch"
            aria-checked={!optOut}
            onClick={() => setOptOut((v) => !v)}
            className={`h-7 w-12 flex-none rounded-full p-1 transition ${!optOut ? "bg-emerald-500" : "bg-slate-300 dark:bg-navy-700"}`}
            aria-label="Toggle leaderboard visibility"
          >
            <span className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${!optOut ? "translate-x-5" : "translate-x-0"}`} />
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-navy-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Want the setup wizard again? Re-pick your exam and level from scratch.</p>
          <button
            onClick={() => {
              fetch("/api/profile", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ resetOnboarding: true }),
              }).then(() => router.push("/onboarding"));
            }}
            className="btn-secondary text-xs"
          >
            Redo onboarding →
          </button>
        </div>
      </div>

      {!p.user.guest && (
        <div className="card p-5">
          <h3 className="font-semibold text-slate-700 dark:text-slate-200">Change password</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Current password</label>
              <input type="password" className="input" value={curPw} onChange={(e) => setCurPw(e.target.value)} />
            </div>
            <div>
              <label className="label">New password</label>
              <input type="password" className="input" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
            </div>
          </div>
          <button
            onClick={changePassword}
            disabled={busy || !curPw || newPw.length < 8}
            className="btn-secondary mt-4"
          >
            Update password
          </button>
        </div>
      )}

      <div className="card p-5">
        <h3 className="font-semibold text-slate-700 dark:text-slate-200">Your data</h3>
        <div className="mt-3 grid grid-cols-4 gap-3 text-center text-sm">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-navy-900">
            <div className="font-black text-navy-700 dark:text-sky-300">{p.stats.attempted}</div>
            <div className="text-[11px] text-slate-400">attempted</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-navy-900">
            <div className="font-black text-navy-700 dark:text-sky-300">{p.counts.mocks}</div>
            <div className="text-[11px] text-slate-400">mocks</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-navy-900">
            <div className="font-black text-navy-700 dark:text-sky-300">{p.counts.bookmarks}</div>
            <div className="text-[11px] text-slate-400">bookmarks</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-navy-900">
            <div className="font-black text-navy-700 dark:text-sky-300">{p.counts.notes}</div>
            <div className="text-[11px] text-slate-400">notes</div>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Passwords are stored salted (scrypt) — never in plain text. Sessions are DB-backed cookies.
        </p>
      </div>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
