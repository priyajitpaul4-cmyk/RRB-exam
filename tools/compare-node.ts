/**
 * Validates src/lib/pdf-extract/extract.ts (Node) against the canonical
 * Python output in data/raw/<slug>.json.
 *
 * Usage: node --experimental-strip-types tools/compare-node.ts [slug]
 */
import fs from "node:fs";
import path from "node:path";
import { parseAnswerKeyPdf } from "../src/lib/pdf-extract/extract.ts";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PDFS: Record<string, { file: string; slug: string; exam_code: string; exam_name: string }> = {
  "rrb-technician-iii": {
    file: "/tmp/arena-coding-uploads/RRB_Technician_III_Answer_Key_English.pdf",
    slug: "rrb-technician-iii",
    exam_code: "RRB_TECHNICIAN_III",
    exam_name: "RRB Technician Grade III",
  },
  "rrb-ntpc-ug-cbt1": {
    file: "/tmp/arena-coding-uploads/RRB_NTPC_UG_CBT01_Answer_Key_English.pdf",
    slug: "rrb-ntpc-ug-cbt1",
    exam_code: "RRB_NTPC_UG",
    exam_name: "RRB NTPC Undergraduate CBT 1",
  },
};

const only = process.argv[2];
const jobs = Object.values(PDFS).filter((j) => !only || j.slug === only);

const norm = (s: unknown) =>
  String(s ?? "")
    .replace(/\s+/g, " ")
    .trim();

for (const job of jobs) {
  const ref = JSON.parse(fs.readFileSync(path.join(root, "data/raw", `${job.slug}.json`), "utf8"));
  const buf = new Uint8Array(fs.readFileSync(job.file));
  const t0 = Date.now();
  const { pkg, figures } = await parseAnswerKeyPdf(buf, job);
  const ms = Date.now() - t0;

  const refQ = new Map(ref.questions.map((q: any) => [q.qid, q]));
  const newQ = new Map(pkg.questions.map((q: any) => [q.qid, q]));
  let answerDiff = 0;
  let textDiff = 0;
  let optDiff = 0;
  let onlyRef = 0;
  let onlyNew = 0;
  const samples: any[] = [];
  for (const [id, rq] of refQ) {
    const nq = newQ.get(id);
    if (!nq) {
      onlyRef++;
      continue;
    }
    const ad = (rq.answer ?? null) !== (nq.answer ?? null);
    const td = norm(rq.text) !== norm(nq.text);
    let od = false;
    for (const l of ["A", "B", "C", "D"]) {
      if (norm(rq.options?.[l]?.text) !== norm(nq.options?.[l]?.text)) od = true;
    }
    if (ad) answerDiff++;
    if (td) textDiff++;
    if (od) optDiff++;
    if ((ad || td || od) && samples.length < 8)
      samples.push({
        id,
        refAns: rq.answer,
        newAns: nq.answer,
        textEq: !td,
        refText: norm(rq.text).slice(0, 80),
        newText: norm(nq.text).slice(0, 80),
      });
  }
  for (const id of newQ.keys()) if (!refQ.has(id)) onlyNew++;

  const secCount = (qs: any[]) => {
    const m: Record<string, number> = {};
    for (const q of qs) m[q.section ?? "null"] = (m[q.section ?? "null"] || 0) + 1;
    return m;
  };
  const refNR = ref.questions.filter((q: any) => q.needs_review).length;
  const newNR = pkg.questions.filter((q: any) => q.needs_review).length;

  console.log(
    JSON.stringify(
      {
        slug: job.slug,
        ms,
        refQuestions: ref.questions.length,
        newQuestions: pkg.questions.length,
        refSessions: ref.meta.session_count,
        newSessions: pkg.meta.session_count,
        onlyRef,
        onlyNew,
        answerDiff,
        textDiff,
        optDiff,
        sectionsRef: secCount(ref.questions),
        sectionsNew: secCount(pkg.questions),
        needsReview: { ref: refNR, new: newNR },
        figures: { files: figures.length, refFiles: ref.validation?.orphan_figures },
        validationNew: {
          color_tick_mismatch: pkg.validation.color_tick_mismatch.length,
          no_green: pkg.validation.no_green.length,
          multiple_green: pkg.validation.multiple_green.length,
          numbering_gaps: pkg.validation.numbering_gaps.length,
          repaired: pkg.validation.repaired_labels.length,
          missing_text: pkg.validation.missing_text.length,
          missing_options: pkg.validation.missing_options.length,
          orphan_figures: pkg.validation.orphan_figures,
          white_codes: pkg.validation.white_codes,
          page_continuations: pkg.validation.page_continuations.length,
        },
        samples,
      },
      null,
      1
    )
  );
}
