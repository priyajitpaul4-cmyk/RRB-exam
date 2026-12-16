import { getSessionUser, ensureUser } from "@/lib/auth";
import { handler, ok } from "@/lib/api";

export async function GET() {
  return handler(async () => {
    const u = (await getSessionUser()) || (await ensureUser());
    return ok({
      user: {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        targetExam: u.target_exam,
        dailyTarget: u.daily_target,
        theme: u.theme,
        createdAt: u.created_at,
      },
    });
  });
}
