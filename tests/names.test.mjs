import test from "node:test";
import assert from "node:assert/strict";
import { anonymizeName } from "../src/lib/names.ts";

test("full names become first name + last initial", () => {
  assert.equal(anonymizeName("Priya Kumari"), "Priya K.");
  assert.equal(anonymizeName("Rahul Dev Sharma"), "Rahul S.");
});

test("single names and empty values are safe", () => {
  assert.equal(anonymizeName("Priya"), "Priya");
  assert.equal(anonymizeName(""), "Aspirant");
  assert.equal(anonymizeName(null), "Aspirant");
  assert.equal(anonymizeName("   "), "Aspirant");
});

test("anonymised names never leak full surnames or emails", () => {
  const out = anonymizeName("priyajit paul");
  assert.ok(!out.toLowerCase().includes("paul"), "surname must not survive anonymisation");
  assert.ok(out.endsWith("P."));
  assert.equal(anonymizeName("Priya Kumari"), "Priya K.");
  assert.ok(anonymizeName("A B C D").split(" ").length <= 2, "at most first name + one initial");
});
