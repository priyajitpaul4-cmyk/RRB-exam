import test from "node:test";
import assert from "node:assert/strict";
import { EXAMS, EXAM_LIST, subjectKey } from "../src/lib/syllabus.ts";

test("exactly two exams are registered", () => {
  assert.equal(EXAM_LIST.length, 2);
  assert.ok(EXAMS.RRB_TECHNICIAN_III);
  assert.ok(EXAMS.RRB_NTPC_UG);
});

test("every stage's sections sum to its stated totals", () => {
  for (const exam of EXAM_LIST) {
    assert.ok(exam.notification, `${exam.code} must cite its notification`);
    assert.ok(exam.sources.length > 0, `${exam.code} must cite sources`);
    for (const stage of exam.stages) {
      const qSum = stage.sections.reduce((a, s) => a + s.questions, 0);
      const mSum = stage.sections.reduce((a, s) => a + s.marks, 0);
      assert.equal(qSum, stage.questions, `${exam.code}/${stage.key} question sum`);
      assert.equal(mSum, stage.marks, `${exam.code}/${stage.key} marks sum`);
      assert.ok(stage.durationMin > 0);
      assert.ok(stage.negativeMark > 0, "negative marking must be present");
    }
  }
});

test("verified CBT-1 patterns match official notifications", () => {
  const tech = EXAMS.RRB_TECHNICIAN_III.stages[0];
  assert.equal(tech.questions, 100);
  assert.equal(tech.marks, 100);
  assert.equal(tech.durationMin, 90);
  assert.equal(tech.negativeMark, 1 / 3);
  const techSections = Object.fromEntries(tech.sections.map((s) => [s.name, s.questions]));
  assert.deepEqual(techSections, {
    Mathematics: 25,
    "General Intelligence and Reasoning": 25,
    "General Science": 40,
    "General Awareness": 10,
  });

  const ntpc = EXAMS.RRB_NTPC_UG.stages[0]; // CBT-1
  assert.equal(ntpc.questions, 100);
  assert.equal(ntpc.durationMin, 90);
  const ntpcSections = Object.fromEntries(ntpc.sections.map((s) => [s.name, s.questions]));
  assert.deepEqual(ntpcSections, {
    "General Awareness": 40,
    Mathematics: 30,
    "General Intelligence and Reasoning": 30,
  });
});

test("qualifying marks are per-category and plausible", () => {
  for (const exam of EXAM_LIST) {
    const joined = exam.qualifying.map((q) => q.category).join(" | ");
    for (const c of ["UR", "EWS", "OBC", "SC", "ST"]) {
      assert.ok(joined.includes(c), `${exam.code} qualifying missing ${c} (got: ${joined})`);
    }
    for (const q of exam.qualifying) assert.ok(q.pct >= 20 && q.pct <= 60, `${q.category}=${q.pct}`);
    // UR/EWS must be the highest bar
    const ur = exam.qualifying.find((q) => q.category.includes("UR"));
    assert.ok(ur && ur.pct === 40, `${exam.code} UR cut-off should be 40%`);
  }
});

test("subjectKey normalises section names across exams", () => {
  assert.equal(subjectKey("Mathematics"), "mathematics");
  assert.equal(subjectKey("General Science"), "science");
  assert.equal(subjectKey("General Intelligence and Reasoning"), "reasoning");
  assert.equal(subjectKey("General Intelligence & Reasoning"), "reasoning");
  assert.equal(subjectKey("General Awareness"), "awareness");
  assert.equal(subjectKey(null), "general");
});
