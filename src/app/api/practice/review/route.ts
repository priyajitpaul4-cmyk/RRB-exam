import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { getQuestion } from "@/lib/questions";
import { handler, ok, err } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Detailed review for a finished practice session.
 * Returns every question with the student's selection and the official answer.
 */
export async function GET(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const url = new URL(req.url);
    const attemptId = Number(url.searchParams.get("attemptId"));
    if (!attemptId) return err("attemptId required");
    const db = getDb();
    const attempt = db
      .prepare("SELECT * FROM attempts WHERE id=? AND user_id=?")
      .get(attemptId, user.id) as Record<string, unknown> | undefined;
    if (!attempt) return err("Session not found.", 404);

    const answers = db
      .prepare("SELECT question_id, selected, is_correct, time_spent_sec FROM attempt_answers WHERE attempt_id=?")
      .all(attemptId) as { question_id: string; selected: string | null; is_correct: number | null; time_spent_sec: number }[];
    const byId = new Map(answers.map((a) => [a.question_id, a]));

    // Order follows the original session order (attempt_answers insertion order)
    const questions = answers.map((a) => {
      const q = getQuestion(a.question_id, true);
      if (!q) return null;
      return {
        ...q,
        selected: a.selected,
        isCorrect: a.is_correct,
        timeSpentSec: a.time_spent_sec,
      };
    }).filter(Boolean);

    const durationSec =
      typeof attempt.duration_sec === "number"
        ? attempt.duration_sec
        : Math.max(
            0,
            Math.round(
              (Date.parse(String(attempt.finished_at || "").replace(" ", "T") + "Z") -
                Date.parse(String(attempt.started_at || "").replace(" ", "T") + "Z")) /
                1000
            )
          );

    return ok({
      attempt: {
        id: attempt.id,
        total: attempt.total,
        attempted: attempt.attempted,
        correct: attempt.correct,
        incorrect: attempt.incorrect,
        unattempted: attempt.unattempted,
        score: attempt.score,
        accuracy: attempt.accuracy,
        durationSec,
        finishedAt: attempt.finished_at,
      },
      questions,
    });
  });
}
