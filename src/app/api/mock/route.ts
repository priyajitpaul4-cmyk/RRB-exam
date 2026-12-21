import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { queryQuestions, toView, QuestionRow } from "@/lib/questions";
import { EXAMS, EXAM_LIST } from "@/lib/syllabus";
import { handler, ok, err, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

type Body = {
  examCode: string;
  type?: "full" | "section" | "chapter" | "pyq" | "custom";
  section?: string;
  chapter?: string;
  topic?: string;
  difficulty?: string;
  sessionIndex?: number;
  count?: number;
  durationSec?: number;
};

function officialSectionCount(examCode: string, section: string): number | null {
  const exam = EXAMS[examCode];
  if (!exam) return null;
  const stage = exam.stages[0];
  const s = stage.sections.find(
    (x) => x.name.toLowerCase().includes(section.toLowerCase().split(" ")[0]) ||
      section.toLowerCase().includes(x.name.toLowerCase().split(" ")[0])
  );
  return s ? s.questions : null;
}

/**
 * Creates a mock test (full length, sectional, chapter, custom or a real
 * previous-year paper simulation) using the official marking scheme.
 * Questions are returned without answers.
 */
export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const body = await readJson<Body>(req);
    const examCode = body.examCode || "RRB_NTPC_UG";
    const exam = EXAMS[examCode];
    if (!exam) return err("Unknown exam.");
    const type = body.type || "full";
    const db = getDb();

    let rows: QuestionRow[] = [];
    let count = 0;
    let durationSec = 0;
    const stage = exam.stages[0];
    const perQuestionSec = Math.round((stage.durationMin * 60) / stage.questions); // ~54s

    if (type === "full") {
      // sample the official section split so a full mock mirrors the real paper
      for (const sec of stage.sections) {
        const part = queryQuestions(
          { examCode, section: sec.name, publishedOnly: true },
          { limit: sec.questions, shuffle: true }
        ).rows;
        rows.push(...part);
      }
      count = rows.length;
      durationSec = stage.durationMin * 60;
      if (count < 20) return err("Not enough published questions for a full mock of this exam yet.");
    } else if (type === "pyq") {
      if (!body.sessionIndex) return err("Select a paper (session).");
      const sess = db
        .prepare(
          `SELECT session_index, test_date, test_time FROM questions
           WHERE exam_code=? AND session_index=? AND published=1 AND needs_review=0 GROUP BY session_index`
        )
        .get(examCode, body.sessionIndex) as { session_index: number; test_date: string; test_time: string } | undefined;
      if (!sess) return err("Paper not found.");
      rows = db
        .prepare(
          `SELECT * FROM questions WHERE exam_code=? AND session_index=? AND published=1 AND needs_review=0 ORDER BY q_no`
        )
        .all(examCode, body.sessionIndex) as QuestionRow[];
      count = rows.length;
      durationSec = stage.durationMin * 60;
      body.section = `${sess.test_date} ${sess.test_time}`;
    } else if (type === "section") {
      if (!body.section) return err("Select a section.");
      const official = officialSectionCount(examCode, body.section);
      count = Math.min(Math.max(Number(body.count) || official || 25, 5), 100);
      rows = queryQuestions(
        { examCode, section: body.section, publishedOnly: true },
        { limit: count, shuffle: true }
      ).rows;
      durationSec = Math.max(count * perQuestionSec, 300);
      if (rows.length < 5) return err("Not enough questions in this section yet.");
    } else if (type === "chapter") {
      if (!body.chapter) return err("Select a chapter.");
      count = Math.min(Math.max(Number(body.count) || 25, 5), 100);
      rows = queryQuestions(
        { examCode, chapter: body.chapter, topic: body.topic, publishedOnly: true },
        { limit: count, shuffle: true }
      ).rows;
      durationSec = Math.max(count * perQuestionSec, 300);
      if (rows.length < 5) return err("Not enough questions in this chapter yet.");
    } else {
      // custom
      count = Math.min(Math.max(Number(body.count) || 25, 5), 100);
      rows = queryQuestions(
        {
          examCode,
          section: body.section,
          chapter: body.chapter,
          topic: body.topic,
          difficulty: body.difficulty,
          publishedOnly: true,
        },
        { limit: count, shuffle: true }
      ).rows;
      durationSec = Math.min(Math.max(Number(body.durationSec) || count * perQuestionSec, 120), 3 * 3600);
      if (rows.length < 5) return err("Not enough questions match this configuration.");
    }

    count = rows.length;
    const config = {
      type,
      examCode,
      section: body.section || null,
      chapter: body.chapter || null,
      topic: body.topic || null,
      difficulty: body.difficulty || null,
      sessionIndex: body.sessionIndex || null,
      durationSec,
      marking: { correct: 1, negative: stage.negativeMark },
      questionIds: rows.map((r) => r.id),
      stage: stage.key,
    };

    const info = db
      .prepare(
        `INSERT INTO attempts (user_id, mode, exam_code, config, total, status)
         VALUES (?, ?, ?, ?, ?, 'in_progress')`
      )
      .run(user.id, type === "pyq" ? "pyq-sim" : "mock", examCode, JSON.stringify(config), count);

    return ok({
      attemptId: Number(info.lastInsertRowid),
      type,
      examCode,
      examName: exam.name,
      title:
        type === "full"
          ? `Full Mock — ${exam.shortName}`
          : type === "pyq"
            ? `Previous Year Paper — ${exam.shortName}`
            : type === "section"
              ? `Sectional Test — ${body.section}`
              : type === "chapter"
                ? `Chapter Test — ${body.chapter}`
                : "Custom Mock Test",
      durationSec,
      marking: config.marking,
      count,
      questions: rows.map((r) => toView(r, false)),
    });
  });
}
