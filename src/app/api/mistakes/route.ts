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
        `SELECT q.*, m.wrong_count, m.last_wrong_at, m.resolved FROM mistakes m
         JOIN questions q ON q.id=m.question_id
         WHERE m.user_id=? ORDER BY m.resolved, m.last_wrong_at DESC`
      )
      .all(user.id) as (QuestionRow & { wrong_count: number; resolved: number; last_wrong_at: string })[];
    return ok({
      mistakes: rows.map((r, i) => ({
        ...toView(r, true),
        wrongCount: r.wrong_count,
        resolved: r.resolved === 1,
        lastWrongAt: r.last_wrong_at,
      })),
    });
  });
}

export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const { questionId, resolved } = await readJson<{ questionId: string; resolved: boolean }>(req);
    if (!questionId) return err("questionId required");
    getDb()
      .prepare("UPDATE mistakes SET resolved=? WHERE user_id=? AND question_id=?")
      .run(resolved ? 1 : 0, user.id, questionId);
    const newAchievements = syncAchievements(user.id);
    return ok({ ok: true, newAchievements });
  });
}
