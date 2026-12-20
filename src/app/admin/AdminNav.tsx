"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "📊 Overview" },
  { href: "/admin/questions", label: "✅ Review queue" },
  { href: "/admin/reports", label: "🚩 Reports" },
  { href: "/admin/announcements", label: "📣 Announcements" },
  { href: "/admin/upload", label: "⬆️ Import" },
  { href: "/admin/community", label: "💬 Community" },
];

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap gap-2">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            pathname === l.href
              ? "bg-navy-800 text-white dark:bg-sky-500"
              : "bg-white text-slate-600 hover:bg-slate-50 dark:bg-navy-900 dark:text-slate-300"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
