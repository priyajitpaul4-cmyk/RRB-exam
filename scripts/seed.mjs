/**
 * Seeds SQLite (data/railprep.db) from the extracted answer-key JSON packages
 * in data/raw/. Idempotent: existing questions are preserved (so manual admin
 * edits survive re-seeding) unless --force is passed.
 *
 * Usage:  npm run seed [-- --force]
 * Admin:  RAILPREP_ADMIN_EMAIL=... RAILPREP_ADMIN_PASSWORD=... npm run seed
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { classify, estimateDifficulty } from "./classify.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(root, "data");
const RAW = path.join(DATA, "raw");
const force = process.argv.includes("--force");

process.env.NODE_PATH = root;
const { createRequire } = await import("node:module");
const require = createRequire(path.join(root, "package.json"));
const Database = require("better-sqlite3");

const db = new Database(path.join(DATA, "railprep.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// --- ensure schema (reuse the app's migration by importing compiled? simpler: inline minimal) ---
{
  const schemaSrc = fs.readFileSync(path.join(root, "src/lib/db.ts"), "utf8");
  // Execute the SQL block from db.ts by invoking the app module through tsx-less approach:
  // db.ts is TypeScript; instead run migrations via a tiny SQL extraction.
  const match = schemaSrc.match(/db\.exec\(`([\s\S]*?)`\);/);
  if (!match) throw new Error("Could not locate schema SQL in src/lib/db.ts");
  db.exec(match[1]);
  const trig = [...schemaSrc.matchAll(/db\.exec\(`([\s\S]*?)`\);/g)].map((m) => m[1]);
  // triggers live in the second db.exec block
  if (trig[1]) db.exec(trig[1]);
}

const files = fs.readdirSync(RAW).filter((f) => f.endsWith(".json"));
if (!files.length) {
  console.error("No extracted JSON found in data/raw/. Run tools/extract_reference.py first.");
  process.exit(1);
}

const insertQ = db.prepare(`
  INSERT INTO questions (
    id, exam_code, exam_name, test_date, test_time, session_index, section, q_no,
    text, options, answer, answer_source, figures, flags, needs_review,
    source_pdf, page, language, white_code, chapter, topic, topic_source, difficulty
  ) VALUES (
    @id, @exam_code, @exam_name, @test_date, @test_time, @session_index, @section, @q_no,
    @text, @options, @answer, @answer_source, @figures, @flags, @needs_review,
    @source_pdf, @page, @language, @white_code, @chapter, @topic, @topic_source, @difficulty
  )
  ON CONFLICT(id) DO NOTHING;
`);
const existsQ = db.prepare("SELECT 1 FROM questions WHERE id = ?");
const updateQ = db.prepare(`
  UPDATE questions SET text=@text, options=@options, answer=@answer, answer_source=@answer_source,
    figures=@figures, flags=@flags, needs_review=@needs_review, white_code=@white_code,
    chapter=@chapter, topic=@topic, difficulty=@difficulty, updated_at=datetime('now')
  WHERE id=@id AND topic_source='auto' AND published=1;
`);

let inserted = 0, skipped = 0, updated = 0;
const stats = {};

const run = db.transaction(() => {
  for (const f of files) {
    const pkg = JSON.parse(fs.readFileSync(path.join(RAW, f), "utf8"));
    for (const q of pkg.questions) {
      const cls = classify(q.section, q.text);
      const difficulty = estimateDifficulty(q.text, q.options);
      const row = {
        id: q.qid || q.id, // Node extractor writes `qid`, Python reference writes `id`
        exam_code: q.exam_code,
        exam_name: q.exam_name,
        test_date: q.test_date || null,
        test_time: q.test_time || null,
        session_index: q.session_index,
        section: q.section || null,
        q_no: q.q_no,
        text: q.text || "",
        options: JSON.stringify(q.options || {}),
        answer: q.answer || null,
        answer_source: q.answer_source || null,
        figures: JSON.stringify(q.figures || { question: [], options: {} }),
        flags: JSON.stringify(q.flags || []),
        needs_review: q.needs_review ? 1 : 0,
        source_pdf: q.source_pdf,
        page: q.page,
        language: q.language || "en",
        white_code: q.white_code || null,
        chapter: cls.chapter,
        topic: cls.topic,
        topic_source: cls.source,
        difficulty,
      };
      if (force) {
        const info = updateQ.run(row);
        if (info.changes) updated++;
        else {
          insertQ.run(row);
          inserted++;
        }
      } else if (existsQ.get(row.id)) {
        skipped++;
      } else {
        insertQ.run(row);
        inserted++;
      }
      const key = `${q.exam_code} / ${q.section}`;
      stats[key] = (stats[key] || 0) + 1;
    }
  }
});
run();

// --- admin account ---
function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}
const adminEmail = process.env.RAILPREP_ADMIN_EMAIL || "admin@railprep.local";
const adminPass = process.env.RAILPREP_ADMIN_PASSWORD || "railprep-admin";
const adminName = process.env.RAILPREP_ADMIN_NAME || "Administrator";
const hasAdmin = db.prepare("SELECT id FROM users WHERE role='admin'").get();
if (!hasAdmin) {
  const salt = crypto.randomBytes(16).toString("hex");
  db.prepare(
    "INSERT INTO users (email, name, password_hash, salt, role) VALUES (?, ?, ?, ?, 'admin')"
  ).run(adminEmail, adminName, hashPassword(adminPass, salt), salt);
  console.log(`\nCreated admin account: ${adminEmail}  (password: ${adminPass})`);
  if (adminPass === "railprep-admin") {
    console.log("⚠️  Default admin password in use — change it after first login, or set RAILPREP_ADMIN_PASSWORD.");
  }
}

// --- bookkeeping ---
const total = db.prepare("SELECT COUNT(*) c FROM questions").get().c;
const published = db.prepare("SELECT COUNT(*) c FROM questions WHERE published=1").get().c;
const needs = db.prepare("SELECT COUNT(*) c FROM questions WHERE needs_review=1").get().c;
const unclassified = db.prepare("SELECT COUNT(*) c FROM questions WHERE chapter IS NULL").get().c;
db.prepare(
  "INSERT INTO kv (key, value) VALUES ('last_seed', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"
).run(new Date().toISOString());

console.log("\nSeed summary");
console.log("------------");
for (const [k, v] of Object.entries(stats)) console.log(`  ${k}: ${v}`);
console.log(`\nInserted: ${inserted}  |  Skipped (already present): ${skipped}  |  Refreshed: ${updated}`);
console.log(`Questions in DB: ${total} (published: ${published}, needs review: ${needs}, unclassified: ${unclassified})`);
db.close();
