import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { EXAMS } from "@/lib/syllabus";
import { anonymizeName } from "@/lib/names";
import { handler, ok, err, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

const MAX_URLS = 2;
const urlCount = (s: string) => (s.match(/https?:\/\/|www\./gi) || []).length;

/** Community discussions — moderated, optional, anonymous-by-default names. */
export async function GET(req: Request) {
  return handler(async () => {
    await ensureUser();
    const db = getDb();
    const url = new URL(req.url);
    const exam = url.searchParams.get("exam") || "";
    const q = (url.searchParams.get("q") || "").trim();

    const clauses = ["d.status = 'open'"];
    const params: unknown[] = [];
    if (exam && EXAMS[exam]) {
      clauses.push("(d.exam_code = ? OR d.exam_code IS NULL OR d.exam_code = '')");
      params.push(exam);
    }
    if (q) {
      clauses.push("(d.title LIKE ? OR d.body LIKE ?)");
      params.push(`%${q}%`, `%${q}%`);
    }

    const rows = db
      .prepare(
        `SELECT d.id, d.title, d.body, d.exam_code, d.created_at, u.name AS author, u.role,
                (SELECT COUNT(*) FROM discussion_replies r WHERE r.discussion_id = d.id AND r.status = 'open') AS replies
         FROM discussions d JOIN users u ON u.id = d.user_id
         WHERE ${clauses.join(" AND ")}
         ORDER BY d.created_at DESC LIMIT 30`
      )
      .all(...params) as {
      id: number; title: string; body: string; exam_code: string | null; created_at: string;
      author: string | null; role: string; replies: number;
    }[];

    return ok({
      posts: rows.map((r) => ({
        id: r.id,
        title: r.title,
        excerpt: r.body.length > 180 ? r.body.slice(0, 180) + "…" : r.body,
        examCode: r.exam_code,
        createdAt: r.created_at,
        author: anonymizeName(r.author),
        replies: r.replies,
      })),
    });
  });
}

export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    if (user.role === "guest") {
      return err("Create a free account (or log in) to join the discussion — it keeps the community safe from spam.", 403);
    }
    const body = await readJson<{ title?: string; body?: string; examCode?: string | null }>(req);
    const title = str(body.title, 140).trim();
    const text = str(body.body, 4000).trim();
    const examCode = body.examCode && EXAMS[str(body.examCode, 40)] ? str(body.examCode, 40) : null;

    if (title.length < 8) return err("Title must be at least 8 characters — describe the doubt or topic.");
    if (text.length < 10) return err("Please write at least 10 characters of detail.");
    if (urlCount(title) + urlCount(text) > MAX_URLS) return err("Too many links — keep discussions link-light to avoid spam.");

    const info = getDb()
      .prepare("INSERT INTO discussions (user_id, exam_code, title, body) VALUES (?, ?, ?, ?)")
      .run(user.id, examCode, title, text);
    return ok({ ok: true, id: Number(info.lastInsertRowid) });
  });
}
