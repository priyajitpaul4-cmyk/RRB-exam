import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="text-5xl">🚉</div>
      <h1 className="mt-4 text-2xl font-black text-navy-800 dark:text-slate-100">404 — Wrong platform</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
        The page you&apos;re looking for doesn&apos;t exist or was moved. Check the URL, or head back to the station.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-primary">
          Home
        </Link>
        <Link href="/questions" className="btn-secondary">
          Question bank
        </Link>
        <Link href="/syllabus" className="btn-secondary">
          Syllabus
        </Link>
      </div>
    </div>
  );
}
