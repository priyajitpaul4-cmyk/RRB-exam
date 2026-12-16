import { ensureUser } from "@/lib/auth";
import { listConversations } from "@/lib/ai";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handler(async () => {
    const user = await ensureUser();
    return ok({ conversations: listConversations(user.id) });
  });
}
