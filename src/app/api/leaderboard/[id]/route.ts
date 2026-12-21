import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { anonymizeName } from "@/lib/names";
import { handler, ok, err } from "@/lib/api";

export const dynamic = "force-dynamic";

const EXAM_NAMES: Record<string, string> = {
  RRB_TECHNICIAN_III: "RRB Technician Grade III",
  RRB_NTPC_UG: "RRB NTPC Undergraduate",
};

/**
 * Public student profile — only what the student chose to share by being on the
 * leaderboard. No email, password or private data is ever returned.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    await ensureUser();
    const { id } = await ctx.params;
    const userId = Number(id);
    if (!Number.isInteger(userId)) return err("Invalid profile.", 400);
    const db = getDb();

    const u = db
      .prepare("SELECT id, name, role, leaderboard_opt_out, target_exam, created_at FROM users WHERE id=?")
      .get(userId) as
      | { id: number; name: string; role: string; leaderboard_opt_out: number; target_exam: string | null; created_at: string }
      | undefined;
    if (!u || u.role === "guest" || u.leaderboard_opt_out === 1) {
      return err("This profile is not public.", 404);
    }

    const totals = db
      .prepare(
        `SELECT COUNT(*) sets,
                COALESCE(SUM(attempted),0) attempted,
                COALESCE(SUM(correct),0) correct,
                COALESCE(SUM(duration_sec),0) time_sec,
                COALESCE(SUM(score),0) total_score,
                COALESCE(MAX(score),0) best_score
         FROM attempts WHERE user_id=? AND status='completed'`
      )
      .get(userId) as {
      sets: number;
      attempted: number;
      correct: number;
      time_sec: number;
      total_score: number;
      best_score: number;
    };

    const byExam = db
      .prepare(
        `SELECT exam_code, COUNT(*) sets, COALESCE(SUM(attempted),0) attempted, COALESCE(SUM(correct),0) correct
         FROM attempts WHERE user_id=? AND status='completed' AND exam_code IS NOT NULL
         GROUP BY exam_code`
      )
      .all(userId) as { exam_code: string; sets: number; attempted: number; correct: number }[];

    const recent = db
      .prepare(
        `SELECT id, mode, exam_code, total, correct, score, accuracy, finished_at
         FROM attempts WHERE user_id=? AND status='completed'
         ORDER BY finished_at DESC LIMIT 10`
      )
      .all(userId) as {
      id: number;
      mode: string;
      exam_code: string | null;
      total: number;
      correct: number;
      score: number;
      accuracy: number;
      finished_at: string;
    }[];

    // All-time rank among qualifying students (>= 10 attempted).
    const ahead = db
      .prepare(
        `SELECT COUNT(*) n FROM (
           SELECT u.id, COALESCE(SUM(a.correct),0) c
           FROM attempts a JOIN users u ON u.id=a.user_id
           WHERE a.status='completed' AND u.role != 'guest' AND u.leaderboard_opt_out = 0
           GROUP BY u.id HAVING SUM(a.attempted) >= 10
         ) WHERE c > ?`
      )
      .get(totals.correct) as { n: number };

    return ok({
      profile: {
        id: u.id,
        name: anonymizeName(u.name),
        initial: (u.name || "S").trim()[0]?.toUpperCase() || "S",
        joinedAt: u.created_at,
        targetExam: u.target_exam ? (EXAM_NAMES[u.target_exam] || u.target_exam) : null,
        rank: totals.attempted >= 10 ? ahead.n + 1 : null,
        sets: totals.sets,
        attempted: totals.attempted,
        correct: totals.correct,
        accuracy: totals.attempted ? Math.round((totals.correct / totals.attempted) * 1000) / 10 : 0,
        timeSec: totals.time_sec,
        totalScore: Math.round(totals.total_score * 100) / 100,
        bestScore: Math.round(totals.best_score * 100) / 100,
      },
      byExam: byExam.map((e) => ({
        examCode: e.exam_code,
        examName: EXAM_NAMES[e.exam_code] || e.exam_code,
        sets: e.sets,
        attempted: e.attempted,
        correct: e.correct,
        accuracy: e.attempted ? Math.round((e.correct / e.attempted) * 1000) / 10 : 0,
      })),
      recent: recent.map((r) => ({
        id: r.id,
        mode: r.mode,
        examCode: r.exam_code,
        examName: r.exam_code ? EXAM_NAMES[r.exam_code] || r.exam_code : null,
        total: r.total,
        correct: r.correct,
        score: Math.round(r.score * 100) / 100,
        accuracy: Math.round(r.accuracy * 10) / 10,
        finishedAt: r.finished_at,
      })),
    });
  });
}
