import { getDb } from "@/lib/db";
import { createSession, getSessionUser, verifyPassword, ensureUser } from "@/lib/auth";
import { mergeGuestData } from "@/lib/merge";
import { handler, ok, err, readJson, str } from "@/lib/api";

export async function POST(req: Request) {
  return handler(async () => {
    const { email, password } = await readJson(req);
    const e = str(email, 120).trim().toLowerCase();
    const p = str(password, 200);
    if (!e || !p) return err("Email and password are required.");

    const db = getDb();
    const user = db.prepare("SELECT * FROM users WHERE email=?").get(e) as
      | { id: number; password_hash: string | null; salt: string | null; role: string; name: string; email: string }
      | undefined;
    if (!user || !user.password_hash || !user.salt) return err("Invalid email or password.");
    if (!verifyPassword(p, user.password_hash, user.salt)) return err("Invalid email or password.");

    const current = await getSessionUser();
    if (current && current.role === "guest" && current.id !== user.id) {
      mergeGuestData(current.id, user.id);
    } else if (!current) {
      await ensureUser().catch(() => null);
    }

    await createSession(user.id, req.headers.get("user-agent") || undefined);
    db.prepare("UPDATE users SET last_login=datetime('now') WHERE id=?").run(user.id);
    return ok({ ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  });
}
