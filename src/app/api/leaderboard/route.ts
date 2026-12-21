import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { anonymizeName } from "@/lib/names";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export type LeaderboardEntry = {
  rank: number;
  name: string;
  userId: number;
  attempted: number;
  correct: number;
  accuracy: number;
  you: boolean;
};

const EXAM_CODES = ["RRB_TECHNICIAN_III", "RRB_NTPC_UG"];

/**
 * Leaderboards — optional, privacy-friendly, server-validated.
 * Scores come only from completed attempts recorded on the server; there is no
 * way for a client to submit a score directly. Names are anonymised ("Priya K."),
 * guests and opted-out users never appear, and a minimum of 10 attempted
 * questions in the period is required to qualify.
 *
 * period: all | week | month | challenges
 * exam:   "" (both) | RRB_TECHNICIAN_III | RRB_NTPC_UG
 */
export async function GET(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const db = getDb();
    const url = new URL(req.url);
    const periodRaw = url.searchParams.get("period") || "all";
    const period = ["all", "week", "month", "challenges"].includes(periodRaw)
      ? (periodRaw as "all" | "week" | "month" | "challenges")
      : "all";
    const exam = url.searchParams.get("exam") || "";
    const examFilter = EXAM_CODES.includes(exam) ? exam : "";

    let rows: { id: number; name: string | null; attempted: number; correct: number }[];

    if (period === "challenges") {
      rows = db
        .prepare(
          `SELECT u.id, u.name, COALESCE(SUM(dcr.attempted),0) attempted, COALESCE(SUM(dcr.correct),0) correct
           FROM daily_challenge_results dcr JOIN users u ON u.id = dcr.user_id
           WHERE u.role != 'guest' AND u.leaderboard_opt_out = 0
           GROUP BY u.id HAVING attempted >= 10
           ORDER BY correct DESC, attempted ASC LIMIT 20`
        )
        .all() as typeof rows;
    } else {
      const days = period === "week" ? 6 : period === "month" ? 29 : null;
      const sql = [
        `SELECT u.id, u.name, COALESCE(SUM(a.attempted),0) attempted, COALESCE(SUM(a.correct),0) correct`,
        `FROM attempts a JOIN users u ON u.id = a.user_id`,
        `WHERE a.status = 'completed'`,
        examFilter ? `AND a.exam_code = ?` : null,
        days ? `AND a.finished_at >= datetime('now', ?)` : null,
        `AND u.role != 'guest' AND u.leaderboard_opt_out = 0`,
        `GROUP BY u.id HAVING attempted >= 10`,
        `ORDER BY correct DESC, attempted ASC LIMIT 20`,
      ]
        .filter(Boolean)
        .join(" ");
      const args: (string | number)[] = [];
      if (examFilter) args.push(examFilter);
      if (days) args.push(`-${days} days`);
      rows = db.prepare(sql).all(...args) as typeof rows;
    }

    const entries: LeaderboardEntry[] = rows.map((r, i) => ({
      rank: i + 1,
      name: anonymizeName(r.name),
      userId: r.id,
      attempted: r.attempted,
      correct: r.correct,
      accuracy: r.attempted ? Math.round((r.correct / r.attempted) * 1000) / 10 : 0,
      you: r.id === user.id,
    }));

    // Caller's own position (even if outside top 20, opted out or a guest).
    let you: { rank: number; attempted: number; correct: number; accuracy: number; qualified: boolean } | null = null;
    if (user.role !== "guest") {
      let mine: { a: number; c: number };
      let ahead: number;
      if (period === "challenges") {
        mine = db
          .prepare("SELECT COALESCE(SUM(attempted),0) a, COALESCE(SUM(correct),0) c FROM daily_challenge_results WHERE user_id=?")
          .get(user.id) as { a: number; c: number };
        ahead = (
          db
            .prepare(
              `SELECT COUNT(*) n FROM (
                 SELECT u.id, COALESCE(SUM(dcr.correct),0) c
                 FROM daily_challenge_results dcr JOIN users u ON u.id=dcr.user_id
                 WHERE u.role != 'guest' AND u.leaderboard_opt_out = 0
                 GROUP BY u.id HAVING SUM(dcr.attempted) >= 10
               ) WHERE c > ?`
            )
            .get(mine.c) as { n: number }
        ).n;
      } else {
        const days = period === "week" ? 6 : period === "month" ? 29 : null;
        const where: string[] = ["a.status = 'completed'"];
        const args: (string | number)[] = [user.id];
        if (examFilter) {
          where.push("a.exam_code = ?");
          args.push(examFilter);
        }
        if (days) {
          where.push("a.finished_at >= datetime('now', ?)");
          args.push(`-${days} days`);
        }
        mine = db
          .prepare(`SELECT COALESCE(SUM(a.attempted),0) a, COALESCE(SUM(a.correct),0) c FROM attempts a WHERE a.user_id=? AND ${where.join(" AND ")}`)
          .get(...args) as { a: number; c: number };

        const w2: string[] = ["a.status = 'completed'", "u.role != 'guest'", "u.leaderboard_opt_out = 0"];
        const a2: (string | number)[] = [];
        if (examFilter) {
          w2.push("a.exam_code = ?");
          a2.push(examFilter);
        }
        if (days) {
          w2.push("a.finished_at >= datetime('now', ?)");
          a2.push(`-${days} days`);
        }
        a2.push(mine.c);
        ahead = (
          db
            .prepare(
              `SELECT COUNT(*) n FROM (
                 SELECT u.id, COALESCE(SUM(a.correct),0) c
                 FROM attempts a JOIN users u ON u.id=a.user_id
                 WHERE ${w2.join(" AND ")}
                 GROUP BY u.id HAVING SUM(a.attempted) >= 10
               ) WHERE c > ?`
            )
            .get(...a2) as { n: number }
        ).n;
      }
      you = {
        rank: mine.a >= 10 ? ahead + 1 : 0,
        attempted: mine.a,
        correct: mine.c,
        accuracy: mine.a ? Math.round((mine.c / mine.a) * 1000) / 10 : 0,
        qualified: mine.a >= 10,
      };
    }

    return ok({
      period,
      exam: examFilter,
      entries,
      you,
      guest: user.role === "guest",
      optedOut: user.leaderboard_opt_out === 1,
      note: "Rankings use only server-validated completed attempts — scores cannot be submitted or edited by students. Names are anonymised, guests are excluded, and you can hide yourself anytime in Settings.",
    });
  });
}
