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
    // ai_usage has UNIQUE(user_id, date) — merge day-by-day with a proper
    // INSERT ... ON CONFLICT upsert. (ON CONFLICT is an INSERT-only clause;
    // using it on UPDATE previously crashed every guest→account merge with
    // "SqliteError: near \"ON\": syntax error" → HTTP 500 on register/login.)
    const usageRows = db
      .prepare(
        "SELECT date, calls, prompt_tokens, completion_tokens FROM ai_usage WHERE user_id=?"
      )
      .all(guestId) as { date: string; calls: number; prompt_tokens: number; completion_tokens: number }[];
    const mergeUsage = db.prepare(
      `INSERT INTO ai_usage (user_id, date, calls, prompt_tokens, completion_tokens)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, date) DO UPDATE SET
         calls=calls+excluded.calls,
         prompt_tokens=prompt_tokens+excluded.prompt_tokens,
         completion_tokens=completion_tokens+excluded.completion_tokens`
    );
    for (const r of usageRows) {
      mergeUsage.run(userId, r.date, r.calls, r.prompt_tokens, r.completion_tokens);
    }
    db.prepare("DELETE FROM ai_usage WHERE user_id=?").run(guestId);
  });
  tx();
}
