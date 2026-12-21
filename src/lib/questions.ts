import { getDb } from "./db";
import { subjectKey } from "./syllabus";

export type QuestionRow = {
  id: string;
  exam_code: string;
  exam_name: string;
  test_date: string | null;
  test_time: string | null;
  session_index: number | null;
  section: string | null;
  q_no: number | null;
  text: string;
  options: string;
  answer: string | null;
  answer_source: string | null;
  figures: string;
  flags: string;
  needs_review: number;
  source_pdf: string | null;
  page: number | null;
  language: string;
  chapter: string | null;
  topic: string | null;
  difficulty: string;
  published: number;
};

export type QuestionView = {
  id: string;
  examCode: string;
  examName: string;
  section: string | null;
  subjectKey: string;
  chapter: string | null;
  topic: string | null;
  testDate: string | null;
  sessionIndex: number | null;
  qNo: number | null;
  page: number | null;
  sourcePdf: string | null;
  text: string;
  options: Record<string, { text: string; figures: string[] }>;
  figures: { question: string[]; options: Record<string, string[]> };
  difficulty: string;
  flags: string[];
  needsReview: boolean;
};

export type QuestionDetail = QuestionView & {
  answer: string | null;
  answerSource: string | null;
};

function parseJson<T>(s: string | null, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

export function toView(row: QuestionRow, withAnswer = false): QuestionView | QuestionDetail {
  // Options are sanitized: the raw DB rows carry green/red/tick flags from the
  // answer key — never expose those unless the answer is being revealed.
  const rawOpts = parseJson<Record<string, { text?: string; figures?: string[] }>>(row.options, {});
  const options: Record<string, { text: string; figures: string[] }> = {};
  for (const [k, v] of Object.entries(rawOpts)) {
    options[k] = { text: v?.text ?? "", figures: Array.isArray(v?.figures) ? v.figures : [] };
  }
  const base: QuestionView = {
    id: row.id,
    examCode: row.exam_code,
    examName: row.exam_name,
    section: row.section,
    subjectKey: subjectKey(row.section),
    chapter: row.chapter,
    topic: row.topic,
    testDate: row.test_date,
    sessionIndex: row.session_index,
    qNo: row.q_no,
    page: row.page,
    sourcePdf: row.source_pdf,
    text: row.text,
    options,
    figures: parseJson(row.figures, { question: [], options: {} }),
    difficulty: row.difficulty,
    flags: parseJson<string[]>(row.flags, []),
    needsReview: row.needs_review === 1,
  };
  if (!withAnswer) return base;
  return {
    ...base,
    answer: row.answer,
    answerSource: row.answer_source,
  };
}

export type QuestionFilters = {
  examCode?: string;
  section?: string; // subject display name or key
  chapter?: string;
  topic?: string;
  difficulty?: string;
  testDate?: string;
  year?: string;
  sessionIndex?: number;
  publishedOnly?: boolean;
  needsReview?: boolean;
  search?: string;
  ids?: string[];
};

function buildWhere(f: QuestionFilters): { sql: string; params: Record<string, unknown> } {
  const clauses: string[] = [];
  const params: Record<string, unknown> = {};
  // Student-facing queries only ever serve verified records: an unverified
  // extraction (needs_review=1) may have an incomplete stem or an uncertain key,
  // so it stays in the bank and the admin review queue but never in practice.
  if (f.needsReview) clauses.push("published = 1", "needs_review = 1");
  else if (f.publishedOnly !== false) clauses.push("published = 1", "needs_review = 0");
  if (f.examCode) {
    clauses.push("exam_code = @examCode");
    params.examCode = f.examCode;
  }
  if (f.section) {
    const key = subjectKey(f.section);
    if (key === "mathematics") clauses.push("section LIKE 'Mathematics%'");
    else if (key === "reasoning") clauses.push("(section LIKE '%Reasoning%' OR section LIKE '%Intelligence%')");
    else if (key === "science") clauses.push("section LIKE '%Science%'");
    else if (key === "awareness") clauses.push("section LIKE '%Awareness%'");
  }
  if (f.chapter) {
    clauses.push("chapter = @chapter");
    params.chapter = f.chapter;
  }
  if (f.topic) {
    clauses.push("topic = @topic");
    params.topic = f.topic;
  }
  if (f.difficulty) {
    clauses.push("difficulty = @difficulty");
    params.difficulty = f.difficulty;
  }
  if (f.testDate) {
    clauses.push("test_date = @testDate");
    params.testDate = f.testDate;
  }
  if (f.year) {
    clauses.push("(test_date LIKE @year OR test_date = @year)");
    params.year = `%/${f.year}`.replace("%/", f.year.length === 4 ? "" : "%/");
    if (f.year.length === 4) params.year = `%/${f.year}`;
  }
  if (f.sessionIndex && f.examCode) {
    clauses.push("session_index = @sessionIndex");
    params.sessionIndex = f.sessionIndex;
  }
  if (f.ids && f.ids.length) {
    clauses.push(`id IN (${f.ids.map((_, i) => `@id${i}`).join(",")})`);
    f.ids.forEach((v, i) => (params[`id${i}`] = v));
  }
  return { sql: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", params };
}

export function queryQuestions(
  f: QuestionFilters,
  opts: { limit?: number; offset?: number; shuffle?: boolean; order?: string } = {}
): { rows: QuestionRow[]; total: number } {
  const db = getDb();
  const { sql, params } = buildWhere(f);
  const total = (db.prepare(`SELECT COUNT(*) c FROM questions ${sql}`).get(params) as { c: number }).c;
  const order = opts.shuffle
    ? "RANDOM()"
    : opts.order || "exam_code, session_index, section, q_no";
  const limit = Math.min(opts.limit ?? 50, 500);
  const rows = db
    .prepare(`SELECT * FROM questions ${sql} ORDER BY ${order} LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit, offset: opts.offset ?? 0 }) as QuestionRow[];
  return { rows, total };
}

export function getQuestion(id: string, withAnswer = true): QuestionDetail | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM questions WHERE id = ?").get(id) as QuestionRow | undefined;
  if (!row) return null;
  return toView(row, withAnswer) as QuestionDetail;
}

/** Full-text search across question text, options, chapter and topic. */
export function searchQuestions(
  term: string,
  f: QuestionFilters = {},
  opts: { limit?: number; offset?: number } = {}
): { rows: QuestionRow[]; total: number; usingFts: boolean } {
  const db = getDb();
  const clean = term.replace(/["'*^]/g, " ").trim();
  if (!clean) {
    const r = queryQuestions(f, opts);
    return { ...r, usingFts: false };
  }
  const ftsQuery = clean
    .split(/\s+/)
    .map((w) => `"${w}"*`)
    .join(" ");
  const { sql, params } = buildWhere({ ...f, ids: undefined });
  const where = sql ? `${sql} AND` : "WHERE";
  try {
    // JOIN (not a subquery) so FTS5's rank/bm25 columns are visible to ORDER BY.
    const total = (
      db
        .prepare(
          `SELECT COUNT(*) c FROM questions q
           JOIN question_fts_idx ON question_fts_idx.qid = q.id
           ${where} question_fts_idx MATCH @fts`
        )
        .get({ ...params, fts: ftsQuery }) as { c: number }
    ).c;
    const rows = db
      .prepare(
        `SELECT q.* FROM questions q
         JOIN question_fts_idx ON question_fts_idx.qid = q.id
         ${where} question_fts_idx MATCH @fts
         ORDER BY rank, q.id LIMIT @limit OFFSET @offset`
      )
      .all({ ...params, fts: ftsQuery, limit: opts.limit ?? 25, offset: opts.offset ?? 0 }) as QuestionRow[];
    if (rows.length || total) return { rows, total, usingFts: true };
  } catch {
    /* fall through to LIKE */
  }
  const like = `%${clean}%`;
  const total = (
    db
      .prepare(
        `SELECT COUNT(*) c FROM questions q ${where}
         (q.text LIKE @like OR q.options LIKE @like OR q.chapter LIKE @like OR q.topic LIKE @like OR q.id LIKE @like)`
      )
      .get({ ...params, like }) as { c: number }
  ).c;
  const rows = db
    .prepare(
      `SELECT q.* FROM questions q ${where}
       (q.text LIKE @like OR q.options LIKE @like OR q.chapter LIKE @like OR q.topic LIKE @like OR q.id LIKE @like)
       ORDER BY q.id LIMIT @limit OFFSET @offset`
    )
    .all({ ...params, like, limit: opts.limit ?? 25, offset: opts.offset ?? 0 }) as QuestionRow[];
  return { rows, total, usingFts: false };
}

export function listChapters(examCode?: string): { section: string; chapter: string; count: number }[] {
  const db = getDb();
  const where = examCode ? "WHERE published=1 AND needs_review=0 AND exam_code=@exam" : "WHERE published=1 AND needs_review=0";
  return db
    .prepare(
      `SELECT section, chapter, COUNT(*) count FROM questions ${where}
       GROUP BY section, chapter ORDER BY section, count DESC`
    )
    .all({ exam: examCode }) as { section: string; chapter: string; count: number }[];
}

export function listTopics(examCode: string, chapter: string): { topic: string; count: number }[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT topic, COUNT(*) count FROM questions
       WHERE published=1 AND needs_review=0 AND exam_code=? AND chapter=? GROUP BY topic ORDER BY count DESC`
    )
    .all(examCode, chapter) as { topic: string; count: number }[];
}

export function listYears(examCode: string): { year: string; dates: number; count: number }[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT substr(test_date,7) year, COUNT(DISTINCT test_date) dates, COUNT(*) count
       FROM questions WHERE published=1 AND needs_review=0 AND exam_code=? GROUP BY year ORDER BY year`
    )
    .all(examCode) as { year: string; dates: number; count: number }[];
}

export function listSessions(examCode: string): {
  session_index: number;
  test_date: string;
  test_time: string;
  count: number;
}[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT session_index, test_date, test_time, COUNT(*) count
       FROM questions WHERE published=1 AND needs_review=0 AND exam_code=?
       GROUP BY session_index ORDER BY test_date, test_time`
    )
    .all(examCode) as never;
}

/** Distinct exam list with counts of practice-ready (verified) questions. */
export function examCounts(): { exam_code: string; exam_name: string; count: number }[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT exam_code, exam_name, COUNT(*) count FROM questions
       WHERE published=1 AND needs_review=0
       GROUP BY exam_code ORDER BY exam_name`
    )
    .all() as { exam_code: string; exam_name: string; count: number }[];
}

/** Counts of every extracted record, including items held for admin review. */
export function examCountsAll(): { exam_code: string; exam_name: string; count: number }[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT exam_code, exam_name, COUNT(*) count FROM questions WHERE published=1
       GROUP BY exam_code ORDER BY exam_name`
    )
    .all() as { exam_code: string; exam_name: string; count: number }[];
}

/** Number of extracted records still flagged for human review. */
export function reviewPendingCount(): number {
  const db = getDb();
  return (db.prepare("SELECT COUNT(*) c FROM questions WHERE needs_review=1").get() as { c: number }).c;
}
