import { getDb } from "./db";
import { getQuestion, QuestionRow } from "./questions";

export type Marking = { correct: number; negative: number };

export const DEFAULT_MARKING: Marking = { correct: 1, negative: 1 / 3 };

export type AnswerInput = Record<string, string | null>; // questionId -> selected letter

export type ScoreResult = {
  total: number;
  attempted: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  score: number;
  accuracy: number;
  sectionMarks: Record<string, number>;
  sectionStats: Record<string, { total: number; correct: number; incorrect: number; unattempted: number; marks: number }>;
};

export function scoreAnswers(
  questionIds: string[],
  answers: AnswerInput,
  marking: Marking = DEFAULT_MARKING
): ScoreResult {
  const db = getDb();
  const sectionMarks: Record<string, number> = {};
  const sectionStats: ScoreResult["sectionStats"] = {};
  let correct = 0, incorrect = 0, attempted = 0;
  for (const id of questionIds) {
    const row = db.prepare("SELECT section, answer FROM questions WHERE id = ?").get(id) as
      | { section: string | null; answer: string | null }
      | undefined;
    const section = row?.section || "General";
    if (!sectionStats[section]) sectionStats[section] = { total: 0, correct: 0, incorrect: 0, unattempted: 0, marks: 0 };
    sectionStats[section].total++;
    const sel = answers[id];
    if (sel && row?.answer) {
      attempted++;
      if (sel === row.answer) {
        correct++;
        sectionStats[section].correct++;
        sectionStats[section].marks += marking.correct;
      } else {
        incorrect++;
        sectionStats[section].incorrect++;
        sectionStats[section].marks -= marking.negative;
      }
    } else {
      sectionStats[section].unattempted++;
    }
  }
  for (const [k, v] of Object.entries(sectionStats)) sectionMarks[k] = Math.round(v.marks * 100) / 100;
  const total = questionIds.length;
  const score =
    Math.round((correct * marking.correct - incorrect * marking.negative) * 100) / 100;
  return {
    total,
    attempted,
    correct,
    incorrect,
    unattempted: total - attempted,
    score,
    accuracy: attempted ? Math.round((correct / attempted) * 1000) / 10 : 0,
    sectionMarks,
    sectionStats,
  };
}

export function finishAttempt(
  attemptId: number,
  userId: number,
  questionIds: string[],
  answers: AnswerInput,
  timeTakenSec: number,
  marking: Marking = DEFAULT_MARKING,
  meta: Record<string, unknown> = {}
): ScoreResult & { attemptId: number } {
  const db = getDb();
  const res = scoreAnswers(questionIds, answers, marking);

  const tx = db.transaction(() => {
    // persist individual answers
    const ins = db.prepare(
      `INSERT INTO attempt_answers (attempt_id, question_id, selected, is_correct, time_spent_sec, answered)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(attempt_id, question_id) DO UPDATE SET selected=excluded.selected,
         is_correct=excluded.is_correct, answered=excluded.answered`
    );
    const qtime = timeTakenSec / Math.max(questionIds.length, 1);
    for (const id of questionIds) {
      const sel = answers[id] ?? null;
      const row = db.prepare("SELECT answer FROM questions WHERE id = ?").get(id) as { answer: string | null } | undefined;
      const isCorrect = sel && row?.answer ? (sel === row.answer ? 1 : 0) : null;
      ins.run(attemptId, id, sel, isCorrect, Math.round(qtime), sel ? 1 : 0);
    }

    db.prepare(
      `UPDATE attempts SET finished_at=datetime('now'), duration_sec=?, status='completed',
        total=?, attempted=?, correct=?, incorrect=?, unattempted=?, score=?, accuracy=?, meta=?
       WHERE id=?`
    ).run(
      Math.round(timeTakenSec),
      res.total,
      res.attempted,
      res.correct,
      res.incorrect,
      res.unattempted,
      res.score,
      res.accuracy,
      JSON.stringify({ ...meta, sectionStats: res.sectionStats }),
      attemptId
    );

    // daily stats
    const today = new Date().toISOString().slice(0, 10);
    db.prepare(
      `INSERT INTO daily_stats (user_id, date, attempted, correct, time_sec) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, date) DO UPDATE SET attempted=attempted+excluded.attempted,
         correct=correct+excluded.correct, time_sec=time_sec+excluded.time_sec`
    ).run(userId, today, res.attempted, res.correct, Math.round(timeTakenSec));

    // mistakes + spaced repetition for wrong answers
    const now = new Date().toISOString();
    for (const id of questionIds) {
      const sel = answers[id];
      if (!sel) continue;
      const row = db.prepare("SELECT answer FROM questions WHERE id = ?").get(id) as { answer: string | null } | undefined;
      if (row?.answer && sel !== row.answer) {
        db.prepare(
          `INSERT INTO mistakes (user_id, question_id, wrong_count, last_wrong_at) VALUES (?, ?, 1, ?)
           ON CONFLICT(user_id, question_id) DO UPDATE SET wrong_count=wrong_count+1,
             last_wrong_at=excluded.last_wrong_at, resolved=0`
        ).run(userId, id, now);
        db.prepare(
          `INSERT INTO revision_queue (user_id, question_id, box, due_at) VALUES (?, ?, 1, ?)
           ON CONFLICT(user_id, question_id) DO UPDATE SET box=1, due_at=excluded.due_at,
             correct_streak=0`
        ).run(userId, id, now);
      } else if (row?.answer && sel === row.answer) {
        // reviewing a queued question correctly advances it
        db.prepare(
          `UPDATE revision_queue SET box=MIN(box+1, 5), correct_streak=correct_streak+1,
             due_at=datetime('now', '+' || (CASE MIN(box+1,5)
                WHEN 1 THEN 1 WHEN 2 THEN 3 WHEN 3 THEN 7 WHEN 4 THEN 14 ELSE 30 END) || ' days'),
             last_reviewed_at=datetime('now')
           WHERE user_id=? AND question_id=? AND box < 5`
        ).run(userId, id);
      }
    }
  });
  tx();

  return { ...res, attemptId };
}

export function streakDays(userId: number): number {
  const db = getDb();
  const rows = db
    .prepare("SELECT date FROM daily_stats WHERE user_id=? AND attempted>0 ORDER BY date DESC LIMIT 400")
    .all(userId) as { date: string }[];
  if (!rows.length) return 0;
  const dates = new Set(rows.map((r) => r.date));
  const today = new Date();
  // streak counts back from today or yesterday
  let start = new Date(today);
  if (!dates.has(start.toISOString().slice(0, 10))) {
    start = new Date(today.getTime() - 86400_000);
    if (!dates.has(start.toISOString().slice(0, 10))) return 0;
  }
  let n = 0;
  while (dates.has(start.toISOString().slice(0, 10))) {
    n++;
    start = new Date(start.getTime() - 86400_000);
  }
  return n;
}

export type AnalyticsSummary = {
  attempted: number;
  correct: number;
  incorrect: number;
  accuracy: number;
  totalTimeSec: number;
  avgTimePerQ: number;
  bySubject: { section: string; attempted: number; correct: number; accuracy: number }[];
  byChapter: { chapter: string; attempted: number; correct: number; accuracy: number }[];
  daily: { date: string; attempted: number; correct: number; time_sec: number }[];
  strongest: { chapter: string; accuracy: number; attempted: number }[];
  weakest: { chapter: string; accuracy: number; attempted: number }[];
  mockHistory: {
    id: number;
    mode: string;
    score: number;
    total: number;
    accuracy: number;
    duration_sec: number;
    finished_at: string;
    meta: string;
  }[];
};

export function analyticsFor(userId: number): AnalyticsSummary {
  const db = getDb();
  const totals = db
    .prepare(
      `SELECT COALESCE(SUM(attempted),0) attempted, COALESCE(SUM(correct),0) correct,
              COALESCE(SUM(time_sec),0) time_sec
       FROM daily_stats WHERE user_id=?`
    )
    .get(userId) as { attempted: number; correct: number; time_sec: number };

  const bySubject = db
    .prepare(
      `SELECT q.section section, COUNT(*) attempted, SUM(aa.is_correct) correct
       FROM attempt_answers aa
       JOIN attempts a ON a.id=aa.attempt_id AND a.user_id=? AND a.status='completed'
       JOIN questions q ON q.id=aa.question_id
       WHERE aa.answered=1
       GROUP BY q.section ORDER BY attempted DESC`
    )
    .all(userId) as { section: string; attempted: number; correct: number }[];

  const byChapter = db
    .prepare(
      `SELECT COALESCE(q.chapter,'Uncategorised') chapter, COUNT(*) attempted, SUM(aa.is_correct) correct
       FROM attempt_answers aa
       JOIN attempts a ON a.id=aa.attempt_id AND a.user_id=? AND a.status='completed'
       JOIN questions q ON q.id=aa.question_id
       WHERE aa.answered=1
       GROUP BY q.chapter ORDER BY attempted DESC`
    )
    .all(userId) as { chapter: string; attempted: number; correct: number }[];

  const daily = db
    .prepare(
      `SELECT date, attempted, correct, time_sec FROM daily_stats
       WHERE user_id=? ORDER BY date DESC LIMIT 90`
    )
    .all(userId) as { date: string; attempted: number; correct: number; time_sec: number }[];

  const withAcc = (rows: { chapter: string; attempted: number; correct: number }[]) =>
    rows
      .filter((r) => r.attempted >= 3)
      .map((r) => ({
        chapter: r.chapter,
        attempted: r.attempted,
        accuracy: Math.round((r.correct / r.attempted) * 1000) / 10,
      }));

  const accChapters = withAcc(byChapter);
  const strongest = [...accChapters].sort((a, b) => b.accuracy - a.accuracy).slice(0, 5);
  const weakest = [...accChapters].sort((a, b) => a.accuracy - b.accuracy).slice(0, 5);

  const mockHistory = db
    .prepare(
      `SELECT id, mode, score, total, accuracy, duration_sec, finished_at, meta
       FROM attempts WHERE user_id=? AND status='completed' AND mode IN ('mock','pyq-sim')
       ORDER BY finished_at DESC LIMIT 20`
    )
    .all(userId) as AnalyticsSummary["mockHistory"];

  const attempted = totals.attempted;
  return {
    attempted,
    correct: totals.correct,
    incorrect: attempted - totals.correct,
    accuracy: attempted ? Math.round((totals.correct / attempted) * 1000) / 10 : 0,
    totalTimeSec: totals.time_sec,
    avgTimePerQ: attempted ? Math.round(totals.time_sec / attempted) : 0,
    bySubject: bySubject.map((r) => ({
      section: r.section || "General",
      attempted: r.attempted,
      correct: r.correct || 0,
      accuracy: r.attempted ? Math.round(((r.correct || 0) / r.attempted) * 1000) / 10 : 0,
    })),
    byChapter: byChapter.map((r) => ({
      chapter: r.chapter,
      attempted: r.attempted,
      correct: r.correct || 0,
      accuracy: r.attempted ? Math.round(((r.correct || 0) / r.attempted) * 1000) / 10 : 0,
    })),
    daily: daily.slice().reverse(),
    strongest,
    weakest,
    mockHistory,
  };
}

/** Rank & percentile — only when a real comparison dataset exists. */
export function rankFor(attemptId: number): { rank: number; participants: number; percentile: number } | null {
  const db = getDb();
  const att = db.prepare("SELECT * FROM attempts WHERE id=?").get(attemptId) as
    | { user_id: number; mode: string; score: number; config: string; meta: string; status: string }
    | undefined;
  if (!att || att.status !== "completed") return null;
  let cfg: { type?: string; examCode?: string } = {};
  try {
    cfg = JSON.parse(att.config);
  } catch { /* noop */ }
  const type = cfg.type || att.mode;
  // valid comparison set: same mock type, completed, from at least 10 distinct users
  const participants = (
    db
      .prepare(
        `SELECT COUNT(*) c, COUNT(DISTINCT user_id) u FROM attempts
         WHERE status='completed' AND mode IN ('mock','pyq-sim')
           AND json_extract(config,'$.type') = ?`
      )
      .get(type) as { c: number; u: number }
  );
  if (participants.u < 10 || participants.c < 20) return null;
  const better = (
    db
      .prepare(
        `SELECT COUNT(*) c FROM attempts
         WHERE status='completed' AND mode IN ('mock','pyq-sim')
           AND json_extract(config,'$.type') = ? AND score > ?`
      )
      .get(type, att.score) as { c: number }
  ).c;
  const rank = better + 1;
  const percentile =
    Math.round(((participants.c - rank) / participants.c) * 1000) / 10;
  return { rank, participants: participants.c, percentile };
}

export function getAttempt(attemptId: number, userId?: number) {
  const db = getDb();
  const row = db
    .prepare(userId ? "SELECT * FROM attempts WHERE id=? AND user_id=?" : "SELECT * FROM attempts WHERE id=?")
    .get(...(userId ? [attemptId, userId] : [attemptId])) as Record<string, unknown> | undefined;
  return row;
}

export function attemptAnswers(attemptId: number) {
  const db = getDb();
  return db
    .prepare("SELECT question_id, selected, is_correct, time_spent_sec FROM attempt_answers WHERE attempt_id=?")
    .all(attemptId) as {
    question_id: string;
    selected: string | null;
    is_correct: number | null;
    time_spent_sec: number;
  }[];
}
