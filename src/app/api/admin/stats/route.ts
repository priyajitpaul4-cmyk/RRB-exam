import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handler(async () => {
    await requireAdmin();
    const db = getDb();
    const q = (sql: string, ...args: unknown[]) => (db.prepare(sql).get(...args) as { c: number }).c;

    return ok({
      questions: {
        total: q("SELECT COUNT(*) c FROM questions"),
        published: q("SELECT COUNT(*) c FROM questions WHERE published=1"),
        unpublished: q("SELECT COUNT(*) c FROM questions WHERE published=0"),
        needsReview: q("SELECT COUNT(*) c FROM questions WHERE needs_review=1"),
        withFigures: q("SELECT COUNT(*) c FROM questions WHERE figures LIKE '%p0%'"),
        byExam: db.prepare("SELECT exam_code, COUNT(*) c FROM questions GROUP BY exam_code").all(),
        bySection: db.prepare("SELECT section, COUNT(*) c FROM questions GROUP BY section ORDER BY c DESC").all(),
      },
      users: {
        total: q("SELECT COUNT(*) c FROM users"),
        students: q("SELECT COUNT(*) c FROM users WHERE role='student'"),
        guests: q("SELECT COUNT(*) c FROM users WHERE role='guest'"),
        active7d: q("SELECT COUNT(*) c FROM users WHERE last_login >= datetime('now','-7 days')"),
      },
      activity: {
        attempts: q("SELECT COUNT(*) c FROM attempts"),
        completed: q("SELECT COUNT(*) c FROM attempts WHERE status='completed'"),
        answers: q("SELECT COUNT(*) c FROM attempt_answers WHERE answered=1"),
        reportsOpen: q("SELECT COUNT(*) c FROM reports WHERE status='open'"),
        aiCalls: q("SELECT COALESCE(SUM(calls),0) c FROM ai_usage"),
      },
      imports: db
        .prepare("SELECT id, filename, mode, status, counts, created_at FROM imports ORDER BY created_at DESC LIMIT 20")
        .all(),
      announcements: q("SELECT COUNT(*) c FROM announcements"),
    });
  });
}
