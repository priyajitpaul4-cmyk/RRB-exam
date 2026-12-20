import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { streakDays } from "@/lib/attempts";
import { examCounts, queryQuestions, listSessions } from "@/lib/questions";
import { todayUTC, getChallengeResult, challengeStreak } from "@/lib/challenge";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handler(async () => {
    const user = await ensureUser();
    const db = getDb();

    const totals = db
      .prepare(
        `SELECT COALESCE(SUM(attempted),0) attempted, COALESCE(SUM(correct),0) correct,
                COALESCE(SUM(time_sec),0) time_sec
         FROM daily_stats WHERE user_id=?`
      )
      .get(user.id) as { attempted: number; correct: number; time_sec: number };

    const bankTotal = (
      db.prepare("SELECT COUNT(*) c FROM questions WHERE published=1").get() as { c: number }
    ).c;
    const attemptedQ = (
      db
        .prepare(
          `SELECT COUNT(DISTINCT aa.question_id) c FROM attempt_answers aa
           JOIN attempts a ON a.id=aa.attempt_id AND a.user_id=? WHERE aa.answered=1`
        )
        .get(user.id) as { c: number }
    ).c;

    const weeklyRows = db
      .prepare(
        `SELECT date, attempted, correct, time_sec FROM daily_stats
         WHERE user_id=? AND date >= date('now','-6 days') ORDER BY date`
      )
      .all(user.id) as { date: string; attempted: number; correct: number; time_sec: number }[];
    // Canonical 7-column series so the chart aligns to real calendar days.
    const weeklyMap = new Map(weeklyRows.map((r) => [r.date, r]));
    const weekly: { date: string; attempted: number; correct: number; time_sec: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - i);
      const key = d.toISOString().slice(0, 10);
      weekly.push(weeklyMap.get(key) ?? { date: key, attempted: 0, correct: 0, time_sec: 0 });
    }

    const recentAttempts = db
      .prepare(
        `SELECT id, mode, exam_code, score, total, accuracy, finished_at, config
         FROM attempts WHERE user_id=? AND status='completed'
         ORDER BY finished_at DESC LIMIT 5`
      )
      .all(user.id) as {
      id: number;
      mode: string;
      exam_code: string | null;
      score: number;
      total: number;
      accuracy: number;
      finished_at: string;
      config: string;
    }[];

    const subjectPerf = db
      .prepare(
        `SELECT q.section section, COUNT(*) attempted, SUM(aa.is_correct) correct
         FROM attempt_answers aa
         JOIN attempts a ON a.id=aa.attempt_id AND a.user_id=? AND a.status='completed'
         JOIN questions q ON q.id=aa.question_id
         WHERE aa.answered=1 GROUP BY q.section`
      )
      .all(user.id) as { section: string; attempted: number; correct: number }[];

    // continue where the user left off: most recent incomplete practice session
    const openAttempt = db
      .prepare(
        `SELECT id, mode, config FROM attempts
         WHERE user_id=? AND status='in_progress' AND mode='practice'
         ORDER BY started_at DESC LIMIT 1`
      )
      .get(user.id) as { id: number; mode: string; config: string } | undefined;

    // recommended topics = weakest chapters with at least 3 attempts, else most-practiced exam chapters
    const weak = db
      .prepare(
        `SELECT COALESCE(q.chapter,'Uncategorised') chapter, q.exam_code,
                COUNT(*) attempted, SUM(aa.is_correct) correct
         FROM attempt_answers aa
         JOIN attempts a ON a.id=aa.attempt_id AND a.user_id=? AND a.status='completed'
         JOIN questions q ON q.id=aa.question_id
         WHERE aa.answered=1
         GROUP BY q.chapter, q.exam_code
         HAVING attempted >= 3
         ORDER BY (1.0*correct/attempted) ASC LIMIT 4`
      )
      .all(user.id) as { chapter: string; exam_code: string; attempted: number; correct: number }[];

    const dueRevision = (
      db
        .prepare(
          `SELECT COUNT(*) c FROM revision_queue WHERE user_id=? AND due_at <= datetime('now')`
        )
        .get(user.id) as { c: number }
    ).c;
    const openMistakes = (
      db.prepare("SELECT COUNT(*) c FROM mistakes WHERE user_id=? AND resolved=0").get(user.id) as { c: number }
    ).c;

    const today = new Date().toISOString().slice(0, 10);
    const todayStats = db
      .prepare("SELECT attempted, correct FROM daily_stats WHERE user_id=? AND date=?")
      .get(user.id, today) as { attempted: number; correct: number } | undefined;

    // recently added papers: latest test dates in the bank
    const papers = listSessions(user.target_exam || "RRB_NTPC_UG").slice(-6).reverse();
    const counts = examCounts();

    const bookmarked = (
      db.prepare("SELECT COUNT(*) c FROM bookmarks WHERE user_id=?").get(user.id) as { c: number }
    ).c;

    const challenge = getChallengeResult(user.id);
    return ok({
      user: {
        name: user.name,
        role: user.role,
        targetExam: user.target_exam,
        dailyTarget: user.daily_target,
        prepLevel: user.prep_level,
        onboarded: user.onboarded === 1,
      },
      challenge: {
        date: todayUTC(),
        completed: Boolean(challenge),
        result: challenge
          ? { correct: challenge.correct, total: challenge.total, score: challenge.score }
          : null,
        streak: challengeStreak(user.id),
      },
      stats: {
        bankTotal,
        attempted: totals.attempted,
        remaining: Math.max(bankTotal - attemptedQ, 0),
        accuracy: totals.attempted ? Math.round((totals.correct / totals.attempted) * 1000) / 10 : 0,
        streak: streakDays(user.id),
        totalTimeSec: totals.time_sec,
        todayAttempted: todayStats?.attempted || 0,
        todayCorrect: todayStats?.correct || 0,
        bookmarked,
        dueRevision,
        openMistakes,
      },
      weekly,
      recentAttempts: recentAttempts.map((a) => ({
        ...a,
        config: undefined,
        title: safeTitle(a.mode, a.config, a.exam_code),
      })),
      subjectPerf,
      recommendations: weak.map((w) => ({
        chapter: w.chapter,
        examCode: w.exam_code,
        accuracy: Math.round((w.correct / w.attempted) * 1000) / 10,
        attempted: w.attempted,
      })),
      continueSession: openAttempt
        ? (() => {
            try {
              const c = JSON.parse(openAttempt.config) as { questionIds?: string[] };
              return { attemptId: openAttempt.id, count: c.questionIds?.length || 0 };
            } catch {
              return null;
            }
          })()
        : null,
      exams: counts,
      recentPapers: papers,
      upcoming: [] as { title: string; date: string }[],
    });
  });
}

function safeTitle(mode: string, config: string, exam: string | null): string {
  try {
    const c = JSON.parse(config) as { type?: string; section?: string; chapter?: string };
    if (mode === "mock" || mode === "pyq-sim") {
      if (c.type === "full") return `Full Mock${exam ? " · " + exam.replace("RRB_", "").replace(/_/g, " ") : ""}`;
      if (c.type === "pyq") return `Previous Year Paper${c.section ? " · " + c.section : ""}`;
      if (c.type === "section") return `Sectional — ${c.section}`;
      if (c.type === "chapter") return `Chapter Test — ${c.chapter}`;
      return "Custom Mock";
    }
    return "Practice Session";
  } catch {
    return mode === "practice" ? "Practice Session" : "Mock Test";
  }
}
