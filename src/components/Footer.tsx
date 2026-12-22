import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-950">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="mb-2 flex items-center gap-2 font-bold text-navy-800 dark:text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-navy-600 text-xs font-black text-white">
              RP
            </span>
            RailPrep Nexus
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real PYQ practice for RRB Technician Grade III &amp; RRB NTPC Undergraduate CBT-1 — extracted from official
            answer keys with page-level source traceability.
          </p>
        </div>
        <div>
          <h4 className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">Prepare</h4>
          <ul className="space-y-1.5 text-sm text-slate-500 dark:text-slate-400">
            <li><Link href="/practice" className="hover:text-sky-600">Practice PYQs</Link></li>
            <li><Link href="/mock" className="hover:text-sky-600">Mock Tests</Link></li>
            <li><Link href="/ai-tutor" className="hover:text-sky-600">AI Agent</Link></li>
            <li><Link href="/planner" className="hover:text-sky-600">Study Planner</Link></li>
            <li><Link href="/revision" className="hover:text-sky-600">Smart Revision</Link></li>
            <li><Link href="/questions" className="hover:text-sky-600">Question Bank</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">Exams</h4>
          <ul className="space-y-1.5 text-sm text-slate-500 dark:text-slate-400">
            <li><Link href="/syllabus?exam=RRB_TECHNICIAN_III" className="hover:text-sky-600">RRB Technician Grade III</Link></li>
            <li><Link href="/syllabus?exam=RRB_NTPC_UG" className="hover:text-sky-600">RRB NTPC Undergraduate</Link></li>
            <li><Link href="/announcements" className="hover:text-sky-600">Notifications</Link></li>
            <li><Link href="/leaderboard" className="hover:text-sky-600">Leaderboard &amp; Challenges</Link></li>
            <li><Link href="/community" className="hover:text-sky-600">Discussions</Link></li>
            <li><Link href="/start" className="hover:text-sky-600">Beginner&apos;s Guide</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">Account</h4>
          <ul className="space-y-1.5 text-sm text-slate-500 dark:text-slate-400">
            <li><Link href="/dashboard" className="hover:text-sky-600">Dashboard</Link></li>
            <li><Link href="/library" className="hover:text-sky-600">My Library</Link></li>
            <li><Link href="/settings" className="hover:text-sky-600">Settings</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-100 px-4 py-4 text-center text-xs text-slate-400 dark:border-navy-900 dark:text-slate-500">
        © {new Date().getFullYear()} RailPrep Nexus. Question content sourced from official RRB answer keys — always
        verify against the original notification at rrbapply.gov.in.
      </div>
    </footer>
  );
}
