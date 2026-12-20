import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { toView, QuestionRow } from "@/lib/questions";
import { syncAchievements } from "@/lib/achievements";
import { handler, ok, err, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handler(async () => {
    const user = await ensureUser();
    const rows = getDb()
      .prepare(
        `SELECT q.* FROM bookmarks b JOIN questions q ON q.id=b.question_id
         WHERE b.user_id=? ORDER BY b.created_at DESC`
      )
      .all(user.id) as QuestionRow[];
    return ok({ bookmarks: rows.map((r) => toView(r, false)) });
  });
}

export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const { questionId } = await readJson<{ questionId: string }>(req);
    if (!questionId) return err("questionId required");
    getDb()
      .prepare("INSERT INTO bookmarks (user_id, question_id) VALUES (?, ?) ON CONFLICT DO NOTHING")
      .run(user.id, questionId);
    const newAchievements = syncAchievements(user.id);
    return ok({ ok: true, bookmarked: true, newAchievements });
  });
}

export async function DELETE(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const { questionId } = await readJson<{ questionId: string }>(req);
    getDb().prepare("DELETE FROM bookmarks WHERE user_id=? AND question_id=?").run(user.id, questionId);
    return ok({ ok: true, bookmarked: false });
  });
}
