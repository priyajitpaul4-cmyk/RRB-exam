import test from "node:test";
import assert from "node:assert/strict";
import { computeMarks, RRB_MARKING, EXAM_PRESETS } from "../src/lib/calculator.ts";

test("RRB marking: +1 correct, −1/3 wrong, 0 unattempted", () => {
  const r = computeMarks({
    total: 100,
    correct: 70,
    incorrect: 10,
    unattempted: 20,
    marksCorrect: RRB_MARKING.correct,
    marksNegative: RRB_MARKING.negative,
  });
  assert.equal(r.attempted, 80);
  assert.equal(r.unattempted, 20);
  assert.equal(r.totalMarks, 70);
  assert.equal(r.negativeMarks, 3.33);
  assert.equal(r.finalScore, 66.67);
  assert.equal(r.accuracy, 87.5);
  assert.equal(r.attemptPct, 80);
  assert.equal(r.correctPct, 70);
  assert.equal(r.incorrectPct, 10);
  assert.equal(r.unattemptedPct, 20);
  assert.deepEqual(r.errors, []);
});

test("perfect paper scores full marks with 100% accuracy", () => {
  const r = computeMarks({ total: 100, correct: 100, incorrect: 0, unattempted: 0, marksCorrect: 1, marksNegative: 1 / 3 });
  assert.equal(r.finalScore, 100);
  assert.equal(r.accuracy, 100);
  assert.equal(r.negativeMarks, 0);
});

test("all wrong: negative marks applied, accuracy 0", () => {
  const r = computeMarks({ total: 30, correct: 0, incorrect: 30, unattempted: 0, marksCorrect: 1, marksNegative: 1 / 3 });
  assert.equal(r.finalScore, -10);
  assert.equal(r.accuracy, 0);
  assert.equal(r.attemptPct, 100);
});

test("nothing attempted: no division by zero, score 0", () => {
  const r = computeMarks({ total: 100, correct: 0, incorrect: 0, unattempted: 100, marksCorrect: 1, marksNegative: 1 / 3 });
  assert.equal(r.attempted, 0);
  assert.equal(r.finalScore, 0);
  assert.equal(r.accuracy, 0);
  assert.equal(r.unattemptedPct, 100);
  assert.deepEqual(r.errors, []);
});

test("attempted > total is rejected with a clear error", () => {
  const r = computeMarks({ total: 10, correct: 8, incorrect: 5, unattempted: 0, marksCorrect: 1, marksNegative: 1 / 3 });
  assert.ok(r.errors.some((e) => e.includes("cannot exceed Total")));
});

test("invalid marking scheme is rejected", () => {
  const r = computeMarks({ total: 10, correct: 5, incorrect: 0, unattempted: 5, marksCorrect: 0, marksNegative: -1 });
  assert.ok(r.errors.some((e) => e.includes("Marks for each correct answer")));
  assert.ok(r.errors.some((e) => e.includes("Negative marks cannot be negative")));
});

test("custom marking scheme is honoured", () => {
  const r = computeMarks({ total: 50, correct: 40, incorrect: 5, unattempted: 5, marksCorrect: 2, marksNegative: 0.5 });
  assert.equal(r.totalMarks, 80);
  assert.equal(r.negativeMarks, 2.5);
  assert.equal(r.finalScore, 77.5);
});

test("exam presets match the verified official patterns", () => {
  const tech = EXAM_PRESETS.find((p) => p.code === "RRB_TECHNICIAN_III");
  const ntpc1 = EXAM_PRESETS.find((p) => p.code === "RRB_NTPC_UG_CBT1");
  const ntpc2 = EXAM_PRESETS.find((p) => p.code === "RRB_NTPC_UG_CBT2");
  assert.equal(tech.total, 100);
  assert.equal(ntpc1.total, 100);
  assert.equal(ntpc2.total, 120);
  for (const p of EXAM_PRESETS) assert.equal(p.negativeMark, "1/3");
});
