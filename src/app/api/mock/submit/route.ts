import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { finishAttempt, rankFor, Marking } from "@/lib/attempts";
import { syncAchievements } from "@/lib/achievements";
import { handler, ok, err, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

type Body = {
  attemptId: number;
  answers: Record<string, string | null>;
  timeTakenSec: number;
  marked?: string[];
  autoSubmitted?: boolean;
};

export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const body = await readJson<Body>(req);
    const db = getDb();

    const attempt = db
      .prepare("SELECT * FROM attempts WHERE id=? AND user_id=?")
      .get(body.attemptId, user.id) as
      | { id: number; mode: string; status: string; config: string; started_at: string }
      | undefined;
    if (!attempt) return err("Test not found.", 404);
    if (attempt.status === "completed") return err("This test was already submitted.", 409);

    let cfg: { questionIds?: string[]; durationSec?: number; marking?: Marking; type?: string } = {};
    try {
      cfg = JSON.parse(attempt.config);
    } catch { /* noop */ }
    const questionIds = cfg.questionIds || [];
    if (!questionIds.length) return err("Test configuration is missing questions.", 500);

    // time guard: clamp answers if submitted beyond the allowed window
    const startedMs = Date.parse(attempt.started_at.replace(" ", "T") + "Z");
    const allowedMs = (cfg.durationSec || 5400) * 1000 + 120_000; // 2 min grace
    const elapsed = Math.max(0, Math.round((Date.now() - startedMs) / 1000));
    const timeTaken = Math.min(body.timeTakenSec || elapsed, Math.round(allowedMs / 1000));
    const late = Date.now() - startedMs > allowedMs;

    const answers = body.answers || {};
    const marking: Marking = cfg.marking || { correct: 1, negative: 1 / 3 };

    // persist marked-for-review flags
    if (body.marked?.length) {
      for (const qid of body.marked) {
        db.prepare(
          `INSERT INTO attempt_answers (attempt_id, question_id, marked, answered) VALUES (?, ?, 1, 0)
           ON CONFLICT(attempt_id, question_id) DO UPDATE SET marked=1`
        ).run(attempt.id, qid);
      }
    }

    const res = finishAttempt(attempt.id, user.id, questionIds, answers, timeTaken, marking, {
      autoSubmitted: Boolean(body.autoSubmitted),
      late,
      type: cfg.type,
    });

    const rank = rankFor(attempt.id);
    const newAchievements = syncAchievements(user.id);
    return ok({
      ...res, // includes attemptId
      durationSec: cfg.durationSec || 5400,
      timeTakenSec: timeTaken,
      late,
      rank,
      newAchievements,
    });
  });
}
