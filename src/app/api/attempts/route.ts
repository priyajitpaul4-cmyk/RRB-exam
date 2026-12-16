import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const url = new URL(req.url);
    const limit = Math.min(Number(url.searchParams.get("limit") || 20), 100);
    const mode = url.searchParams.get("mode");
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT id, mode, exam_code, status, total, attempted, correct, incorrect, score, accuracy,
                started_at, finished_at, duration_sec, config
         FROM attempts WHERE user_id=? ${mode ? "AND mode=?" : ""}
         ORDER BY started_at DESC LIMIT ?`
      )
      .all(...(mode ? [user.id, mode, limit] : [user.id, limit])) as Record<string, unknown>[];

    return ok({
      attempts: rows.map((r) => {
        let title = r.mode === "practice" ? "Practice Session" : "Mock Test";
        try {
          const c = JSON.parse(String(r.config)) as { type?: string; section?: string; chapter?: string };
          if (r.mode === "pyq-sim") title = `PYQ Paper${c.section ? " · " + c.section : ""}`;
          else if (c.type === "full") title = "Full Mock Test";
          else if (c.type === "section") title = `Sectional — ${c.section}`;
          else if (c.type === "chapter") title = `Chapter — ${c.chapter}`;
          else if (r.mode === "mock") title = "Custom Mock";
        } catch { /* noop */ }
        const { config: _drop, ...rest } = r;
        return { ...rest, title };
      }),
    });
  });
}
