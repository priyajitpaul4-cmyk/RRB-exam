import Link from "next/link";

export const dynamic = "force-static";

export default function OfflinePage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="text-5xl">📡</div>
      <h1 className="mt-4 text-xl font-bold text-navy-800 dark:text-slate-100">You&apos;re offline</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
        This page isn&apos;t cached yet. Previously visited pages and static assets still work — reconnect to continue.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className="btn-primary">
          Back home
        </Link>
        <Link href="/questions" className="btn-secondary">
          Question bank
        </Link>
      </div>
    </div>
  );
}
