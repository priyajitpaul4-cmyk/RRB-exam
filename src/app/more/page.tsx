import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "All Sections",
  description: "Every part of RailPrep Nexus in one place — syllabus, practice, mocks, AI tutor, planner, revision, analytics, leaderboard and more.",
};

const GROUPS: { title: string; items: { emoji: string; name: string; desc: string; href: string }[] }[] = [
  {
    title: "Study",
    items: [
      { emoji: "🎯", name: "Practice PYQs", desc: "Exam → subject → topic drill-down through 3,918 verified official questions", href: "/practice" },
      { emoji: "🎓", name: "Syllabus", desc: "Complete chapter-wise syllabus with topic search and completion tracking for both exams", href: "/syllabus" },
      { emoji: "📋", name: "Exam Pattern & Marks", desc: "Stages, subjects, questions, marks, duration, negative marking and selection process", href: "/exam-pattern" },
      { emoji: "🧮", name: "Marks Calculator", desc: "Enter correct / wrong / unattempted and see your score, accuracy and attempt rate instantly", href: "/calculator" },
      { emoji: "⏱️", name: "Mock Tests", desc: "Full-length, PYQ paper, sectional and chapter tests — timer, palette, auto-submit", href: "/mock" },
      { emoji: "🧠", name: "AI Agent", desc: "Step-by-step explanations of concepts and PYQs in beginner or advanced mode — honest about limits", href: "/ai-tutor" },
      { emoji: "🔁", name: "Smart Revision", desc: "Leitner spaced repetition — questions return at 1/3/7/14/30-day intervals", href: "/revision" },
    ],
  },
  {
    title: "Track & improve",
    items: [
      { emoji: "🏠", name: "Dashboard", desc: "Your daily home — today's goal, streak, revision due and recent tests", href: "/dashboard" },
      { emoji: "📈", name: "Analytics", desc: "Accuracy, speed and weak chapters — computed, never invented", href: "/analytics" },
      { emoji: "📅", name: "Study Planner", desc: "Daily question targets, task checklists and a 7-day consistency grid", href: "/planner" },
      { emoji: "📚", name: "Question Bank", desc: "Full-text search across every PYQ — filter by exam, chapter, year and difficulty", href: "/questions" },
      { emoji: "🗂️", name: "My Library", desc: "Bookmarks, notes and the Mistake Book in one place", href: "/library" },
    ],
  },
  {
    title: "Community & challenges",
    items: [
      { emoji: "🏆", name: "Leaderboard & Challenges", desc: "All-time, weekly, monthly and exam-wise rankings — optional, anonymous, server-validated", href: "/leaderboard" },
      { emoji: "⚡", name: "Daily Challenge", desc: "Same 10 questions for everyone today — build your streak", href: "/challenge" },
      { emoji: "💬", name: "Discussions", desc: "Ask doubts and help juniors — moderated with report tools", href: "/community" },
      { emoji: "📣", name: "Notifications", desc: "Exam news, date changes and official updates", href: "/announcements" },
    ],
  },
  {
    title: "Help & account",
    items: [
      { emoji: "🧭", name: "Start Here — Beginner's Guide", desc: "The 8-step path, feature explanations and FAQs for first-time students", href: "/start" },
      { emoji: "⚙️", name: "Profile & Settings", desc: "Name, target exam, daily target, theme, privacy and password", href: "/settings" },
    ],
  },
];

export default function MorePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <p className="eyebrow">Secondary tools</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-navy-800 dark:text-slate-100">More sections</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">All optional — practise first, explore the rest whenever you want.</p>
      </div>
      {GROUPS.map((g) => (
        <section key={g.title}>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">{g.title}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {g.items.map((i) => (
              <Link key={i.href + i.name} href={i.href} className="card flex items-start gap-3 p-4 transition hover:border-sky-400">
                <span className="text-2xl" aria-hidden="true">{i.emoji}</span>
                <span>
                  <span className="block font-bold text-slate-800 dark:text-slate-100">{i.name}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-slate-500 dark:text-slate-400">{i.desc}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
