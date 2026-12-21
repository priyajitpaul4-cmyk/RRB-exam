/**
 * One-off question-bank integrity audit (read-only).
 * Reports duplicate texts, duplicate exam/date/qNo slots, incomplete records
 * and review flags so the result can be acted on (or deliberately accepted).
 *
 * Usage: node scripts/audit-bank.mjs
 */
import Database from "better-sqlite3";

const db = new Database("data/railprep.db", { readonly: true, fileMustExist: true });

const q = (sql) => db.prepare(sql).all();
const one = (sql) => db.prepare(sql).get();

console.log("== RailPrep Nexus question-bank audit ==\n");

console.log("Total records:", one("SELECT COUNT(*) c FROM questions").c);
console.log("Published:", one("SELECT COUNT(*) c FROM questions WHERE published=1").c);
console.log(
  "By exam:",
  JSON.stringify(
    q("SELECT exam_code code, COUNT(*) c FROM questions WHERE published=1 GROUP BY exam_code")
  )
);

console.log("\n-- Completeness --");
console.log("Missing official answer:", one("SELECT COUNT(*) c FROM questions WHERE answer IS NULL OR answer = ''").c);
console.log(
  "Options != 4:",
  one(
    "SELECT COUNT(*) c FROM questions WHERE (SELECT COUNT(*) FROM json_each(questions.options)) != 4"
  ).c
);
console.log("Missing chapter:", one("SELECT COUNT(*) c FROM questions WHERE chapter IS NULL OR chapter = ''").c);
console.log("Missing section:", one("SELECT COUNT(*) c FROM questions WHERE section IS NULL OR section = ''").c);
console.log("Needs review:", one("SELECT COUNT(*) c FROM questions WHERE needs_review = 1").c);
console.log(
  "Answer sources:",
  JSON.stringify(q("SELECT answer_source src, COUNT(*) c FROM questions WHERE published=1 GROUP BY answer_source"))
);

console.log("\n-- Duplicate text (normalised whitespace/case) --");
const dupGroups = one(
  "SELECT COUNT(*) groups, COALESCE(SUM(c),0) items FROM (SELECT COUNT(*) c FROM questions WHERE published=1 GROUP BY lower(replace(text,' ','')) HAVING c>1)"
);
console.log(`Groups: ${dupGroups.groups}  Questions involved: ${dupGroups.items}`);

const sameShift = one(
  `SELECT COUNT(*) c FROM (
     SELECT exam_code, session_index, test_date, lower(replace(text,' ','')) t
     FROM questions WHERE published=1
     GROUP BY exam_code, session_index, test_date, t HAVING COUNT(*) > 1
   )`
);
console.log("Duplicate texts inside the SAME paper (shift+date):", sameShift.c);

const crossShift = one(
  `SELECT COUNT(*) c FROM (
     SELECT exam_code, lower(replace(text,' ','')) t
     FROM questions WHERE published=1
     GROUP BY exam_code, t HAVING COUNT(*) > 1
   )`
);
console.log("Duplicate texts across papers (same exam):", crossShift.c);

console.log("\nTop duplicated texts:");
for (const r of q(
  `SELECT COUNT(*) n, substr(min(text),1,70) sample
   FROM questions WHERE published=1
   GROUP BY lower(replace(text,' ','')) HAVING n > 1
   ORDER BY n DESC LIMIT 8`
)) {
  console.log(`  ${r.n}x  ${r.sample}`);
}

console.log("\n-- Duplicate exam + paper + section + qNo slots --");
const slots = one(
  `SELECT COUNT(*) c FROM (
     SELECT exam_code, session_index, section, q_no, COUNT(*) n
     FROM questions WHERE published=1 AND q_no IS NOT NULL
     GROUP BY exam_code, session_index, section, q_no HAVING n > 1
   )`
);
console.log("Slots with more than one question (double-import check):", slots.c);

console.log("\n-- Practice-ready vs held --");
console.log("Practice-ready (verified):", one("SELECT COUNT(*) c FROM questions WHERE published=1 AND needs_review=0").c);
console.log("Held for review:", one("SELECT COUNT(*) c FROM questions WHERE needs_review=1").c);

console.log("\n-- Answer distribution --");
for (const r of q(
  "SELECT answer, COUNT(*) c FROM questions WHERE published=1 GROUP BY answer ORDER BY c DESC"
)) {
  console.log(`  ${r.answer}: ${r.c}`);
}

db.close();
