import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { getQuestion } from "@/lib/questions";
import { handler, ok, err, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

type Body = {
  attemptId: number;
  questionId: string;
  selected: string | null;
  timeSpentSec?: number;
};

/**
 * Records one practice answer and reveals the official answer + options
 * correctness for the explanation panel.
 */
export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const { attemptId, questionId, selected, timeSpentSec } = await readJson<Body>(req);
    const db = getDb();

    const attempt = db
      .prepare("SELECT * FROM attempts WHERE id=? AND user_id=?")
      .get(attemptId, user.id) as { id: number; mode: string; config: string; status: string } | undefined;
    if (!attempt || attempt.mode !== "practice") return err("Practice session not found.", 404);

    const q = getQuestion(questionId, true);
    if (!q || !q.answer) return err("This question has no verified answer yet.", 409);

    const isCorrect = selected && selected === q.answer ? 1 : 0;
    db.prepare(
      `INSERT INTO attempt_answers (attempt_id, question_id, selected, is_correct, time_spent_sec, answered)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(attempt_id, question_id) DO UPDATE SET selected=excluded.selected,
         is_correct=excluded.is_correct, time_spent_sec=excluded.time_spent_sec, answered=excluded.answered`
    ).run(attemptId, questionId, selected ?? null, selected ? isCorrect : null, Math.round(timeSpentSec || 0), selected ? 1 : 0);

    if (selected) {
      const today = new Date().toISOString().slice(0, 10);
      db.prepare(
        `INSERT INTO daily_stats (user_id, date, attempted, correct, time_sec) VALUES (?, ?, 1, ?, ?)
         ON CONFLICT(user_id, date) DO UPDATE SET attempted=attempted+1,
           correct=correct+excluded.correct, time_sec=time_sec+excluded.time_sec`
      ).run(user.id, today, isCorrect, Math.round(timeSpentSec || 0));

      if (selected !== q.answer) {
        const now = new Date().toISOString();
        db.prepare(
          `INSERT INTO mistakes (user_id, question_id, wrong_count, last_wrong_at) VALUES (?, ?, 1, ?)
           ON CONFLICT(user_id, question_id) DO UPDATE SET wrong_count=wrong_count+1,
             last_wrong_at=excluded.last_wrong_at, resolved=0`
        ).run(user.id, questionId, now);
        db.prepare(
          `INSERT INTO revision_queue (user_id, question_id, box, due_at) VALUES (?, ?, 1, datetime('now'))
           ON CONFLICT(user_id, question_id) DO UPDATE SET box=1, due_at=datetime('now'), correct_streak=0`
        ).run(user.id, questionId);
      } else {
        db.prepare(
          `UPDATE revision_queue SET box=MIN(box+1, 5), correct_streak=correct_streak+1,
             due_at=datetime('now', '+' || (CASE MIN(box+1,5)
                WHEN 1 THEN 1 WHEN 2 THEN 3 WHEN 3 THEN 7 WHEN 4 THEN 14 ELSE 30 END) || ' days'),
             last_reviewed_at=datetime('now')
           WHERE user_id=? AND question_id=?`
        ).run(user.id, questionId);
      }
    }

    return ok({
      questionId,
      selected: selected ?? null,
      correct: Boolean(selected && selected === q.answer),
      answer: q.answer,
      answerSource: q.answerSource,
      options: Object.fromEntries(
        Object.entries(q.options).map(([k, v]) => [
          k,
          { ...v, isCorrect: k === q.answer, isSelected: k === selected },
        ])
      ),
      chapter: q.chapter,
      topic: q.topic,
      sourcePdf: q.sourcePdf,
      page: q.page,
      hasExplanation: false, // explanations are AI-assisted or author-written when available
    });
  });
}
