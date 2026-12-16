import { searchQuestions, toView } from "@/lib/questions";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handler(async () => {
    const url = new URL(req.url);
    const q = url.searchParams.get("q") || "";
    const limit = Math.min(Number(url.searchParams.get("limit") || 25), 100);
    const offset = Math.max(Number(url.searchParams.get("offset") || 0), 0);
    const { rows, total, usingFts } = searchQuestions(
      q,
      {
        examCode: url.searchParams.get("examCode") || undefined,
        section: url.searchParams.get("section") || undefined,
        chapter: url.searchParams.get("chapter") || undefined,
        publishedOnly: true,
      },
      { limit, offset }
    );
    return ok({
      query: q,
      total,
      offset,
      limit,
      usingFts,
      questions: rows.map((r) => toView(r, false)),
    });
  });
}
