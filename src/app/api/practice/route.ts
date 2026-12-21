import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { queryQuestions, searchQuestions, toView, QuestionFilters } from "@/lib/questions";
import { handler, ok, err, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

type Body = {
  mode?: string; // all | exam | year | subject | chapter | difficulty | custom | revision | mistakes | bookmarks
  examCode?: string;
  section?: string;
  chapter?: string;
  topic?: string;
  difficulty?: string;
  year?: string;
  testDate?: string;
  count?: number;
  search?: string;
};

/**
 * Starts a practice session. Questions are returned WITHOUT answers; answers
 * are revealed one-by-one through POST /api/practice/answer.
 */
export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const body = await readJson<Body>(req);
    const count = Math.min(Math.max(Number(body.count) || 20, 1), 100);
    const db = getDb();

    let filters: QuestionFilters = { publishedOnly: true };
    let ids: string[] | null = null;

    switch (body.mode) {
      case "exam":
        if (!body.examCode) return err("Select an exam.");
        filters.examCode = body.examCode;
        break;
      case "year":
        if (!body.examCode || !body.year) return err("Select an exam and year.");
        filters.examCode = body.examCode;
        filters.year = body.year;
        break;
      case "subject":
        if (!body.section) return err("Select a subject.");
        filters.section = body.section;
        if (body.examCode) filters.examCode = body.examCode;
        break;
      case "chapter":
        if (!body.chapter) return err("Select a chapter.");
        filters.chapter = body.chapter;
        if (body.examCode) filters.examCode = body.examCode;
        if (body.topic) filters.topic = body.topic;
        break;
      case "topic":
        if (!body.topic) return err("Select a topic.");
        filters.topic = body.topic;
        if (body.examCode) filters.examCode = body.examCode;
        if (body.section) filters.section = body.section;
        if (body.chapter) filters.chapter = body.chapter;
        break;
      case "difficulty":
        if (!body.difficulty) return err("Select a difficulty.");
        filters.difficulty = body.difficulty;
        if (body.examCode) filters.examCode = body.examCode;
        break;
      case "custom":
        if (body.examCode) filters.examCode = body.examCode;
        if (body.section) filters.section = body.section;
        if (body.chapter) filters.chapter = body.chapter;
        if (body.topic) filters.topic = body.topic;
        if (body.difficulty) filters.difficulty = body.difficulty;
        if (body.year) filters.year = body.year;
        break;
      case "mistakes": {
        const rows = db
          .prepare(
            `SELECT question_id FROM mistakes WHERE user_id=? AND resolved=0
             ORDER BY last_wrong_at DESC LIMIT ?`
          )
          .all(user.id, count) as { question_id: string }[];
        ids = rows.map((r) => r.question_id);
        break;
      }
      case "bookmarks": {
        const rows = db
          .prepare("SELECT question_id FROM bookmarks WHERE user_id=? ORDER BY created_at DESC LIMIT ?")
          .all(user.id, count) as { question_id: string }[];
        ids = rows.map((r) => r.question_id);
        break;
      }
      case "revision": {
        const rows = db
          .prepare(
            `SELECT question_id FROM revision_queue WHERE user_id=? AND due_at <= datetime('now')
             ORDER BY due_at LIMIT ?`
          )
          .all(user.id, count) as { question_id: string }[];
        ids = rows.map((r) => r.question_id);
        break;
      }
      case "all":
      default:
        if (body.examCode) filters.examCode = body.examCode;
        if (body.section) filters.section = body.section;
        break;
    }

    let questions;
    if (ids) {
      if (!ids.length) return err("Nothing to practice here yet — this list is empty.");
      const rows = db
        .prepare(`SELECT * FROM questions WHERE published=1 AND needs_review=0 AND id IN (${ids.map(() => "?").join(",")})`)
        .all(...ids) as never;
      questions = rows;
    } else if (body.search) {
      questions = searchQuestions(body.search, filters, { limit: count }).rows;
    } else {
      questions = queryQuestions(filters, { limit: count, shuffle: true }).rows;
    }
    if (!questions.length) return err("No questions match these filters.");

    const info = db
      .prepare(
        `INSERT INTO attempts (user_id, mode, exam_code, config, total, status)
         VALUES (?, 'practice', ?, ?, ?, 'in_progress')`
      )
      .run(user.id, body.examCode || null, JSON.stringify({ ...body, questionIds: questions.map((q) => q.id) }), questions.length);

    return ok({
      attemptId: Number(info.lastInsertRowid),
      mode: body.mode || "all",
      count: questions.length,
      questions: questions.map((q) => toView(q, false)),
    });
  });
}
