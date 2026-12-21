import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Start Here — The Beginner's Guide",
  description:
    "Never prepared for an Indian Railways exam? The 8-step path: understand the exam, explore the syllabus, pick a subject, learn a topic, practise PYQs, take a mock, review mistakes, improve.",
};

const PATH = [
  { n: 1, title: "Understand the examination", desc: "Know the number of questions, marks, negative marking and stages for your exam before anything else.", href: "/syllabus", cta: "See exam pattern" },
  { n: 2, title: "Explore the syllabus", desc: "Every chapter and topic, organised subject-wise, with weightage notes for both RRB exams.", href: "/syllabus", cta: "Open syllabus" },
  { n: 3, title: "Select a subject", desc: "Start with your strongest subject — or General Science, the biggest section (40 questions).", href: "/practice", cta: "Choose a subject" },
  { n: 4, title: "Learn a topic", desc: "Open any question and read the 'How to approach' box — formulas, shortcuts and exam traps in plain English.", href: "/questions", cta: "Browse questions" },
  { n: 5, title: "Practise PYQs", desc: "Real previous-year questions from official answer keys, topic-wise or random — with instant feedback.", href: "/practice", cta: "Start practising" },
  { n: 6, title: "Take a mock test", desc: "Full CBT simulation: 90 minutes, question palette, mark-for-review, auto-submit and −1/3 marking.", href: "/mock", cta: "Attempt a mock" },
  { n: 7, title: "Review your mistakes", desc: "Your Mistake Book collects every wrong answer; Smart Revision resurfaces them just before you forget.", href: "/revision", cta: "Open Smart Revision" },
  { n: 8, title: "Improve performance", desc: "Analytics shows your accuracy per chapter, your streak and exactly which topic to revise next.", href: "/analytics", cta: "See analytics" },
];

const FEATURES = [
  { emoji: "📚", name: "Question Bank", desc: "4,100 official PYQ records with source PDF page numbers — 3,918 verified and served in practice.", href: "/questions" },
  { emoji: "⏱️", name: "Mock Tests", desc: "Full-length, subject-wise, chapter-wise and custom papers with the real −1/3 marking.", href: "/mock" },
  { emoji: "🧠", name: "AI Tutor", desc: "Explanations, formulas and shortcuts — in beginner or advanced mode.", href: "/ai-tutor" },
  { emoji: "🔁", name: "Smart Revision", desc: "Spaced repetition: wrong questions return after 1, 3, 7, 14 and 30 days until they stick.", href: "/revision" },
  { emoji: "📌", name: "Mistake Book & Bookmarks", desc: "Every mistake is saved automatically; bookmark any question and practise them as a set.", href: "/library" },
  { emoji: "⚡", name: "Daily Challenge", desc: "The same 10 questions for everyone, every day. Build your streak without pressure.", href: "/challenge" },
  { emoji: "📅", name: "Study Planner", desc: "Set a daily target (e.g., 20 questions), check off tasks and watch your weekly grid fill up.", href: "/planner" },
  { emoji: "📈", name: "Analytics", desc: "Accuracy per subject and chapter, strongest & weakest areas, activity over time.", href: "/analytics" },
  { emoji: "🏆", name: "Leaderboard & Achievements", desc: "Optional, anonymous, all-time / weekly / monthly rankings plus badges. Off in one click — or hide yourself in Settings.", href: "/leaderboard" },
  { emoji: "🧮", name: "Marks Calculator", desc: "Check any score instantly: correct, wrong and unattempted with the real +1 / −1/3 scheme — no cut-off predictions.", href: "/calculator" },
  { emoji: "💬", name: "Discussions", desc: "Ask doubts and help each other — moderated, with report and admin review tools.", href: "/community" },
  { emoji: "📱", name: "Works Offline (PWA)", desc: "Install RailPrep Nexus on your phone — the app shell works offline, progress stays on your device.", href: "/settings" },
  { emoji: "✅", name: "Verified Content", desc: "Every question traces to an official RRB answer key (PDF + page). Flagged for review when unclear — never guessed.", href: "/questions" },
];

const FAQ = [
  {
    q: "Do I need to register to start?",
    a: "No. Guest mode gives you full practice and mock tests immediately — your progress is stored on this device. Create a free account anytime to sync across devices; guest progress merges automatically.",
  },
  {
    q: "Are the questions real previous-year questions?",
    a: "Yes. 4,100 records are extracted from two official RRB answer keys (Technician Grade III CEN 02/2025 and NTPC UG CEN 07/2025), each with its source PDF and page number. 3,918 are verified and served in practice; the remaining 182 are held in the admin review queue (129 have no extractable question text) and never shown to students. Nothing is invented.",
  },
  {
    q: "What is negative marking and how does it affect me?",
    a: "Both exams deduct 1/3 mark for every wrong answer; unattempted questions score 0. That means a wild guess between two options loses marks on average — skip what you truly don't know.",
  },
  {
    q: "Which exam should I choose?",
    a: "Technician Grade III (CEN 02/2025): 100 questions in 90 minutes — Math 25, Reasoning 25, General Science 40, General Awareness 10. NTPC UG (CEN 07/2025): CBT-1 with General Awareness 40, Math 30, Reasoning 30 — and CBT-2 later. If you are a 10+2 (12th pass) candidate, NTPC UG fits; for diploma/ITI technical posts, Technician III.",
  },
  {
    q: "What should I study first?",
    a: "Anchor on the syllabus page: Maths and Reasoning reward daily practice the most, General Science is the biggest chunk in Technician III (40/100), and General Awareness rewards consistent short daily reading.",
  },
  {
    q: "How do the leaderboards work — will I be embarrassed as a beginner?",
    a: "Rankings are optional and anonymous (first name + initial only), guests are excluded, and you can hide yourself completely in Settings. The 'recently active learners' spirit is celebrated over raw scores — no one is public-shamed here.",
  },
  {
    q: "Is my data private?",
    a: "Yes. Passwords are stored salted (scrypt), sessions are HTTP-only cookies, and progress lives in your own database. Discussions show anonymised names, and you can erase your presence from leaderboards anytime.",
  },
];

export default function StartPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <section className="rounded-2xl bg-gradient-to-br from-navy-900 to-navy-950 px-6 py-10 text-white">
        <span className="badge bg-sky-500/20 text-sky-300">For absolute beginners</span>
        <h1 className="mt-3 text-3xl font-black leading-tight sm:text-4xl">
          New to railway exams?<br />
          <span className="text-sky-400">Start exactly here.</span>
        </h1>
        <p className="mt-3 max-w-2xl text-slate-300">
          No jargon, no guesswork. RailPrep Nexus guides you from “I have never prepared for any exam” to walking the
          CBT hall confidently — in eight steps. Registration is never required to begin.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/onboarding" className="btn bg-sky-500 px-6 py-3 font-bold text-white hover:bg-sky-400">
            Set up my path (2 minutes) →
          </Link>
          <Link href="/practice" className="btn border border-white/25 bg-white/5 px-6 py-3 font-bold text-white hover:bg-white/10">
            Skip setup — start practising
          </Link>
        </div>
      </section>

      {/* The 8-step path */}
      <section>
        <h2 className="text-xl font-bold text-navy-800 dark:text-slate-100">The 8-step path from zero</h2>
        <ol className="mt-4 space-y-3">
          {PATH.map((s) => (
            <li key={s.n} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5">
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-sky-500 text-lg font-black text-white">
                {s.n}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-slate-800 dark:text-slate-100">{s.title}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">{s.desc}</p>
              </div>
              <Link href={s.href} className="btn-secondary flex-none text-xs">
                {s.cta} →
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* Every feature, plain English */}
      <section>
        <h2 className="text-xl font-bold text-navy-800 dark:text-slate-100">Every feature, in plain English</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Link key={f.name} href={f.href} className="card p-4 transition hover:border-sky-400">
              <div className="text-2xl">{f.emoji}</div>
              <h3 className="mt-1.5 font-bold text-slate-800 dark:text-slate-100">{f.name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{f.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section>
        <h2 className="text-xl font-bold text-navy-800 dark:text-slate-100">Questions first-time students ask</h2>
        <div className="mt-4 space-y-2">
          {FAQ.map((item) => (
            <details key={item.q} className="card group p-4 open:border-sky-400">
              <summary className="cursor-pointer list-none font-semibold text-slate-800 dark:text-slate-100 [&::-webkit-details-marker]:hidden">
                <span className="mr-2 text-sky-500">＋</span>
                {item.q}
              </summary>
              <p className="mt-3 border-t border-slate-100 pt-3 text-sm leading-relaxed text-slate-600 dark:border-navy-800 dark:text-slate-300">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-sky-200 bg-sky-50 p-6 text-center dark:border-sky-500/30 dark:bg-sky-500/10">
        <h2 className="text-lg font-bold text-navy-800 dark:text-sky-300">Ready when you are.</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-300">
          Ten minutes of PYQ practice today beats an hour of “someday”. Start with Step 1 or jump straight into practice.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Link href="/onboarding" className="btn-primary">Set up my path →</Link>
          <Link href="/practice" className="btn-secondary">Practise directly</Link>
        </div>
      </section>
    </div>
  );
}
