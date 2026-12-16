import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getQuestion } from "@/lib/questions";
import { handler, ok, err, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Edit / verify / publish a question (full audit trail). */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    const db = getDb();
    const existing = db.prepare("SELECT * FROM questions WHERE id=?").get(id) as Record<string, unknown> | undefined;
    if (!existing) return err("Question not found.", 404);

    const body = await readJson<Record<string, unknown>>(req);
    const fields: string[] = [];
    const params: Record<string, unknown> = { id, actor: admin.id };

    const setIf = (cond: boolean, sql: string, key: string, val: unknown) => {
      if (cond) {
        fields.push(sql);
        params[key] = val;
      }
    };

    setIf(typeof body.text === "string", "text=@text", "text", String(body.text ?? ""));
    setIf(
      typeof body.options === "object" && !!body.options,
      "options=@options",
      "options",
      JSON.stringify(body.options)
    );
    setIf(body.answer !== undefined, "answer=@answer", "answer", body.answer ? String(body.answer).toUpperCase() : null);
    setIf(typeof body.chapter === "string", "chapter=@chapter", "chapter", body.chapter);
    setIf(typeof body.topic === "string", "topic=@topic", "topic", body.topic);
    setIf(typeof body.difficulty === "string", "difficulty=@difficulty", "difficulty", body.difficulty);
    setIf(typeof body.section === "string", "section=@section", "section", body.section);
    setIf(body.published !== undefined, "published=@published", "published", body.published ? 1 : 0);
    setIf(body.needsReview !== undefined, "needs_review=@nr", "nr", body.needsReview ? 1 : 0);
    if (typeof body.answer === "string" && body.answer) {
      fields.push("answer_source='manual_verification'");
      fields.push("needs_review=0");
      delete params.nr;
    }
    if (body.topicSource === "manual" && (body.chapter || body.topic)) {
      fields.push("topic_source='manual'");
    }

    if (!fields.length) return err("Nothing to update.");

    fields.push("updated_at=datetime('now')");
    const tx = db.transaction(() => {
      db.prepare(`UPDATE questions SET ${fields.join(", ")} WHERE id=@id`).run(params);
      db.prepare(
        "INSERT INTO audit_log (actor_id, action, entity, entity_id, detail) VALUES (?, 'question_edit', 'question', ?, ?)"
      ).run(admin.id, id, JSON.stringify(Object.keys(body)));
    });
    tx();

    // recompute needs_review if answer was fixed
    if (body.answer) {
      db.prepare(
        `UPDATE questions SET needs_review = CASE
           WHEN answer IS NULL OR text='' OR options='{}' THEN 1 ELSE 0 END WHERE id=?`
      ).run(id);
    }

    return ok({ ok: true, question: getQuestion(id, true) });
  });
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    await requireAdmin();
    const { id } = await ctx.params;
    const q = getQuestion(id, true);
    if (!q) return err("Not found.", 404);
    return ok({ question: q });
  });
}
