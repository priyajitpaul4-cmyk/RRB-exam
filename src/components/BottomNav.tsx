"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Home", icon: (
    <path d="M3 10.5 12 3l9 7.5M5 9.5V21h5v-6h4v6h5V9.5" />
  ) },
  { href: "/practice", label: "Practice", icon: (
    <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></>
  ) },
  { href: "/mock", label: "Mock Test", icon: (
    <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>
  ) },
  { href: "/ai-tutor", label: "AI Tutor", icon: (
    <><path d="M12 3a4 4 0 0 1 4 4v1a4 4 0 0 1 .6 6.6l-.6.4v2a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-2a4 4 0 0 1-1-7V7a4 4 0 0 1 4-4z" /><path d="M9 21h6" /></>
  ) },
  { href: "/more", label: "More", icon: (
    <><circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" /></>
  ) },
];

/** Mobile-only bottom navigation — the five most-used destinations. */
export default function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)] dark:border-navy-800 dark:bg-navy-950/95 lg:hidden"
      aria-label="Primary navigation"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {ITEMS.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition ${
                active
                  ? "text-sky-600 dark:text-sky-400"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {item.icon}
              </svg>
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
