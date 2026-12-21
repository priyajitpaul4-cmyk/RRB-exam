import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Notifications & Updates",
  description: "Exam notifications, answer-key releases and result updates relevant to RRB Technician & NTPC aspirants.",
};

interface Row {
  id: number;
  title: string;
  body: string;
  kind: string;
  source_name: string | null;
  source_url: string | null;
  event_date: string | null;
  pinned: number;
  published_at: string;
}

export default function AnnouncementsPage() {
  let rows: Row[] = [];
  try {
    rows = getDb()
      .prepare(
        `SELECT id, title, body, kind, source_name, source_url, event_date, pinned, published_at
         FROM announcements ORDER BY pinned DESC, published_at DESC LIMIT 100`
      )
      .all() as Row[];
  } catch {
    rows = [];
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-bold text-navy-800 dark:text-slate-100">Notifications &amp; Updates</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Curated from official sources — always verify on rrbapply.gov.in before acting.
        </p>
      </div>

      {rows.length === 0 && (
        <div className="card p-8 text-center text-sm text-slate-400">
          No announcements yet. Check back soon — admin publishes notifications here.
        </div>
      )}

      {rows.map((a) => (
        <article key={a.id} id={`ann-${a.id}`} className={`card p-5 ${a.pinned ? "border-sky-300" : ""}`}>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="badge bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
              {a.kind.replace("_", " ")}
            </span>
            {a.pinned === 1 && <span className="badge bg-amber-100 text-amber-700">📌 pinned</span>}
            {a.event_date && <span className="text-slate-400">Event: {a.event_date}</span>}
            <span className="text-slate-400">{a.published_at.slice(0, 10)}</span>
          </div>
          <h2 className="mt-2 font-bold text-slate-800 dark:text-slate-100">{a.title}</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {a.body}
          </p>
          {a.source_url && (
            <a
              href={a.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block text-sm font-semibold text-sky-600 hover:underline"
            >
              {a.source_name || "Official source"} ↗
            </a>
          )}
        </article>
      ))}
    </div>
  );
}
