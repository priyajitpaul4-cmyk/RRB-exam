import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { handler, ok, err, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handler(async () => {
    const user = await ensureUser();
    const rows = getDb()
      .prepare(
        `SELECT question_id, body, updated_at FROM notes WHERE user_id=? ORDER BY updated_at DESC`
      )
      .all(user.id) as { question_id: string; body: string; updated_at: string }[];
    return ok({ notes: rows });
  });
}

export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const { questionId, body } = await readJson<{ questionId: string; body: string }>(req);
    if (!questionId) return err("questionId required");
    const text = (body || "").slice(0, 4000);
    if (!text.trim()) {
      getDb().prepare("DELETE FROM notes WHERE user_id=? AND question_id=?").run(user.id, questionId);
      return ok({ ok: true, body: "" });
    }
    getDb()
      .prepare(
        `INSERT INTO notes (user_id, question_id, body) VALUES (?, ?, ?)
         ON CONFLICT(user_id, question_id) DO UPDATE SET body=excluded.body, updated_at=datetime('now')`
      )
      .run(user.id, questionId, text);
    return ok({ ok: true, body: text });
  });
}
