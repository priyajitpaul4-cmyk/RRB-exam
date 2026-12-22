"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui";

type Exam = { code: string; name: string; shortName: string; tagline: string; notification: string };

const LEVELS = [
  {
    id: "beginner",
    emoji: "🌱",
    title: "Beginner",
    tag: "I'm starting from zero",
    points: ["Never prepared for a competitive exam", "Don't know the syllabus yet", "Want a guided 8-step path"],
  },
  {
    id: "intermediate",
    emoji: "🌿",
    title: "Intermediate",
    tag: "I know the basics",
    points: ["Know the syllabus & exam pattern", "Practised some questions before", "Want structured PYQ practice"],
  },
  {
    id: "advanced",
    emoji: "🌳",
    title: "Advanced",
    tag: "Serious attempt incoming",
    points: ["Full-length mocks & deep analytics", "AI-powered doubt solving", "Revision cycles & comparisons"],
  },
] as const;

const BEGINNER_PATH = [
  { step: 1, text: "Understand the examination — pattern, marks, negative marking", href: "/syllabus" },
  { step: 2, text: "Explore the syllabus — every chapter in one page", href: "/syllabus" },
  { step: 3, text: "Select a subject — start with your strongest or General Science", href: "/practice" },
  { step: 4, text: "Learn a topic — read the guide on any question page", href: "/practice" },
  { step: 5, text: "Practise real PYQs — previous-year questions, topic-wise", href: "/practice" },
  { step: 6, text: "Take a mock test — full official pattern, timer & −1/3 marking", href: "/mock" },
  { step: 7, text: "Review your mistakes — Mistake Book & Smart Revision do this for you", href: "/revision" },
  { step: 8, text: "Improve performance — analytics shows exactly what to fix next", href: "/analytics" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [exams, setExams] = useState<Exam[]>([]);
  const [exam, setExam] = useState<string>("");
  const [level, setLevel] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/onboarding")
      .then((r) => r.json())
      .then((d) => {
        setExams(d.exams || []);
        if (d.targetExam) setExam(d.targetExam);
        if (d.prepLevel) setLevel(d.prepLevel);
      })
      .catch(() => {});
  }, []);

  async function save(skip = false) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(skip ? { skip: true } : { targetExam: exam || null, prepLevel: level }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not save");
      router.push("/dashboard");
      router.refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      {/* progress */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`h-2 rounded-full transition-all ${
                step >= n ? "w-10 bg-sky-500" : "w-6 bg-slate-200 dark:bg-navy-800"
              }`}
              aria-hidden="true"
            />
          ))}
        </div>
        <button onClick={() => save(true)} className="text-xs font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
          Skip for now →
        </button>
      </div>

      {step === 1 && (
        <section>
          <span className="badge bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">Step 1 of 2 · Your examination</span>
          <h1 className="mt-3 text-2xl font-black text-navy-800 dark:text-slate-100 sm:text-3xl">
            Which exam are you preparing for?
          </h1>
          <p className="mt-2 text-slate-500 dark:text-slate-400">
            Pick one — you can switch anytime in Settings. Both banks are built from official answer keys.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {exams.map((e) => (
              <button
                key={e.code}
                onClick={() => setExam(e.code)}
                className={`card p-5 text-left transition ${
                  exam === e.code
                    ? "border-sky-500 ring-2 ring-sky-400/50"
                    : "hover:border-sky-300"
                }`}
                aria-pressed={exam === e.code}
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{e.code === "RRB_NTPC_UG" ? "🚄" : "🔧"}</span>
                  {exam === e.code && <span className="badge bg-sky-500 text-white">Selected ✓</span>}
                </div>
                <h2 className="mt-3 font-bold text-navy-800 dark:text-slate-100">{e.name}</h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{e.tagline}</p>
                <p className="mt-2 text-[11px] uppercase tracking-wide text-slate-400">{e.notification}</p>
              </button>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between">
            <Link href="/start" className="text-sm font-semibold text-sky-600 hover:underline">
              Not sure which exam? Read the beginner&apos;s guide →
            </Link>
            <button onClick={() => setStep(2)} disabled={!exam} className="btn-primary px-6 py-3">
              Continue →
            </button>
          </div>
          {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
        </section>
      )}

      {step === 2 && (
        <section>
          <span className="badge bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">Step 2 of 2 · Your level</span>
          <h1 className="mt-3 text-2xl font-black text-navy-800 dark:text-slate-100 sm:text-3xl">
            How much have you prepared so far?
          </h1>
          <p className="mt-2 text-slate-500 dark:text-slate-400">
            Be honest — your dashboard, starter plan and AI explanations are tuned to this.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                onClick={() => setLevel(l.id)}
                className={`card p-5 text-left transition ${
                  level === l.id ? "border-sky-500 ring-2 ring-sky-400/50" : "hover:border-sky-300"
                }`}
                aria-pressed={level === l.id}
              >
                <div className="text-3xl">{l.emoji}</div>
                <h2 className="mt-2 font-bold text-navy-800 dark:text-slate-100">{l.title}</h2>
                <p className="text-xs font-medium text-sky-600 dark:text-sky-400">{l.tag}</p>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {l.points.map((pt) => (
                    <li key={pt} className="flex gap-1.5"><span aria-hidden="true">✔</span>{pt}</li>
                  ))}
                </ul>
              </button>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between">
            <button onClick={() => setStep(1)} className="btn-secondary">← Back</button>
            <button onClick={() => setStep(3)} disabled={!level} className="btn-primary px-6 py-3">
              Show my path →
            </button>
          </div>
          {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
        </section>
      )}

      {step === 3 && (
        <section>
          <span className="badge bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            {level === "beginner" ? "Your 8-step starting path" : "You're all set!"}
          </span>
          <h1 className="mt-3 text-2xl font-black text-navy-800 dark:text-slate-100 sm:text-3xl">
            {level === "beginner"
              ? "Follow these steps in order — no experience needed."
              : level === "intermediate"
                ? "Skip the basics. Jump into structured practice."
                : "The full arsenal is unlocked. Go deep."}
          </h1>
          <p className="mt-2 text-slate-500 dark:text-slate-400">
            {level === "beginner"
              ? "Each step is one click. Work top to bottom; your dashboard tracks the journey."
              : "Your dashboard now shows PYQ papers, mocks, analytics and revision tuned to your level."}
          </p>
          {level === "beginner" ? (
            <ol className="mt-6 space-y-2">
              {BEGINNER_PATH.map((s) => (
                <li key={s.step}>
                  <Link
                    href={s.href}
                    className="card flex items-center gap-3 p-3 transition hover:border-sky-400"
                  >
                    <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-sky-500 text-sm font-black text-white">
                      {s.step}
                    </span>
                    <span className="text-sm text-slate-700 dark:text-slate-200">{s.text}</span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                { href: "/practice?mode=chapter", label: "Topic-wise PYQ practice", emoji: "🎯" },
                { href: "/mock", label: level === "advanced" ? "Full-length mock test" : "Chapter mock test", emoji: "⏱️" },
                { href: "/ai-tutor", label: "AI Agent — ask any doubt", emoji: "🧠" },
                { href: "/analytics", label: "Analytics — know your weak chapters", emoji: "📈" },
              ].map((c) => (
                <Link key={c.href + c.label} href={c.href} className="card p-4 transition hover:border-sky-400">
                  <div className="text-2xl">{c.emoji}</div>
                  <div className="mt-1 text-sm font-semibold text-slate-700 dark:text-slate-200">{c.label}</div>
                </Link>
              ))}
            </div>
          )}
          {error && <p className="mt-4 text-sm text-rose-600">{error}</p>}
          <div className="mt-6 flex items-center justify-between">
            <button onClick={() => setStep(2)} className="btn-secondary">← Back</button>
            <button onClick={() => save(false)} disabled={busy} className="btn-primary px-8 py-3 text-base">
              {busy ? <Spinner /> : "Finish setup → Go to my dashboard"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
