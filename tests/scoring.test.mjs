import test from "node:test";
import assert from "node:assert/strict";
import { scoreAnswers, DEFAULT_MARKING } from "../src/lib/attempts.ts";
import { getDb } from "../src/lib/db.ts";

// Uses the seeded bank read-only: picks real published questions with answers.
function sampleQuestions(n) {
  const rows = getDb()
    .prepare(
      `SELECT id, section, answer FROM questions
       WHERE published=1 AND answer IS NOT NULL AND section IS NOT NULL
       GROUP BY section ORDER BY RANDOM() LIMIT ?`
    )
    .all(n);
  if (rows.length < n) {
    // fall back to any published answered questions
    return getDb()
      .prepare(
        `SELECT id, section, answer FROM questions
         WHERE published=1 AND answer IS NOT NULL ORDER BY RANDOM() LIMIT ?`
      )
      .all(n);
  }
  return rows;
}

test("default marking: +1 correct, −1/3 wrong, 0 skipped", () => {
  const [q] = sampleQuestions(1);
  const wrong = q.answer === "A" ? "B" : "A";

  const allCorrect = scoreAnswers([q.id], { [q.id]: q.answer });
  assert.equal(allCorrect.score, 1);
  assert.equal(allCorrect.correct, 1);

  const allWrong = scoreAnswers([q.id], { [q.id]: wrong });
  assert.equal(allWrong.score, Math.round(-DEFAULT_MARKING.negative * 100) / 100);
  assert.equal(allWrong.incorrect, 1);

  const skipped = scoreAnswers([q.id], {});
  assert.equal(skipped.score, 0);
  assert.equal(skipped.attempted, 0);
  assert.equal(skipped.sectionStats[q.section || "General"].unattempted, 1);
});

test("mixed paper scores and per-section stats add up", () => {
  const qs = sampleQuestions(6);
  const answers = {};
  qs.forEach((q, i) => {
    if (i % 3 === 0) answers[q.id] = q.answer; // 2 correct
    else if (i % 3 === 1) answers[q.id] = q.answer === "D" ? "A" : "D"; // 2 wrong
    // i % 3 === 2 → skipped (2)
  });

  const r = scoreAnswers(qs.map((q) => q.id), answers);
  assert.equal(r.total, 6);
  assert.equal(r.correct, 2);
  assert.equal(r.incorrect, 2);
  assert.equal(r.unattempted, 2);
  assert.equal(r.attempted, 4);
  const expected = Math.round((2 - 2 * (1 / 3)) * 100) / 100;
  assert.equal(r.score, expected);

  // section stats conserve the question count
  let sum = 0;
  for (const s of Object.values(r.sectionStats)) {
    sum += s.total;
    assert.equal(s.total, s.correct + s.incorrect + s.unattempted);
  }
  assert.equal(sum, 6);
});

test("custom marking is honoured", () => {
  const qs = sampleQuestions(2);
  const answers = { [qs[0].id]: qs[0].answer }; // 1 correct @2
  answers[qs[1].id] = qs[1].answer === "A" ? "B" : "A"; // 1 wrong @−1
  const r = scoreAnswers(qs.map((q) => q.id), answers, { correct: 2, negative: 1 });
  assert.equal(r.score, 1);
  assert.equal(r.correct, 1);
  assert.equal(r.incorrect, 1);
});
