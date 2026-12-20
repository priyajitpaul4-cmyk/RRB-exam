import test from "node:test";
import assert from "node:assert/strict";
import { challengeIds, todayUTC, CHALLENGE_SIZE } from "../src/lib/challenge.ts";
import { getDb } from "../src/lib/db.ts";

test("daily challenge picks are deterministic for the same date + exam", () => {
  const a = challengeIds("RRB_NTPC_UG", "2026-12-20");
  const b = challengeIds("RRB_NTPC_UG", "2026-12-20");
  assert.deepEqual(a, b);
});

test("different dates produce different papers", () => {
  const a = challengeIds("RRB_NTPC_UG", "2026-12-20");
  const b = challengeIds("RRB_NTPC_UG", "2026-12-21");
  assert.notDeepEqual(a, b);
});

test("challenge paper is exactly 10 unique published questions from the exam", () => {
  const db = getDb();
  for (const exam of ["RRB_NTPC_UG", "RRB_TECHNICIAN_III"]) {
    const ids = challengeIds(exam, "2026-12-20");
    assert.equal(ids.length, CHALLENGE_SIZE);
    assert.equal(new Set(ids).size, CHALLENGE_SIZE, "no duplicates");
    const rows = db.prepare(`SELECT id, exam_code, published FROM questions WHERE id IN (${ids.map(() => "?").join(",")})`).all(...ids);
    for (const r of rows) {
      assert.equal(r.exam_code, exam);
      assert.equal(r.published, 1);
    }
  }
});

test("todayUTC returns an ISO date", () => {
  assert.match(todayUTC(), /^\d{4}-\d{2}-\d{2}$/);
});
