import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { anonymizeName } from "@/lib/names";
import { handler, ok, err, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Admin moderation queue: reported content + recent posts. */
export async function GET() {
  return handler(async () => {
    await requireAdmin();
    const db = getDb();
    const reports = db
      .prepare(
        `SELECT dr.id AS report_id, dr.reason, dr.created_at AS reported_at, dr.discussion_id, dr.reply_id,
                COALESCE(d.title, '(reply #' || dr.reply_id || ')') AS subject,
                COALESCE(d.body, r.body) AS content,
                COALESCE(d.status, r.status) AS status
         FROM discussion_reports dr
         LEFT JOIN discussions d ON d.id = dr.discussion_id
         LEFT JOIN discussion_replies r ON r.id = dr.reply_id
         WHERE dr.status = 'open'
         ORDER BY dr.created_at DESC LIMIT 50`
      )
      .all();
    const posts = db
      .prepare(
        `SELECT d.id, d.title, d.status, d.created_at, u.name AS author,
                (SELECT COUNT(*) FROM discussion_replies r WHERE r.discussion_id = d.id) AS replies
         FROM discussions d JOIN users u ON u.id = d.user_id
         ORDER BY d.created_at DESC LIMIT 50`
      )
      .all() as { id: number; title: string; status: string; created_at: string; author: string | null; replies: number }[];
    return ok({
      reports,
      posts: posts.map((p) => ({ ...p, author: anonymizeName(p.author) })),
    });
  });
}

type Body = { kind?: "discussion" | "reply" | "report"; id?: number; action?: "hide" | "unhide" | "delete" | "dismiss-report" };

export async function PATCH(req: Request) {
  return handler(async () => {
    const admin = await requireAdmin();
    const db = getDb();
    const body = await readJson<Body>(req);
    const id = Number(body.id);
    if (!Number.isInteger(id)) return err("Invalid id.");

    if (body.kind === "report" && body.action === "dismiss-report") {
      db.prepare("UPDATE discussion_reports SET status='dismissed' WHERE id=?").run(id);
    } else if (body.kind === "discussion") {
      if (body.action === "hide" || body.action === "unhide") {
        db.prepare("UPDATE discussions SET status=? WHERE id=?").run(body.action === "hide" ? "hidden" : "open", id);
      } else if (body.action === "delete") {
        db.prepare("DELETE FROM discussions WHERE id=?").run(id);
      } else return err("Unknown action.");
    } else if (body.kind === "reply") {
      if (body.action === "hide" || body.action === "unhide") {
        db.prepare("UPDATE discussion_replies SET status=? WHERE id=?").run(body.action === "hide" ? "hidden" : "open", id);
      } else if (body.action === "delete") {
        db.prepare("DELETE FROM discussion_replies WHERE id=?").run(id);
      } else return err("Unknown action.");
    } else return err("Unknown kind.");

    // closing a report as resolved when content is hidden/deleted
    if (body.kind !== "report" && (body.action === "hide" || body.action === "delete")) {
      const col = body.kind === "discussion" ? "discussion_id" : "reply_id";
      db.prepare(`UPDATE discussion_reports SET status='resolved' WHERE ${col}=? AND status='open'`).run(id);
    }
    db.prepare("INSERT INTO audit_log (actor_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)").run(
      admin.id,
      `community_${body.action}`,
      body.kind ?? null,
      String(id),
      null
    );
    return ok({ ok: true });
  });
}
