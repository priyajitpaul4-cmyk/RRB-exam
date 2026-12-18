import test from "node:test";
import assert from "node:assert/strict";
import { getDb } from "../src/lib/db.ts";
import { mergeGuestData } from "../src/lib/merge.ts";

/**
 * Regression: mergeGuestData previously used `ON CONFLICT ... DO UPDATE`
 * inside an UPDATE statement (an INSERT-only SQLite clause), so every
 * guest→account register/login merge failed with
 * `SqliteError: near "ON": syntax error` → HTTP 500.
 */
test("mergeGuestData merges guest progress without SQL errors", () => {
  const db = getDb();
  const stamp = Date.now();
  const g = db
    .prepare("INSERT INTO users (email, name, role) VALUES (?, 'Guest T', 'guest')")
    .run(`merge-g-${stamp}@test.local`);
  const u = db
    .prepare("INSERT INTO users (email, name, password_hash, salt, role) VALUES (?, 'User T', 'h', 's', 'student')")
    .run(`merge-u-${stamp}@test.local`);
  const guestId = Number(g.lastInsertRowid);
  const userId = Number(u.lastInsertRowid);

  try {
    const today = new Date().toISOString().slice(0, 10);

    // guest progress: bookmark, note (collides with an existing user note),
    // attempt, ai_usage on two dates (one colliding with the user's row)
    db.prepare("INSERT INTO bookmarks (user_id, question_id) VALUES (?, 'MERGE-T-1')").run(guestId);
    db.prepare("INSERT INTO notes (user_id, question_id, body) VALUES (?, 'MERGE-T-1', 'guest note')").run(guestId);
    db.prepare("INSERT INTO notes (user_id, question_id, body) VALUES (?, 'MERGE-T-1', 'user note')").run(userId);
    db.prepare(
      "INSERT INTO attempts (user_id, mode, config, status, total) VALUES (?, 'practice', '{}', 'completed', 5)"
    ).run(guestId);
    db.prepare(
      "INSERT INTO ai_usage (user_id, date, calls, prompt_tokens, completion_tokens) VALUES (?, ?, 3, 100, 50)"
    ).run(guestId, today);
    db.prepare(
      "INSERT INTO ai_usage (user_id, date, calls, prompt_tokens, completion_tokens) VALUES (?, '2020-01-01', 2, 10, 5)"
    ).run(guestId);
    db.prepare(
      "INSERT INTO ai_usage (user_id, date, calls, prompt_tokens, completion_tokens) VALUES (?, ?, 4, 1, 1)"
    ).run(userId, today);

    assert.doesNotThrow(() => mergeGuestData(guestId, userId), "merge must not throw");

    const bm = db
      .prepare("SELECT COUNT(*) c FROM bookmarks WHERE user_id=? AND question_id='MERGE-T-1'")
      .get(userId);
    assert.equal(bm.c, 1, "bookmark moved to user");

    // notes: user's existing note wins (ON CONFLICT DO NOTHING), guest note not duplicated
    const notes = db
      .prepare("SELECT body FROM notes WHERE user_id=? AND question_id='MERGE-T-1'")
      .all(userId);
    assert.equal(notes.length, 1, "exactly one note after merge");
    assert.equal(notes[0].body, "user note");

    const att = db.prepare("SELECT COUNT(*) c FROM attempts WHERE user_id=? AND user_id<>?").get(userId, guestId);
    const guestAtt = db.prepare("SELECT COUNT(*) c FROM attempts WHERE user_id=?").get(guestId);
    assert.equal(guestAtt.c, 0, "attempts moved off guest");
    assert.ok(att.c >= 1, "attempt now owned by user");

    // ai_usage: rows summed on collision, old dates moved, nothing left on guest
    const merged = db.prepare("SELECT calls, prompt_tokens FROM ai_usage WHERE user_id=? AND date=?").get(userId, today);
    assert.equal(merged.calls, 7, "today's calls summed (4 + 3)");
    assert.equal(merged.prompt_tokens, 101, "tokens summed (1 + 100)");
    const old = db.prepare("SELECT calls FROM ai_usage WHERE user_id=? AND date='2020-01-01'").get(userId);
    assert.equal(old.calls, 2, "historical day moved to user");
    const leftover = db.prepare("SELECT COUNT(*) c FROM ai_usage WHERE user_id=?").get(guestId);
    assert.equal(leftover.c, 0, "no ai_usage left on guest");
  } finally {
    db.prepare("DELETE FROM bookmarks WHERE user_id IN (?, ?)").run(guestId, userId);
    db.prepare("DELETE FROM notes WHERE user_id IN (?, ?)").run(guestId, userId);
    db.prepare("DELETE FROM attempts WHERE user_id IN (?, ?)").run(guestId, userId);
    db.prepare("DELETE FROM ai_usage WHERE user_id IN (?, ?)").run(guestId, userId);
    db.prepare("DELETE FROM users WHERE id IN (?, ?)").run(guestId, userId);
  }
});
