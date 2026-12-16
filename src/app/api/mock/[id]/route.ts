import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { getQuestion } from "@/lib/questions";
import { rankFor, Marking } from "@/lib/attempts";
import { handler, ok, err } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Full mock result incl. per-question review with official answers. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const user = await ensureUser();
    const { id } = await ctx.params;
    const db = getDb();
    const attempt = db
      .prepare("SELECT * FROM attempts WHERE id=? AND user_id=?")
      .get(Number(id), user.id) as Record<string, unknown> | undefined;
    if (!attempt) return err("Test not found.", 404);

    let cfg: {
      questionIds?: string[];
      marking?: Marking;
      type?: string;
      section?: string;
      chapter?: string;
      durationSec?: number;
    } = {};
    try {
      cfg = JSON.parse(String(attempt.config || "{}"));
    } catch { /* noop */ }

    const answers = db
      .prepare(
        "SELECT question_id, selected, is_correct, time_spent_sec, marked FROM attempt_answers WHERE attempt_id=?"
      )
      .all(attempt.id) as {
      question_id: string;
      selected: string | null;
      is_correct: number | null;
      time_spent_sec: number;
      marked: number;
    }[];
    const byId = new Map(answers.map((a) => [a.question_id, a]));

    const questions = (cfg.questionIds || []).map((qid) => {
      const q = getQuestion(qid, true);
      const a = byId.get(qid);
      return {
        ...q,
        selected: a?.selected ?? null,
        isCorrect: a?.is_correct ?? null,
        timeSpentSec: a?.time_spent_sec ?? 0,
        marked: a?.marked === 1,
      };
    });

    let meta: Record<string, unknown> = {};
    try {
      meta = JSON.parse(String(attempt.meta || "{}"));
    } catch { /* noop */ }

    const rank =
      attempt.status === "completed" ? rankFor(Number(attempt.id)) : null;

    return ok({
      attempt: {
        id: attempt.id,
        mode: attempt.mode,
        examCode: attempt.exam_code,
        status: attempt.status,
        startedAt: attempt.started_at,
        finishedAt: attempt.finished_at,
        durationSec: cfg.durationSec ?? attempt.duration_sec,
        total: attempt.total,
        attempted: attempt.attempted,
        correct: attempt.correct,
        incorrect: attempt.incorrect,
        unattempted: attempt.unattempted,
        score: attempt.score,
        accuracy: attempt.accuracy,
        section: cfg.section || null,
        chapter: cfg.chapter || null,
        type: cfg.type || null,
        marking: cfg.marking || { correct: 1, negative: 1 / 3 },
      },
      meta,
      rank,
      questions,
    });
  });
}
