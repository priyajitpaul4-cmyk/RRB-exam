import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { EXAMS } from "@/lib/syllabus";
import { anonymizeName } from "@/lib/names";
import { handler, ok, err, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

const MAX_URLS = 2;
const urlCount = (s: string) => (s.match(/https?:\/\/|www\./gi) || []).length;

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    await ensureUser();
    const db = getDb();
    const { id } = await ctx.params;
    const discId = Number(id);
    if (!Number.isInteger(discId)) return err("Invalid discussion.", 400);

    const post = db
      .prepare(
        `SELECT d.id, d.title, d.body, d.exam_code, d.created_at, u.name AS author
         FROM discussions d JOIN users u ON u.id = d.user_id
         WHERE d.id = ? AND d.status = 'open'`
      )
      .get(discId) as
      | { id: number; title: string; body: string; exam_code: string | null; created_at: string; author: string | null }
      | undefined;
    if (!post) return err("Discussion not found (it may have been removed by a moderator).", 404);

    const replies = db
      .prepare(
        `SELECT r.id, r.body, r.created_at, u.name AS author
         FROM discussion_replies r JOIN users u ON u.id = r.user_id
         WHERE r.discussion_id = ? AND r.status = 'open' ORDER BY r.id ASC LIMIT 200`
      )
      .all(discId) as { id: number; body: string; created_at: string; author: string | null }[];

    return ok({
      post: {
        id: post.id,
        title: post.title,
        body: post.body,
        examCode: post.exam_code,
        examName: post.exam_code && EXAMS[post.exam_code] ? EXAMS[post.exam_code].shortName : null,
        createdAt: post.created_at,
        author: anonymizeName(post.author),
      },
      replies: replies.map((r) => ({
        id: r.id,
        body: r.body,
        createdAt: r.created_at,
        author: anonymizeName(r.author),
      })),
    });
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const user = await ensureUser();
    if (user.role === "guest") {
      return err("Create a free account (or log in) to reply — it keeps the community safe from spam.", 403);
    }
    const db = getDb();
    const { id } = await ctx.params;
    const discId = Number(id);
    if (!Number.isInteger(discId)) return err("Invalid discussion.", 400);
    const body = await readJson<{ body?: string }>(req);
    const text = str(body.body, 4000).trim();
    if (text.length < 2) return err("Reply is too short.");
    if (urlCount(text) > MAX_URLS) return err("Too many links — keep replies link-light to avoid spam.");

    const exists = db.prepare("SELECT 1 FROM discussions WHERE id=? AND status='open'").get(discId);
    if (!exists) return err("Discussion not found.", 404);

    const info = db
      .prepare("INSERT INTO discussion_replies (discussion_id, user_id, body) VALUES (?, ?, ?)")
      .run(discId, user.id, text);
    return ok({ ok: true, id: Number(info.lastInsertRowid) });
  });
}
