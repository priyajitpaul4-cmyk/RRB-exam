import { ensureUser } from "@/lib/auth";
import { analyticsFor, streakDays, rankFor } from "@/lib/attempts";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handler(async () => {
    const user = await ensureUser();
    const data = analyticsFor(user.id);
    return ok({
      ...data,
      streak: streakDays(user.id),
      comparisonAvailable: data.mockHistory.length > 0 && data.mockHistory.some((m) => rankFor(m.id) !== null),
      note: "Rank and percentile appear only when at least 10 distinct users have completed comparable mock tests.",
    });
  });
}
