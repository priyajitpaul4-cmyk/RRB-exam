import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { handler, ok, err, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Flag a post or reply for moderator review (report → admin queue). */
export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const body = await readJson<{ discussionId?: number; replyId?: number; reason?: string }>(req);
    const reason = str(body.reason, 500).trim();
    const discussionId = Number.isInteger(body.discussionId) ? Number(body.discussionId) : null;
    const replyId = Number.isInteger(body.replyId) ? Number(body.replyId) : null;
    if (!discussionId && !replyId) return err("Nothing to report.");
    if (reason.length < 4) return err("Tell us briefly why this should be reviewed.");

    getDb()
      .prepare("INSERT INTO discussion_reports (discussion_id, reply_id, reporter_id, reason) VALUES (?, ?, ?, ?)")
      .run(discussionId, replyId, user.id, reason);
    return ok({ ok: true, note: "Thank you — a moderator will review this." });
  });
}
