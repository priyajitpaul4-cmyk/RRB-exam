import { getDb } from "@/lib/db";
import { handler, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handler(async () => {
    const rows = getDb()
      .prepare(
        `SELECT id, title, body, kind, source_name, source_url, event_date, pinned, published_at
         FROM announcements ORDER BY pinned DESC, published_at DESC LIMIT 50`
      )
      .all();
    return ok({ announcements: rows });
  });
}
