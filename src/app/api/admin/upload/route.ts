import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { handler, ok, err } from "@/lib/api";
import { parseAnswerKeyPdf } from "@/lib/pdf-extract/extract";
import { classify, estimateDifficulty } from "../../../../../scripts/classify.mjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ROOT = process.cwd();
const RAW = path.join(ROOT, "data", "raw");
const FIGURES = path.join(RAW, "figures");

interface QRow {
  id?: string;
  /** Node extractor field name (parseAnswerKeyPdf) — Python reference packages use `id`. */
  qid?: string;
  exam_code: string;
  exam_name: string;
  test_date?: string | null;
  test_time?: string | null;
  session_index: number;
  section?: string | null;
  q_no: number;
  text: string;
  options: Record<string, { text: string; green?: boolean; tick?: boolean; figures?: string[] }>;
  answer?: string | null;
  answer_source?: string | null;
  figures?: { question?: string[]; options?: Record<string, string[]> };
  flags?: unknown;
  needs_review?: boolean;
  source_pdf: string;
  page: number;
  language?: string;
  white_code?: string | null;
}

/**
 * Admin import: upload an official answer-key PDF (parsed by the Node
 * extractor) or a pre-extracted JSON package (Python reference format).
 * Content-hash dedup prevents re-importing the same file.
 */
export async function POST(req: Request) {
  return handler(async () => {
    const admin = await requireAdmin();
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return err("No file uploaded.");
    const buf = Buffer.from(await file.arrayBuffer());
    if (!buf.length) return err("Empty file.");
    const hash = crypto.createHash("sha256").update(buf).digest("hex");
    const db = getDb();

    const dup = db.prepare("SELECT id, filename, created_at FROM imports WHERE file_hash=?").get(hash) as
      | { id: number; filename: string; created_at: string }
      | undefined;
    if (dup) return err(`This file was already imported as "${dup.filename}" on ${dup.created_at}.`, 409);

    const filename = file.name || "upload";
    let pkg: any;
    let figureFiles: { name: string; bytes: Buffer }[] = [];

    if (filename.toLowerCase().endsWith(".json")) {
      try {
        pkg = JSON.parse(buf.toString("utf8"));
      } catch {
        return err("Invalid JSON package.");
      }
      if (!pkg || !Array.isArray(pkg.questions) || !pkg.meta?.slug) {
        return err("JSON package must have meta.slug and a questions array.");
      }
      // copy existing figures dir if referenced (packages reference files already on disk)
    } else if (filename.toLowerCase().endsWith(".pdf")) {
      const slug = String(form.get("slug") || "").trim();
      const examCode = String(form.get("examCode") || "").trim();
      const examName = String(form.get("examName") || "").trim();
      if (!slug || !/^[a-z0-9-]{3,60}$/.test(slug)) return err("Valid slug required for PDF import (e.g. rrb-technician-iii).");
      if (!examCode || !examName) return err("examCode and examName are required for PDF import.");
      const result = await parseAnswerKeyPdf(new Uint8Array(buf), {
        slug,
        exam_code: examCode,
        exam_name: examName,
        source_pdf: filename,
      });
      pkg = result.pkg;
      figureFiles = result.figures;
    } else {
      return err("Upload a .pdf or .json file.");
    }

    const slug: string = pkg.meta.slug;
    const questions: QRow[] = pkg.questions;
    if (!questions.length) return err("No questions found in file.");

    // write figures
    const figDir = path.join(FIGURES, slug);
    fs.mkdirSync(figDir, { recursive: true });
    let figuresWritten = 0;
    for (const f of figureFiles) {
      const dest = path.join(figDir, path.basename(f.name));
      if (!fs.existsSync(dest)) {
        fs.writeFileSync(dest, f.bytes);
        figuresWritten++;
      }
    }

    // insert questions (idempotent by id)
    const insert = db.prepare(
      `INSERT INTO questions (
        id, exam_code, exam_name, test_date, test_time, session_index, section, q_no,
        text, options, answer, answer_source, figures, flags, needs_review,
        source_pdf, page, language, white_code, chapter, topic, topic_source, difficulty
      ) VALUES (
        @id, @exam_code, @exam_name, @test_date, @test_time, @session_index, @section, @q_no,
        @text, @options, @answer, @answer_source, @figures, @flags, @needs_review,
        @source_pdf, @page, @language, @white_code, @chapter, @topic, @topic_source, @difficulty
      ) ON CONFLICT(id) DO NOTHING;`
    );
    const exists = db.prepare("SELECT 1 FROM questions WHERE id=?");

    let inserted = 0;
    let skipped = 0;
    const runInsert = db.transaction(() => {
      for (const q of questions) {
        const qid = q.id || q.qid;
        if (!qid) continue;
        if (exists.get(qid)) {
          skipped++;
          continue;
        }
        const options: Record<string, unknown> = {};
        for (const [letter, o] of Object.entries(q.options || {})) {
          options[letter] = { text: o.text || "", figures: o.figures || [] };
        }
        const cls = classify(q.section || "", q.text || "") || { chapter: null, topic: null, source: "auto" };
        const chapter = cls.chapter;
        const topic = cls.topic;
        insert.run({
          id: qid,
          exam_code: q.exam_code,
          exam_name: q.exam_name,
          test_date: q.test_date || null,
          test_time: q.test_time || null,
          session_index: q.session_index || 1,
          section: q.section || null,
          q_no: q.q_no,
          text: q.text || "",
          options: JSON.stringify(options),
          answer: q.answer || null,
          answer_source: q.answer_source || null,
          figures: JSON.stringify(q.figures || { question: [], options: {} }),
          flags: JSON.stringify(q.flags || []),
          needs_review: q.needs_review ? 1 : 0,
          source_pdf: q.source_pdf || filename,
          page: q.page || 0,
          language: q.language || "en",
          white_code: q.white_code || null,
          chapter: chapter || null,
          topic: topic || null,
          topic_source: cls.source || "auto",
          difficulty: estimateDifficulty(q.text || "", q.options || {}),
        });
        inserted++;
      }
    });
    runInsert();

    const counts = {
      questions: questions.length,
      inserted,
      skipped,
      figures: figureFiles.length,
      figuresWritten,
      sessions: pkg.sessions?.length ?? 0,
      needsReview: questions.filter((q) => q.needs_review).length,
    };

    db.prepare(
      `INSERT INTO imports (filename, file_hash, mode, status, counts, created_by, created_at)
       VALUES (?, ?, ?, 'completed', ?, ?, datetime('now'))`
    ).run(
      filename,
      hash,
      filename.toLowerCase().endsWith(".pdf") ? "pdf" : "json",
      JSON.stringify(counts),
      admin.id
    );
    db.prepare(
      "INSERT INTO audit_log (actor_id, action, detail) VALUES (?, 'import', ?)"
    ).run(admin.id, JSON.stringify({ filename, ...counts }));

    return ok({ ok: true, filename, counts });
  });
}
