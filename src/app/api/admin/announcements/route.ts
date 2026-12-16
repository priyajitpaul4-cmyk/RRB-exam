import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { handler, ok, err, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handler(async () => {
    await requireAdmin();
    const announcements = getDb()
      .prepare(
        `SELECT id, title, body, kind, source_name, source_url, event_date, pinned, published_at
         FROM announcements ORDER BY pinned DESC, published_at DESC LIMIT 200`
      )
      .all();
    return ok({ announcements });
  });
}

export async function POST(req: Request) {
  return handler(async () => {
    const admin = await requireAdmin();
    const b = await readJson(req);
    const title = str(b.title, 160).trim();
    const body = str(b.body, 4000).trim();
    if (!title || !body) return err("title and body required.");
    const kind = ["exam", "result", "admit_card", "answer_key", "notice", "other"].includes(str(b.kind, 20))
      ? str(b.kind, 20)
      : "notice";
    const info = getDb()
      .prepare(
        `INSERT INTO announcements (title, body, kind, source_name, source_url, event_date, pinned, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`
      )
      .run(
        title,
        body,
        kind,
        str(b.sourceName, 120) || null,
        str(b.sourceUrl, 500) || null,
        str(b.eventDate, 30) || null,
        b.pinned ? 1 : 0
      );
    getDb()
      .prepare("INSERT INTO audit_log (actor_id, action, entity, entity_id, detail) VALUES (?, 'announcement_create', 'announcement', ?, ?)")
      .run(admin.id, String(info.lastInsertRowid), title);
    return ok({ ok: true, id: info.lastInsertRowid });
  });
}

export async function PATCH(req: Request) {
  return handler(async () => {
    const admin = await requireAdmin();
    const b = await readJson(req);
    if (!b.id) return err("id required.");
    const db = getDb();
    const row = db.prepare("SELECT id FROM announcements WHERE id=?").get(Number(b.id));
    if (!row) return err("Not found.", 404);
    const sets: string[] = [];
    const params: Record<string, unknown> = { id: Number(b.id) };
    if (b.title !== undefined) (sets.push("title=@title"), (params.title = str(b.title, 160)));
    if (b.body !== undefined) (sets.push("body=@body"), (params.body = str(b.body, 4000)));
    if (b.pinned !== undefined) (sets.push("pinned=@pinned"), (params.pinned = b.pinned ? 1 : 0));
    if (b.eventDate !== undefined) (sets.push("event_date=@ed"), (params.ed = str(b.eventDate, 30) || null));
    if (!sets.length) return err("Nothing to update.");
    db.prepare(`UPDATE announcements SET ${sets.join(", ")} WHERE id=@id`).run(params);
    db.prepare(
      "INSERT INTO audit_log (actor_id, action, entity, entity_id, detail) VALUES (?, 'announcement_edit', 'announcement', ?, NULL)"
    ).run(admin.id, String(b.id));
    return ok({ ok: true });
  });
}

export async function DELETE(req: Request) {
  return handler(async () => {
    const admin = await requireAdmin();
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id"));
    if (!id) return err("id required.");
    const db = getDb();
    const row = db.prepare("SELECT title FROM announcements WHERE id=?").get(id) as { title: string } | undefined;
    if (!row) return err("Not found.", 404);
    db.prepare("DELETE FROM announcements WHERE id=?").run(id);
    db.prepare(
      "INSERT INTO audit_log (actor_id, action, entity, entity_id, detail) VALUES (?, 'announcement_delete', 'announcement', ?, ?)"
    ).run(admin.id, String(id), row.title);
    return ok({ ok: true });
  });
}
