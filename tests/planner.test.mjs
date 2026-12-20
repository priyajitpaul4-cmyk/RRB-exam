import test from "node:test";
import assert from "node:assert/strict";
import { suggestedPlan } from "../src/lib/planner.ts";

test("every level gets a practical starter plan", () => {
  for (const level of ["beginner", "intermediate", "advanced", null]) {
    const plan = suggestedPlan(level, "RRB_NTPC_UG");
    assert.ok(plan.length >= 3, `${level} gets at least 3 tasks`);
    for (const task of plan) assert.ok(task.title.length >= 10, "task titles are meaningful");
  }
});

test("beginner plan starts from understanding the exam, not mocks", () => {
  const plan = suggestedPlan("beginner", "RRB_NTPC_UG");
  assert.ok(/pattern|syllabus|exam/i.test(plan[0].title), "first beginner task orients the student");
});

test("advanced plan includes a full-length mock", () => {
  const plan = suggestedPlan("advanced", "RRB_TECHNICIAN_III");
  assert.ok(plan.some((t) => /mock/i.test(t.title)));
});
