import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { handler, ok, err, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const { questionId, category, message } = await readJson(req);
    if (!questionId) return err("questionId required");
    const exists = getDb().prepare("SELECT 1 FROM questions WHERE id=?").get(str(questionId, 100));
    if (!exists) return err("Question not found.", 404);
    const cat = ["wrong_answer", "wrong_question", "typo", "duplicate", "other"].includes(str(category, 30))
      ? str(category, 30)
      : "other";
    const msg = str(message, 1000).trim();
    if (!msg) return err("Please describe the issue.");
    getDb()
      .prepare(
        "INSERT INTO reports (question_id, user_id, category, message) VALUES (?, ?, ?, ?)"
      )
      .run(str(questionId, 100), user.id, cat, msg);
    return ok({ ok: true, message: "Report submitted. Our team will review it." });
  });
}
