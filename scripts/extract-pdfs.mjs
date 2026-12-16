#!/usr/bin/env node
/**
 * Extract official RRB answer-key PDFs into data/raw/<slug>.json + figures/.
 *
 * Usage:
 *   npm run extract                 # extract the two known official PDFs (if present)
 *   npm run extract -- <pdf> <slug> <examCode> "<examName>"   # custom PDF
 *   npm run extract -- --seed       # extract then re-run the DB seed
 *
 * The two primary source PDFs live outside the repo (uploaded files):
 *   /tmp/arena-coding-uploads/RRB_Technician_III_Answer_Key_English.pdf
 *   /tmp/arena-coding-uploads/RRB_NTPC_UG_CBT01_Answer_Key_English.pdf
 * This script never invents content: it only parses what is in the PDFs.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW = path.join(ROOT, "data", "raw");
const FIGURES = path.join(RAW, "figures");

/** Known official answer-key PDFs (primary source of the question bank). */
const KNOWN = [
  {
    pdf: "/tmp/arena-coding-uploads/RRB_Technician_III_Answer_Key_English.pdf",
    slug: "rrb-technician-iii",
    examCode: "RRB_TECHNICIAN_III",
    examName: "RRB Technician Grade III",
  },
  {
    pdf: "/tmp/arena-coding-uploads/RRB_NTPC_UG_CBT01_Answer_Key_English.pdf",
    slug: "rrb-ntpc-ug-cbt1",
    examCode: "RRB_NTPC_UG",
    examName: "RRB NTPC Undergraduate",
  },
];

async function main() {
  const args = process.argv.slice(2);
  const doSeed = args.includes("--seed");
  const positional = args.filter((a) => !a.startsWith("--"));

  let jobs = KNOWN;
  if (positional.length >= 4) {
    jobs = [{ pdf: positional[0], slug: positional[1], examCode: positional[2], examName: positional[3] }];
  } else if (positional.length > 0) {
    console.error("Usage: extract-pdfs.mjs [<pdf> <slug> <examCode> <examName>] [--seed]");
    process.exit(1);
  }

  const { parseAnswerKeyPdf } = await import("../src/lib/pdf-extract/extract.ts");
  fs.mkdirSync(RAW, { recursive: true });
  fs.mkdirSync(FIGURES, { recursive: true });

  let done = 0;
  for (const job of jobs) {
    if (!fs.existsSync(job.pdf)) {
      console.warn(`skip (not found): ${job.pdf}`);
      continue;
    }
    console.log(`extracting ${path.basename(job.pdf)} → ${job.slug} …`);
    const buf = fs.readFileSync(job.pdf);
    const { pkg, figures } = await parseAnswerKeyPdf(new Uint8Array(buf), {
      slug: job.slug,
      exam_code: job.examCode,
      exam_name: job.examName,
      source_pdf: path.basename(job.pdf),
    });

    const jsonPath = path.join(RAW, `${job.slug}.json`);
    fs.writeFileSync(jsonPath, JSON.stringify(pkg, null, 1));

    const figDir = path.join(FIGURES, job.slug);
    fs.rmSync(figDir, { recursive: true, force: true }); // fresh per run (hash-deduped names)
    fs.mkdirSync(figDir, { recursive: true });
    let written = 0;
    for (const f of figures) {
      const dest = path.join(figDir, path.basename(f.name));
      if (!fs.existsSync(dest)) {
        fs.writeFileSync(dest, Buffer.from(f.bytes));
        written++;
      }
    }

    const v = pkg.validations || {};
    console.log(
      `  ${pkg.questions.length} questions, ${pkg.sessions?.length ?? 0} sessions, ` +
        `${figures.length} figure files (${written} written) → ${path.relative(ROOT, jsonPath)}`
    );
    console.log(`  validations: ${JSON.stringify(v)}`);
    if (Object.keys(v).some((k) => k !== "color_tick_mismatch" && v[k])) {
      console.warn("  ⚠️  some validations non-zero — review flagged questions in the admin queue.");
    }
    done++;
  }

  if (done === 0) {
    console.error("No PDFs found — nothing extracted.");
    process.exit(1);
  }

  if (doSeed) {
    console.log("\nre-seeding database …");
    const r = spawnSync(process.execPath, [path.join(ROOT, "scripts", "seed.mjs")], {
      stdio: "inherit",
      cwd: ROOT,
    });
    process.exit(r.status ?? 1);
  }
  console.log("\nDone. Run `npm run seed` to load into the database.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
