import { getDb } from "./db";

/** Merge a guest account's progress into a real account (login/register). */
export function mergeGuestData(guestId: number, userId: number) {
  if (guestId === userId) return;
  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO bookmarks SELECT ?, question_id, created_at FROM bookmarks WHERE user_id=?
       ON CONFLICT DO NOTHING`
    ).run(userId, guestId);
    db.prepare(
      `INSERT INTO notes (user_id, question_id, body, updated_at)
       SELECT ?, question_id, body, updated_at FROM notes WHERE user_id=?
       ON CONFLICT(user_id, question_id) DO NOTHING`
    ).run(userId, guestId);
    db.prepare(
      `INSERT INTO mistakes (user_id, question_id, wrong_count, last_wrong_at, resolved, source)
       SELECT ?, question_id, wrong_count, last_wrong_at, resolved, source FROM mistakes WHERE user_id=?
       ON CONFLICT(user_id, question_id) DO UPDATE SET
         wrong_count=wrong_count+excluded.wrong_count,
         last_wrong_at=MAX(last_wrong_at, excluded.last_wrong_at),
         resolved=MIN(resolved, excluded.resolved)`
    ).run(userId, guestId);
    db.prepare(
      `INSERT INTO revision_queue (user_id, question_id, box, ease, due_at, last_reviewed_at, correct_streak)
       SELECT ?, question_id, box, ease, due_at, last_reviewed_at, correct_streak
       FROM revision_queue WHERE user_id=?
       ON CONFLICT(user_id, question_id) DO NOTHING`
    ).run(userId, guestId);
    db.prepare(
      `INSERT INTO daily_stats (user_id, date, attempted, correct, time_sec)
       SELECT ?, date, attempted, correct, time_sec FROM daily_stats WHERE user_id=?
       ON CONFLICT(user_id, date) DO UPDATE SET
         attempted=attempted+excluded.attempted,
         correct=correct+excluded.correct,
         time_sec=time_sec+excluded.time_sec`
    ).run(userId, guestId);
    db.prepare(`UPDATE attempts SET user_id=? WHERE user_id=?`).run(userId, guestId);
    db.prepare(
      `UPDATE ai_conversations SET user_id=? WHERE user_id=?`
    ).run(userId, guestId);
    db.prepare(`UPDATE ai_usage SET user_id=? WHERE user_id=? AND date=date('now')
       ON CONFLICT(user_id, date) DO UPDATE SET calls=calls+excluded.calls`).run(userId, guestId);
  });
  tx();
}
