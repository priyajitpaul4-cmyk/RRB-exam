import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { toView, QuestionRow } from "@/lib/questions";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Smart revision: due spaced-repetition items, mistakes, bookmarks, weak topics. */
export async function GET() {
  return handler(async () => {
    const user = await ensureUser();
    const db = getDb();

    const due = db
      .prepare(
        `SELECT q.*, rq.box, rq.due_at, rq.correct_streak FROM revision_queue rq
         JOIN questions q ON q.id=rq.question_id
         WHERE rq.user_id=? AND rq.due_at <= datetime('now') AND q.published=1 AND q.needs_review=0
         ORDER BY rq.due_at LIMIT 50`
      )
      .all(user.id) as (QuestionRow & { box: number; due_at: string })[];

    const mistakes = db
      .prepare(
        `SELECT q.*, m.wrong_count, m.last_wrong_at FROM mistakes m
         JOIN questions q ON q.id=m.question_id
         WHERE m.user_id=? AND m.resolved=0 AND q.published=1
         ORDER BY m.last_wrong_at DESC LIMIT 50`
      )
      .all(user.id) as (QuestionRow & { wrong_count: number })[];

    const bookmarks = db
      .prepare(
        `SELECT q.* FROM bookmarks b JOIN questions q ON q.id=b.question_id
         WHERE b.user_id=? AND q.published=1 ORDER BY b.created_at DESC LIMIT 50`
      )
      .all(user.id) as QuestionRow[];

    const skipped = db
      .prepare(
        `SELECT q.* FROM attempt_answers aa
         JOIN attempts a ON a.id=aa.attempt_id AND a.user_id=? AND a.status='completed'
         JOIN questions q ON q.id=aa.question_id
         WHERE aa.answered=0 AND q.published=1
         GROUP BY aa.question_id
         HAVING COUNT(*) >= 1
         ORDER BY MAX(a.finished_at) DESC LIMIT 50`
      )
      .all(user.id) as QuestionRow[];

    // weak topics from actual performance (min 5 attempts)
    const weakTopics = db
      .prepare(
        `SELECT COALESCE(q.chapter,'Uncategorised') chapter, COALESCE(q.topic,'General') topic,
                COUNT(*) attempted, SUM(aa.is_correct) correct
         FROM attempt_answers aa
         JOIN attempts a ON a.id=aa.attempt_id AND a.user_id=? AND a.status='completed'
         JOIN questions q ON q.id=aa.question_id
         WHERE aa.answered=1
         GROUP BY q.topic, q.chapter
         HAVING attempted >= 5 AND correct * 2 < attempted
         ORDER BY attempted DESC LIMIT 8`
      )
      .all(user.id) as { chapter: string; topic: string; attempted: number; correct: number }[];

    const boxCounts = db
      .prepare(
        `SELECT box, COUNT(*) c FROM revision_queue WHERE user_id=? GROUP BY box ORDER BY box`
      )
      .all(user.id) as { box: number; c: number }[];

    const pack = (rows: QuestionRow[]) => rows.map((r) => toView(r, true));

    return ok({
      due: pack(due).map((q, i) => ({ ...q, box: due[i].box, dueAt: due[i].due_at })),
      mistakes: pack(mistakes).map((q, i) => ({ ...q, wrongCount: mistakes[i].wrong_count })),
      bookmarks: pack(bookmarks),
      skipped: pack(skipped),
      weakTopics,
      boxCounts,
    });
  });
}
