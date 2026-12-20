/**
 * Seeds SQLite (data/railprep.db) from the extracted answer-key JSON packages
 * in data/raw/. Idempotent: existing questions are preserved (so manual admin
 * edits survive re-seeding) unless --force is passed.
 *
 * Usage:  npm run seed [-- --force] [-- --no-admin] [-- --generate-admin]
 *
 * Admin bootstrap (no default password exists — never did in production):
 *   RAILPREP_ADMIN_EMAIL=... RAILPREP_ADMIN_PASSWORD=... npm run seed
 *   --no-admin        skip admin creation entirely (used by the Docker build)
 *   --generate-admin  local-dev convenience: create the admin with a random
 *                     one-time password printed to this terminal only.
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
  // Execute every db.exec(`...`) SQL block from db.ts — schema, community
  // tables and FTS triggers alike — so a fresh seed always matches runtime.
  const blocks = [...schemaSrc.matchAll(/db\.exec\(`([\s\S]*?)`\);/g)].map((m) => m[1]);
  if (!blocks.length) throw new Error("Could not locate schema SQL in src/lib/db.ts");
  for (const b of blocks) db.exec(b);
  // user-table extensions (guarded — no-op when already present)
  for (const sql of [
    "ALTER TABLE users ADD COLUMN prep_level TEXT",
    "ALTER TABLE users ADD COLUMN onboarded INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN leaderboard_opt_out INTEGER NOT NULL DEFAULT 0",
  ]) {
    try { db.exec(sql); } catch { /* column already exists */ }
  }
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
// SECURITY: there is NO default admin password. The old public default
// ("railprep-admin", once printed in the README) has been removed and must be
// treated as compromised — never reuse it. An admin is only created when the
// operator explicitly supplies RAILPREP_ADMIN_PASSWORD, or via the local-dev
// --generate-admin flag (random password, printed once, terminal only).
function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}
const skipAdmin = process.argv.includes("--no-admin");
const generateAdmin = process.argv.includes("--generate-admin");
const hasAdmin = db.prepare("SELECT id FROM users WHERE role='admin'").get();
if (!hasAdmin && !skipAdmin) {
  const adminEmail = process.env.RAILPREP_ADMIN_EMAIL || "admin@railprep.local";
  const adminName = process.env.RAILPREP_ADMIN_NAME || "Administrator";
  const envPass = process.env.RAILPREP_ADMIN_PASSWORD;
  const adminPass = envPass || (generateAdmin ? crypto.randomBytes(14).toString("base64url") : null);

  if (!adminPass) {
    console.log(
      "\nNo admin account exists and RAILPREP_ADMIN_PASSWORD is not set — skipping admin creation.\n" +
        "Set it in the server environment and re-run the seed (or restart the container) to create one."
    );
  } else {
    const salt = crypto.randomBytes(16).toString("hex");
    db.prepare(
      "INSERT INTO users (email, name, password_hash, salt, role) VALUES (?, ?, ?, ?, 'admin')"
    ).run(adminEmail, adminName, hashPassword(adminPass, salt), salt);
    // Never echo the password when it came from the environment (deployment
    // logs must not contain credentials). --generate-admin is local-dev only.
    if (!envPass && generateAdmin) {
      console.log(`\nCreated admin account: ${adminEmail}`);
      console.log(`One-time generated password (shown once, change after first login): ${adminPass}`);
    } else {
      console.log(`\nCreated admin account: ${adminEmail} (password taken from RAILPREP_ADMIN_PASSWORD)`);
    }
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
