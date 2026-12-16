import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { handler, ok, err, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handler(async () => {
    await requireAdmin();
    const url = new URL(req.url);
    const status = str(url.searchParams.get("status"), 20) || "open";
    const rows = getDb()
      .prepare(
        `SELECT r.id, r.question_id, r.category, r.message, r.status, r.created_at,
                u.name AS user_name, q.text AS question_text, q.source_pdf, q.page
         FROM reports r
         LEFT JOIN users u ON u.id = r.user_id
         LEFT JOIN questions q ON q.id = r.question_id
         WHERE r.status = ? ORDER BY r.created_at DESC LIMIT 200`
      )
      .all(status);
    return ok({ reports: rows });
  });
}

export async function PATCH(req: Request) {
  return handler(async () => {
    const admin = await requireAdmin();
    const { id, status } = await readJson(req);
    if (!id || !["open", "resolved", "dismissed"].includes(str(status, 20)))
      return err("id and valid status required.");
    const db = getDb();
    const row = db.prepare("SELECT id FROM reports WHERE id=?").get(Number(id));
    if (!row) return err("Report not found.", 404);
    db.prepare("UPDATE reports SET status=? WHERE id=?").run(str(status, 20), Number(id));
    db.prepare(
      "INSERT INTO audit_log (actor_id, action, entity, entity_id, detail) VALUES (?, 'report_status', 'report', ?, ?)"
    ).run(admin.id, String(id), str(status, 20));
    return ok({ ok: true });
  });
}
