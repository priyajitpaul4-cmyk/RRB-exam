import { getQuestion } from "@/lib/questions";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { handler, ok, err } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await ctx.params;
    const q = getQuestion(id, true);
    if (!q) return err("Question not found.", 404);
    const user = await getSessionUser();
    let bookmarked = false;
    let note: string | null = null;
    if (user) {
      const db = getDb();
      bookmarked = Boolean(
        db.prepare("SELECT 1 FROM bookmarks WHERE user_id=? AND question_id=?").get(user.id, id)
      );
      const n = db
        .prepare("SELECT body FROM notes WHERE user_id=? AND question_id=?")
        .get(user.id, id) as { body: string } | undefined;
      note = n?.body ?? null;
    }
    return ok({ question: q, bookmarked, note });
  });
}
