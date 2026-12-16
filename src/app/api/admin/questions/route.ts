import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { toView, QuestionRow } from "@/lib/questions";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Admin question browser (review queue). */
export async function GET(req: Request) {
  return handler(async () => {
    await requireAdmin();
    const url = new URL(req.url);
    const p = url.searchParams;
    const limit = Math.min(Number(p.get("limit") || 25), 100);
    const offset = Math.max(Number(p.get("offset") || 0), 0);
    const status = p.get("status"); // needs_review | unpublished | all
    const search = p.get("search")?.trim();
    const exam = p.get("examCode");

    const clauses: string[] = ["1=1"];
    const params: Record<string, unknown> = {};
    if (status === "needs_review") clauses.push("needs_review=1");
    if (status === "unpublished") clauses.push("published=0");
    if (exam) {
      clauses.push("exam_code=@exam");
      params.exam = exam;
    }
    if (search) {
      clauses.push("(id LIKE @s OR text LIKE @s OR chapter LIKE @s OR topic LIKE @s)");
      params.s = `%${search}%`;
    }
    const where = `WHERE ${clauses.join(" AND ")}`;
    const db = getDb();
    const total = (db.prepare(`SELECT COUNT(*) c FROM questions ${where}`).get(params) as { c: number }).c;
    const rows = db
      .prepare(`SELECT * FROM questions ${where} ORDER BY needs_review DESC, id LIMIT @limit OFFSET @offset`)
      .all({ ...params, limit, offset }) as QuestionRow[];

    return ok({
      total,
      offset,
      limit,
      questions: rows.map((r) => ({ ...toView(r, true), published: r.published === 1 })),
    });
  });
}
