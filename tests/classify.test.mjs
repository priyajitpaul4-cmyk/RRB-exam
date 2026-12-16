import test from "node:test";
import assert from "node:assert/strict";
import { classify, estimateDifficulty } from "../scripts/classify.mjs";

test("Mathematics questions classify to a chapter + topic", () => {
  const r = classify("Mathematics", "What is the average of 10, 20 and 30?");
  assert.ok(r.chapter, "chapter required");
  assert.ok(r.topic, "topic required");
  assert.ok(["auto", "manual", "syllabus"].includes(r.source) || typeof r.source === "string");
});

test("Reasoning questions classify", () => {
  const r = classify("General Intelligence and Reasoning", "Find the odd one out: Apple, Mango, Potato, Banana");
  assert.ok(r.chapter);
  assert.ok(r.topic);
});

test("General Science questions classify", () => {
  const r = classify("General Science", "Which unit is used to measure force?");
  assert.ok(r.chapter);
  assert.ok(r.topic);
});

test("General Awareness questions classify", () => {
  const r = classify("General Awareness", "Who is the Prime Minister of India?");
  assert.ok(r.chapter);
  assert.ok(r.topic);
});

test("unknown/empty section never throws and returns a source", () => {
  const r = classify("", "Something unclassifiable about widgets");
  assert.equal(typeof r.source, "string");
});

test("estimateDifficulty returns a known level", () => {
  const easy = estimateDifficulty("What is 2 + 2?", { A: "4", B: "5", C: "6", D: "7" });
  assert.ok(["easy", "moderate", "difficult"].includes(easy), `got ${easy}`);
  assert.equal(easy, "easy");
  const hard = estimateDifficulty(
    "Which of the following statements are correct about the sequence defined by the recurrence relation " +
      "where each term depends linearly on the two preceding terms together with the initial conditions " +
      "that were given in the problem statement, and which of the listed expressions yields the general term?",
    { A: "…long option text…", B: "…long option text…", C: "…long option text…", D: "…long option text…" }
  );
  assert.equal(hard, "difficult");
});
