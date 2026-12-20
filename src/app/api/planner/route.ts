import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { EXAMS } from "@/lib/syllabus";
import { suggestedPlan } from "@/lib/planner";
import { streakDays } from "@/lib/attempts";
import { handler, ok, err, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Today's planner: tasks, progress, week-at-a-glance. */
export async function GET() {
  return handler(async () => {
    const user = await ensureUser();
    const db = getDb();
    const date = todayUTC();

    const tasks = db
      .prepare("SELECT id, title, done, kind, subject FROM study_tasks WHERE user_id=? AND date=? ORDER BY id")
      .all(user.id, date) as { id: number; title: string; done: number; kind: string; subject: string | null }[];

    const days: { date: string; done: number; total: number; attempted: number; correct: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
      const t = db
        .prepare("SELECT COALESCE(SUM(done),0) done, COUNT(*) total FROM study_tasks WHERE user_id=? AND date=?")
        .get(user.id, d) as { done: number; total: number };
      const s = db
        .prepare("SELECT COALESCE(attempted,0) attempted, COALESCE(correct,0) correct FROM daily_stats WHERE user_id=? AND date=?")
        .get(user.id, d) as { attempted: number; correct: number } | undefined;
      days.push({ date: d, done: t.done, total: t.total, attempted: s?.attempted ?? 0, correct: s?.correct ?? 0 });
    }

    return ok({
      date,
      tasks: tasks.map((t) => ({ ...t, done: t.done === 1 })),
      week: days,
      dailyTarget: user.daily_target,
      streak: streakDays(user.id),
      prepLevel: user.prep_level,
      targetExam: user.target_exam,
      examName: user.target_exam && EXAMS[user.target_exam] ? EXAMS[user.target_exam].name : null,
      suggested: suggestedPlan(user.prep_level, user.target_exam),
    });
  });
}

type Body =
  | { action: "add"; title: string; subject?: string }
  | { action: "toggle"; id: number }
  | { action: "delete"; id: number }
  | { action: "seed-defaults" };

export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const body = await readJson<Body>(req);
    const db = getDb();
    const date = todayUTC();

    switch (body.action) {
      case "add": {
        const title = str(body.title, 200).trim();
        if (title.length < 3) return err("Task titles need at least 3 characters.");
        const info = db
          .prepare("INSERT INTO study_tasks (user_id, date, title, kind, subject) VALUES (?, ?, ?, 'custom', ?)")
          .run(user.id, date, title, str(body.subject, 80) || null);
        return ok({ ok: true, id: Number(info.lastInsertRowid) });
      }
      case "toggle": {
        const info = db
          .prepare("UPDATE study_tasks SET done = 1 - done WHERE id=? AND user_id=? AND date=?")
          .run(Number(body.id) || 0, user.id, date);
        if (info.changes === 0) return err("Task not found.", 404);
        return ok({ ok: true });
      }
      case "delete": {
        db.prepare("DELETE FROM study_tasks WHERE id=? AND user_id=? AND date=?").run(Number(body.id) || 0, user.id, date);
        return ok({ ok: true });
      }
      case "seed-defaults": {
        const existing = db
          .prepare("SELECT COUNT(*) c FROM study_tasks WHERE user_id=? AND date=?")
          .get(user.id, date) as { c: number };
        if (existing.c > 0) return err("Today's plan already has tasks — delete them first if you want a fresh starter plan.", 409);
        const plan = suggestedPlan(user.prep_level, user.target_exam);
        const ins = db.prepare("INSERT INTO study_tasks (user_id, date, title, kind, subject) VALUES (?, ?, ?, 'default', ?)");
        const tx = db.transaction(() => {
          for (const t of plan) ins.run(user.id, date, t.title, t.subject);
        });
        tx();
        return ok({ ok: true, created: plan.length });
      }
      default:
        return err("Unknown action.");
    }
  });
}
