import { getDb } from "./db";
import { streakDays } from "./attempts";

/**
 * Achievement catalogue + sync logic.
 * syncAchievements() is idempotent: it checks the database against the
 * catalogue and records any newly-earned badges. Called after practice/mock/
 * revision activity and from the achievements API.
 */
export const ACHIEVEMENTS = [
  { code: "onboarded", title: "Path Chosen", desc: "Picked your exam and preparation level", icon: "🧭" },
  { code: "first_practice", title: "First Steps", desc: "Finished your first practice session", icon: "👟" },
  { code: "attempted_100", title: "Century Club", desc: "Attempted 100 questions", icon: "💯" },
  { code: "attempted_500", title: "Question Machine", desc: "Attempted 500 questions", icon: "⚙️" },
  { code: "first_mock", title: "Mock Debut", desc: "Completed your first mock test", icon: "📝" },
  { code: "mock_5", title: "Mock Veteran", desc: "Completed 5 mock tests", icon: "🎖️" },
  { code: "accuracy_80", title: "Sharp Shooter", desc: "80%+ accuracy in a mock of 20+ questions", icon: "🎯" },
  { code: "perfect_mock", title: "Flawless Victory", desc: "100% accuracy in a mock of 20+ questions", icon: "🏆" },
  { code: "streak_7", title: "Week Warrior", desc: "Practised 7 days in a row", icon: "🔥" },
  { code: "streak_30", title: "Unstoppable", desc: "Practised 30 days in a row", icon: "🌟" },
  { code: "mistakes_10", title: "Error Hunter", desc: "Resolved 10 mistakes from your Mistake Book", icon: "🩹" },
  { code: "bookmarks_25", title: "Curator", desc: "Saved 25 bookmarked questions", icon: "📌" },
  { code: "challenge_7", title: "Challenge Regular", desc: "Completed 7 daily challenges", icon: "⚡" },
  { code: "challenge_30", title: "Challenge Legend", desc: "Completed 30 daily challenges", icon: "👑" },
] as const;

export type AchievementCode = (typeof ACHIEVEMENTS)[number]["code"];

/** Awards a badge; returns true only if it was newly earned. */
export function award(userId: number, code: string): boolean {
  const info = getDb()
    .prepare("INSERT OR IGNORE INTO achievements (user_id, code) VALUES (?, ?)")
    .run(userId, code);
  return info.changes > 0;
}

/** Re-checks all badge conditions; returns the codes newly awarded. */
export function syncAchievements(userId: number): string[] {
  const db = getDb();
  const newly: string[] = [];
  const give = (code: string, condition: boolean) => {
    if (condition && award(userId, code)) newly.push(code);
  };

  const attempted =
    (db.prepare("SELECT COALESCE(SUM(attempted),0) c FROM daily_stats WHERE user_id=?").get(userId) as { c: number }).c;
  const practiceDone =
    (db.prepare("SELECT COUNT(*) c FROM attempts WHERE user_id=? AND mode='practice' AND status='completed'").get(userId) as { c: number }).c;
  const mocks = db
    .prepare("SELECT accuracy, attempted FROM attempts WHERE user_id=? AND mode IN ('mock','pyq-sim') AND status='completed'")
    .all(userId) as { accuracy: number; attempted: number }[];
  const resolvedMistakes =
    (db.prepare("SELECT COUNT(*) c FROM mistakes WHERE user_id=? AND resolved=1").get(userId) as { c: number }).c;
  const bookmarks =
    (db.prepare("SELECT COUNT(*) c FROM bookmarks WHERE user_id=?").get(userId) as { c: number }).c;
  const challenges =
    (db.prepare("SELECT COUNT(*) c FROM daily_challenge_results WHERE user_id=?").get(userId) as { c: number }).c;
  const onboarded =
    (db.prepare("SELECT onboarded c FROM users WHERE id=?").get(userId) as { c: number } | undefined)?.c === 1;

  give("onboarded", onboarded);
  give("first_practice", practiceDone >= 1);
  give("attempted_100", attempted >= 100);
  give("attempted_500", attempted >= 500);
  give("first_mock", mocks.length >= 1);
  give("mock_5", mocks.length >= 5);
  give("accuracy_80", mocks.some((m) => m.attempted >= 20 && m.accuracy >= 80));
  give("perfect_mock", mocks.some((m) => m.attempted >= 20 && m.accuracy >= 100));
  const streak = streakDays(userId);
  give("streak_7", streak >= 7);
  give("streak_30", streak >= 30);
  give("mistakes_10", resolvedMistakes >= 10);
  give("bookmarks_25", bookmarks >= 25);
  give("challenge_7", challenges >= 7);
  give("challenge_30", challenges >= 30);
  return newly;
}

export function earnedCodes(userId: number): Set<string> {
  const rows = getDb()
    .prepare("SELECT code FROM achievements WHERE user_id=?")
    .all(userId) as { code: string }[];
  return new Set(rows.map((r) => r.code));
}
