import { getDb } from "@/lib/db";
import { createSession, getSessionUser, hashPassword, ensureUser } from "@/lib/auth";
import { mergeGuestData } from "@/lib/merge";
import { handler, ok, err, readJson, str } from "@/lib/api";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  return handler(async () => {
    const { name, email, password } = await readJson(req);
    const n = str(name, 80).trim();
    const e = str(email, 120).trim().toLowerCase();
    const p = str(password, 200);
    if (n.length < 2) return err("Please enter your name (at least 2 characters).");
    if (!EMAIL_RE.test(e)) return err("Please enter a valid email address.");
    if (p.length < 8) return err("Password must be at least 8 characters long.");

    const db = getDb();
    if (db.prepare("SELECT 1 FROM users WHERE email=?").get(e)) {
      return err("An account with this email already exists. Please log in.");
    }
    const { hash, salt } = hashPassword(p);
    const info = db
      .prepare("INSERT INTO users (email, name, password_hash, salt, role) VALUES (?, ?, ?, ?, 'student')")
      .run(e, n, hash, salt);
    const userId = Number(info.lastInsertRowid);

    const current = await getSessionUser();
    if (current && current.role === "guest") mergeGuestData(current.id, userId);
    else if (!current) await ensureUser().catch(() => null);

    await createSession(userId, req.headers.get("user-agent") || undefined);
    db.prepare("UPDATE users SET last_login=datetime('now') WHERE id=?").run(userId);
    db.prepare("INSERT INTO audit_log (actor_id, action, detail) VALUES (?, 'register', ?)").run(
      userId,
      JSON.stringify({ email: e })
    );
    return ok({ ok: true, user: { id: userId, name: n, email: e, role: "student" } });
  });
}
