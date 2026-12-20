import { getSessionUser, ensureUser } from "@/lib/auth";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handler(async () => {
    const u = (await getSessionUser()) || (await ensureUser());
    return ok({
      user: {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        guest: u.role === "guest",
        target_exam: u.target_exam,
        dailyTarget: u.daily_target,
        theme: u.theme,
        createdAt: u.created_at,
        prep_level: u.prep_level,
        onboarded: u.onboarded,
        leaderboard_opt_out: u.leaderboard_opt_out,
      },
    });
  });
}
