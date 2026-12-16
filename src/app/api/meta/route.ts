import { listChapters, listTopics, listYears, listSessions, examCounts, queryQuestions } from "@/lib/questions";
import { EXAMS, EXAM_LIST } from "@/lib/syllabus";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Filter metadata for practice / search screens. */
export async function GET(req: Request) {
  return handler(async () => {
    const url = new URL(req.url);
    const exam = url.searchParams.get("exam") || undefined;
    const chapter = url.searchParams.get("chapter") || undefined;

    const counts = examCounts();
    const payload = {
      exams: EXAM_LIST.map((e) => ({
        code: e.code,
        name: e.name,
        shortName: e.shortName,
        tagline: e.tagline,
        notification: e.notification,
        count: counts.find((c) => c.exam_code === e.code)?.count ?? 0,
      })),
      chapters: listChapters(exam),
      topics: exam && chapter ? listTopics(exam, chapter) : [],
      years: exam ? listYears(exam) : [],
      sessions: exam ? listSessions(exam) : [],
      sections: ["Mathematics", "General Intelligence and Reasoning", "General Science", "General Awareness"].map(
        (s) => ({
          name: s,
          count: counts.length
            ? queryQuestions({ section: s, examCode: exam, publishedOnly: true }, { limit: 1 }).total
            : 0,
        })
      ),
      difficulties: ["easy", "moderate", "difficult"].map((d) => ({
        name: d,
        count: queryQuestions({ difficulty: d, examCode: exam, publishedOnly: true }, { limit: 1 }).total,
      })),
      totalQuestions: counts.reduce((n, c) => n + c.count, 0),
    };
    return ok(payload);
  });
}
