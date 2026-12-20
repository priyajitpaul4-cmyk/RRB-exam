import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { handler, ok, err, readJson } from "@/lib/api";
import { syncAchievements } from "@/lib/achievements";

export const dynamic = "force-dynamic";

const INTERVALS: Record<number, number> = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 };

/** Spaced-repetition review result (SM-2 lite, 5 boxes). */
export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const { questionId, result } = await readJson<{ questionId: string; result: "good" | "again" }>(req);
    if (!questionId || !["good", "again"].includes(result)) return err("Invalid review.");
    const db = getDb();

    const row = db
      .prepare("SELECT box FROM revision_queue WHERE user_id=? AND question_id=?")
      .get(user.id, questionId) as { box: number } | undefined;
    if (!row) return err("This question is not in your revision queue.", 404);

    if (result === "good") {
      const box = Math.min(row.box + 1, 5);
      db.prepare(
        `UPDATE revision_queue SET box=?, correct_streak=correct_streak+1,
           due_at=datetime('now', '+' || ? || ' days'), last_reviewed_at=datetime('now')
         WHERE user_id=? AND question_id=?`
      ).run(box, INTERVALS[box], user.id, questionId);
      // resolving a mistake when reviewed correctly
      db.prepare(
        `UPDATE mistakes SET resolved=1 WHERE user_id=? AND question_id=? AND wrong_count<=2`
      ).run(user.id, questionId);
      const newAchievements = syncAchievements(user.id);
      return ok({ questionId, box, nextDueDays: INTERVALS[box], newAchievements });
    }
    db.prepare(
      `UPDATE revision_queue SET box=1, correct_streak=0, due_at=datetime('now'),
         last_reviewed_at=datetime('now') WHERE user_id=? AND question_id=?`
    ).run(user.id, questionId);
    db.prepare(`UPDATE mistakes SET resolved=0 WHERE user_id=? AND question_id=?`).run(user.id, questionId);
    const newAchievements = syncAchievements(user.id);
    return ok({ questionId, box: 1, nextDueDays: 1, newAchievements });
  });
}
