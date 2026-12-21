/**
 * SQLite backup / export strategy for RailPrep Nexus.
 *
 * Uses better-sqlite3's online backup API, so it is safe to run while the app
 * is serving traffic (no torn pages, WAL-aware). Each run writes a timestamped
 * copy to data/backups/ and prunes old copies.
 *
 * Usage:
 *   node scripts/backup.mjs                 # keep the 14 most recent backups
 *   node scripts/backup.mjs --keep 30       # keep 30
 *   node scripts/backup.mjs --out /mnt/backups   # custom directory
 *
 * In Docker:
 *   docker compose exec app node scripts/backup.mjs --out /app/data/backups
 * Then copy /app/data/backups off the volume (scp, rclone, hosting snapshot).
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const args = process.argv.slice(2);
function argValue(flag, fallback) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const keep = Math.max(1, Number(argValue("--keep", "14")) || 14);
const outDir = path.resolve(root, argValue("--out", path.join("data", "backups")));
const dbPath = path.join(root, "data", "railprep.db");

if (!fs.existsSync(dbPath)) {
  console.error(`[backup] No database at ${dbPath}. Run "npm run seed" first.`);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const dest = path.join(outDir, `railprep-${stamp}.db`);

const db = new Database(dbPath, { readonly: true, fileMustExist: true });
try {
  await db.backup(dest);
} finally {
  db.close();
}

const sizeMb = (fs.statSync(dest).size / (1024 * 1024)).toFixed(1);

// Prune: keep the newest `keep` files.
const files = fs
  .readdirSync(outDir)
  .filter((f) => f.startsWith("railprep-") && f.endsWith(".db"))
  .sort()
  .reverse();
for (const f of files.slice(keep)) {
  fs.unlinkSync(path.join(outDir, f));
}

console.log(`[backup] Wrote ${dest} (${sizeMb} MB)`);
console.log(`[backup] Keeping ${Math.min(files.length, keep)} backup(s) in ${outDir}`);
