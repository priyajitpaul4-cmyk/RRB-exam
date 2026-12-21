import test from "node:test";
import assert from "node:assert/strict";
import { getDb } from "../src/lib/db.ts";
import { toView, queryQuestions, examCounts, examCountsAll, reviewPendingCount } from "../src/lib/questions.ts";

const db = getDb();

test("toView never leaks answer-key green/tick flags without reveal", () => {
  // Find a raw row whose stored options carry answer-key colour flags (if any).
  const rows = db
    .prepare(`SELECT * FROM questions WHERE options LIKE '%green%' OR options LIKE '%tick%' LIMIT 5`)
    .all();
  for (const row of rows) {
    const view = toView(row, false);
    assert.ok(!("answer" in view), "answer must be absent before reveal");
    for (const [k, opt] of Object.entries(view.options)) {
      assert.deepEqual(
        Object.keys(opt).sort(),
        ["figures", "text"],
        `option ${k} may only expose text+figures`
      );
      assert.ok(!("green" in opt) && !("tick" in opt) && !("red" in opt));
    }
  }
});

test("toView with reveal exposes answer + source", () => {
  const row = db
    .prepare(`SELECT * FROM questions WHERE answer IS NOT NULL LIMIT 1`)
    .get();
  assert.ok(row, "seeded bank must contain answered questions");
  const view = toView(row, true);
  assert.equal(view.answer, row.answer);
  assert.equal(view.answerSource, row.answer_source);
  assert.ok(view.id && view.text !== undefined);
  assert.ok(Array.isArray(view.flags));
});

test("view shape is stable for the client", () => {
  const row = db.prepare(`SELECT * FROM questions LIMIT 1`).get();
  const v = toView(row, false);
  for (const key of [
    "id",
    "examCode",
    "examName",
    "section",
    "subjectKey",
    "chapter",
    "qNo",
    "page",
    "sourcePdf",
    "text",
    "options",
    "figures",
    "difficulty",
    "flags",
    "needsReview",
  ]) {
    assert.ok(key in v, `missing field ${key}`);
  }
});

test("seeded bank integrity: counts, answers, sessions", () => {
  const total = db.prepare(`SELECT COUNT(*) c FROM questions`).get().c;
  assert.equal(total, 4100, "expected the full seeded bank");

  const byExam = db
    .prepare(`SELECT exam_code, COUNT(*) c FROM questions GROUP BY exam_code ORDER BY exam_code`)
    .all();
  const map = Object.fromEntries(byExam.map((r) => [r.exam_code, r.c]));
  assert.equal(map.RRB_NTPC_UG, 3200);
  assert.equal(map.RRB_TECHNICIAN_III, 900);

  const noAnswer = db.prepare(`SELECT COUNT(*) c FROM questions WHERE answer IS NULL`).get().c;
  assert.equal(noAnswer, 0, "every banked question must have an official answer");

  const sessions = db
    .prepare(`SELECT exam_code, session_index, COUNT(*) c FROM questions GROUP BY 1, 2`)
    .all();
  for (const s of sessions) assert.equal(s.c, 100, `${s.exam_code} session ${s.session_index} must have 100 q`);

  const badAnswer = db
    .prepare(`SELECT COUNT(*) c FROM questions WHERE answer IS NOT NULL AND answer NOT IN ('A','B','C','D')`)
    .get().c;
  assert.equal(badAnswer, 0);
});

test("FTS search finds known content", () => {
  const res = db
    .prepare(`SELECT qid FROM question_fts_idx WHERE question_fts_idx MATCH 'triangle' LIMIT 5`)
    .all();
  assert.ok(res.length > 0, "FTS should match a common maths term");

  const ids = db
    .prepare(`SELECT id FROM questions WHERE id IN (SELECT qid FROM question_fts_idx WHERE question_fts_idx MATCH 'percent') LIMIT 3`)
    .all();
  assert.ok(ids.length > 0, "FTS hits must resolve to real question rows");
});

test("student-facing queries exclude records held for review", () => {
  const pending = db.prepare(`SELECT COUNT(*) c FROM questions WHERE needs_review=1`).get().c;
  assert.ok(pending > 0, "fixture expects some records to be held for review");

  const { total, rows } = queryQuestions({ publishedOnly: true }, { limit: 500 });
  const all = db.prepare(`SELECT COUNT(*) c FROM questions WHERE published=1`).get().c;
  assert.equal(total, all - pending, "practice-ready count must exclude held records");
  assert.ok(rows.every((r) => r.needs_review === 0), "no held record may be served");

  // Every served question must be renderable: a stem and four options.
  assert.ok(rows.every((r) => String(r.text || "").trim().length > 0), "blank stem served");
  assert.ok(rows.every((r) => JSON.parse(r.options || "{}") && Object.keys(JSON.parse(r.options)).length === 4));

  // Explicit review filter still reaches the held queue (admin tooling).
  const held = queryQuestions({ needsReview: true }, { limit: 500 });
  assert.equal(held.total, pending);
  assert.ok(held.rows.every((r) => r.needs_review === 1));
});

test("meta counts distinguish practice-ready from total records", () => {
  const verified = examCounts().reduce((n, c) => n + c.count, 0);
  const all = examCountsAll().reduce((n, c) => n + c.count, 0);
  assert.equal(all, 4100);
  assert.equal(verified, 4100 - reviewPendingCount());
  assert.ok(verified < all);
});
