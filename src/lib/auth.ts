import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";

const SESSION_COOKIE = "rn_session";
const SESSION_DAYS = 30;

export type SessionUser = {
  id: number;
  email: string;
  name: string;
  role: "student" | "admin" | "guest";
  target_exam: string | null;
  daily_target: number;
  theme: string;
  created_at: string;
  prep_level: string | null;
  onboarded: number;
  leaderboard_opt_out: number;
};

let _secret: string | null = null;

/**
 * Session/HMAC secret.
 * 1. `SESSION_SECRET` env var (required in production deployments).
 * 2. Otherwise a random 256-bit secret generated once and persisted in the
 *    database (kv table), so it survives restarts on a persistent volume.
 *    The previous hard-coded fallback secret has been removed.
 */
function secret(): string {
  if (_secret) return _secret;
  const env = process.env.SESSION_SECRET;
  if (env && env.length >= 16) {
    _secret = env;
    return _secret;
  }
  const db = getDb();
  const row = db.prepare("SELECT value FROM kv WHERE key='session_secret'").get() as
    | { value: string }
    | undefined;
  if (row?.value) {
    _secret = row.value;
    return _secret;
  }
  _secret = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT OR IGNORE INTO kv (key, value) VALUES ('session_secret', ?)").run(_secret);
  if (process.env.NODE_ENV === "production" && !env) {
    console.warn(
      "[auth] SESSION_SECRET is not set — using a generated secret persisted in the database. " +
        "Set SESSION_SECRET explicitly if you run more than one instance."
    );
  }
  return _secret;
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const s = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, s, 64).toString("hex");
  return { hash, salt: s };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

export async function createSession(userId: number, userAgent?: string): Promise<string> {
  const db = getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString();
  db.prepare(
    "INSERT INTO sessions (token, user_id, expires_at, user_agent) VALUES (?, ?, ?, ?)"
  ).run(token, userId, expires, userAgent?.slice(0, 300) ?? null);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_DAYS * 86400,
    path: "/",
  });
  return token;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    getDb().prepare("DELETE FROM sessions WHERE token = ?").run(token);
  }
  jar.delete(SESSION_COOKIE);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role, u.target_exam, u.daily_target, u.theme, u.created_at,
              u.prep_level, u.onboarded, u.leaderboard_opt_out
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > datetime('now')`
    )
    .get(token) as SessionUser | undefined;
  return row ?? null;
}

/** Returns the current user, creating a guest account on first visit. */
export async function ensureUser(): Promise<SessionUser> {
  const existing = await getSessionUser();
  if (existing) return existing;
  const db = getDb();
  const guestId = crypto.randomBytes(6).toString("hex");
  const info = db
    .prepare(
      "INSERT INTO users (email, name, role) VALUES (?, ?, 'guest')"
    )
    .run(`guest-${guestId}@guest.local`, "Guest");
  const id = Number(info.lastInsertRowid);
  db.prepare("UPDATE users SET email = ? WHERE id = ?").run(`guest-${id}@guest.local`, id);
  await createSession(id, undefined);
  const row = db
    .prepare(
      `SELECT id, email, name, role, target_exam, daily_target, theme, created_at,
              prep_level, onboarded, leaderboard_opt_out FROM users WHERE id = ?`
    )
    .get(id) as SessionUser;
  return row;
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) throw new AuthError("Login required");
  return u;
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u || u.role !== "admin") throw new AuthError("Administrator access required", 403);
  return u;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export function sign(value: string): string {
  return crypto.createHmac("sha256", secret()).update(value).digest("hex");
}
