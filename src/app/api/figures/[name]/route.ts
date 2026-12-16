import fs from "node:fs";
import path from "node:path";
import { handler, err } from "@/lib/api";

export const dynamic = "force-dynamic";

const ROOT = path.join(process.cwd(), "data", "raw", "figures");

/** Serves extracted PDF figure images (maths expressions, diagrams). */
export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  return handler(async () => {
    const { name } = await ctx.params;
    if (!/^[a-zA-Z0-9_\-.]+\.(png|jpg|jpeg|webp)$/.test(name)) return err("Invalid figure name.", 400);
    // search all source folders for the file
    let file: string | null = null;
    for (const dir of fs.existsSync(ROOT) ? fs.readdirSync(ROOT) : []) {
      const p = path.join(ROOT, dir, name);
      if (fs.existsSync(p)) {
        file = p;
        break;
      }
    }
    if (!file) return err("Figure not found.", 404);
    const buf = fs.readFileSync(file);
    const ext = path.extname(file).toLowerCase();
    const type =
      ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : ext === ".gif" ? "image/gif" : "image/jpeg";
    return new Response(buf, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  });
}
