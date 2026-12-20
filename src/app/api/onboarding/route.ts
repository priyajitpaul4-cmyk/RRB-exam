import { getDb } from "@/lib/db";
import { ensureUser } from "@/lib/auth";
import { EXAMS } from "@/lib/syllabus";
import { award } from "@/lib/achievements";
import { handler, ok, err, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Onboarding state for the current user. */
export async function GET() {
  return handler(async () => {
    const user = await ensureUser();
    return ok({
      onboarded: user.onboarded === 1,
      prepLevel: user.prep_level,
      targetExam: user.target_exam,
      exams: Object.values(EXAMS).map((e) => ({
        code: e.code,
        name: e.name,
        shortName: e.shortName,
        tagline: e.tagline,
        notification: e.notification,
      })),
    });
  });
}

type Body = { targetExam?: string | null; prepLevel?: string; skip?: boolean };

/** Complete (or skip) onboarding: exam + preparation level. Never creates an account requirement. */
export async function POST(req: Request) {
  return handler(async () => {
    const user = await ensureUser();
    const body = await readJson<Body>(req);
    const db = getDb();

    if (body.skip) {
      db.prepare("UPDATE users SET onboarded=1 WHERE id=?").run(user.id);
      return ok({ ok: true, skipped: true });
    }

    const level = str(body.prepLevel, 20);
    if (!["beginner", "intermediate", "advanced"].includes(level)) {
      return err("Choose your preparation level: beginner, intermediate or advanced.");
    }
    const exam = body.targetExam ? str(body.targetExam, 40) : null;
    if (exam && !EXAMS[exam]) return err("Unknown examination.");

    db.prepare("UPDATE users SET target_exam=COALESCE(?, target_exam), prep_level=?, onboarded=1 WHERE id=?").run(
      exam,
      level,
      user.id
    );
    award(user.id, "onboarded");
    return ok({ ok: true, prepLevel: level, targetExam: exam ?? user.target_exam });
  });
}
