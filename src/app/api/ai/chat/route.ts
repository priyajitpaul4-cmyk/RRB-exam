import { ensureUser } from "@/lib/auth";
import { handler, ok, readJson, AiErrorResponse } from "@/lib/api";
import { chatComplete, saveConversation, AiError, aiConfigured, aiModel, dailyLimit, checkRateLimit } from "@/lib/ai";

export const dynamic = "force-dynamic";

type Body = {
  message: string;
  conversationId?: number | null;
  questionId?: string;
  examCode?: string;
  mode?: "beginner" | "advanced";
};

export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const body = await readJson<Body>(req);
    const message = (body.message || "").trim().slice(0, 4000);
    if (!message) return ok({ error: "Empty message." }, { status: 400 });

    try {
      const result = await chatComplete(
        user.id,
        [{ role: "user", content: message }],
        { questionId: body.questionId, examCode: body.examCode, mode: body.mode === "advanced" ? "advanced" : "beginner" }
      );
      const conversationId = saveConversation(
        user.id,
        body.conversationId ?? null,
        message,
        result.reply,
        result.sources
      );
      return ok({
        reply: result.reply,
        conversationId,
        sources: result.sources,
        model: aiModel(),
        usage: checkRateLimit(user.id),
      });
    } catch (e) {
      if (e instanceof AiError) throw new AiErrorResponse(e.message, e.status);
      throw e;
    }
  });
}

export async function GET() {
  return handler(async () =>
    ok({
      configured: aiConfigured(),
      model: aiModel() ? aiModel() : null,
      limit: dailyLimit(),
      status: aiConfigured()
        ? "ready"
        : "not_configured",
      message: aiConfigured()
        ? "AI assistant ready."
        : "The AI assistant needs a server-side API key (AI_API_KEY) to run. Set it in the server environment to enable it — all other features work without it.",
    })
  );
}
