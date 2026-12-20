import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { EXAMS } from "@/lib/syllabus";
import { scoreAnswers } from "@/lib/attempts";
import {
  CHALLENGE_SIZE,
  challengeIds,
  challengeStreak,
  todaysChallengeQuestions,
  getChallengeResult,
  todayUTC,
  creditDailyStats,
} from "@/lib/challenge";
import { syncAchievements } from "@/lib/achievements";
import { handler, ok, err, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

function pickExam(user: { target_exam: string | null }, param?: string | null): string {
  if (param && EXAMS[param]) return param;
  if (user.target_exam && EXAMS[user.target_exam]) return user.target_exam;
  return "RRB_NTPC_UG";
}

/** Today's challenge: status + (if not yet attempted) the paper, answers withheld. */
export async function GET(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const url = new URL(req.url);
    const examCode = pickExam(user, url.searchParams.get("exam"));
    const date = todayUTC();
    const already = getChallengeResult(user.id, date);
    const base = {
      date,
      examCode,
      examName: EXAMS[examCode].name,
      questionCount: CHALLENGE_SIZE,
      streak: challengeStreak(user.id),
      already,
    };
    if (already) return ok({ ...base, questions: null });
    const questions = todaysChallengeQuestions(examCode, date);
    if (questions.length === 0) return err("Question bank is unavailable right now — please try again soon.", 503);
    return ok({ ...base, questions });
  });
}

type Body = { examCode?: string; answers?: Record<string, string | null> };

/** Submit today's answers (one official attempt per day). */
export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const body = await readJson<Body>(req);
    const examCode = pickExam(user, body.examCode ? str(body.examCode, 40) : null);
    const date = todayUTC();

    if (getChallengeResult(user.id, date)) {
      return err("You have already completed today's challenge. Come back tomorrow!", 409);
    }

    const ids = challengeIds(examCode, date);
    if (ids.length === 0) return err("Question bank is unavailable right now — please try again soon.", 503);

    const answers = body.answers || {};
    // only accept answers for questions in today's paper
    const clean: Record<string, string | null> = {};
    for (const id of ids) clean[id] = typeof answers[id] === "string" ? answers[id] : null;

    const res = scoreAnswers(ids, clean);
    const insert = getDb().prepare(
      `INSERT INTO daily_challenge_results (user_id, date, exam_code, total, attempted, correct, score)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, date) DO NOTHING`
    ).run(user.id, date, examCode, res.total, res.attempted, res.correct, res.score);
    if (insert.changes === 0) {
      return err("You have already completed today's challenge. Come back tomorrow!", 409);
    }
    creditDailyStats(user.id, res.attempted, res.correct);
    const newAchievements = syncAchievements(user.id);

    return ok({
      date,
      examCode,
      total: res.total,
      attempted: res.attempted,
      correct: res.correct,
      score: res.score,
      accuracy: res.accuracy,
      streak: challengeStreak(user.id),
      newAchievements,
    });
  });
}
