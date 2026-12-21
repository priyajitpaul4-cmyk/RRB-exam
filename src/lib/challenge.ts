import crypto from "node:crypto";
import { getDb } from "./db";
import { toView, type QuestionRow, type QuestionView } from "./questions";

/**
 * Daily Challenge — the same 10 PYQs for everyone, chosen deterministically
 * from the bank by date + exam (SHA-256 seeded PRNG). No per-day rows are
 * stored for the paper itself; only the student's result is persisted.
 */
export const CHALLENGE_SIZE = 10;

export function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function challengeIds(examCode: string, date: string = todayUTC()): string[] {
  const seedHex = crypto.createHash("sha256").update(`railprep-challenge|${date}|${examCode}`).digest("hex");
  const rnd = mulberry32(parseInt(seedHex.slice(0, 8), 16));
  const ids = (
    getDb()
      .prepare("SELECT id FROM questions WHERE published = 1 AND needs_review = 0 AND exam_code = ? ORDER BY id")
      .all(examCode) as { id: string }[]
  ).map((r) => r.id);
  if (ids.length <= CHALLENGE_SIZE) return ids;
  // partial Fisher–Yates for the first N picks
  for (let i = 0; i < CHALLENGE_SIZE; i++) {
    const j = i + Math.floor(rnd() * (ids.length - i));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, CHALLENGE_SIZE);
}

export function todaysChallengeQuestions(
  examCode: string,
  date: string = todayUTC()
): QuestionView[] {
  const db = getDb();
  const ids = challengeIds(examCode, date);
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => "?").join(",");
  const rows = db
    .prepare(`SELECT * FROM questions WHERE id IN (${placeholders})`)
    .all(...ids) as QuestionRow[];
  const byId = new Map(rows.map((r) => [r.id, r]));
  // Preserve the seeded paper order
  return ids
    .map((id) => byId.get(id))
    .filter((r): r is QuestionRow => Boolean(r))
    .map((r) => toView(r, false) as QuestionView);
}

export type ChallengeResult = {
  date: string;
  exam_code: string;
  total: number;
  attempted: number;
  correct: number;
  score: number;
  completed_at: string;
};

export function getChallengeResult(userId: number, date: string = todayUTC()): ChallengeResult | null {
  const row = getDb()
    .prepare(
      "SELECT date, exam_code, total, attempted, correct, score, completed_at FROM daily_challenge_results WHERE user_id=? AND date=?"
    )
    .get(userId, date) as ChallengeResult | undefined;
  return row ?? null;
}

/** Consecutive days (ending today or yesterday) with a completed challenge. */
export function challengeStreak(userId: number): number {
  const rows = getDb()
    .prepare("SELECT date FROM daily_challenge_results WHERE user_id=? ORDER BY date DESC LIMIT 400")
    .all(userId) as { date: string }[];
  if (!rows.length) return 0;
  const days = new Set(rows.map((r) => r.date));
  const today = new Date(todayUTC() + "T00:00:00Z");
  let cursor = today;
  if (!days.has(todayUTC())) {
    cursor = new Date(today.getTime() - 86400_000);
    if (!days.has(cursor.toISOString().slice(0, 10))) return 0;
  }
  let n = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) {
    n++;
    cursor = new Date(cursor.getTime() - 86400_000);
  }
  return n;
}

/** After submitting, mirror the numbers into daily_stats so streaks/analytics stay honest. */
export function creditDailyStats(userId: number, attempted: number, correct: number) {
  const today = todayUTC();
  getDb()
    .prepare(
      `INSERT INTO daily_stats (user_id, date, attempted, correct, time_sec) VALUES (?, ?, ?, ?, 0)
       ON CONFLICT(user_id, date) DO UPDATE SET attempted=attempted+excluded.attempted,
         correct=correct+excluded.correct`
    )
    .run(userId, today, attempted, correct);
}
