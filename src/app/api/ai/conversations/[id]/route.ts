import { ensureUser } from "@/lib/auth";
import { getConversation } from "@/lib/ai";
import { handler, ok, err } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const user = await ensureUser();
    const { id } = await ctx.params;
    const conv = getConversation(user.id, Number(id));
    if (!conv) return err("Conversation not found.", 404);
    return ok({ conversation: conv });
  });
}
