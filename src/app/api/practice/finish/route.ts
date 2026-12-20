import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { handler, ok, err, readJson } from "@/lib/api";
import { DEFAULT_MARKING } from "@/lib/attempts";
import { syncAchievements } from "@/lib/achievements";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const { attemptId } = await readJson<{ attemptId: number }>(req);
    const db = getDb();
    const attempt = db
      .prepare("SELECT * FROM attempts WHERE id=? AND user_id=?")
      .get(attemptId, user.id) as { id: number; mode: string; status: string } | undefined;
    if (!attempt) return err("Session not found.", 404);

    const answers = db
      .prepare(
        `SELECT question_id, selected, is_correct FROM attempt_answers WHERE attempt_id=? AND answered=1`
      )
      .all(attemptId) as { question_id: string; selected: string | null; is_correct: number | null }[];

    const total = (
      db.prepare("SELECT COUNT(*) c FROM attempt_answers WHERE attempt_id=?").get(attemptId) as { c: number }
    ).c;
    const correct = answers.filter((a) => a.is_correct === 1).length;
    const incorrect = answers.filter((a) => a.is_correct === 0).length;
    const attempted = correct + incorrect;
    const score = Math.round((correct * DEFAULT_MARKING.correct - incorrect * DEFAULT_MARKING.negative) * 100) / 100;
    const accuracy = attempted ? Math.round((correct / attempted) * 1000) / 10 : 0;

    db.prepare(
      `UPDATE attempts SET status='completed', finished_at=datetime('now'),
        total=?, attempted=?, correct=?, incorrect=?, unattempted=?, score=?, accuracy=? WHERE id=?`
    ).run(total, attempted, correct, incorrect, Math.max(total - attempted, 0), score, accuracy, attemptId);

    const newAchievements = syncAchievements(user.id);
    return ok({ attemptId, total, attempted, correct, incorrect, unattempted: Math.max(total - attempted, 0), score, accuracy, newAchievements });
  });
}
