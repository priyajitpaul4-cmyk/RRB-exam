import { ensureUser } from "@/lib/auth";
import { ACHIEVEMENTS, syncAchievements, earnedCodes } from "@/lib/achievements";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handler(async () => {
    const user = await ensureUser();
    const newlyEarned = syncAchievements(user.id);
    const earned = earnedCodes(user.id);
    return ok({
      newlyEarned,
      earnedCount: earned.size,
      total: ACHIEVEMENTS.length,
      achievements: ACHIEVEMENTS.map((a) => ({ ...a, earned: earned.has(a.code) })),
    });
  });
}
