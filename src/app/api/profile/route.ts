import { getDb } from "@/lib/db";
import { ensureUser, hashPassword, verifyPassword } from "@/lib/auth";
import { handler, ok, err, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handler(async () => {
    const user = await ensureUser();
    const db = getDb();
    const stats = db
      .prepare(
        `SELECT COALESCE(SUM(attempted),0) attempted, COALESCE(SUM(correct),0) correct,
                COALESCE(SUM(time_sec),0) time_sec FROM daily_stats WHERE user_id=?`
      )
      .get(user.id) as { attempted: number; correct: number; time_sec: number };
    const counts = {
      bookmarks: (db.prepare("SELECT COUNT(*) c FROM bookmarks WHERE user_id=?").get(user.id) as { c: number }).c,
      notes: (db.prepare("SELECT COUNT(*) c FROM notes WHERE user_id=?").get(user.id) as { c: number }).c,
      mistakes: (
        db.prepare("SELECT COUNT(*) c FROM mistakes WHERE user_id=? AND resolved=0").get(user.id) as { c: number }
      ).c,
      mocks: (
        db
          .prepare("SELECT COUNT(*) c FROM attempts WHERE user_id=? AND mode IN ('mock','pyq-sim') AND status='completed'")
          .get(user.id) as { c: number }
      ).c,
    };
    return ok({ user, stats, counts });
  });
}

export async function PATCH(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const body = await readJson(req);
    const db = getDb();
    const name = str(body.name, 80).trim();
    const targetExam = str(body.targetExam, 40) || null;
    const dailyTarget = Math.min(Math.max(Number(body.dailyTarget) || 20, 5), 200);
    const theme = ["light", "dark", "system"].includes(str(body.theme, 10)) ? str(body.theme, 10) : "system";

    if (name && name.length >= 2) db.prepare("UPDATE users SET name=? WHERE id=?").run(name, user.id);
    if (body.targetExam !== undefined)
      db.prepare("UPDATE users SET target_exam=? WHERE id=?").run(targetExam, user.id);
    if (body.dailyTarget !== undefined)
      db.prepare("UPDATE users SET daily_target=? WHERE id=?").run(dailyTarget, user.id);
    if (body.theme !== undefined) db.prepare("UPDATE users SET theme=? WHERE id=?").run(theme, user.id);

    const level = str(body.prepLevel, 20);
    if (["beginner", "intermediate", "advanced"].includes(level)) {
      db.prepare("UPDATE users SET prep_level=?, onboarded=1 WHERE id=?").run(level, user.id);
    }
    if (typeof body.leaderboardOptOut === "boolean") {
      db.prepare("UPDATE users SET leaderboard_opt_out=? WHERE id=?").run(body.leaderboardOptOut ? 1 : 0, user.id);
    }
    if (body.resetOnboarding === true) {
      db.prepare("UPDATE users SET onboarded=0 WHERE id=?").run(user.id);
    }

    // password change
    if (body.currentPassword || body.newPassword) {
      const row = db.prepare("SELECT password_hash, salt FROM users WHERE id=?").get(user.id) as
        | { password_hash: string | null; salt: string | null }
        | undefined;
      if (!row?.password_hash || !row.salt) return err("Set a password first.");
      if (!verifyPassword(str(body.currentPassword, 200), row.password_hash, row.salt))
        return err("Current password is incorrect.");
      const np = str(body.newPassword, 200);
      if (np.length < 8) return err("New password must be at least 8 characters.");
      const { hash, salt } = hashPassword(np);
      db.prepare("UPDATE users SET password_hash=?, salt=? WHERE id=?").run(hash, salt, user.id);
      db.prepare("INSERT INTO audit_log (actor_id, action, detail) VALUES (?, 'password_change', NULL)").run(user.id);
    }

    return ok({ ok: true });
  });
}
