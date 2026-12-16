import { queryQuestions, searchQuestions, toView, QuestionFilters } from "@/lib/questions";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

function filtersFrom(url: URL): QuestionFilters {
  const p = url.searchParams;
  return {
    examCode: p.get("examCode") || undefined,
    section: p.get("section") || undefined,
    chapter: p.get("chapter") || undefined,
    topic: p.get("topic") || undefined,
    difficulty: p.get("difficulty") || undefined,
    testDate: p.get("testDate") || undefined,
    year: p.get("year") || undefined,
    needsReview: p.get("needsReview") === "1",
    publishedOnly: p.get("includeUnpublished") !== "1",
  };
}

export async function GET(req: Request) {
  return handler(async () => {
    const url = new URL(req.url);
    const limit = Math.min(Number(url.searchParams.get("limit") || 20), 100);
    const offset = Math.max(Number(url.searchParams.get("offset") || 0), 0);
    const shuffle = url.searchParams.get("shuffle") === "1";
    const search = url.searchParams.get("search")?.trim();

    const f = filtersFrom(url);
    const { rows, total, usingFts } = search
      ? searchQuestions(search, f, { limit, offset })
      : { ...queryQuestions(f, { limit, offset, shuffle }), usingFts: false };

    return ok({
      total,
      offset,
      limit,
      usingFts,
      questions: rows.map((r) => toView(r, false)),
    });
  });
}
