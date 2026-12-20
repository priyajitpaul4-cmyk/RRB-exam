import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { anonymizeName } from "@/lib/names";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export type LeaderboardEntry = {
  rank: number;
  name: string;
  attempted: number;
  correct: number;
  accuracy: number;
  you: boolean;
};

/**
 * Leaderboards — completely optional, privacy-friendly.
 * Guests and opted-out users never appear. Names are anonymised ("Priya K.").
 * Minimum 10 attempted questions in the period to qualify (keeps it honest).
 */
export async function GET(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const db = getDb();
    const url = new URL(req.url);
    const period = ["week", "month", "challenges"].includes(url.searchParams.get("period") || "")
      ? (url.searchParams.get("period") as "week" | "month" | "challenges")
      : "week";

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
      const days = period === "week" ? 6 : 29;
      rows = db
        .prepare(
          `SELECT u.id, u.name, COALESCE(SUM(ds.attempted),0) attempted, COALESCE(SUM(ds.correct),0) correct
           FROM daily_stats ds JOIN users u ON u.id = ds.user_id
           WHERE ds.date >= date('now', ?) AND u.role != 'guest' AND u.leaderboard_opt_out = 0
           GROUP BY u.id HAVING attempted >= 10
           ORDER BY correct DESC, attempted ASC LIMIT 20`
        )
        .all(`-${days} days`) as typeof rows;
    }

    const entries: LeaderboardEntry[] = rows.map((r, i) => ({
      rank: i + 1,
      name: anonymizeName(r.name),
      attempted: r.attempted,
      correct: r.correct,
      accuracy: r.attempted ? Math.round((r.correct / r.attempted) * 1000) / 10 : 0,
      you: r.id === user.id,
    }));

    // caller's own position (even if outside top 20 or opted out, for self-view)
    let you: { rank: number; attempted: number; correct: number; accuracy: number; qualified: boolean } | null = null;
    if (user.role !== "guest") {
      if (period === "challenges") {
        const me = db
          .prepare("SELECT COALESCE(SUM(attempted),0) a, COALESCE(SUM(correct),0) c FROM daily_challenge_results WHERE user_id=?")
          .get(user.id) as { a: number; c: number };
        const ahead = db
          .prepare(
            `SELECT COUNT(*) n FROM (
               SELECT u.id, COALESCE(SUM(dcr.correct),0) c
               FROM daily_challenge_results dcr JOIN users u ON u.id=dcr.user_id
               WHERE u.role != 'guest' AND u.leaderboard_opt_out = 0
               GROUP BY u.id HAVING SUM(dcr.attempted) >= 10
             ) WHERE c > ?`
          )
          .get(me.c) as { n: number };
        you = { rank: me.a >= 10 ? ahead.n + 1 : 0, attempted: me.a, correct: me.c, accuracy: me.a ? Math.round((me.c / me.a) * 1000) / 10 : 0, qualified: me.a >= 10 };
      } else {
        const days = period === "week" ? 6 : 29;
        const me = db
          .prepare("SELECT COALESCE(SUM(attempted),0) a, COALESCE(SUM(correct),0) c FROM daily_stats WHERE user_id=? AND date >= date('now', ?)")
          .get(user.id, `-${days} days`) as { a: number; c: number };
        const ahead = db
          .prepare(
            `SELECT COUNT(*) n FROM (
               SELECT u.id, COALESCE(SUM(ds.correct),0) c
               FROM daily_stats ds JOIN users u ON u.id=ds.user_id
               WHERE ds.date >= date('now', ?) AND u.role != 'guest' AND u.leaderboard_opt_out = 0
               GROUP BY u.id HAVING SUM(ds.attempted) >= 10
             ) WHERE c > ?`
          )
          .get(`-${days} days`, me.c) as { n: number };
        you = { rank: me.a >= 10 ? ahead.n + 1 : 0, attempted: me.a, correct: me.c, accuracy: me.a ? Math.round((me.c / me.a) * 1000) / 10 : 0, qualified: me.a >= 10 };
      }
    }

    return ok({
      period,
      entries,
      you,
      guest: user.role === "guest",
      optedOut: user.leaderboard_opt_out === 1,
      note: "Leaderboards are optional and privacy-friendly: names are anonymised, guests are excluded, and you can hide yourself anytime in Settings. Rankings never affect your study — practice at your own pace.",
    });
  });
}
